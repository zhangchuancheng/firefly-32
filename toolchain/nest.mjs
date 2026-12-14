import {Machine,compile,equal,MASK,IO} from './f32.mjs';
// Load only the outer interpreter and the leaf task. Intermediate interpreters
// are copied in guest software by mirror.gl, into disjoint, fixed memory windows.
const B=16384, C=3040, R=3000;
export function nest(source,compiler,kind='compiler',depth=1,rom=null,operand=10){
  if(![1,2,3].includes(depth)||(kind==='compiler'&&depth!==1))throw Error('嵌套参数超出实验范围');
  const interpreter=rom??compile(compiler,source.mirror).bin;
  if(!Number.isInteger(operand)||operand<1||operand>12)throw Error('请选择 1 到 12 的整数');
  const leaf=kind==='compiler'?compiler:compile(compiler,source.math.replace('factorial(10)','factorial('+operand+')')).bin;
  if(interpreter.length>=R||leaf.length>=B)throw Error('程序超出共享内存分区');
  const cpu=new Machine(interpreter),m=cpu.m,off=depth*B;
  m[C]=depth;m[C+1]=interpreter.length;
  m.set(leaf,off);
  if(kind==='compiler')m.set(new TextEncoder().encode(source.glow),off+65536);
  const counts=()=>[cpu.cycles,...Array.from({length:depth},(_,i)=>m[i*B+C+2]>>>0)];
  function result(){
    if(cpu.reason!=='halt')throw Error('外层没有正常停机');
    for(let k=0;k<depth;k++){
      const d=k*B;
      if(m[d+C+4]||!equal(m.subarray(d,d+interpreter.length),interpreter))throw Error('第 '+k+' 层解释器异常');
      if(cpu.r[1]!==m[d+R+1])throw Error('返回值逐层传递失败');
    }
    if(kind==='compiler'){
      if(m[(off+IO.error)&MASK]||m[(off+IO.size)&MASK]!==compiler.length||
        !equal(cpu.m.subarray(off+131072,off+131072+compiler.length),compiler))throw Error('内层编译器输出有差异');
    }else{
      let product=1;for(let i=1;i<=operand;i++)product*=i;
      if(cpu.r[1]!==product)throw Error('阶乘结果有误');
    }
    return {kind,depth,counts:counts(),words:interpreter.length,leafWords:leaf.length,answer:cpu.r[1]};
  }
  return {cpu,counts,result,leaf};
}
