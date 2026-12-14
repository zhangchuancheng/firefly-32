import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=p=>fs.readFileSync(p,'utf8');
const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const log=n=>read('results/'+n+'.log');
export function summarize(){
  const routes=JSON.parse(read('results/solutions.json'));
  const checkFiles=['rtl-seed','rtl-boot','net-seed','net-boot','net-first','rtl-game'];
  const totals={frames:0,cycles:0,stars:0,falls:0};
  assert.equal(routes.length,6);
  for(const [i,r] of routes.entries()){
    const key='net-stage'+(i+1);
    checkFiles.push(key);
    assert.equal(r.score,3);assert.equal(r.won,1);assert.equal(r.falls,0);
    assert.equal(r.frames,r.buttons.length);
    const line='stage '+(i+1)+' matched frames='+r.frames+' cycles='+r.cycles+' stars=3 won=1 falls=0';
    assert(log(key).includes(line)&&log('rtl-game').includes(line),key);
    assert(log(key).includes('RAM words compared='+r.frames*262144));
    totals.frames+=r.frames;totals.cycles+=r.cycles;totals.stars+=r.score;totals.falls+=r.falls;
  }
  totals.framebufferWords=totals.frames*57600;totals.memoryWords=totals.frames*262144;
  assert(log('rtl-game').includes('RAM words compared='+totals.memoryWords));
  for(const k of checkFiles)assert(log(k).includes('PASS '+(k.includes('stage')?'game':k.split('-')[1])+'  cycles='),k);
  for(const k of ['yosys','edge'])assert.match(log(k),/SAT proof finished - no model found: SUCCESS!/);
  const bad=log('negative');
  assert.match(bad,/SAT proof finished - model found: FAIL!/);
  const witness=(step,name)=>Number(bad.match(new RegExp('^\\s*'+step+'\\s+\\\\'+name+'\\s+(-?\\d+)','m'))[1]);
  const counterexample={from:witness(1,'before_pc'),instruction:witness(1,'ins'),opcode:witness(1,'op'),actual:witness(2,'before_pc'),expected:witness(2,'expected_pc')};
  assert.equal(counterexample.opcode,7);assert.equal(counterexample.expected^counterexample.actual,1);
  const artifacts=['rtl/f32.v','rtl/proof.v','rtl/verify.ys','rtl/step_spec.v','rtl/compare.cpp','toolchain/formal.mjs','toolchain/netlist.mjs','toolchain/f32.mjs','toolchain/seed.py','toolchain/trace.mjs','toolchain/glow.gl','toolchain/nest.mjs','rom/mirror.gl','rom/lighthouse.gl','rom/art.mjs','rom/levels.mjs','rom/assemble.mjs','rom/solve.mjs','build/nodes.bin','build/layout.json','build/seed.bin','build/stage2.bin','build/cart.bin','build/game.bin','results/solutions.json','results/nesting.json',...['yosys','edge','negative',...checkFiles].map(n=>'results/'+n+'.log')];
  return {totals,counterexample,checkFiles,sha256:Object.fromEntries(artifacts.map(f=>[f,digest(f)]))};
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/evidence.mjs')){
  const results=summarize();
  fs.writeFileSync('results/evidence.json',JSON.stringify(results,null,2)+'\n');
  console.log(results.totals,results.counterexample);
}
