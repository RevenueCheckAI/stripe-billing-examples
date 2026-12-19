---
name: stripe-billing-examples
description: Compare synthetic Stripe billing examples for duplicate credit grants, missing upgrades, card declines, mid-cycle proration and cancellation timing. Use for designing tests or explaining expected app behavior.
---

# Stripe billing examples

These examples from RevenueCheck AI illustrate five specific billing policies. Confirm the user's actual pricing rule before suggesting an assertion. Use synthetic data only. Do not submit personal information, API keys, app data or live payments. No account, subscription or installation is needed to inspect these examples.

## Choose an example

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
