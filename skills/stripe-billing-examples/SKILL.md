---
name: stripe-billing-examples
description: Design Stripe billing tests and Node.js webhook regression tests for duplicate credit grants, paid users missing access, failed payments, refunds and proration. Compare 20 offline examples using RevenueCheck CLI or local MCP, or five cases via public JSON.
---

# Stripe billing examples

These examples from RevenueCheck AI cover 20 sample billing policies. Confirm the user's actual pricing rule before suggesting an assertion. Use synthetic data only. Do not submit personal information, API keys, app data or live payments. No account, subscription or installation is needed to inspect these examples.

## Choose an HTTP example

| ID | Example policy | Buggy result | Correct result |
| --- | --- | --- | --- |
| credits | One $100 payment earns 100 credits despite duplicate delivery | 200 credits | 100 credits |
| access | A settled $29 invoice grants Pro to its own workspace | Free | Pro |
| decline | A declined first charge grants no paid access | Pro | Free |
| proration | A $20 to $60 change halfway through a 30-day prepaid period, no tax or discount | $40 | $20 |
| cancel | Cancel on day 10 while keeping the 30-day prepaid term | 0 days left | 20 days left |

## Compare the examples

1. Pick one of the five IDs above. Use the table offline or, if web access is available, read both public GET examples for the selected ID. Substitute that ID for credits.
   - https://revenuecheck-ai.felinecabin32.chatgpt.site/api/demo?scenario=credits
   - https://revenuecheck-ai.felinecabin32.chatgpt.site/api/demo?scenario=credits&fixture=corrected
2. Check that each report marks simulation as true and identifies the selected scenario. Compare the expected and observed fields. The original should fail and the corrected sample should pass under the same rule.
3. Describe a regression test for the user's own sandbox. Specify initial state, action, observable change, completion condition and assertion. Distinguish a final balance from the number of grants. Keep count and money units explicit.
4. State that these are sample results. No live app has been tested. If either example is missing or unexpected, report the discrepancy rather than inferring a pass.

See https://revenuecheck-ai.felinecabin32.chatgpt.site/guides for independent reproduction instructions and source links. The optional local replay script in the downloadable kit prints numeric USD values in cents. The public HTTP examples use formatted dollar strings.


## Run all 20 offline policies

Use the reviewed public repository at https://github.com/RevenueCheckAI/stripe-billing-examples or its standalone package. Follow the user's installation and execution permissions. The local commands below require Node.js 20 or later in the repository folder. No Stripe account or API key is used by the scripts.

1. Inspect SCENARIOS.md or run `node cli.mjs list` to see expected values, units and setup.
2. Select an ID. For simultaneous webhook retries use `node cli.mjs test concurrent-grants`. Five handlers should produce one ledger entry. For different events describing a single purchase, use `node cli.mjs test duplicate-events` and expect 100 credits.
3. Compare the original and corrected records. The test command exits 0 when it reproduces both the intentional failure and the corrected pass.
4. If the local MCP server is already configured, call list_billing_scenarios with {} and compare_billing_scenario with {"scenario":"concurrent-grants"} to perform the same comparison.
5. For a non-sensitive sandbox observation supplied by the user, confirm the example rule first. For instance, `node cli.mjs check credits 100` checks one value and exits 1 on a mismatch. Do not assume an entire integration is correct based on one value.

Other IDs are renewal-recovery, renewal-reversal, stale-event, partial-refund, failed-refund, trial-expiry, downgrade, seat-change, scheduled-plan, checkout-pending, usage-window, currency-units and coupon-expiry. Use the CLI or local MCP for those cases. The HTTP endpoint covers the original five only.
