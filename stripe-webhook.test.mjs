// Offline regression checks for Checkout credit grants. Run with Node.js 20+.
//   node --test stripe-webhook.test.mjs
// Import registerWebhookTests instead to exercise your own isolated handler.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const customerId = 'cus_example';
const purchases = ['cs_example_A', 'cs_example_B'].map(sessionId => ({
  sessionId, customerId, amountCents: 10_000, currency: 'usd', credits: 100
}));

// Normalized inputs to the business logic, after verification in a real app.
function completed(eventId, purchase = 0, paymentStatus = 'paid') {
  return {
    eventId, eventType: 'checkout.session.completed', paymentStatus,
    sessionId: purchases[purchase].sessionId, customerId
  };
}

export function registerWebhookTests(makeAdapter, label = 'Project adapter') {
  function check(name, run) {
    test(`${label} | ${name}`, async t => {
      const adapter = await makeAdapter(structuredClone(purchases), t);
      const deliver = event => adapter.deliver({ ...event });
      async function expectState(balance, ledgerEntries) {
        assert.deepStrictEqual(await adapter.snapshot(), { balance, ledgerEntries });
      }
      await expectState(0, 0);
      await run(deliver, expectState);
    });
  }

  check('a repeated paid event grants credits once', async (deliver, expectState) => {
    const paid = completed('evt_1');
    await deliver(paid);
    await expectState(100, 1);
    await deliver(paid);
    await expectState(100, 1);
  });

  check('two event IDs for one paid session grant once', async (deliver, expectState) => {
    await deliver(completed('evt_1'));
    await deliver(completed('evt_2'));
    await expectState(100, 1);
  });

  check('five simultaneous copies grant once', async (deliver, expectState) => {
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, async () => deliver(completed('evt_1')))
    );
    for (const result of results) {
      if (result.status === 'rejected') throw result.reason;
    }
    await expectState(100, 1);
  });

  check('a second paid session for the same customer also counts', async (deliver, expectState) => {
    await deliver(completed('evt_1'));
    await expectState(100, 1);
    await deliver(completed('evt_2', 1));
    await expectState(200, 2);
  });

  check('a pending payment earns nothing until it succeeds', async (deliver, expectState) => {
    await deliver(completed('evt_1', 0, 'unpaid'));
    await expectState(0, 0);
    await deliver({ ...completed('evt_2'), eventType: 'checkout.session.async_payment_succeeded' });
    await expectState(100, 1);
  });
}

// Single-process illustration only. No I/O occurs between checking and granting.
function exampleAdapter(orders) {
  const ledger = new Map();
  let balance = 0;
  return {
    deliver({ sessionId, customerId, paymentStatus }) {
      if (paymentStatus !== 'paid' || ledger.has(sessionId)) return;
      const order = orders.find(o => o.sessionId === sessionId && o.customerId === customerId);
      assert.ok(order, 'Unknown test purchase');
      ledger.set(sessionId, order.credits);
      balance += order.credits;
    },
    snapshot() {
      return { balance, ledgerEntries: ledger.size };
    }
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  registerWebhookTests(exampleAdapter, 'In-memory demo');
}
