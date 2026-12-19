import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runAll, listScenarios, runScenario, checkObservation } from './engine.mjs';
const cli=fileURLToPath(new URL('cli.mjs',import.meta.url));
const call=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});
test('20 policies produce exactly 20 illustrative failures and 20 corrections',()=>{
  const profiles=listScenarios();
  assert.equal(new Set(profiles.map(s=>s.scenario)).size,20);
  const all=runAll();
  assert.equal(all.records.length,40);
  assert.deepEqual(JSON.parse(call('list').stdout),profiles);
  assert.deepEqual(JSON.parse(call('test').stdout),all);
  assert.deepEqual(JSON.parse(call().stdout),all);
  for(const item of profiles){
    const {scenario,rule,steps,fix,expected}=item;
    assert.ok(steps.length>1 && rule && fix);
    const result=runScenario(scenario);
    assert.equal(result.simulation,true);
    const [bad,good]=result.records;
    assert.equal(bad.status,'fail'); assert.equal(good.status,'pass');
    assert.notEqual(bad.observed,expected);assert.equal(good.observed,expected);
    assert.equal(checkObservation(scenario,good.observed).status,'pass');
    assert.equal(checkObservation(scenario,bad.observed).status,'fail');
  }
});
test('five HTTP fixture pairs remain consistent with the expanded CLI',()=>{
  const legacy=fileURLToPath(new URL('replay.mjs',import.meta.url));
  const all=runAll();
  const five=JSON.parse(spawnSync(process.execPath,[legacy],{encoding:'utf8'}).stdout);
  assert.equal(five.records.length,10);
  for(const [i,row] of five.records.entries()){
    const {steps,suggested_change,...actual}=all.records[i];
    assert.deepEqual(actual,row);
  }
});
test('a check accepts a typed local value and distinguishes mismatch from usage',()=>{
  for(const [id,observed,exit] of [['credits','100',0],['credits','200',1],['access','Pro',0],['access','Free',1],['concurrent-grants','1',0],['concurrent-grants','5',1],['checkout-pending','0',0]]){
    const res=call('check',id,observed);
    assert.equal(res.status,exit);
    assert.equal(JSON.parse(res.stdout).status,exit?'fail':'pass');
  }
});
test('unknown or malformed arguments decline without echoing values',()=>{
  for(const args of [['check','access','secret'],['check','credits','NaN'],['check','credits','100.2'],['check','credits','100','more'],['test','__proto__'],['test','constructor'],['mcp','unexpected'],['check'],['invalid']]){
    const res=call(...args);
    assert.equal(res.status,2);
    assert.equal(res.stdout,'');
    assert.doesNotMatch(res.stderr,/secret/);
  }
});
