# Stripe sandbox test guides

Use these steps in your own test environment. The standalone script only demonstrates the sample rules. Adapt the Node assert snippets to your test harness.

## How to test duplicate Stripe webhooks for double credits

Two successful webhook deliveries can leave a customer with 200 credits for one $100 purchase. To catch the error, measure what changed in the customer’s account after each delivery.

1. Create a test account with a zero balance. Set the purchase rule to 100 credits for $100 and connect the test app to a Stripe sandbox.
2. Make one successful test purchase. Record the payment ID and the event ID that triggered the credit grant.
3. Wait for the grant to finish. Confirm the balance is 100 and the app has one grant for this payment.
4. In the sandbox Dashboard, open that same event and choose Resend for the same destination. Wait for the second delivery and any queued work to finish.
5. Read the account again. Check that the balance is still 100 and the ledger still contains one grant for that payment.

A second purchase tests a different rule. Resend the original event first. Then consider whether two distinct events can refer to the same payment. For this one-grant purchase, enforce uniqueness on the payment in the same transaction as the credit update.

    assert.equal(balanceAfterReplay, 100);
    assert.equal(grantsForPayment.length, 1);

- [Stripe webhooks and duplicate events](https://docs.stripe.com/webhooks)

## Stripe invoice paid but the app still shows Free

The invoice says paid, but the customer still sees Free. The missing step could be a delayed background job, a stale session, or a payment mapped to the wrong workspace. Check each boundary separately.

1. Create two Free workspaces in a test app. Link the first workspace to a new Stripe sandbox customer. Leave the second as a control.
2. Buy the $29 Pro subscription for the first workspace. Confirm that the first invoice is paid and the associated subscription is active.
3. Trace the invoice.paid event through the app’s handler. Check the customer ID, workspace ID, and completion of the job that applies the plan. Fail the test if the job exceeds your stated time limit.
4. Read the saved plan and open a fresh session for the first workspace. Verify a Pro feature works and that the second workspace remains on Free.

A paid invoice can belong to a different subscription under the same customer. Match the subscription and the purchased price to the workspace. If the stored plan is correct but the page still shows Free, check session refresh and cached account data.

    assert.equal(upgradedWorkspace.plan, 'Pro');
    assert.equal(controlWorkspace.plan, 'Free');

- [Stripe subscription webhooks](https://docs.stripe.com/billing/subscriptions/webhooks)
- [Stripe subscription lifecycle](https://docs.stripe.com/billing/subscriptions/overview)

## Test Stripe card declines before granting paid access

A customer can start a subscription without paying the first invoice. For an app that requires payment before access, a declined first charge should leave the account on Free.

1. Start with a new Free account and a Stripe sandbox customer. Use automatic collection, no trial, and a nonzero first invoice.
2. In the sandbox, attach pm_card_chargeCustomerFail and use it as the default payment method. It allows attachment and declines the charge.
3. Create the Pro subscription with payment_behavior set to allow_incomplete. Check for invoice.payment_failed and confirm the subscription is incomplete.
4. After the app processes the failure, read its plan and verify that a Pro feature is unavailable. Check the history for any temporary Pro grant.
5. Pay that same open invoice with a successful test payment method. Once the subscription is active and the app processes payment, verify the account changes to Pro.

A renewal failure can invoke an existing subscriber’s grace period. Keep it separate from this first-payment test. Checking the grant history can reveal brief access that a final plan check would miss.

    assert.equal(planAfterDecline, 'Free');
    assert.equal(proGrantsBeforePayment.length, 0);
    assert.equal(planAfterSuccessfulRetry, 'Pro');

- [Stripe test payment methods](https://docs.stripe.com/testing)
- [Stripe payment failure events](https://docs.stripe.com/billing/subscriptions/webhooks)

## How to test Stripe proration for a mid-cycle upgrade

With half the period left, the upgrade costs $20. The customer gets a $10 credit for unused time on the old plan and owes $30 for the remaining time on the new one. A $40 charge would bill the full difference.

1. Use a single prepaid subscription item in a Stripe sandbox. Choose a 30-day period, quantity one, a paid $20 invoice, and no taxes, credits, discounts, or other pending items.
2. Advance a test clock to the midpoint. For the timestamp, add half the difference between the item’s period end and start to its start time.
3. Preview replacing the same item with the $60 price, keeping the billing interval unchanged. Set subscription_details.proration_date to the midpoint timestamp.
4. Sum the lines where parent.subscription_item_details.proration is true. Expect a credit of 1,000 cents and a debit of 3,000 cents.
5. Apply the change in the sandbox with the same proration_date and proration_behavior set to always_invoice. Compare the net adjustment with both the preview and the amount shown in the app.

The invoice preview can include the next full renewal. Comparing the total to $20 would flag a correct calculation. Isolate the adjustment lines and reuse the exact timestamp because Stripe calculates prorations to the second.

    assert.equal(netProrationCents, 2000);
    assert.equal(appUpgradeCents, netProrationCents);

- [Stripe subscription prorations](https://docs.stripe.com/billing/subscriptions/prorations)
- [Stripe invoice previews](https://docs.stripe.com/api/invoices/create_preview)

## Test Stripe cancel_at_period_end and paid access

A subscriber who schedules cancellation ten days into a prepaid 30-day period has 20 days left. Removing access on the request date cuts the paid service short. Keeping access after expiration also breaks the rule.

1. Create a Stripe sandbox subscription with a test clock and one paid 30-day item. Record the item’s period end. Set the app’s test time to match the clock.
2. Advance both clocks by exactly ten days. Set cancel_at_period_end to true and wait for the app to process customer.subscription.updated.
3. Check that the app retains Pro with 20 days remaining. Advance to one second before the original period end and confirm the paid feature still works.
4. Advance just beyond the period end. Wait for the test clock to finish and the app to process customer.subscription.deleted. Verify the account now has Free access and no renewal charge.

For scheduled cancellation, canceled_at can reflect when the customer requested cancellation. Use the paid period end to decide when access expires. A Stripe test clock advances Stripe’s time, so the app’s own time checks need a matching test clock.

    assert.equal(daysLeftAfterRequest, 20);
    assert.equal(planBeforeExpiry, 'Pro');
    assert.equal(planAfterExpiry, 'Free');

- [Stripe subscription cancellation](https://docs.stripe.com/billing/subscriptions/cancel)
- [Stripe subscription timestamps](https://docs.stripe.com/api/subscriptions/object)
