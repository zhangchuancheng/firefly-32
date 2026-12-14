// Extend the language using only constructs that the predecessor understands.
// Once the transition compiler exists the new source can use its own # syntax.
import {compile,Machine,equal} from './f32.mjs';
export function upgrade(src){
  const basic='fn atom() {';
  const line="  if (tok == '#') { scan(); expr(10); instruction(30,1,1,1<<12); ret 0; }";
  const interim=src.replace(basic,basic+'\n'+line);
  // Use #2 for 4 in the lexer: four characters at most per packed literal.
  const next=interim.replace('(k == 4)','(k == #2)');
  if(src===interim||next===interim)throw Error('缺少升级位置');
  return {line,interim,next};
}
export const demo='fn main() { ret #12 + #5; }';
export function rejection(compiler,program){
  try{compile(compiler,program)}catch(e){if(e.id)return {id:e.id,line:e.line};throw e}
  throw Error('旧版本意外接受了新语法');
}
export function evolve(compiler,src){
  const {interim,next}=upgrade(src);
  const rejects=[rejection(compiler,demo),rejection(compiler,next)];
  const bridge=compile(compiler,interim);
  const evolved=compile(bridge.bin,next);
  const again=compile(evolved.bin,next);
  const app=compile(again.bin,demo);
  const cpu=new Machine(app.bin);cpu.run(5000);
  if(!equal(evolved.bin,again.bin)||cpu.reason!=='halt'||cpu.r[1]!==169)throw Error('升级验收失败');
  return {bridge,evolved,again,app,rejects,value:cpu.r[1],next};
}
