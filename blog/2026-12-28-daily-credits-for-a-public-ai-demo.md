---
slug: daily-credits-for-a-public-ai-demo
title: Protecting a Public AI Demo from Abuse with Daily Credits
authors: [joung]
tags: [second-memory, security, ai-applications, architecture]
---

Second Memory lets visitors save notes and ask questions about them. Each save and question calls a paid AI model. A public demo without limits is an open invitation to run up the bill, so I added daily credits: every account gets a small Note balance and a small Ask balance that reset at midnight UTC. This post covers why I charge before the AI call, how I made charge and refund safe to retry, and what the limits do not cover.

{/* truncate */}

## The problem

The demo is open to anyone with an account. Two actions cost money: capturing a note calls a paid embedding model, and asking a question calls the model with retrieved notes.

I want visitors to try the main features. I do not want the app to become a free AI API for scripts. The credit system's job is to keep those two apart.

## Why checking before charging is not enough

The obvious design is to check the remaining uses, then call the AI.

That leaves a gap. Two requests can both read "one credit left" at the same time and both proceed. The window is small, but a script sending parallel requests finds it without much effort.

## Two daily balances

Each account has two balances. Saving a note uses one **Note credit**. Sending an Ask message or saving a conversation summary uses one **Ask credit**.

The public demo is configured with 100 Note credits and 10 Ask credits per day. Both balances reset at midnight UTC. The limits are configuration, not code, so I can change them without a deploy.

Two balances exist because the actions have different costs and value. One bucket would either run out on cheap notes or give away too many expensive questions.

## Charge first, call the AI after

The order matters. Memory Service and Ask Service ask User Service for one credit **before** they do any paid work.

User Service lowers the balance and writes an audit row for the charge in one DynamoDB transaction. The condition requires a positive balance and a new charge ID, so the balance cannot go negative. When the balance is zero, the app receives a `429` before any model is called.

This closes the race. Two requests competing for the last credit produce one winner and one rejection.

There is no migration for new accounts or new days either. The first charge of the UTC day creates the row from the configured defaults.

## Every charge gets one ID

Each action generates a random ID in the backend before it charges. The same ID is used for the charge and any later refund.

Retrying a charge with the same ID does not take a second credit. Retrying a refund with the same ID returns a credit only once. A refunded ID stays closed, and an ID cannot be reused for a different kind of action.

Retries are normal on flaky networks. The design has to apply each change once.

## Refund only when the failure is certain

If the action fails and nothing was saved, the credit goes back. The refund returns to the day and balance recorded on the original charge, even when midnight UTC has passed since then.

If the outcome is unknown, the credit stays spent.

That is deliberate. I would rather lose one honest visitor's credit than pay for AI work that never produced a visible result, and I do not want a timeout to become a way to get free work. A confirmed failure is also safe to retry: a new submission gets a new charge ID.

## Showing the limit honestly

Silently blocking actions feels like a broken app. Web and mobile always show both balances and when they reset, even at zero.

When one Ask credit is left, the app warns that saving a summary also uses one Ask credit. Otherwise a visitor can spend that last credit on a summary they did not know was charged.

When an action is blocked, the `429` body carries the reason, both balances, and the reset time.

```json
{
  "code": "INSUFFICIENT_CREDITS",
  "creditType": "ask",
  "noteRemaining": 7,
  "askRemaining": 0,
  "resetsAt": "2026-12-10T00:00:00.000Z"
}
```

The app updates from that response and tells the visitor when to try again. Visitors can still read their saved notes. Only the paid actions are on hold.

## What this does not stop

Daily credits are a speed bump, not a wall. I want to be clear about the boundary.

- Someone who creates many accounts gets many daily balances. Per-account limits do not cap total spend for the demo.
- A single large request can still be expensive. Request and reply sizes are not limited.
- The system is not designed to identify attackers. It limits how much any one account can spend per day.

A shared spending cap for the whole demo is the next thing I would add. So are size limits per request.

## Testing the edge cases

The credit logic is covered by tests against DynamoDB Local. The cases I cared about most:

- Two concurrent actions spending the last credit; only one succeeds.
- A repeated charge or refund with the same ID; the balance changes once.
- A refund after midnight; the credit returns to the original day.
- One empty balance; actions covered by the other balance still work.

## Takeaway

If a public demo calls a paid model, make the visitor pay from a balance before the call. Make the balance change atomic. Make charge and refund safe to retry. Then tell visitors exactly where they stand.

That is enough to open the doors while keeping the bill predictable per visitor.
