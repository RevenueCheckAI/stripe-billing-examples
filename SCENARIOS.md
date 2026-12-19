# Twenty Stripe billing examples

These fictional rules illustrate choices an application can make. Confirm each policy and unit against your own product. All examples run locally with Node.js 20 or later.

## 1. credits

A $100 payment grants 100 credits exactly once.

1. Create a zero balance
2. Pay $100 for 100 credits
3. Deliver the same payment notification twice

| Unit | Original | Corrected |
| --- | --- | --- |
| credits | 200 | 100 |

Commit the grant and its unique payment ID in the same transaction.

    node cli.mjs test credits

## 2. access

The paid Pro workspace gets Pro access.

1. Start two workspaces on Free
2. Pay the first Pro invoice for the buyer
3. Read the plan in the buyer workspace

| Unit | Original | Corrected |
| --- | --- | --- |
| plan | Free | Pro |

Match the paid invoice and subscription to the purchasing workspace.

    node cli.mjs test access

## 3. decline

A declined first charge cannot unlock Pro.

1. Start on Free
2. Attempt the first purchase without a trial
3. Decline the payment and read the plan

| Unit | Original | Corrected |
| --- | --- | --- |
| plan | Pro | Free |

Grant paid access only after a successful payment.

    node cli.mjs test decline

## 4. proration

With 15 of 30 days left, charge half the $40 price increase.

1. Prepay for 30 days at $20
2. Switch to $60 after 15 days
3. Check the net adjustment without taxes or discounts

| Unit | Original | Corrected |
| --- | --- | --- |
| USD cents | 4000 | 2000 |

Prorate both the unused credit and the new charge over the remaining time.

    node cli.mjs test proration

## 5. cancel

Keep access for 20 days after cancellation on day 10 of a prepaid 30-day term.

1. Prepay for 30 days
2. Schedule cancellation after 10 days
3. Check days of remaining access

| Unit | Original | Corrected |
| --- | --- | --- |
| days left | 0 | 20 |

Keep the paid plan until the effective end of the prepaid term.

    node cli.mjs test cancel

## 6. concurrent-grants

Five workers processing the same paid purchase should create one credit grant.

1. Start with an empty grant ledger and one paid order worth 100 credits.
2. Let five workers check for a previous grant before any worker writes.
3. Commit their writes in order and count the ledger rows for this order.

| Unit | Original | Corrected |
| --- | --- | --- |
| ledger entries | 5 | 1 |

Enforce one grant per purchase in storage and update the balance only when the grant is inserted, in the same transaction.

    node cli.mjs test concurrent-grants

## 7. duplicate-events

Two distinct successful payment notifications for one purchase grant 100 credits in total.

1. Create a single 100-credit order and start the buyer at zero credits.
2. Deliver a paid checkout notice and a payment success notice with different event IDs.
3. Map both events to the same order and read the final balance.

| Unit | Original | Corrected |
| --- | --- | --- |
| credits | 200 | 100 |

Deduplicate grants by the purchase they fulfill, even when different event types report the same payment.

    node cli.mjs test duplicate-events

## 8. renewal-recovery

Restore Pro when a retry pays the renewal invoice after a temporary suspension.

1. End the previous paid period on Pro with no grace period.
2. Fail the renewal payment and temporarily suspend Pro.
3. Retry the same invoice successfully and check access for the new period.

| Unit | Original | Corrected |
| --- | --- | --- |
| plan | Free | Pro |

Allow a suspended invoice to transition to paid. Deduplicate deliveries without discarding new payment outcomes.

    node cli.mjs test renewal-recovery

## 9. renewal-reversal

A fully refunded renewal leaves no Pro access after the prior term ends under this immediate-revocation policy.

1. Let the prior Pro term expire and settle the next invoice for $29.
2. Complete an approved $29 refund for the new term.
3. Check access with no other active subscriptions or grace period.

| Unit | Original | Corrected |
| --- | --- | --- |
| plan | Pro | Free |

Recompute access from the remaining paid coverage when a full refund completes.

    node cli.mjs test renewal-reversal

## 10. stale-event

A late copy of an earlier failure must not undo a newer successful renewal.

1. Record a failed payment as revision 1 and a later successful payment as revision 2.
2. Deliver revision 2 before revision 1 for the same renewal.
3. Read the final plan after both updates finish.

| Unit | Original | Corrected |
| --- | --- | --- |
| plan | Free | Pro |

Read current billing state or reject older updates using an authoritative application revision.

    node cli.mjs test stale-event

## 11. partial-refund

After refunds of $20 and $10 on a $100 purchase, the buyer keeps 70 of the original 100 unused credits.

