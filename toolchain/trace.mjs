// A complete commit trace from the fast JS ISA simulator. Each 16-byte record
// includes fetch address, instruction, destination tag and architectural write value.
import fs from 'node:fs';
import { Machine, MASK, IO } from './f32.mjs';
export function trace(tag,bin,extra='',frames=0,keys=[],max=12000000){
  const cpu=new Machine(bin),r=cpu.r,m=cpu.m;
  if(extra)cpu.source(extra);
  const buf=new Uint32Array(16384);let index=0,st=0,wb=0,peak=40960;
  const h=fs.openSync('build/'+tag+'.trace','w');
  function flush(){if(index)fs.writeSync(h,buf.subarray(0,index));index=0}
  fs.writeFileSync('build/'+tag+'.start',m);
  if(keys.length)fs.writeFileSync('build/'+tag+'.keys',Int32Array.from(keys));
  while(!cpu.halted&&cpu.cycles<max){
    if(keys.length)m[IO.keys]=keys[cpu.frames]||0;
    const pc=cpu.pc,w=m[pc],op=w>>>24,d=w>>>20&15;
    const addr=(r[w>>16&15]+(w<<16>>16))&MASK;
    cpu.run(1);
    let kind=0,value=0;
    if(op===6){kind=0x100000|addr;value=m[addr];st++}
    if(d!==0&&((op>=1&&op<=5)||op===9||(op>=16&&op<=30))){kind=d;value=r[d];wb++}
    if(cpu.halted)kind=cpu.fault?0x300000:0x200000;
    buf[index++]=pc;buf[index++]=w;buf[index++]=kind;buf[index++]=value;
    if(index===buf.length)flush();
    if(r[13]>peak)peak=r[13];
    if(frames&&cpu.frames===frames)break;
  }
  flush();fs.closeSync(h);
  if(cpu.cycles===max)throw Error('trace too long');
  fs.writeFileSync('build/'+tag+'.end',m);
  console.log(tag,cpu.cycles,'cycles',wb,'register writes',st,'stores, stack peak',peak);
  return cpu;
}
if(process.argv[1].replaceAll('\\','/').endsWith('/trace.mjs')){
  const src=fs.readFileSync('toolchain/glow.gl','utf8');
  const load=f=>new Int32Array(Uint8Array.from(fs.readFileSync('build/'+f+'.bin')).buffer);
  trace('boot',load('stage1'),src).product();
  trace('seed',load('seed'),src).product();
  if(fs.existsSync('build/cart.bin')){
    const rom=load('cart');rom.set(load('game'));
    trace('first',rom,'',1);
  }
}
