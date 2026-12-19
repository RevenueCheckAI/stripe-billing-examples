// Standalone synthetic examples. This script makes no network calls and reads no files.
import { strict as assert } from 'node:assert';
const cases = {
  credits: {
    rule: 'A $100 payment grants 100 credits exactly once.',
    expected: 100, unit: 'credits',
    simulate(fixed) {
      const ledger = new Set();
      let balance = 0;
      for (const payment of ['demo_payment_1', 'demo_payment_1']) {
        if (fixed && ledger.has(payment)) continue;
        balance += 100;
        ledger.add(payment);
      }
      return balance;
    }
  },
  access: {
    rule: 'The paid Pro workspace gets Pro access.',
    expected: 'Pro', unit: 'plan',
    simulate(fixed) {
      const state = {buyer:'Free', control:'Free'};
      const invoice = {paid:true, workspace:'buyer', product:'Pro'};
      if (invoice.paid) state[fixed ? invoice.workspace : 'control'] = invoice.product;
      return state.buyer;
    }
  },
  decline: {
    rule: 'A declined first charge cannot unlock Pro.',
    expected: 'Free', unit: 'plan',
    simulate(fixed) {
      const attempt = {checkoutStarted:true, paid:false};
      return (fixed ? attempt.paid : attempt.checkoutStarted) ? 'Pro' : 'Free';
    }
  },
  proration: {
    rule: 'With 15 of 30 days left, charge half the $40 price increase.',
    expected: 2000, unit: 'USD cents',
    simulate(fixed) {
      const oldPlan=2000, newPlan=6000, remaining=15, cycle=30;
      return Math.round((newPlan-oldPlan)*(fixed ? remaining/cycle : 1));
    }
  },
  cancel: {
    rule: 'Keep access for 20 days after cancellation on day 10 of a prepaid 30-day term.',
    expected: 20, unit: 'days left',
    simulate(fixed) {
      const requestDay=10, paidThrough=30;
      return (fixed ? paidThrough : requestDay)-requestDay;
    }
  }
};
const selection=process.argv[2] ?? 'all';
if (process.argv.length>3 || (selection!=='all' && !Object.hasOwn(cases,selection))) {
  console.error('Usage: node replay.mjs [credits|access|decline|proration|cancel|all]');
  process.exitCode=2;
} else {
  const records=[];
  for (const scenario of selection==='all' ? Object.keys(cases) : [selection]) {
    const {simulate,rule,unit,expected}=cases[scenario];
    for (const fixed of [false,true]) {
      const observed=simulate(fixed);
      const status=observed===expected ? 'pass' : 'fail';
      assert.equal(status,fixed ? 'pass' : 'fail',scenario);
      records.push({scenario,fixture:fixed?'corrected':'original',rule,unit,expected,observed,status});
    }
  }
  console.log(JSON.stringify({simulation:true,records},null,2));
}
