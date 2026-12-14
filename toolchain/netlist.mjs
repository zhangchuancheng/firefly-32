// Change only wire numbering and evaluation order. Q values come from the last edge.
// A NOT cell is encoded as (1 XOR A); an AND cell as (A AND B).
import fs from 'node:fs';
import assert from 'node:assert/strict';
const mod=JSON.parse(fs.readFileSync('build/gates.json','utf8')).modules.firefly;
const nodes=new Map(),flops=[],ports={},words=[],index=new Map([['0',0],['1',1]]);
const count={and:0,not:0,dff:0};
function allocate(k){if(index.has(k))throw Error('duplicate '+k);index.set(k,index.size)}
for(const {direction,bits} of Object.values(mod.ports))if(direction==='input')bits.forEach(allocate);
for(const cell of Object.values(mod.cells)){
  const c=cell.connections;
  if(cell.type==='$scopeinfo')continue;
  if(cell.type==='$_DFF_P_'){
    assert.deepEqual(c.C,mod.ports.clk.bits);
    allocate(c.Q[0]);flops.push([c.Q[0],c.D[0]]);count.dff++;
  }else{
    assert.ok(['$_NOT_','$_AND_'].includes(cell.type));
    nodes.set(c.Y[0],[c.A[0],c.B?.[0]]);count[c.B?'and':'not']++;
  }
}
const start=index.size;
function visit(k){
  if(!index.has(k)){
    const [a,b]=nodes.get(k);
    const l=visit(a),r=b===undefined?65535:visit(b);
    allocate(k);words.push(l,r);
  }
  return index.get(k);
}
for(const id of nodes.keys())visit(id);
for(const [k,v] of Object.entries(mod.ports))ports[k]=v.bits.map(visit);
const regs=Array.from({length:15},(_,i)=>mod.netnames['bank['+(i+1)+'].word'].bits.map(visit));
const ff=flops.flatMap(pair=>pair.map(visit));
assert.equal(nodes.size,words.length/2);
assert.ok(index.size<65535);
assert.ok([...ports.pc,...regs.flat()].every(id=>id<start));
const desc={count,ports,regs,ff,start,size:index.size};
fs.writeFileSync('build/layout.json',JSON.stringify(desc));
fs.writeFileSync('build/nodes.bin',Buffer.from(Uint16Array.from(words).buffer));
fs.writeFileSync('results/netlist.json',JSON.stringify({count,start,size:index.size,ports:Object.fromEntries(Object.entries(ports).map(([k,v])=>[k,v.length]))},null,2));
const decl=(n,v)=>'static constexpr unsigned '+n+'[] = {'+v.join(',')+'};\n';
fs.writeFileSync('build/gates.h',Object.entries(ports).map(([n,v])=>decl('bit_'+n,v)).join('')+decl('ff',ff)+'constexpr unsigned startwire='+start+',wirecount='+index.size+';\n');
console.log(count,index.size,'signals');
