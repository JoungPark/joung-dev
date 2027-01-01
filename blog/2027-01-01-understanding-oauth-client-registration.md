---
slug: understanding-oauth-client-registration
title: "Understanding OAuth Client Registration: Static Registration, DCR, and CIMD"
authors: [joung]
tags: [second-memory, oauth, mcp, security, architecture]
description: "What I learned about OAuth Client Registration while building an OAuth Authorization Server, and how Static Registration, DCR, and CIMD differ."
---

# Understanding OAuth Client Registration: Static Registration, DCR, and CIMD

Most of my OAuth experience came from the client side, integrating applications with providers like Google.

That changed when I started building an OAuth Authorization Server for my project, Second Memory.

I realized that I needed to understand how Authorization Servers identify and manage OAuth clients.

There are three approaches worth understanding:

- **Static Registration:** Developers register applications in advance.
- **Dynamic Client Registration (DCR):** Clients register themselves through an API.
- **Client ID Metadata Document (CIMD):** Clients publish their metadata and use its URL as their Client ID.

Although they solve a similar problem, they work quite differently.

{/* truncate */}

## 1. What Is OAuth Client Registration?

Before looking at the different approaches, it's important to understand what Client Registration actually means.

An OAuth Client is an application that requests permission to access protected resources on behalf of a user.

For example:

- A web application integrating with Google.
- A mobile application connecting to an API.
- An AI application connecting to an MCP server.
- A third-party service accessing another application's resources.

An Authorization Server needs to identify the Client making an authorization request.

It needs information such as:

- Client ID
- Client name
- Redirect URIs
- Allowed grant types
- Token endpoint authentication method

Client Registration provides a way to establish this information.

However, Client Registration is not the same as User Authorization.

This distinction is important.

**Client Registration identifies the application. User Authorization grants that application permission to access a user's resources.**

## 2. Three Approaches to Client Registration

### 2.1 Static Client Registration

This is probably the approach most developers encounter first.

Consider integrating an application with Google OAuth.

You visit Google Cloud Console, create an OAuth Client, configure Redirect URIs, and receive credentials.

For example:

```json
{
  "client_id": "example-client-id",
  "client_secret": "example-client-secret"
}
```

The Authorization Server already knows about your application before a user attempts to connect.

The registration process happens outside the normal authorization flow.

**How it works:**

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant AS as Authorization Server
    participant Client as OAuth Client

    Dev->>AS: Create OAuth application
    AS-->>Dev: Client ID and Secret
    Note over AS: Client information stored
    Client->>AS: Authorization Request
    AS->>AS: Identify Client
```

**Characteristics:**

- Registration is performed manually by a developer or administrator.
- The Authorization Server issues the Client ID.
- Client information is configured in advance.
- Client credentials can be issued depending on the client type.

This approach works well when the Authorization Server knows which applications will integrate with it.

For example, Google, GitHub, and many other OAuth providers offer this type of registration through developer consoles.

### 2.2 Dynamic Client Registration (DCR)

What happens when an Authorization Server needs to support applications that it doesn't know about in advance?

Manually registering every application would become inconvenient.

Dynamic Client Registration (DCR) addresses this problem.

Instead of requiring a developer to register an application manually, the Client can register itself by calling the Authorization Server's Registration Endpoint.

For example:

```http
POST /register
Content-Type: application/json
```

Request:

```json
{
  "client_name": "My AI Application",
  "redirect_uris": [
    "http://localhost:3000/callback"
  ],
  "grant_types": [
    "authorization_code",
    "refresh_token"
  ],
  "response_types": [
    "code"
  ],
  "token_endpoint_auth_method": "none"
}
```

The Authorization Server processes the registration request and returns a Client ID.

```json
{
  "client_id": "generated-client-id",
  "client_id_issued_at": 1798761600,
  "token_endpoint_auth_method": "none"
}
```

The Client can then use this Client ID in subsequent authorization requests.

**How it works:**

```mermaid
sequenceDiagram
    participant Client as OAuth Client
    participant AS as Authorization Server

    Client->>AS: POST /register
    Note over Client,AS: Client metadata
    AS->>AS: Validate and register Client
    AS-->>Client: Client ID
    Note over AS: Registration information stored
```

**Characteristics:**

- The Client registers itself through an API.
- The Authorization Server issues the Client ID.
- The Authorization Server typically stores registration information.
- Registration can happen dynamically without manual administrator intervention.

DCR is particularly useful for platforms that support many independently developed integrations.

The relevant standard is [RFC 7591 - OAuth 2.0 Dynamic Client Registration Protocol](https://datatracker.ietf.org/doc/html/rfc7591).

### 2.3 Client ID Metadata Document (CIMD)

CIMD takes a different approach.

With Static Registration and DCR, the Authorization Server issues a Client ID.

With CIMD, the Client ID is itself a URL pointing to a metadata document.

For example:

```text
https://my-ai-client.example.com/oauth/metadata
```

The Client hosts a JSON document at this URL.

Example:

```json
{
  "client_id": "https://my-ai-client.example.com/oauth/metadata",
  "client_name": "My AI Application",
  "client_uri": "https://my-ai-client.example.com",
  "redirect_uris": [
    "http://localhost:3000/callback"
  ],
  "grant_types": [
    "authorization_code",
    "refresh_token"
  ],
  "response_types": [
    "code"
  ],
  "token_endpoint_auth_method": "none"
}
```

When the Client initiates authorization, it sends the metadata URL as its Client ID.

For example:

```http
GET /authorize?
  response_type=code&
  client_id=https://my-ai-client.example.com/oauth/metadata&
  redirect_uri=http://localhost:3000/callback&
  code_challenge=...&
  code_challenge_method=S256
