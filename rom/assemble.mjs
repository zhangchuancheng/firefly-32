import fs from 'node:fs';
import {Machine,compile,IO} from '../toolchain/f32.mjs';
import {loadLevels} from './levels.mjs';
import {createHash} from 'node:crypto';
const read=f=>new Int32Array(Uint8Array.from(fs.readFileSync(f)).buffer);
const compiler=read('build/stage2.bin');
const game=compile(compiler,fs.readFileSync('rom/lighthouse.gl','utf8'));
const image=read('build/art.bin');loadLevels(image);
fs.writeFileSync('build/game.bin',game.bin);
fs.writeFileSync('build/cart.bin',image);
const c=new Machine().reset(game.bin,image);
const report={words:game.bin.length,cycles:game.cycles,frames:[]};
for(let j=0;j<6;j++){
  c.reset(game.bin,image);c.m[262100]=j;
  const start=performance.now();
  if(c.run(15000000)!=='frame')throw Error(c.reason+' at '+c.pc);
  const n=c.cycles;
  c.run(1000000);
  const frame=c.m.subarray(196608,254208);
  const hash=createHash('sha256').update(frame).digest('hex');
  report.frames.push({level:j,initial:n,idle:c.cycles-n,sha256:hash});
  fs.writeFileSync('build/frame'+j+'.bgr',frame);
  console.log(j,n,c.cycles-n,Math.round(performance.now()-start)+'ms',c.m[262107],hash.slice(0,9));
}
fs.writeFileSync('results/game.json',JSON.stringify(report,null,2));
console.log(report.words,'words',report.cycles,'cycles to compile');
