import {build} from 'esbuild';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {summarize} from './toolchain/evidence.mjs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p)),base=p=>fs.readFileSync(p).toString('base64');
const compile=await build({entryPoints:['ui/main.mjs'],bundle:true,format:'esm',platform:'browser',minify:true,write:false,target:'es2022',charset:'utf8'});
const paper=read('ui/index.html').replace('/*STYLE*/',()=>read('ui/style.css')+'\n'+read('ui/studio.css'));
const src={glow:read('toolchain/glow.gl')};
for(const f of ['lighthouse','nebula','fractal','math','hello','mirror'])src[f]=read('rom/'+f+'.gl');
const evidence=summarize();
assert.deepEqual(evidence,json('results/evidence.json'),'The source, ROM or hardware results changed. Verify before building.');
const logs=evidence.checkFiles;
const proof={totals:evidence.totals,witness:evidence.counterexample,records:logs.map(f=>f+'\n'+read('results/'+f+'.log').trim()).join('\n\n'),
  boot:json('results/bootstrap.json'),net:json('results/netlist.json'),game:json('results/game.json')};
if(proof.boot.source!==createHash('sha256').update(src.glow).digest('hex'))throw Error('Rebuild compiler and evidence');
const data={src,proof,routes:json('results/solutions.json'),layout:json('build/layout.json'),
  nodes:base('build/nodes.bin'),seed:base('build/seed.bin'),art:base('build/cart.bin')};
const tag='<script type="application/json" id="data">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>'+
  '<script type="module">'+compile.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>';
const output=paper.replace('<!--PROGRAM-->',()=>tag);
fs.writeFileSync('萤火32.html',output);
console.log('萤火32.html',Buffer.byteLength(output),'bytes');
