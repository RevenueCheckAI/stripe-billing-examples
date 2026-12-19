# Stripe billing examples for coding agents

Five minimal, synthetic examples from RevenueCheck AI. Each illustrates an intentionally incorrect billing result and a corrected one under a single business rule. No packages, login, credentials or network required.

## Run the examples

Review replay.mjs first. In the project folder use Node.js 20 or later.

    node replay.mjs
    node replay.mjs credits

Valid names are credits, access, decline, proration and cancel. Omitting a name runs all five. Each original implementation must fail its example and each corrected version must pass. Exit code 0 means that contrast was reproduced. It does not say anything about a real app. Unknown case names exit with code 2.

## Use the JSON

The fixtures directory contains the ten exact public API samples, with human-readable units, steps and proposed corrections. The standalone script uses raw numbers and explicit units instead. The comparison is local and deterministic. The script is illustrative, not production billing logic.

The skills/stripe-billing-examples folder contains an optional SKILL.md. A compatible agent can use it to draft a test after you review the instructions. No payment or account changes are included.

See https://revenuecheck-ai.felinecabin32.chatgpt.site/guides for Stripe sandbox test plans and primary references. This is an independent early-access project.

## Check the examples

    node --test replay.test.mjs

This verifies the saved JSON against the replay script and checks the public OpenAPI contract. Everything runs locally using the Node.js standard library.

## Explore the examples

| Scenario | Original | Corrected |
| --- | --- | --- |
| Duplicate payment notification | 200 credits | 100 credits |
| Paid upgrade | Free | Pro |
| Declined first payment | Pro | Free |
| Mid-cycle price adjustment | $40 | $20 |
| Scheduled cancellation | 0 days remaining | 20 days remaining |

- [Guide to reproducing each case in a sandbox](GUIDES.md)
- [Agent instructions](skills/stripe-billing-examples/SKILL.md)
- [Sample API schema](openapi.json)
- [Interactive examples](https://revenuecheck-ai.felinecabin32.chatgpt.site/?utm_source=agent_docs#demo)

All values are fictional examples. Keep private code, credentials, receipts and actual customer data out of any public discussion.
