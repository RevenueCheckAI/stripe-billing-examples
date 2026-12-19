---
name: stripe-webhook-testing
description: Test a Node.js Stripe Checkout credit handler for duplicate webhook deliveries, concurrent retries, double credits, delayed payment success and legitimate repeat purchases. Use when a developer needs local idempotency regression tests for their own business logic.
---

# Test Stripe Checkout credit grants

Use a disposable local test store. Never send events to a live endpoint or request API keys, real payloads, production URLs or customer data. The following example policy grants 100 credits per paid $100 Checkout session. Confirm that one paid session represents one purchase in the application. Adapt the purchase key and entitlement amount when the policy differs.

## Decide which test to run

- For a read-only worked example, inspect https://revenuecheck-ai.felinecabin32.chatgpt.site/examples/concurrent-grants.json and explain why a single purchase should create one grant.
- For a runnable reference, review https://github.com/RevenueCheckAI/stripe-billing-examples/blob/main/stripe-webhook.test.mjs and the matching WEBHOOK-TESTS.md. This file lives in the repository and is separate from the npm CLI. Follow the user's rules for reviewing and running code.
- For a real regression test, locate the project's handler after request verification, its local fixtures and its isolated test database. If an isolated setup is missing, provide a proposed test and state that it has not been run.

## Run locally with Node.js 20 or newer

1. Review the repository file and run `node --test stripe-webhook.test.mjs` in its folder. Five In-memory demo passes validate only the reference example.
2. Create a local test that imports registerWebhookTests from the reviewed file. Follow https://github.com/RevenueCheckAI/stripe-billing-examples/blob/main/WEBHOOK-TESTS.md to implement makeAdapter(purchases, t). Seed a fresh test store on each call and close it during cleanup.
3. Map the normalized events in deliver(event) to local application code. Wait for the worker or queue to finish, with a bounded timeout. Stub external calls. In snapshot(), independently read the spendable credit balance and count actual grant rows. Return {balance, ledgerEntries}.
4. Deliver one paid event twice, then two event IDs for a single purchase in a fresh test. Both should finish at 100 credits and one grant. Five concurrent deliveries should produce the same result.
5. Use two separate paid sessions for the same customer as a control. Expect 200 credits and two grants. For an unpaid checkout expect zero credits, then 100 when payment succeeds.
6. Run the project test file. Report the tested handler, the failed assertion if any, the observed values and the smallest next test. Keep example results separate from project results.

This checks normalized business logic. Signature verification, HTTP delivery, crash recovery and durable concurrency guarantees require separate tests. For sandbox reproduction see https://revenuecheck-ai.felinecabin32.chatgpt.site/guides/stripe-webhook-testing-nodejs
