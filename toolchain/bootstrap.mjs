import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Machine,compile,equal,IO} from './f32.mjs';
const src=fs.readFileSync('toolchain/glow.gl','utf8');
const seed=new Int32Array(Uint8Array.from(fs.readFileSync('build/seed.bin')).buffer);
const hash=x=>createHash('sha256').update(x).digest('hex');
const report={source:hash(src),stages:[]};
let bin=seed;
for(let i=0;i<4;i++){
  const cpu=new Machine(bin).source(src);
  const begin=performance.now();cpu.run(80000000);
  console.log('stage',i,'→',i+1,cpu.reason,cpu.cycles,'steps',Math.round(performance.now()-begin),'ms',cpu.m[IO.size],'words');
  if(cpu.m[IO.error]){
    const p=cpu.m[IO.offset];console.log(cpu.m[IO.error],'offset',p,src.slice(p-125,p+30));
  }
  const next=cpu.product().bin;
  report.stages.push({stage:i,words:bin.length,sha256:hash(bin),cycles:cpu.cycles,outputWords:next.length,outputSha256:hash(next),identical:equal(bin,next)});
  if(i>0)assert.ok(equal(bin,next),'self-build has not stabilized');
  fs.writeFileSync('build/stage'+(i+1)+'.bin',next);
  bin=next;
}
const probe=compile(bin,'fn main(){ ret f(10); } fn f(n){ if(n<2){ret 1;} ret n*f(n-1); }');
const cpu=new Machine(probe.bin);cpu.run(1e5);assert.equal(cpu.r[1],3628800);
console.log('bootstrap',hash(bin),'factorial',cpu.r[1]);
fs.writeFileSync('results/bootstrap.json',JSON.stringify(report,null,2));