1. Grant 100 credits for $100 with a one-credit-per-dollar refund policy.
2. Process two completed refund snapshots with cumulative totals of $20 and $30.
3. Read the remaining unused balance after both adjustments.

| Unit | Original | Corrected |
| --- | --- | --- |
| credits | 50 | 70 |

Apply only the increase in the cumulative refunded amount and record the processed total atomically.

    node cli.mjs test partial-refund

## 12. failed-refund

A failed full refund leaves all 100 credits available when credits are removed only on confirmed refunds.

1. Start with 100 unused credits and request a refund of the full order.
2. Move the refund from pending to failed without paying anything back.
3. Check the buyer’s available credits.

| Unit | Original | Corrected |
| --- | --- | --- |
| credits | 0 | 100 |

Adjust the credit ledger only after the refund succeeds under this policy.

    node cli.mjs test failed-refund

## 13. trial-expiry

A 14-day Pro trial ends exactly at its expiry instant unless a paid term starts.

1. Start a 14-day Pro trial at time zero with no automatic extension.
2. Advance the clock exactly 14 days without receiving a payment.
3. Attempt a Pro-only action at the expiry instant.

| Unit | Original | Corrected |
| --- | --- | --- |
| plan | Pro | Free |

Use an exclusive trial end time and check paid access separately.

    node cli.mjs test trial-expiry

## 14. downgrade

A prepaid $60 to $20 downgrade halfway through a 30-day term earns a $20 account credit.

1. Prepay $60 for 30 days without tax, coupons or previous credits.
2. Switch immediately to a $20 plan with 15 days left.
3. Measure the positive account credit for the remaining term.

| Unit | Original | Corrected |
| --- | --- | --- |
| USD cents | 4000 | 2000 |

Credit only the unused fraction of the price difference.

    node cli.mjs test downgrade

## 15. seat-change

Adding two seats for the final quarter of a $10-per-seat term costs $5.

1. Prepay for four seats at $10 per seat for 28 days.
2. Increase to six seats with seven days left and no tax or discounts.
3. Read the net additional charge for the current term.

| Unit | Original | Corrected |
| --- | --- | --- |
| USD cents | 1500 | 500 |

Charge the seat increase for the remaining time and exclude seats already paid for.

    node cli.mjs test seat-change

## 16. scheduled-plan

A downgrade scheduled for the next renewal leaves the prepaid Pro plan active today.

1. Start a prepaid 30-day Pro term.
2. On day 10 schedule a Starter plan effective on day 30.
3. Read the current plan on day 11.

| Unit | Original | Corrected |
| --- | --- | --- |
| plan | Starter | Pro |

Keep current and future entitlements separate until the scheduled effective date.

    node cli.mjs test scheduled-plan

## 17. checkout-pending

A completed checkout awaiting payment confirmation grants zero spendable credits.

1. Start an order for 100 credits with a delayed payment method.
2. Complete checkout while the payment is still processing.
3. Read the spendable balance before a successful payment notification arrives.

| Unit | Original | Corrected |
| --- | --- | --- |
| credits | 100 | 0 |

Wait for confirmed payment before fulfilling a delayed-payment order.

    node cli.mjs test checkout-pending

## 18. usage-window

Usage recorded exactly at the next period start belongs to the new invoice only.

1. Set the first billing window to start at second 0 and end at second 100.
2. Record 40 units at second 99 and 60 at second 100.
3. Sum the usage on the first invoice.

| Unit | Original | Corrected |
| --- | --- | --- |
| units | 100 | 40 |

Include the start of each billing window and exclude the end.

    node cli.mjs test usage-window

## 19. currency-units

A price of 3,500 yen maps to the integer amount 3500 in this zero-decimal currency example.

1. Configure a JPY price with a currency exponent of zero.
2. Convert a displayed price of 3,500 yen to the payment amount.
3. Inspect the integer that would be sent, without submitting a payment.

| Unit | Original | Corrected |
| --- | --- | --- |
| JPY | 350000 | 3500 |

Read the configured currency exponent before converting a displayed amount to minor units.

    node cli.mjs test currency-units

## 20. coupon-expiry

A 50% discount limited to the first $10 invoice leaves the next invoice at $10.

1. Apply a one-invoice 50% coupon to a $10 monthly plan with no tax.
2. Pay the first invoice at $5 and advance to the next renewal.
3. Inspect the amount due on the second invoice.

| Unit | Original | Corrected |
| --- | --- | --- |
| USD cents | 500 | 1000 |

Check remaining coupon eligibility and recalculate the amount due for each invoice.

    node cli.mjs test coupon-expiry
