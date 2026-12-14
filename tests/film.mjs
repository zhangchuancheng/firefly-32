import {Machine,compile,IO,equal,hex,dis} from '../toolchain/f32.mjs';
import {Timeline,Board} from '../toolchain/gates.mjs';
import {evolve} from '../toolchain/evolve.mjs';
import {nest} from '../toolchain/nest.mjs';
const pack=JSON.parse(document.querySelector('#data').textContent);
const {src,routes}=pack;
const bin=(n,T=Int32Array)=>new T(Uint8Array.from(atob(pack[n]),ch=>ch.charCodeAt(0)).buffer);
const seed=bin('seed'),art=bin('art'),board=new Board(pack.layout,bin('nodes',Uint16Array));
const a=compile(seed,src.glow),b=compile(a.bin,src.glow);
if(!equal(a.bin,b.bin))throw Error('fixed point failure');
const upgrade=evolve(b.bin,src.glow),math=compile(b.bin,src.math).bin,code=compile(b.bin,src.lighthouse).bin;
const paper=document.querySelector('canvas'),g=paper.getContext('2d',{alpha:false});
const ink='#141328',snow='#fffbef',gold='#ffd461',mint='#76f1cf',coral='#ff937a',lav='#b9afff',muted='#bcbcda',mono='Consolas,monospace',sans='"Microsoft YaHei UI","Microsoft YaHei",sans-serif';
const rgb=(u,f=1)=>'rgba('+u+','+f+')',pi=Math.PI;
const clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>clamp(t)**2*(3-2*clamp(t)),ease=t=>1-(1-clamp(t))**4;
const num=n=>n.toLocaleString('en-US');
const rect=(x,y,w,h,col,r=0)=>{
  g.fillStyle=col;
  if(!r)g.fillRect(x,y,w,h);
  else{g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
};
const line=(x,y,u,v,col,w=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=col;g.lineWidth=w;g.stroke()};
function words(s,x,y,px=24,col=snow,bold=600,face=sans,align='left'){
  g.textAlign=align;g.textBaseline='middle';g.fillStyle=col;g.font=bold+' '+px+'px '+face;g.fillText(s,x,y);
}
function id(s,x,y,col=gold){
  rect(x,y-7,14,14,col);rect(x+19,y-7,4,14,col);
  words(s,x+36,y,20,col,700,mono);
}
function alpha(q,f){g.save();g.globalAlpha*=clamp(q);f();g.restore()}
function shade(y0,y1,c1,c2){const z=g.createLinearGradient(0,y0,0,y1);z.addColorStop(0,c1);z.addColorStop(1,c2);rect(0,Math.min(y0,y1),1600,Math.abs(y1-y0),z)}
function star(x,y,r,col){
  rect(x-1.1*r,y-.25*r,2.2*r,.5*r,col);rect(x-.25*r,y-1.1*r,.5*r,2.2*r,col);rect(x-.58*r,y-.58*r,1.16*r,1.16*r,col);
}
function ambient(t){
  rect(0,0,1600,900,ink);
  const z=g.createRadialGradient(1120,460,40,1120,460,1080);
  z.addColorStop(0,'#29274b');z.addColorStop(1,ink);rect(0,0,1600,900,z);
  for(let i=0;i<80;i++){
    let x=(i*179+Math.floor(i/4)*227+14*t)%1600,y=(i*83+i*i*71+9000-8*t)%900;
    alpha(.13+.095*Math.sin(i+t*1.3),()=>star(x,y,1+(i%5)*.75,i%2?lav:gold));
  }
}
function page(t,k,label){
  ambient(t);
  id('FIREFLY   /   32',73,56);
  words('0'+k+'   /   '+label,1527,56,19,muted,600,sans,'right');
  line(74,94,1526,94,'#514a6a');
}
function feature(t,lines){
  for(let i=0;i<lines.length;i++){
    const [s,x,y,size,col,face]=lines[i],q=ease((t-.075*i)/.63);
    alpha(q,()=>words(s,x,y+(1-q)*35,size,col||snow,800,face||sans));
  }
}
const crt=document.createElement('canvas');crt.width=320;crt.height=180;
const gl=crt.getContext('2d',{alpha:false}),img=gl.createImageData(320,180),out=new Uint32Array(img.data.buffer);
function pixels(buf,x=0,y=0,w=1600,h=900){
  for(let i=0;i<57600;i++){const c=buf[196608+i];out[i]=0xff000000|((c&255)<<16)|(c&65280)|((c>>>16)&255)}
  gl.putImageData(img,0,0);g.imageSmoothingEnabled=false;g.drawImage(crt,x,y,w,h);
}
const players=new Map();
function game(stage,f,key=''){
  let c=players.get(key+stage);if(!c||f<c.frames){c=new Machine().reset(code,art);c.m[262100]=stage;players.set(key+stage,c)}
  while(c.frames<f){c.m[IO.keys]=routes[stage].buttons[c.frames]||0;if(c.run(9000000)!=='frame')throw Error('bad game')}
  return c;
}
function brand(x,y,k){
  const shape=['...oo......oo...','.....o....o.....','......oooo......','..oo.oooooo.oo..','.o..oo.oo.oo..o.','o...oo.oo.oo...o','o..oooooooooo..o','.oo..oooooo..oo.','.....yyyyyy.....','......yyyy......','.......yy.......'];
  shape.forEach((s,j)=>[...s].forEach((c,i)=>{if(c!=='.')rect(x+i*k,y+j*k,k+.3,k+.3,c==='o'?snow:gold)}));
}
function intro(t){
  const m=game(0,Math.min(106,1+Math.floor(t*30)),'intro').m;
  pixels(m);shade(0,420,'#0c0c29ad','#0c0c2900');
  const z=g.createRadialGradient(20,130,170,20,130,985);z.addColorStop(0,'#12112eee');z.addColorStop(1,'#12112e00');
  g.save();g.scale(1,.73);rect(0,0,1600,1320,z);g.restore();
  const s=ease(t/.6);
  g.save();g.translate(80,73+25*(1-s));g.globalAlpha=.35+.65*s;
  brand(0,0,4.3);words('F I R E F L Y    /    3 2',92,24,23,gold,700,mono);
  g.shadowColor='#100d23';g.shadowBlur=17;g.shadowOffsetY=4;
  words('萤火',-5,148,131,snow,900);words('32',297,151,159,gold,900,mono);
  words('一台能运行自己的电脑',1,274,47,snow,800);
  g.restore();
  shade(900,750,'#111129b8','#11112900');
  alpha(smooth((t-.5)/.5),()=>words('从逻辑门出发，一路跑到海边的灯塔。',800,842,32,snow,600,sans,'center'));
}
let time;
function logic(t){
  page(t,1,'从逻辑门开始');
  const n=Math.round(246*clamp((t-.24)/4.42));
  if(!time||n<time.cpu.cycles)time=new Timeline(new Machine(math),board);
  while(time.cpu.cycles<n&&!time.cpu.halted)time.step();
  const c=time.cpu,bb=board,start=bb.desc.start;
  const q=ease(t/1.15);
  const scale=4.55+(1-q)*2.9;
  const cost=Math.cos(.04*t-.45),sint=Math.sin(.04*t-.45);
  function project(i,j,d=0){
    const a=(i-92)*scale,v=(j-56)*scale;
    const x=cost*a-sint*v,y=sint*a+cost*v;
    const perspective=1/(1-y/1580);
    return [437+x*perspective,404+(.78*y+d)*perspective,perspective];
  }
  function edge(i,j,u,v,col,w,d=0){
    const [x,y]=project(i,j,d),[p,l]=project(u,v,d);line(x,y,p,l,col,w);
  }
  g.save();g.beginPath();g.rect(0,96,1024,804);g.clip();
  for(let j=0;j<34;j++){
    const k=j*5.6-1;
    edge(k,115,k,125,'#b28746',6,16);edge(k,-3,k,-14,'#b28746',6,16);
    edge(k,117,k,125,'#fad784',2,14);
  }
  for(let j=0;j<20;j++){
    edge(187,5.8*j,198,5.8*j,'#c69c55',5,15);
    edge(-3,5.8*j,-14,5.8*j,'#c69c55',5,15);
  }
  const face=(offset,col)=>{
    g.beginPath();for(const [u,v] of [[-4,-4],[187,-4],[187,115],[-4,115]]){const [x,y]=project(u,v,offset);g.lineTo(x,y)}
    g.closePath();g.fillStyle=col;g.fill();g.lineWidth=1.6;g.strokeStyle='#89899f';g.stroke();
  };
  face(31,'#4b4b6d');face(22,'#222038');face(0,'#100d22');
  for(let j=0;j<112;j++){
    for(let i=0;i<184;i++){
      const k=start+i+j*184,[x,y,h]=project(i,j),size=scale*h*(bb.bits[k]?.64:.48);
      const color=bb.bits[k]?(bb.last[k]?'#ffcb59':'#fff3b8'):(bb.last[k]?'#9479a0':'#363458');
      rect(x-size/2,y-size/2,size,Math.max(1,size*.79),color);
    }
  }
  g.restore();
  const v=g.createLinearGradient(833,0,1260,0);v.addColorStop(0,'#23214100');v.addColorStop(.36,'#232141');v.addColorStop(1,'#27254800');rect(833,96,430,805,v);
  feature(t,[['20,608',996,237,104,gold,mono],['个逻辑门',1001,329,64],['498 个触发器记住状态',1003,418,31,muted]]);
  line(1004,488,1515,488,'#5b5376');
  words('10!    /    第 '+num(c.cycles)+' 拍',1004,559,27,mint,700);
  words(c.halted?'3,628,800':dis(c.m[c.pc]),1002,643,c.halted?70:39,c.halted?gold:snow,700,mono);
  words(c.halted?'递归结束，结果一致':'每拍核对所有寄存器',1004,731,28,muted,600);
  shade(900,775,'#15142afc','#15142a00');
  words('每个点都显示一个逻辑门此刻的输出。',76,855,27,snow,600);
}

const comps=[new Machine(seed).source(src.glow),new Machine(a.bin).source(src.glow)];
function binaryMap(c,x,y,j){
  const f=c.halted;
  const n=f?c.m[IO.size]:c.m[32774];
  rect(x-15,y-14,676,428,'#0c0c20',15);
  for(let i=0;i<3168;i++){
    const w=c.m[131072+i]>>>0,row=(i/72)|0;
    const pixel=w===0?'#2c2946':[gold,mint,coral,lav,'#89b6ed','#f7af7e'][(w>>>24)%6];
    rect(x+(i%72)*9,y+row*9,7,7,pixel);
  }
  const p=clamp(c.cycles/(j?b.cycles:a.cycles));
  rect(x-14,y+434,675,6,'#4f4b6d',4);rect(x-14,y+434,675*p,6,j?mint:gold,4);
  words(f?num(n)+' 条指令':c.cycles?'正在生成机器码':'等待上一代',x-10,y+479,24,f?snow:muted,600);
  words(num(c.cycles)+' 拍',x+655,y+479,24,j?mint:gold,700,mono,'right');
}
function bootstrap(t){
  page(t,2,'让编译器编译自己');
  words('把同一份源码，交给刚编出来的编译器',74,171,52,snow,800);
  const times=[clamp((t-.05)/2.08),clamp((t-2.25)/2.1)];
  for(let j=0;j<2;j++){
    const goal=Math.round(times[j]*(j?b.cycles:a.cycles));
    if(goal<comps[j].cycles)comps[j]=new Machine(j?a.bin:seed).source(src.glow);
    comps[j].run(goal-comps[j].cycles);
    const x=92+j*752;
    words(j?'第一代 → 第二代':'引导程序 → 第一代',x-11,260,28,j?mint:gold,700);
    binaryMap(comps[j],x,308,j);
  }
  if(comps[1].halted){
    if(!equal(comps[0].product().bin,comps[1].product().bin))throw Error('different output');
    alpha(ease((t-4.34)/.24),()=>words('两份机器码的 12,672 个字节完全相同。',800,853,33,mint,700,sans,'center'));
  }else words('一个色块对应一条机器指令，颜色由操作码决定。',800,853,25,muted,500,sans,'center');
}
function evolveScene(t){
  page(t,3,'给语言添一个符号');
  const phase=t<1.8?0:t<3.85?1:2;
  const q=ease((t-3.85)/.64);
  feature(t,[['能教会它平方吗？',78,203,63],['让 #12 代表 12 × 12',81,296,37,muted]]);
  rect(80,410,1440,197,'#0d0c21',25);
  words('ret',123,505,83,coral,700,mono);words('#12 + #5;',327,505,83,snow,700,mono);
  words(['语法错误','正在升级',String(upgrade.value)][phase],1454,510,phase===2?90+30*q:59,[coral,gold,mint][phase],800,phase===2?mono:sans,'right');
  if(!phase){
    line(327,561,373,561,coral,5);
  }else{
    rect(325,561,Math.round(399*clamp((t-1.8)/1.98)),5,phase===2?mint:gold,3);
  }
  const notes=['原版在第 '+upgrade.rejects[0].line+' 行遇到 #，编译中止。','先用旧语法写出一个认识 # 的过渡版本。','新版在自己的源码里用 #2 表示 4，又成功编译了自己。'];
  for(let i=0;i<3;i++){
    const x=84+i*505,selected=phase===i;
    rect(x,686,451,5,selected?[coral,gold,mint][i]:'#44425f',2);
    words(['原版 Glow','过渡版','新版 Glow'][i],x,735,26,selected?snow:muted);
    words([b.bin.length,upgrade.bridge.bin.length,upgrade.again.bin.length][i].toLocaleString('en-US')+' 条指令',x+450,735,23,selected?gold:muted,600,sans,'right');
  }
  words(notes[phase],80,831,32,snow,600);
}
let four;
const nestedMax=928911254;
function tunnel(t){
  page(t,4,'运行另一台自己');
  const goal=Math.round(clamp((t-.24)/7.18)*nestedMax);
  if(!four||goal<four.cpu.cycles)four=nest(src,b.bin,'math',3);
  four.cpu.run(goal-four.cpu.cycles);
  const clocks=four.counts(),finished=four.cpu.halted;
  if(finished)four.result();
  feature(t,[['再造一台',72,235,71],['放进自己里面',72,330,71,gold]]);
  if(t<4.5){
    words('处理器解释器用 Glow 写成。',77,479,29,muted,500);
    words('它把自身复制给下一层，',77,539,29,muted,500);
    words('一直套到第四层。',77,599,29,muted,500);
  }else{
    words('最里层算一次 10 的阶乘，',77,479,31,muted,500);
    words(finished?'最外层跑了超过 9 亿拍。':'每一层都得去模拟下一层。',77,539,31,muted,500);
    if(finished)words(num(four.cpu.r[1]),77,690,83,mint,800,mono);
  }
  const cols=[gold,mint,coral,lav];
  for(let i=0;i<4;i++){
    const q=ease((t-i*.31)/.53),col=cols[i];
    const x=625+i*48,y=149+76*i,w=895-i*96,h=659-i*152;
    alpha(q,()=>{
      g.save();g.translate(x+w/2,y+h/2);g.scale(.78+.22*q,.78+.22*q);g.translate(-x-w/2,-y-h/2);
      rect(x,y,w,h,col,22);rect(x+3,y+3,w-6,h-6,['#302b34','#1c3138','#322330','#272444'][i],19);
      words(['最外层','第二层','第三层','第四层'][i],x+22,y+39,22,col);
      words(num(clocks[i])+' 拍',x+w-22,y+39,28,col,700,mono,'right');
      if(i===3)words(finished?'10!  =  3,628,800':'10!',x+w/2,y+h/2+6,finished?42:70,snow,700,mono,'center');
      const pc=i===0?four.cpu.pc:four.cpu.m[16384*(i-1)+3043];
      const inst=four.cpu.m[16384*i+pc];
      words((clocks[i]?'$'+hex(pc,4)+'    '+dis(inst):'等待启动'),x+24,y+h-35,22,col,500,mono);
      for(let j=0;j<32;j++)rect(x+w-26-(31-j)*7,y+h-42,4,14,(inst>>j)&1?col:'#ffffff20');
      g.restore();
    });
  }
}
let stage;
function begin(t){
  const goal=Math.round((.49+clamp(t/1.87)*.51)*pack.proof.game.frames[4].initial);
  if(!stage||goal<stage.cycles){stage=new Machine().reset(code,art);stage.m[262100]=4}
  stage.run(goal-stage.cycles);pixels(stage.m);
  shade(0,286,'#0e0c26d9','#0e0c2600');
  words('把游戏交给这台电脑',69,82,51,snow,800);
  words('第 05 关    /    第一帧',72,161,29,gold);
  words(num(stage.cycles)+' 拍',1523,92,32,mint,700,mono,'right');
}
function play(t){
  const f=Math.min(routes[4].frames,Math.floor(t*30+.0001)+1),c=game(4,f),m=c.m;
  pixels(m);
  shade(0,173,'#0c0b21d9','#0c0b2100');shade(900,730,'#0c0b21eb','#0c0b2100');
  words('回声灯塔',64,64,38,snow,800);words('05   /   潮水拐弯处',253,68,25,gold);
  for(let i=0;i<3;i++)star(1224+i*40,67,12,i<m[262102]?gold:'#80799c');
  words('回声  '+m[262104]+' / 2',1533,67,26,mint,600,sans,'right');
  const sub=f<58?'先跳上左边的开关。':f<131?'留下第一道回声，再去右边。':f<193?'两道回声，重走刚才的路。':f<249?'它们同时踩下开关，光桥亮了。':'这一次，小猫可以去点亮灯塔了。';
  words(sub,800,834,34,snow,700,sans,'center');
  rect(0,894,1600*f/routes[4].frames,6,mint);
  if(f===314&&m[262105]!==1)throw Error('route failed');
}
function all(t){
  ambient(t);
  feature(t,[['让全部逻辑门，再跑一遍六关',67,94,54]]);
  words('117,863,446 拍',1523,96,37,gold,700,mono,'right');
  for(let i=0;i<6;i++){
    const q=ease((t-i*.05)/.5),f=Math.max(1,Math.ceil(routes[i].frames*clamp((t-.25)/2.75)));
    const x=67+i%3*496,y=192+Math.floor(i/3)*293;
    const c=game(i,f,'wall');
    alpha(q,()=>{
      g.save();g.translate(x,y+(1-q)*70);
      rect(-3,-3,470,267,'#54476e',6);pixels(c.m,0,0,464,261);
      rect(7,6,52,34,'#120e26cc',7);words('0'+(i+1),33,24,20,snow,600,mono,'center');
      for(let k=0;k<3;k++)star(379+k*29,24,9,k<c.m[262102]?gold:'#baadc6');
      g.restore();
    });
  }
  words('1,260 帧　·　每帧逐字核对全部内存　·　无差异',800,833,32,mint,700,sans,'center');
}
function end(t){
  pixels(game(0,1+Math.floor(t*30),'curtain').m);
  const grad=g.createLinearGradient(0,0,1600,0);
  grad.addColorStop(0,'#141126e8');grad.addColorStop(.5,'#141126b6');grad.addColorStop(.8,'#14112620');
  rect(0,0,1600,900,grad);
  brand(85,144,5);words('F I R E F L Y   3 2',192,171,28,gold,700,mono);
  feature(t,[['这台电脑，',78,307,86],['现在交给你。',78,433,86,gold],['打开「萤火32.html」就能玩，也能改。',84,585,32]]);
  alpha(smooth((t-3.1)/.42),()=>rect(0,0,1600,900,'#111023'));
}
function render(i){
  const t=i/30;
  g.setTransform(1.2,0,0,1.2,0,0);rect(0,0,1600,900,ink);
  if(i<120)intro(t);
  else if(i<300)logic(t-4);
  else if(i<480)bootstrap(t-10);
  else if(i<660)evolveScene(t-16);
  else if(i<960)tunnel(t-22);
  else if(i<1020)begin(t-32);
  else if(i<1334)play(t-34);
  else if(i<1455)all(t-1334/30);
  else end(t-48.5);
  for(const at of [120,300,480,660,960,1334,1455]){
    const h=i-at;
    if(h<0&&h>=-8||h>=0&&h<8){
      const right=1600*smooth((h+8)/8),left=1600*smooth(h/8);
      rect(left,0,right-left,900,'#18162d');rect(left,0,Math.min(right-left,7),900,gold);
    }
  }
}
window.frame=(i,jpg=true)=>{
  render(i);
  return paper.toDataURL(jpg?'image/jpeg':'image/png',.965).split(',')[1];
};
window.ready=true;

