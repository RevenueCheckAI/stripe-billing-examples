import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {execFileSync,spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const read = name => JSON.parse(readFileSync(new URL(name,import.meta.url),"utf8"));
const replay = fileURLToPath(new URL("replay.mjs",import.meta.url));
const run = (...args) => JSON.parse(execFileSync(process.execPath,[replay,...args],{encoding:"utf8"}));
const display = (v,unit) => unit==="USD cents" ? "$"+(v/100).toFixed(2) : unit==="plan" ? v : v+" "+unit;
const scenarios = ["credits","access","decline","proration","cancel"];
const all = run();
test("The public schema and standalone examples list the same five scenarios",()=>{
  const spec=read("openapi.json");
  assert.deepEqual(Object.keys(spec.paths),["/api/demo"]);
  assert.deepEqual(Object.keys(spec.paths["/api/demo"]),["get"]);
  const param = spec.paths["/api/demo"].get.parameters.find(p=>p.name==="scenario");
  assert.deepEqual(param.schema.enum,scenarios);
  assert.equal(all.simulation,true);
  assert.equal(all.records.length,10);
});
for(const name of scenarios){
  const pair = run(name);
  for(const which of ["original","corrected"]){
    test(name+" / "+which,()=>{
      assert.equal(pair.simulation,true);
      assert.equal(pair.records.length,2);
      assert.deepEqual(pair.records,all.records.filter(r=>r.scenario===name));
      const row=pair.records.find(r=>r.fixture===which);
      const saved=read("fixtures/"+name+"-"+which+".json");
      assert.equal(saved.simulation,true);
      assert.equal(saved.scenario,name);
      assert.equal(saved.fixture,which);
      assert.equal(row.status,which==="original"?"fail":"pass");
      assert.equal(saved.status,row.status);
      for(const field of ["expected","observed"])assert.equal(saved[field],display(row[field],row.unit));
      assert.equal(saved.expected===saved.observed,which==="corrected");
    });
  }
}
test("Reject unknown scenarios and extra arguments",()=>{
  for (const args of [["unlisted"],["access","extra"]]){
    const result=spawnSync(process.execPath,[replay,...args],{encoding:"utf8"});
    assert.equal(result.status,2);
    assert.match(result.stderr,/Usage/);
    assert.equal(result.stdout,"");
  }
});
