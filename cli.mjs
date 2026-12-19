#!/usr/bin/env node
import { listScenarios, runScenario, runAll, checkObservation } from './engine.mjs';

const help = `RevenueCheck 0.1.0 | Local Stripe billing examples
  revenuecheck list                       Show example rules and units
  revenuecheck test [scenario|all]        Compare simulated failures with fixes
  revenuecheck check <scenario> <value>   Compare one local value with a sample rule
  revenuecheck mcp                        Serve read-only MCP over stdio
Running without arguments runs the full synthetic comparison.
No app or Stripe account is accessed. Use only a non-sensitive integer or plan.
The check command exits 1 for a mismatch. Exit 2 indicates invalid arguments.`;

function output(value){console.log(JSON.stringify(value,null,2))}
const args=process.argv.slice(2);
const [command='test',id='all',raw]=args;
try{
  if(command==='test' && args.length<=2){
    const result=id==='all'?runAll():runScenario(id);
    output(result);
    if(result.records.some(r=>r.status!==(r.fixture==='original'?'fail':'pass'))) process.exitCode=1;
  } else if(command==='list' && args.length===1){
    output(listScenarios());
  } else if(command==='check' && args.length===3){
    const value=/^-?(0|[1-9]\d*)$/.test(raw)?Number(raw):raw;
    const check=checkObservation(id,value);
    output(check);
    if(check.status==='fail')process.exitCode=1;
  } else if(command==='mcp' && args.length===1){
    const {startMcp}=await import('./mcp.mjs');
    await startMcp();
  } else if(['--help','-h','help'].includes(command)&&args.length===1){
    console.log(help);
  } else if(['--version','-v'].includes(command)&&args.length===1){
    console.log('0.1.0');
  } else throw new TypeError('Usage error. Run revenuecheck --help.');
}catch(err){
  console.error(err instanceof RangeError||err instanceof TypeError?err.message:'RevenueCheck failed.');
  process.exitCode=2;
}
