---
slug: aws-lambda-web-with-cdk
title: Moving NestJS Applications to AWS Lambda Web Functions with CDK
authors: [joung]
tags: [second-memory, aws, serverless, aws-lambda-web, cdk]
---

I moved Second Memory’s NestJS APIs from a managed hosting platform to AWS Lambda Web Functions. I kept the existing HTTP servers and Firebase sign-in, and AWS provides HTTPS endpoints and scales each service down to zero when idle. The main constraint was that each server had ten seconds to start listening on a cold start. This post covers how I adapted startup, packaged the services for CDK, and authorized service-to-service calls with IAM.

{/* truncate */}

## Why Lambda Web Functions fit

Second Memory lets me save notes and ask questions about them. Memory Service stores notes and embeddings in PostgreSQL, and Ask Service uses relevant notes to answer questions. Both already ran as NestJS HTTP servers.

Lambda Web Functions can run an ordinary NestJS HTTP server directly. I could keep the controllers, routing, and validation, and AWS provides an HTTPS endpoint for each function. Saving a note can start Memory Service on demand, and Ask Service scales with question traffic. Each service can scale back to zero when idle. [AWS Lambda Web Functions](https://docs.aws.amazon.com/lambda/latest/dg/web-functions.html)

Usage-based billing also fits the workload. A request can spend much of its time waiting for PostgreSQL or a model provider, which consumes little active CPU time. AWS meters active CPU, memory, requests, and data transfer separately. [AWS Lambda Web Functions benefits](https://docs.aws.amazon.com/lambda/latest/dg/web-functions.html)

### Ten seconds to start listening

The first request after a service scales to zero waits for a new execution environment. During that cold start, NestJS must start listening within **ten seconds** on the host and port AWS supplies in `AWS_LAMBDA_HTTP_ENDPOINT`. The entry point passes that address to `app.listen(port, host)`. Local development still uses the configured port. [Lambda execution environment lifecycle](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-env-lifecycle.html) · [Node.js runtime](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-nodejs.html)

To keep the PostgreSQL connection out of that ten-second window, Memory Service reads its database URL and embedding key from SSM Parameter Store before listening, then lets Prisma open the connection when the first request needs to run a database query. That first database-backed request pays the connection cost in each execution environment.

## Packaging with Docker and deploying with CDK

I use Docker to build the ZIP on Linux Arm64 with the same Node.js version as the Lambda runtime. That matters for dependencies with native binaries because the package manager can select or compile binaries for the environment that will run them. Docker also gives local builds and CI the same build environment. [Lambda Web Function architecture](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-configuration-architecture.html)

The ZIP contains the compiled app and its production dependencies, including any shared packages the app imports at runtime. Unpacking the finished ZIP and loading the app’s modules and native dependencies in the build environment checks that the archive contains what Lambda needs to run the server.

This Dockerfile assumes a Nest CLI project with `package-lock.json`, `nest-cli.json`, and a build script that produces `dist/main.js`.

```dockerfile
FROM public.ecr.aws/lambda/nodejs:24 AS build
WORKDIR /app

RUN dnf install -y zip && dnf clean all
COPY package.json package-lock.json ./
RUN npm ci

COPY nest-cli.json tsconfig*.json ./
COPY src/ ./src/
RUN npm run build \
    && npm prune --omit=dev \
    && zip -qr /api.zip dist node_modules package.json

FROM scratch AS artifact
COPY --from=build /api.zip /api.zip
```

Run this from the app directory. Buildx targets Linux Arm64 and copies `api.zip` from the final stage into the current directory. [Docker local exporter](https://docs.docker.com/build/exporters/local-tar/)

```sh
docker buildx build --platform linux/arm64 --output type=local,dest=. .
```

CDK takes the finished ZIP and defines the Web Function. Here’s a stack excerpt for a NestJS API that handles authentication in the application.

```ts
new WebFunction(this, 'Api', {
  runtime: WebFunctionRuntime.NODEJS_24_X,
  entryPoint: 'dist/main.js',
  code: WebFunctionCode.fromAssetToManagedBucket('./api.zip'),
  defaultEndpointAuth: WebFunctionAuthType.APPLICATION_MANAGED,
});
```

`fromAssetToManagedBucket` stages the ZIP into a versioned S3 bucket that CDK configures for Lambda. A Web Function groups revisions and endpoints. Deploying a changed ZIP creates a revision, and the existing endpoint URL can serve the new revision without a client configuration change. [CDK WebFunction](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_lambda.WebFunction.html) · [CDK code assets](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_lambda.WebFunctionCode.html) · [Lambda Web Function revisions](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-revisions.html)

## How services invoke each other with IAM

The public endpoints for Memory Service and Ask Service use `APPLICATION_MANAGED`. Lambda forwards requests to NestJS, where an auth guard handles the Firebase bearer token on protected routes. User Service and the internal endpoint for Memory Service also have internet-reachable HTTPS URLs. They use `IAM_AUTH` so Lambda authorizes the caller’s AWS role before passing the request to NestJS. A Firebase token identifies the user, and a SigV4 signature identifies the calling service. [Lambda Web Function endpoint access control](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-endpoint-access-control.html)

When a user asks a question, Ask Service first sends the Firebase token to User Service for verification and identity resolution. It then signs a search request to the internal Memory Service endpoint with the returned tenant and user IDs in `x-tenant-id` and `x-user-id`. Memory Service uses those IDs to scope the search.

```mermaid
sequenceDiagram
  participant Client as Web or mobile client
  participant Ask as Ask Service (public)
  participant User as User Service
  participant Memory as Memory Service (internal)
  Client->>Ask: Ask a question with a Firebase bearer token
  Ask->>User: Resolve the Firebase token (SigV4)
  User-->>Ask: Tenant ID and user ID
  Ask->>Memory: Search with tenant and user IDs (SigV4)
  Memory-->>Ask: Matching notes
  Ask-->>Client: Answer with relevant citations
```

In the Ask Service stack, CDK attaches the invoke grant to the service’s execution role and applies it before creating the revision. Both destinations are in the same AWS account, so the caller’s role policy is sufficient. The grant names the two endpoint ARNs exported by the upstream stacks.

```ts
Grant.addToPrincipal({
  grantee: ask,
  actions: ['lambda:InvokeWebFunctionEndpoint'],
  resourceArns: [props.memoryEndpointArn, props.userServiceEndpointArn],
}).applyBefore(ask.resourceRevision);
```

The shared HTTP client obtains temporary credentials from the Lambda execution role. It signs each request for `lambda` in the endpoint’s Region, includes `X-Amz-Content-SHA256`, and sends the signed headers with the JSON body. [Signing requests to Lambda Web Function endpoints](https://docs.aws.amazon.com/lambda/latest/dg/web-functions-endpoint-access-control.html)

To verify the boundary, check `POST /internal/v1/memories/search` three ways.

- Ask Service should retrieve a known note for its owner through the signed search call.
- An unsigned request to the internal Memory Service endpoint should get `403` from Lambda.
- The same path on the public Memory Service endpoint should return `404` because that NestJS profile only registers the public routes.
