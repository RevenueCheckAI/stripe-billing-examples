import { extras } from './extras.mjs';

const originalCases = {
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

const baseGuides = {
  credits: [['Create a zero balance','Pay $100 for 100 credits','Deliver the same payment notification twice'], 'Commit the grant and its unique payment ID in the same transaction.'],
  access: [['Start two workspaces on Free','Pay the first Pro invoice for the buyer','Read the plan in the buyer workspace'], 'Match the paid invoice and subscription to the purchasing workspace.'],
  decline: [['Start on Free','Attempt the first purchase without a trial','Decline the payment and read the plan'], 'Grant paid access only after a successful payment.'],
  proration: [['Prepay for 30 days at $20','Switch to $60 after 15 days','Check the net adjustment without taxes or discounts'], 'Prorate both the unused credit and the new charge over the remaining time.'],
  cancel: [['Prepay for 30 days','Schedule cancellation after 10 days','Check days of remaining access'], 'Keep the paid plan until the effective end of the prepaid term.']
};
for (const [id,[steps,fix]] of Object.entries(baseGuides)) Object.assign(originalCases[id],{steps,fix});
const catalog = {...originalCases,...extras};
function getCase(id){
  if (typeof id !== 'string' || !Object.hasOwn(catalog,id)) throw new RangeError('Unknown scenario. Run revenuecheck list.');
  return catalog[id];
}
export function listScenarios(){
  return Object.entries(catalog).map(([scenario,{rule,expected,unit,steps,fix}])=>({scenario,rule,expected,unit,steps:[...steps],fix}));
}
export function runScenario(id){
  const {simulate,rule,expected,unit,steps,fix}=getCase(id);
  const records=[false,true].map(fixed=>{
    const observed=simulate(fixed);
    return {scenario:id,fixture:fixed?'corrected':'original',rule,expected,observed,unit,status:observed===expected?'pass':'fail',steps:[...steps],suggested_change:fixed?null:fix};
  });
  return {simulation:true,records};
}
export function runAll(){
  return {simulation:true,records:Object.keys(catalog).flatMap(k=>runScenario(k).records)};
}
export function checkObservation(id, observed){
  const {rule,expected,unit,fix}=getCase(id);
  if (typeof observed!==typeof expected ||
    (typeof expected==='number' && !Number.isSafeInteger(observed)) ||
    (typeof expected==='string' && !['Pro','Free','Starter'].includes(observed))) {
    throw new TypeError('Use an integer in the stated unit or the plan Free, Starter or Pro.');
  }
  const pass=observed===expected;
  return {source:'user-supplied value',scenario:id,rule,expected,observed,unit,status:pass?'pass':'fail',suggested_change:pass?null:fix};
}
