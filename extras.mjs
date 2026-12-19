// Fictional application policies. Inputs are simplified local records, not Stripe payloads.
// Each call starts from a fresh state, with the same inputs for the broken and corrected paths.
export const extras = {
  'concurrent-grants': {
    rule: 'Five workers processing the same paid purchase should create one credit grant.',
    expected: 1, unit: 'ledger entries',
    steps: [
      'Start with an empty grant ledger and one paid order worth 100 credits.',
      'Let five workers check for a previous grant before any worker writes.',
      'Commit their writes in order and count the ledger rows for this order.'
    ],
    fix: 'Enforce one grant per purchase in storage and update the balance only when the grant is inserted, in the same transaction.',
    simulate(fixed) {
      const ledger = [];
      // Model a deterministic race: all reads finish before the first commit.
      const reads = Array.from({ length: 5 }, () => ({
        order: 'order-1', seen: ledger.some(row => row.order === 'order-1')
      }));
      for (const read of reads) {
        if (read.seen) continue;
        // Model a unique constraint at commit time. This array is not a database lock.
        if (fixed && ledger.some(row => row.order === read.order)) continue;
        ledger.push({ order: read.order, credits: 100 });
      }
      return ledger.length;
    }
  },
  'duplicate-events': {
    rule: 'Two distinct successful payment notifications for one purchase grant 100 credits in total.',
    expected: 100, unit: 'credits',
    steps: [
      'Create a single 100-credit order and start the buyer at zero credits.',
      'Deliver a paid checkout notice and a payment success notice with different event IDs.',
      'Map both events to the same order and read the final balance.'
    ],
    fix: 'Deduplicate grants by the purchase they fulfill, even when different event types report the same payment.',
    simulate(fixed) {
      const processed = new Set();
      let balance = 0;
      for (const event of [
        { id: 'checkout-paid', order: 'order-1' },
        { id: 'payment-succeeded', order: 'order-1' }
      ]) {
        const key = fixed ? event.order : event.id;
        if (processed.has(key)) continue;
        processed.add(key);
        balance += 100;
      }
      return balance;
    }
  },
  'renewal-recovery': {
    rule: 'Restore Pro when a retry pays the renewal invoice after a temporary suspension.',
    expected: 'Pro', unit: 'plan',
    steps: [
      'End the previous paid period on Pro with no grace period.',
      'Fail the renewal payment and temporarily suspend Pro.',
      'Retry the same invoice successfully and check access for the new period.'
    ],
    fix: 'Allow a suspended invoice to transition to paid. Deduplicate deliveries without discarding new payment outcomes.',
    simulate(fixed) {
      const seen = new Set();
      let plan = 'Pro';
      for (const attempt of [
        { invoice: 'renewal-1', delivery: 'a', paid: false },
        { invoice: 'renewal-1', delivery: 'b', paid: true }
      ]) {
        const key = fixed ? attempt.delivery : attempt.invoice;
        if (seen.has(key)) continue;
        seen.add(key);
        plan = attempt.paid ? 'Pro' : 'Free';
      }
      return plan;
    }
  },
  'renewal-reversal': {
    rule: 'A fully refunded renewal leaves no Pro access after the prior term ends under this immediate-revocation policy.',
    expected: 'Free', unit: 'plan',
    steps: [
      'Let the prior Pro term expire and settle the next invoice for $29.',
      'Complete an approved $29 refund for the new term.',
      'Check access with no other active subscriptions or grace period.'
    ],
    fix: 'Recompute access from the remaining paid coverage when a full refund completes.',
    simulate(fixed) {
      const invoice = { paid: 2900, refunded: 2900 };
      const covered = fixed ? invoice.paid - invoice.refunded : invoice.paid;
      return covered > 0 ? 'Pro' : 'Free';
    }
  },
  'stale-event': {
    rule: 'A late copy of an earlier failure must not undo a newer successful renewal.',
    expected: 'Pro', unit: 'plan',
    steps: [
      'Record a failed payment as revision 1 and a later successful payment as revision 2.',
      'Deliver revision 2 before revision 1 for the same renewal.',
      'Read the final plan after both updates finish.'
    ],
    fix: 'Read current billing state or reject older updates using an authoritative application revision.',
    simulate(fixed) {
      // The revisions belong to this synthetic application.
      let current = { revision: 0, paid: false };
      for (const update of [{ revision: 2, paid: true }, { revision: 1, paid: false }]) {
        if (!fixed || update.revision > current.revision) current = update;
      }
      return current.paid ? 'Pro' : 'Free';
    }
  },
  'partial-refund': {
    rule: 'After refunds of $20 and $10 on a $100 purchase, the buyer keeps 70 of the original 100 unused credits.',
    expected: 70, unit: 'credits',
    steps: [
      'Grant 100 credits for $100 with a one-credit-per-dollar refund policy.',
      'Process two completed refund snapshots with cumulative totals of $20 and $30.',
      'Read the remaining unused balance after both adjustments.'
    ],
    fix: 'Apply only the increase in the cumulative refunded amount and record the processed total atomically.',
    simulate(fixed) {
      let balance = 100, previous = 0;
      for (const total of [2000, 3000]) {
        const adjustment = fixed ? total - previous : total;
        balance -= adjustment / 100;
        previous = total;
      }
      return balance;
    }
  },
  'failed-refund': {
    rule: 'A failed full refund leaves all 100 credits available when credits are removed only on confirmed refunds.',
    expected: 100, unit: 'credits',
    steps: [
      'Start with 100 unused credits and request a refund of the full order.',
      'Move the refund from pending to failed without paying anything back.',
      'Check the buyer’s available credits.'
    ],
    fix: 'Adjust the credit ledger only after the refund succeeds under this policy.',
    simulate(fixed) {
      let balance = 100;
      for (const status of ['pending', 'failed']) {
        if (status === (fixed ? 'succeeded' : 'pending')) balance -= 100;
      }
      return balance;
    }
  },
  'trial-expiry': {
    rule: 'A 14-day Pro trial ends exactly at its expiry instant unless a paid term starts.',
    expected: 'Free', unit: 'plan',
    steps: [
      'Start a 14-day Pro trial at time zero with no automatic extension.',
      'Advance the clock exactly 14 days without receiving a payment.',
      'Attempt a Pro-only action at the expiry instant.'
    ],
    fix: 'Use an exclusive trial end time and check paid access separately.',
    simulate(fixed) {
      const end = 14 * 86400, now = end;
      const inTrial = fixed ? now < end : now <= end;
      return inTrial ? 'Pro' : 'Free';
    }
  },
  downgrade: {
    rule: 'A prepaid $60 to $20 downgrade halfway through a 30-day term earns a $20 account credit.',
    expected: 2000, unit: 'USD cents',
    steps: [
      'Prepay $60 for 30 days without tax, coupons or previous credits.',
      'Switch immediately to a $20 plan with 15 days left.',
      'Measure the positive account credit for the remaining term.'
    ],
    fix: 'Credit only the unused fraction of the price difference.',
    simulate(fixed) {
      const oldPrice = 6000, newPrice = 2000, daysUsed = 15, term = 30;
      const unused = fixed ? term - daysUsed : term;
      return Math.round((oldPrice - newPrice) * unused / term);
    }
  },
  'seat-change': {
    rule: 'Adding two seats for the final quarter of a $10-per-seat term costs $5.',
    expected: 500, unit: 'USD cents',
    steps: [
      'Prepay for four seats at $10 per seat for 28 days.',
      'Increase to six seats with seven days left and no tax or discounts.',
      'Read the net additional charge for the current term.'
    ],
    fix: 'Charge the seat increase for the remaining time and exclude seats already paid for.',
    simulate(fixed) {
      const previous = 4, next = 6, cents = 1000;
      const billable = fixed ? next - previous : next;
      return Math.round(billable * cents * 7 / 28);
    }
  },
  'scheduled-plan': {
    rule: 'A downgrade scheduled for the next renewal leaves the prepaid Pro plan active today.',
    expected: 'Pro', unit: 'plan',
    steps: [
      'Start a prepaid 30-day Pro term.',
      'On day 10 schedule a Starter plan effective on day 30.',
      'Read the current plan on day 11.'
    ],
    fix: 'Keep current and future entitlements separate until the scheduled effective date.',
    simulate(fixed) {
      const schedule = { current: 'Pro', next: 'Starter', requested: 10, effective: 30 };
      const transition = fixed ? schedule.effective : schedule.requested;
      return 11 >= transition ? schedule.next : schedule.current;
    }
  },
  'checkout-pending': {
    rule: 'A completed checkout awaiting payment confirmation grants zero spendable credits.',
    expected: 0, unit: 'credits',
    steps: [
      'Start an order for 100 credits with a delayed payment method.',
      'Complete checkout while the payment is still processing.',
      'Read the spendable balance before a successful payment notification arrives.'
    ],
    fix: 'Wait for confirmed payment before fulfilling a delayed-payment order.',
    simulate(fixed) {
      const order = { checkout: 'complete', payment: 'processing', credits: 100 };
      const fulfilled = fixed ? order.payment === 'paid' : order.checkout === 'complete';
      return fulfilled ? order.credits : 0;
    }
  },
  'usage-window': {
    rule: 'Usage recorded exactly at the next period start belongs to the new invoice only.',
    expected: 40, unit: 'units',
    steps: [
      'Set the first billing window to start at second 0 and end at second 100.',
      'Record 40 units at second 99 and 60 at second 100.',
      'Sum the usage on the first invoice.'
    ],
    fix: 'Include the start of each billing window and exclude the end.',
    simulate(fixed) {
      const end = 100;
      const readings = [{ at: 99, units: 40 }, { at: 100, units: 60 }];
      return readings.filter(r => fixed ? r.at < end : r.at <= end)
        .reduce((sum, r) => sum + r.units, 0);
    }
  },
  'currency-units': {
    rule: 'A price of 3,500 yen maps to the integer amount 3500 in this zero-decimal currency example.',
    expected: 3500, unit: 'JPY',
    steps: [
      'Configure a JPY price with a currency exponent of zero.',
      'Convert a displayed price of 3,500 yen to the payment amount.',
      'Inspect the integer that would be sent, without submitting a payment.'
    ],
    fix: 'Read the configured currency exponent before converting a displayed amount to minor units.',
    simulate(fixed) {
      const price = { amount: 3500, exponent: 0 };
      return price.amount * 10 ** (fixed ? price.exponent : 2);
    }
  },
  'coupon-expiry': {
    rule: 'A 50% discount limited to the first $10 invoice leaves the next invoice at $10.',
    expected: 1000, unit: 'USD cents',
    steps: [
      'Apply a one-invoice 50% coupon to a $10 monthly plan with no tax.',
      'Pay the first invoice at $5 and advance to the next renewal.',
      'Inspect the amount due on the second invoice.'
    ],
    fix: 'Check remaining coupon eligibility and recalculate the amount due for each invoice.',
    simulate(fixed) {
      const fullPrice = 1000;
      let remaining = 1, due = 0;
      for (let cycle = 1; cycle <= 2; cycle++) {
        due = remaining > 0 ? fullPrice / 2 : fullPrice;
        if (fixed && remaining > 0) remaining--;
      }
      return due;
    }
  }
};