```

The Authorization Server retrieves the metadata document and uses it to identify and validate the Client.

**How it works:**

```mermaid
sequenceDiagram
    participant Client as OAuth Client
    participant AS as Authorization Server
    participant Metadata as Client Metadata URL

    Client->>AS: Authorization Request
    Note over Client,AS: client_id = Metadata URL
    AS->>Metadata: GET metadata document
    Metadata-->>AS: Client metadata
    AS->>AS: Validate metadata
    AS->>AS: Continue authorization
```

Unlike DCR, CIMD does not require the Client to call a registration endpoint or obtain a newly generated Client ID.

The Client publishes its metadata, and the Authorization Server retrieves it when needed. An implementation may cache the metadata to avoid fetching it for every request.

**Characteristics:**

- The Client ID is a URL.
- The Client hosts and maintains its own metadata.
- The Authorization Server retrieves the metadata.
- No traditional registration request is required.
- The Authorization Server does not necessarily need to maintain a conventional client registration record.

CIMD is particularly relevant to the emerging MCP ecosystem, where different AI applications may connect to independently operated MCP servers.

The specification is being developed as an IETF Internet-Draft: [OAuth Client ID Metadata Document](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/).

## 3. Comparing the Three Approaches

Now that we've looked at each approach, let's compare them.

| | Static Registration | DCR | CIMD |
|---|---|---|---|
| Registration | Manual | API request | Metadata publication |
| Registration initiated by | Developer | Client | Client |
| Client ID issued by | Server | Server | Client URL |
| Metadata hosted by | Server | Server | Client |
| Registration endpoint | No | Yes | No |
| Server stores registration | Yes | Typically yes | Not necessarily |

The main difference is how the Authorization Server obtains and maintains Client information.

- **Static Registration:** The developer provides Client information in advance.
- **DCR:** The Client sends its information to the Authorization Server.
- **CIMD:** The Client publishes its information, and the Authorization Server retrieves it.

These approaches solve a similar problem but use different registration and identification mechanisms.

## 4. Client Registration Is Not User Authorization

This was probably the most important distinction I learned.

When I previously integrated Google OAuth, I tended to think of the entire process as one OAuth flow.

But there are actually two separate concerns:

1. Identifying the application.
2. Authorizing the application to access a user's resources.

Client Registration addresses the first concern.

User Authorization addresses the second.

Once the Client has been identified, the normal OAuth authorization process can begin.

For example, using Authorization Code Flow with PKCE:

```mermaid
sequenceDiagram
    participant User
    participant Client
    participant AS as Authorization Server
    participant RS as Resource Server

    Client->>AS: Authorization Request
    AS->>User: Login and Consent
    User->>AS: Approve access
    AS-->>Client: Authorization Code
    Client->>AS: Exchange Code + Code Verifier
    AS-->>Client: Access Token + Refresh Token
    Client->>RS: API Request + Access Token
    RS-->>Client: Protected Resource
```

The Client Registration method does not fundamentally change this authorization flow.

Whether the Client was registered statically, through DCR, or identified through CIMD, it can proceed with the same Authorization Code Flow, assuming the Authorization Server supports the required flow and client type.

This separation makes the architecture easier to understand:

```text
Client Registration
        |
        v
Client Identification
        |
        v
User Authorization
        |
        v
Token Issuance
        |
        v
Resource Access
```

## 5. What Does This Mean for MCP Servers?

This topic became particularly interesting when I started building an MCP server for Second Memory.

The idea is to allow users to connect their Second Memory account to external AI applications.

For example:

- ChatGPT
- Claude
- Cursor
- Other MCP-compatible applications

These applications are not necessarily known to my Authorization Server in advance.

With Static Registration, I would need to register each supported application manually.

DCR provides a way for applications to register dynamically.

CIMD provides another approach where an application can publish its metadata and use its metadata URL as its Client ID.

This is why CIMD is worth understanding when building an MCP Authorization Server.

However, dynamically identifying a Client does not mean trusting it.

The Authorization Server still needs to validate metadata, especially Redirect URIs.

CIMD also introduces an important security consideration: the server fetches a URL supplied through the Client ID. This creates potential Server-Side Request Forgery (SSRF) risks.

An implementation needs appropriate URL validation, restrictions on private and internal network addresses, redirect handling, timeouts, and response-size limits.

Client identification and Client trust are different concerns.

## 6. Final Thoughts

I started this exploration with a simple question: how does an OAuth Authorization Server know which application is connecting to it?

Coming from the Client side, I was familiar with obtaining a Client ID and Secret from Google and using them to authorize users.

Building an Authorization Server made me realize that obtaining those credentials is only one part of the bigger picture.

Static Registration, DCR, and CIMD are different approaches to Client Registration, each with different trade-offs.

The most important takeaway for me is:

**Client Registration identifies the application. User Authorization grants that application access to a user's resources.**

Understanding this separation has helped me think more clearly about the OAuth architecture I'm building for Second Memory.

And it is a useful distinction to understand when developing modern integrations, especially in the MCP ecosystem.

---

## References

- [RFC 6749 - The OAuth 2.0 Authorization Framework](https://datatracker.ietf.org/doc/html/rfc6749)
- [RFC 7591 - OAuth 2.0 Dynamic Client Registration Protocol](https://datatracker.ietf.org/doc/html/rfc7591)
- [RFC 7636 - Proof Key for Code Exchange (PKCE)](https://datatracker.ietf.org/doc/html/rfc7636)
- [OAuth Client ID Metadata Document (CIMD) - IETF Internet-Draft](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/)
- [Model Context Protocol - Authorization](https://modelcontextprotocol.io/specification/draft/basic/authorization)
