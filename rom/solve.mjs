// Independent route planner. It only sees the level descriptions. Its output is
// a tape of button masks that the unmodified Glow cartridge must actually play.
import {levels} from './levels.mjs';
import {Machine,IO} from '../toolchain/f32.mjs';
import fs from 'node:fs';
const clip=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function plan(level,goal,powered,required,prior=0){
  const {ground,start,stars}=level;
  const surfaces=ground.filter(g=>!g[3]||powered);
  const [tx,ty]=goal;
  // A* over landing states. Jump edges have a choice of direction and hold duration.
  const seen=new Map(),queue=[];
  function edge(node,dir,n,jump){
    let {x,y,mask}=node,v=jump?-54:0,prev=y;
    const seq=[];
    for(let j=0;j<42;j++){
      const d=j<n?dir:0;
      x=clip(x+d*20,64,2496);
      v=Math.min(v+4,61);prev=y;y+=v;
      let ground=false;
      if(v>=0)for(const [u,h,w] of surfaces){
        if(x>=(u-3)*8&&x<=(u+16*w+3)*8&&prev<=h*8&&y>=h*8){y=h*8;ground=true;}
      }
      seq.push((d<0?1:d>0?2:0)|(jump&&j===0?4:0));
      if(y>1630)return;
      for(let i=0;i<3;i++){
        const [a,b]=stars[i];if(Math.abs((x>>3)-a)<13&&Math.abs((y>>3)-11-b)<16)mask|=1<<i;
      }
      if(ground){
        const cost=node.cost+seq.length+(jump?1:0);
        const key=(mask<<23)|(y<<12)|x;
        if((seen.get(key)??1e8)<=cost)return;
        seen.set(key,cost);
        queue.push({x,y,mask,cost,key,parent:node,seq,score:cost+Math.abs(x/8-tx)/2.5+Math.abs(y/8-ty)/6});
        return;
      }
    }
  }
  queue.push({x:start[0]*8,y:start[1]*8,mask:prior,seq:[],cost:0,score:0});
  let expanded=0;
  while(queue.length){
    let best=0;
    for(let i=1;i<queue.length;i++)if(queue[i].score<queue[best].score)best=i;
    const node=queue[best];queue[best]=queue.at(-1);queue.pop();
    if(seen.has(node.key)&&seen.get(node.key)<node.cost)continue;
    if(Math.abs(node.x/8-tx)<6&&node.y===ty*8&&(node.mask&required)===required){
      const moves=[];
      for(let q=node;q;q=q.parent)moves.unshift(...q.seq);
      return {moves,got:node.mask,expanded};
    }
    expanded++;
    for(const d of [1,-1]){
      edge(node,d,1,false);
      for(let i=1;i<=32;i++)edge(node,d,i,true);
    }
  }
  throw Error('no path '+level.name+' '+goal+' need '+required);
}
const read=f=>new Int32Array(Uint8Array.from(fs.readFileSync(f)).buffer);
const code=read('build/game.bin'),image=read('build/cart.bin');
const c=new Machine(),solutions=[];
function hash(data){
  let h=2166136261;
  for(let j=0;j<data.length;j++)h=Math.imul(h^data[j],16777619);
  return h>>>0;
}
for(const [idx,level] of levels.entries()){
  const buttons=[0,0,0,0];let collected=0,delay=0,expanded=0;
  const waits=n=>buttons.push(...Array(n).fill(0));
  for(const [i,pad] of level.pads.entries()){
    const route=plan(level,pad,false,0,collected);
    expanded+=route.expanded;collected=route.got;
    buttons.push(...route.moves);waits(8);buttons.push(8);waits(4);
    delay=Math.max(delay,route.moves.length+8);
  }
  if(delay)waits(delay+3);
  const end=plan(level,level.end,true,7,collected);expanded+=end.expanded;
  buttons.push(...end.moves);waits(8);
  c.reset(code,image);c.m[262100]=idx;
  const keylog=[],checks=[],diffs=[];
  // Lossless reference for every submitted frame. Changes are relative to the
  // previous snapshot, starting with zeroes. No reference is used as DUT input.
  const prev=new Int32Array(c.m.length);
  for(const key of buttons){
    c.m[IO.keys]=key;keylog.push(key);
    if(c.run(12000000)!=='frame')throw Error('CPU '+c.reason);
    const screen=c.m.subarray(196608,254208);
    checks.push(c.cycles,hash(screen),c.m[262107],c.m[262102],c.m[262105]);
    for(let a=0;a<c.m.length;a++){
      if(c.m[a]!==prev[a]){diffs.push(a,c.m[a]);prev[a]=c.m[a]}
    }
    diffs.push(-1);
    if(c.m[262105]===1)break;
  }
  const state={stage:idx+1,expanded,cycles:c.cycles,frames:c.frames,score:c.m[262102],won:c.m[262105],falls:c.m[262106],ghosts:c.m[262104]};
  console.log(state);
  if(state.score!==3||!state.won||state.falls)throw Error('route verification failed; feet '+(c.m[262107]&1023)+','+(c.m[262107]>>10&1023)+' switches '+c.m[262103]);
  fs.writeFileSync('build/route'+idx+'.bin',Uint32Array.from(keylog));
  fs.writeFileSync('build/check'+idx+'.bin',Uint32Array.from(checks));
  fs.writeFileSync('build/snapshot'+idx+'.bin',Int32Array.from(diffs));
  solutions.push({...state,buttons:keylog});
}
fs.writeFileSync('results/solutions.json',JSON.stringify(solutions));
