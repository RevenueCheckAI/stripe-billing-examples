# Stripe Checkout credit tests

Use Node.js 20+ to run five offline checks. The demo needs no packages, keys, network or Stripe account.

```sh
node --test stripe-webhook.test.mjs
```

Five passes labeled **In-memory demo** cover only the included example. Each check starts with zero credits and an empty ledger. Two synthetic Checkout sessions belong to the same customer. Each purchase costs $100.00 USD (10,000 cents) and grants 100 credits.

| Delivery pattern | Expected balance in credits | Credit ledger entries |
| --- | ---: | ---: |
| One paid event delivered twice | 100 | 1 |
| Two paid event IDs for one session | 100 | 1 |
| Five concurrent copies of one paid event | 100 | 1 |
| Two different paid sessions | 200 | 2 |
| Unpaid completion, then asynchronous success | 0 → 100 | 0 → 1 |

## Run against your own code

Save this as `project.test.mjs` next to the harness. Replace the example support import and method names with your project's local test equivalents.

```js
import { registerWebhookTests } from './stripe-webhook.test.mjs';
import { openTestStore, handleCheckout } from './test-support.mjs';

registerWebhookTests(async (purchases, t) => {
  const db = await openTestStore(purchases);
  t.after(() => db.close());
  const { customerId } = purchases[0];
  return {
    deliver: event => handleCheckout(db, event),
    async snapshot() {
      return {
        balance: await db.creditBalance(customerId),
        ledgerEntries: await db.countCreditGrants(customerId)
      };
    }
  };
});
```

```sh
node --test project.test.mjs
```

Look for five passes labeled **Project adapter**. Seed a fresh isolated store per check from `purchases` (sessionId, customerId, amountCents, currency, credits). Keep external services stubbed. The runner executes your adapter locally without sandboxing it.

Map `eventId`, `eventType`, `sessionId`, `customerId` and `paymentStatus` to the input your business logic receives after verification. A `checkout.session.completed` event can be `paid` or `unpaid` in these fixtures. The delayed success uses `checkout.session.async_payment_succeeded` with `paid`. Await all resulting work in `deliver`, including any local queue. Read the actual balance and grant count independently.

These tests skip HTTP, raw payloads, signatures and real payments. Concurrent calls can expose a race, but passing one run cannot prove correctness across processes, crashes or database transactions.
