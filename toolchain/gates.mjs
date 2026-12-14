// Exact AND/NOT evaluation of the synthesized netlist, used for the inspector.
// Drive register outputs with the ISA snapshot only on entry. The D inputs after
// evaluation are the next state; the inspector checks all 498 at each step.
import {MASK} from './f32.mjs';
export class Board {
  constructor(layout,wirePairs){
    this.desc=layout;this.p=layout.ports;this.nodes=wirePairs;
    this.bits=new Uint8Array(layout.size);
    this.bits[1]=1;this.future=new Uint8Array(layout.start);
    this.last=new Uint8Array(layout.size);
    this.depth=new Uint16Array(layout.size);
    this.drivers=new Int32Array(layout.start).fill(-1);
    const ff=layout.ff;for(let i=0;i<ff.length;i+=2)this.drivers[ff[i]]=ff[i+1];
    for(let i=layout.start,j=0;i<layout.size;i++,j+=2){
      const u=wirePairs[j],v=wirePairs[j+1];
      if(u>=i||(v!==65535&&v>=i))throw Error('信号顺序异常');
      this.depth[i]=1+Math.max(this.depth[u],v===65535?0:this.depth[v]);
    }
  }
  pins(ids,value){
    for(let i=0;i<ids.length;i++)this.bits[ids[i]]=value>>>i&1;
  }
  read(ids,bits=this.bits){
    let n=0;for(let i=0;i<ids.length;i++)n|=bits[ids[i]]<<i;
    return n;
  }
  settle(flip=-1){
    const {bits:s,nodes:n}=this;
    for(let j=0,i=this.desc.start;j<n.length;j+=2,i++){
      s[i]=n[j+1]===65535?s[n[j]]^1:s[n[j]]&s[n[j+1]];
      if(i===flip)s[i]^=1;
    }
  }
  inspect(cpu,flip=-1){
    const {desc:v,p}=this;
    this.last.set(this.bits);
    this.pins(p.pc,cpu.pc);this.pins(p.ins,cpu.m[cpu.pc]);
    for(let i=0;i<15;i++)this.pins(v.regs[i],cpu.r[i+1]);
    this.pins(p.data,0);this.settle(flip);
    this.addr=this.read(p.addr);
    this.pins(p.data,cpu.m[this.addr]);this.settle(flip);
    const pairs=v.ff;
    for(let i=0;i<pairs.length;i+=2)this.future[pairs[i]]=this.bits[pairs[i+1]];
    this.pc=this.read(p.pc,this.future);
    this.storing=this.read(p.wr);this.value=this.read(p.store);
    this.halt=!!this.read(p.halt);this.illegal=!!this.read(p.illegal);
    this.write=this.read(p.writeback);this.reg=this.read(p.dest);this.result=this.read(p.result);
    let ones=0,delta=0;
    for(let i=v.start;i<this.bits.length;i++){ones+=this.bits[i];delta+=this.bits[i]^this.last[i];}
    this.ones=ones;this.delta=delta;
    return this;
  }
  check(cpu){
    if(this.pc!==cpu.pc||this.halt!==cpu.halted||this.illegal!==!!cpu.fault)throw Error('程序计数器或停机信号不一致');
    if(this.storing&&cpu.m[this.addr]!==this.value)throw Error('内存写入不一致');
    for(let i=0;i<15;i++){
      if(this.read(this.desc.regs[i],this.future)!==cpu.r[i+1])throw Error('寄存器不一致 r'+(i+1));
    }
    return true;
  }
  gate(id){
    if(id<this.desc.start)return '输入线';
    const j=(id-this.desc.start)*2;
    const a=this.nodes[j],b=this.nodes[j+1],s=this.bits;
    return (b===65535?'非门   NOT '+s[a]:'与门   '+s[a]+' AND '+s[b])+' = '+s[id];
  }
}
export class Timeline{
  constructor(cpu,board){this.cpu=cpu;this.board=board;this.stack=[];this.checked=0;this.inspect()}
  inspect(){this.board.inspect(this.cpu)}
  step(){
    const b=this.board,c=this.cpu;
    if(c.halted)return;
    const snapshot={r:c.r.slice(),pc:c.pc,frames:c.frames,cycles:c.cycles,addr:b.storing?b.addr:-1,value:c.m[b.addr],text:c.text,tones:c.tones.slice(),reason:c.reason};
    this.stack.push(snapshot);
    if(this.stack.length>2048)this.stack.shift();
    c.run(1);b.check(c);this.checked++;this.inspect();
  }
  undo(){
    const s=this.stack.pop();if(!s)return false;
    const c=this.cpu;
    if(s.addr>=0)c.m[s.addr]=s.value;
    c.r.set(s.r);c.pc=s.pc;c.frames=s.frames;c.cycles=s.cycles;c.halted=false;c.fault=0;
    c.reason=s.reason;c.text=s.text;c.tones=s.tones;this.inspect();return true;
  }
}
