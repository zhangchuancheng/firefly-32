import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Machine,compile,IO,MASK} from '../toolchain/f32.mjs';
import {Board,Timeline} from '../toolchain/gates.mjs';
import {evolve} from '../toolchain/evolve.mjs';
import {nest} from '../toolchain/nest.mjs';
const read=p=>fs.readFileSync(p,'utf8');
const load=(name,T=Int32Array)=>new T(Uint8Array.from(fs.readFileSync('build/'+name+'.bin')).buffer);
const src={glow:read('toolchain/glow.gl'),math:read('rom/math.gl'),mirror:read('rom/mirror.gl')};
const compiler=load('stage2');
const board=()=>new Board(JSON.parse(read('build/layout.json')),load('nodes',Uint16Array));
function generator(n){
  return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return n>>>0};
}
test('seed to native fixed point, identical to the published executable digest',()=>{
  const a=compile(load('seed'),src.glow),b=compile(a.bin,src.glow);
  assert.deepEqual(b.bin,a.bin);assert.deepEqual(compiler,b.bin);
  assert.equal(createHash('sha256').update(b.bin).digest('hex'),'bf3c34ef5ec06c40c31ee49509d9f2092260e985e692eb58b93b2dcb0281f9b6');
  assert.equal(b.bin.byteLength,12672);
});
test('12,288 unrelated chip states including every opcode, bad instructions, rd=0 and PC wrap',()=>{
  const b=board(),c=new Machine(),rand=generator(344463);
  for(let i=0;i<12288;i++){
    const op=i<1024?i%256:i%31;
    const w=(op<<24)|(rand()&0xffffff),d=w>>>20&15;
    c.halted=false;c.fault=0;c.pc=i%3===0?MASK:rand()&MASK;
    for(let k=1;k<=15;k++)c.r[k]=rand();
    if(d&&(i%4===0))c.r[d]=0;
    const addr=(c.r[w>>>16&15]+(w<<16>>16))&MASK;
    c.m[addr]=rand();c.m[c.pc]=w;
    b.inspect(c);
    assert.equal(b.storing,+(op===6));
    if(b.storing){assert.equal(addr,b.addr);assert.equal(c.r[d],b.value)}
    c.run(1);b.check(c);
    assert.equal(c.r[0],0);
    if(b.write)assert.equal(c.r[b.reg],b.result);
  }
});
test('time travel restores stack, PC, memory mapped I/O and sound, then replays',()=>{
  const source="fn main(){ram[262130]=69;ram[262131]='A';ram[262128]=1;ret f(6);} fn f(a){if(a<2){ret 1;} ret a*f(a-1);}";
  const cpu=new Machine(compile(compiler,source).bin),initial=cpu.m.slice(),tl=new Timeline(cpu,board());
  for(let n=0;n<2;n++){
    while(!cpu.halted&&cpu.cycles<500)tl.step();
    assert.equal(cpu.r[1],720);assert.equal(cpu.text,'A');assert.equal(cpu.frames,1);assert.deepEqual(cpu.tones,[69]);
    while(tl.undo()){}
    assert.equal(cpu.cycles,0);assert.deepEqual(cpu.r,new Int32Array(16));assert.equal(cpu.pc,0);
    assert.deepEqual(cpu.m,initial);assert.equal(cpu.text,'');assert.deepEqual(cpu.tones,[]);
  }
});
test('one bit upset on the PC input changes the next fetch without affecting the live machine',()=>{
  const dut=board(),shadow=board(),c=new Machine(compiler);
  dut.inspect(c);const gate=dut.drivers[dut.p.pc[0]];
  shadow.inspect(c,gate);
  assert.equal(dut.pc,1);assert.equal(shadow.pc,0);
  assert.equal(c.pc,0);c.run(1);dut.check(c);
  assert.throws(()=>shadow.check(c));assert.equal(c.pc,1);
});
test('1,024 generated expression trees vs an independent signed BigInt oracle',()=>{
  const rand=generator(0xc001d00d),cast=n=>BigInt.asIntN(32,n);
  const ops={
    '+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'>>':(a,b)=>a>>(b&31n),'<<':(a,b)=>a<<(b&31n),
    '>>>':(a,b)=>BigInt.asUintN(32,a)>>(b&31n),'&':(a,b)=>a&b,'|':(a,b)=>a|b,'^':(a,b)=>a^b,
    '<':(a,b)=>a<b,'>':(a,b)=>a>b,'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b
  };
  function expr(depth){
    if(!depth||rand()%5===0){
      const x=rand()%3?rand():[0,31,32,32767,32768,524287,524288,2147483647,2147483648,4294967295][rand()%10];
      return [String(x),cast(BigInt(x))];
    }
    const [u,a]=expr(depth-1),[v,b]=expr(depth-1),op=Object.keys(ops)[rand()%15];
    return ['('+u+' '+op+' '+v+')',cast(BigInt(ops[op](a,b)))];
  }
  for(let i=0;i<16;i++){
    const batch=Array.from({length:64},()=>expr(4));
    const source='fn main(){\n'+batch.map(([e],k)=>'ram['+(53000+k)+']='+e+';').join('\n')+'\nret 0;}';
    const c=new Machine(compile(compiler,source).bin);
    assert.equal(c.run(50000),'halt');
    batch.forEach(([e,value],k)=>assert.equal(c.m[53000+k],Number(value),e));
  }
});
test('error diagnostics, arity, precedence, shadowing and ASCII literal limits',()=>{
  for(const [program,id] of [
    ['fn main(){ret f(1);} fn f(){ret 2;}',7],['fn a(){ret 0;}',11],
    ["fn main(){ret 'abcde';}",1],['fn main(){ret ghost();}',8],['fn main(){ret what;}',5],
    ['fn main(){var x=1;var x=2;ret x;}',6],['fn main(){ret '+'('.repeat(145)+'1'+')'.repeat(145)+';}',13]
  ])assert.throws(()=>compile(compiler,program),e=>e.id===id&&e.line===1);
  const c=new Machine(compile(compiler,'var a; fn sub(a){ret a*2+1<<3;} fn main(){a=4; ret sub(7)+a;}').bin);
  c.run(500);assert.equal(c.r[1],124);
});
test('compiler evolves, accepts its own new syntax and evaluates operands just once',()=>{
  const r=evolve(compiler,src.glow);
  assert.deepEqual(r.rejects.map(x=>x.line),[1,92]);
  const c=new Machine(compile(r.again.bin,'var calls; fn value(){calls=calls+1;ret 5;} fn main(){ret #value()+calls+#(-4)+##2;}').bin);
  c.run(2000);assert.equal(c.r[1],58);
});
test('no child interpreter provided, the outer program must create it and return 12!',()=>{
  const nested=nest(src,compiler,'math',2,null,12);
  assert.equal(nested.cpu.m[16384],0);
  nested.cpu.run(10000000);
  assert.equal(nested.result().answer,479001600);
  assert.notEqual(nested.cpu.m[16384],0);
});
test('recompile original cartridge and replay all 6 tapes, all 18 stars, no falls',()=>{
  const code=compile(compiler,read('rom/lighthouse.gl')).bin,art=load('cart'),c=new Machine();
  const routes=JSON.parse(read('results/solutions.json'));
  assert.deepEqual(code,load('game'));assert.equal(routes.length,6);
  let total=0,frames=0;
  for(const [i,t] of routes.entries()){
    c.reset(code,art);c.m[262100]=i;
    for(const key of t.buttons){c.m[IO.keys]=key;assert.equal(c.run(9000000),'frame')}
    assert.equal(c.m[262105],1);assert.equal(c.m[262102],3);assert.equal(c.m[262106],0);
    total+=c.cycles;frames+=c.frames;
  }
  assert.equal(total,117863446);assert.equal(frames,1260);
});
