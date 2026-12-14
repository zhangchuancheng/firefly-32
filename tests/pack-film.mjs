import {build} from 'esbuild';
import fs from 'node:fs';
const app=fs.readFileSync('萤火32.html','utf8');
const data=app.match(/<script type="application\/json" id="data">[\s\S]*?<\/script>/)[0];
const js=await build({entryPoints:['tests/film.mjs'],bundle:true,write:false,platform:'browser',target:'es2022',charset:'utf8',format:'esm'});
fs.writeFileSync('build/film.html','<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#131129}</style><canvas width="1920" height="1080"></canvas>'+data+'<script type="module">'+js.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>');
