import {nest} from '../toolchain/nest.mjs';
import {compile} from '../toolchain/f32.mjs';
import fs from 'node:fs';
const read=f=>fs.readFileSync(f,'utf8');
const src={glow:read('toolchain/glow.gl'),math:read('rom/math.gl'),mirror:read('rom/mirror.gl')};
const compiler=new Int32Array(Uint8Array.from(fs.readFileSync('build/stage2.bin')).buffer);
const out=[];
for(const [kind,n] of [['math',2],['compiler',1],['math',3]]){
  const {cpu,counts,result}=nest(src,compiler,kind,n);
  console.time(kind+n);cpu.run(6000000000);console.timeEnd(kind+n);
  console.log(counts(),cpu.pc,cpu.reason,cpu.r[1]);out.push(result());
  if(kind==='math'&&n===2)console.log('preparing compiler inside interpreter');
}
fs.writeFileSync('results/nesting.json',JSON.stringify(out,null,2)+'\n');
