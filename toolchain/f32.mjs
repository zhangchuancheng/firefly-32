// Firefly-32 ISA simulator. All memory and PCs are addressed in 32-bit words.
export const MASK=262143, IO={frame:262128,keys:262129,tone:262130,text:262131,offset:262140,line:262141,error:262142,size:262143};
export const OPS=['STOP','LI','LUI','ADDI','ORI','LD','ST','JZ','JNZ','JAL','JR',...Array(5).fill('???'),'ADD','SUB','AND','OR','XOR','SHL','SHR','SAR','EQ','NE','LT','LE','GT','GE','MUL'];
const names='z a b c d e f g h i j k t sp fp lr'.split(' ');
export function hex(x,n=8){return (x>>>0).toString(16).toUpperCase().padStart(n,'0')}
export function dis(w){
  const o=w>>>24,d=names[(w>>>20)&15],a=names[w>>16&15],b=names[w>>12&15],imm=w<<16>>16;
  const arg=o===0?'':o===1?d+', '+(w<<12>>12):o===2?d+', '+(w&65535):o===3||o===4?d+', '+a+', '+(o===3?imm:w&65535):o===5||o===6?d+', ['+a+(imm>=0?'+':'')+imm+']':o<10?d+', $'+hex(w&MASK,5):o===10?d:d+', '+a+', '+b;
  return (OPS[o]||'???')+' '+arg;
}
export class Machine {
  constructor(code=[]){this.m=new Int32Array(MASK+1);this.r=new Int32Array(16);this.reset(code)}
  reset(code=[],image){
    this.m.fill(0);if(image)this.m.set(image);this.m.set(code);
    this.r.fill(0);this.pc=this.cycles=this.frames=0;this.halted=false;this.fault=0;
    this.text='';this.tones=[];this.reason='';return this;
  }
  run(limit,stopAt=-1){
    if(this.halted)return this.reason;
    const m=this.m,r=this.r;
    let pc=this.pc,n=0,why='budget';
    while(n<limit){
      if(pc===stopAt){why='break';break}
      const w=m[pc],op=w>>>24,d=(w>>20)&15,a=r[(w>>16)&15],b=r[(w>>12)&15],imm=w<<16>>16;
      const next=(pc+1)&MASK;
      n++;
      switch(op){
        case 0:this.halted=true;why='halt';break;
        case 1:r[d]=w<<12>>12;break;
        case 2:r[d]=w<<16;break;
        case 3:r[d]=a+imm;break;
        case 4:r[d]=a|(w&65535);break;
        case 5:r[d]=m[(a+imm)&MASK];break;
        case 6:{
          const addr=(a+imm)&MASK;m[addr]=r[d];
          if(addr>=262128){
            if(addr===IO.frame){why='frame';this.frames++}
            if(addr===IO.text&&this.text.length<16384)this.text+=String.fromCharCode(r[d]&65535);
            if(addr===IO.tone&&this.tones.length<48)this.tones.push(r[d]);
          }
          break;
        }
        case 7:if(r[d]===0){pc=w&MASK;continue}break;
        case 8:if(r[d]!==0){pc=w&MASK;continue}break;
        case 9:r[d]=next;pc=w&MASK;r[0]=0;continue;
        case 10:pc=r[d]&MASK;continue;
        case 16:r[d]=a+b;break;case 17:r[d]=a-b;break;
        case 18:r[d]=a&b;break;case 19:r[d]=a|b;break;case 20:r[d]=a^b;break;
        case 21:r[d]=a<<b;break;case 22:r[d]=a>>>b;break;case 23:r[d]=a>>b;break;
        case 24:r[d]=+(a===b);break;case 25:r[d]=+(a!==b);break;
        case 26:r[d]=+(a<b);break;case 27:r[d]=+(a<=b);break;
        case 28:r[d]=+(a>b);break;case 29:r[d]=+(a>=b);break;
        case 30:r[d]=Math.imul(a,b);break;
        default:this.halted=true;this.fault=op;why='illegal';
      }
      r[0]=0;
      if(this.halted)break;
      pc=next;
      if(why==='frame')break;
    }
    this.pc=pc;this.cycles+=n;this.reason=why;return why;
  }
  source(src){
    const bytes=new TextEncoder().encode(src);
    if(bytes.length>65534||bytes.includes(0))throw Error('源文件长度需在 65,534 字节以内，且不得包含空字符');
    this.m.set(bytes,65536);this.m[65536+bytes.length]=0;return this;
  }
  product(){
    const n=this.m[IO.size],code=this.m[IO.error];
    if(code){
      const err=Error('第 '+this.m[IO.line]+' 行 · '+(ERR[code]||'编译错误 '+code));
      err.line=this.m[IO.line];err.id=code;throw err;
    }
    if(this.reason!=='halt'||n<3||n>32768)throw Error('编译器未正常结束 · '+this.reason);
    return {bin:this.m.slice(131072,131072+n),map:this.m.slice(163840,163840+n),cycles:this.cycles};
  }
}
export const ERR=['','无法识别的符号或字符常量','缺少标识符','请检查括号、分号或等号','这里需要一个表达式','找不到这个变量','名称重复','函数参数数量不匹配','有函数尚未定义','代码超过 32,768 条指令','符号表或局部空间已满','请定义无参数的 main 函数','这里需要整数或字符常量','表达式或语句嵌套过深','请检查语句开头','函数和变量不能同名'];
export function compile(glow,source){
  const cpu=new Machine(glow).source(source);
  cpu.run(80000000);
  return cpu.product();
}
export function equal(a,b){return a.length===b.length&&a.every((v,i)=>v===b[i])}
