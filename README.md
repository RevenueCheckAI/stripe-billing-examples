# Stripe webhook testing and billing regression tests for Node.js

RevenueCheck AI helps coding agents test duplicate Stripe webhooks, double credits, refunds, failed payments and subscription access. Run 20 synthetic billing scenarios locally in Node.js, compare one value from your own test harness, or use the read-only MCP server from your coding agent. No Stripe keys, third-party runtime dependencies or telemetry. The examples never connect to an app, process payments or read your repository.

## Test a Stripe webhook handler offline

Start with one $100 purchase that should grant 100 credits once. Test the same event twice, two distinct event IDs for one session, five concurrent deliveries, two legitimate purchases and a pending payment that later succeeds. The last two are controls for handlers that skip valid orders or grant access too soon.

Review the [single-file Node.js test suite](stripe-webhook.test.mjs). Run the following command from the cloned repository.

```sh
node --test stripe-webhook.test.mjs
```

The default run exercises an in-memory example. To test your own logic, [connect an isolated project adapter](WEBHOOK-TESTS.md) and check both the account balance and the number of ledger entries. The adapter suite is a separate download from the npm CLI. No Stripe account is required. It skips HTTP and signature verification.

## Find a test by symptom

| What went wrong | Worked example | Local scenario |
| --- | --- | --- |
| One purchase added two grants | [Webhook retries and concurrent workers](https://revenuecheck-ai.felinecabin32.chatgpt.site/guides/stripe-webhook-testing-nodejs) | `concurrent-grants` |
| A paid customer still sees Free | [Diagnose a missing upgrade](https://revenuecheck-ai.felinecabin32.chatgpt.site/guides/stripe-invoice-paid-still-on-free-plan) | `access` |
| A late failure removed Pro | [Replay out-of-order subscription updates](https://revenuecheck-ai.felinecabin32.chatgpt.site/guides/stripe-subscription-webhook-retries) | `stale-event` |
| A partial refund removed too many credits | [Reconcile the refunded total](https://revenuecheck-ai.felinecabin32.chatgpt.site/guides/stripe-refund-webhook-tests) | `partial-refund` |
| Upgrading seats overcharged the team | [Prorate seat changes and downgrades](https://revenuecheck-ai.felinecabin32.chatgpt.site/guides/stripe-proration-downgrade-seat-tests) | `seat-change` |
| Two invoices contain the same usage | [Check the billing period boundary](https://revenuecheck-ai.felinecabin32.chatgpt.site/guides/stripe-invoice-amount-tests) | `usage-window` |

## Install from npm

Use Node.js 20 or later. In a test folder, install the [0.1.0 release on npm](https://www.npmjs.com/package/revenuecheck/v/0.1.0) and compare five concurrent deliveries of a single payment.

```sh
npm install --save-exact --ignore-scripts revenuecheck@0.1.0
npx --no-install revenuecheck test concurrent-grants
```

The original example records five grants and fails. The correction records one and passes. Run `npx --no-install revenuecheck list` for all 20 cases, or use `npx --no-install revenuecheck check credits 100` to check a single non-sensitive observation. For MCP, use the absolute path to `node_modules/revenuecheck/cli.mjs` with the argument `mcp`. See the [client configuration](https://revenuecheck-ai.felinecabin32.chatgpt.site/agents?utm_source=github#mcp).

## Run from source

Use Node.js 20 or newer. Review the source before running it.

```sh
git clone https://github.com/RevenueCheckAI/stripe-billing-examples.git
cd stripe-billing-examples
node cli.mjs list
node cli.mjs test credits
node cli.mjs test concurrent-grants
node --test
```

A single $100 purchase should grant 100 credits once. Two notifications produce 200 credits in the faulty example and 100 after deduplication. Five concurrent handlers produce five ledger entries in the faulty example and only one in the correction. The latter uses deterministic interleaving to illustrate the race.

Run `node cli.mjs test` to see the original and corrected JSON for every scenario. The command exits 0 when all intentionally broken implementations fail and all corrections pass. Read the [20 test cases](SCENARIOS.md) for inputs, policies, units and suggested fixes.

## Check one value from your own test

Confirm that the sample policy and units match your application. Obtain a non-sensitive value from your own sandbox after the event has been processed. Example commands:

```sh
node cli.mjs check credits 100
node cli.mjs check concurrent-grants 1
node cli.mjs check access Pro
```

A match exits 0. A mismatch, such as `node cli.mjs check credits 200`, exits 1. Invalid arguments exit 2. Checking one observation only verifies that value under the example policy. The caller is responsible for driving its integration, correlating events, and validating the ledger. Never pass identifiers, secrets or payment details.

## Connect a coding agent with MCP

After cloning, replace the absolute path below with your local path. Add this entry to a client that supports stdio servers. Keep existing servers in your configuration.

```json
{
  "mcpServers": {
    "revenuecheck": {
      "command": "node",
      "args": ["/absolute/path/to/stripe-billing-examples/cli.mjs", "mcp"]
    }
  }
}
```

Call `list_billing_scenarios` with `{}`, then `compare_billing_scenario` with `{"scenario":"concurrent-grants"}`. Both tools return synthetic data. The server listens only on standard input and output. It does not expose a network port.

Try asking your agent to design a test that delivers two Stripe events for the same purchase and verifies both the balance and the number of ledger entries. Review the [agent instructions](skills/stripe-billing-examples/SKILL.md).

## Public examples and sandbox guides

The [sample HTTP API](https://revenuecheck-ai.felinecabin32.chatgpt.site/agents?utm_source=github), [OpenAPI schema](openapi.json) and [sandbox guides](GUIDES.md) cover five core cases. The original command `node replay.mjs` and its ten saved JSON reports remain available for compatibility. Use the CLI or MCP for all 20 cases. Dollar amounts in the CLI are integer cents. The HTTP examples use formatted strings.

[Request free pilot access](https://revenuecheck-ai.felinecabin32.chatgpt.site/?utm_source=github#access) if you want to test your application when integration is available. RevenueCheck AI is an independent pilot.
