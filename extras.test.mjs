import test from 'node:test';
import assert from 'node:assert/strict';
import { extras } from './extras.mjs';

// Independent outcomes for the intentionally broken and the corrected paths.
const examples = [
  ['concurrent-grants', 5, 1, 'ledger entries'],
  ['duplicate-events', 200, 100, 'credits'],
  ['renewal-recovery', 'Free', 'Pro', 'plan'],
  ['renewal-reversal', 'Pro', 'Free', 'plan'],
  ['stale-event', 'Free', 'Pro', 'plan'],
  ['partial-refund', 50, 70, 'credits'],
  ['failed-refund', 0, 100, 'credits'],
  ['trial-expiry', 'Pro', 'Free', 'plan'],
  ['downgrade', 4000, 2000, 'USD cents'],
  ['seat-change', 1500, 500, 'USD cents'],
  ['scheduled-plan', 'Starter', 'Pro', 'plan'],
  ['checkout-pending', 100, 0, 'credits'],
  ['usage-window', 100, 40, 'units'],
  ['currency-units', 350000, 3500, 'JPY'],
  ['coupon-expiry', 500, 1000, 'USD cents']
];

test('The extended examples have 15 distinct IDs and preserve the original five', () => {
  assert.equal(Object.keys(extras).length, 15);
  assert.deepEqual(Object.keys(extras).sort(), examples.map(([name]) => name).sort());
  for (const original of ['credits', 'access', 'decline', 'proration', 'cancel']) {
    assert.equal(Object.hasOwn(extras, original), false);
  }
});

for (const [name, broken, correct, unit] of examples) {
  test(name + ' reproduces the failure and correction independently', () => {
    const example = extras[name];
    assert.match(name, /^[a-z]+(?:-[a-z]+)*$/);
    assert.equal(example.unit, unit);
    assert.equal(example.expected, correct);
    assert.notEqual(broken, correct);
    assert.ok(Array.isArray(example.steps) && example.steps.length >= 3);
    for (const field of [example.rule, ...example.steps, example.fix]) {
      assert.equal(typeof field, 'string');
      assert.ok(field.trim().length > 0);
    }
    // Check repeatability even when one path runs several times in a row.
    for (const fixed of [true, false, false, true, true, false]) {
      assert.equal(example.simulate(fixed), fixed ? correct : broken);
    }
  });
}
