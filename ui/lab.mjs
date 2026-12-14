import {Machine,IO,hex,compile,dis,equal} from '../toolchain/f32.mjs';
import {Board,Timeline} from '../toolchain/gates.mjs';
import {demo,evolve} from '../toolchain/evolve.mjs';
import {$,$$,text,icon,wait,screen,download,number,escape,modal,sha,say} from './common.mjs';
import {keyMap} from './console.mjs';
import {nest} from '../toolchain/nest.mjs';

const samples={nebula:'彩色干涉波',math:'递归求阶乘',fractal:'曼德勃罗集',hello:'十字与文字',lighthouse:'回声灯塔',glow:'编译器源码',mirror:'机中机源码',square:'新语法 · 平方'};
const opts=keys=>keys.map(k=>'<option value="'+k+'">'+(samples[k]||'当前程序')+'</option>').join('');
function highlight(src){
  const regex=/\/\/[^\n]*|'[^'\n]{1,4}'|\b(?:var|def|fn|ram|ret|stop|loop|if|else)\b|\b\d+\b|\b[A-Z][A-Z0-9_]*\b/g;
  let prev=0,out='';
  for(const m of src.matchAll(regex)){
    const token=m[0],cls=token[0]==='/'?'comment':/^[A-Z]/.test(token)?'constant':/^\d|^'/.test(token)?'num':'keyword';
    out+=escape(src.slice(prev,m.index))+'<span class="'+cls+'">'+escape(token)+'</span>';prev=m.index+token.length;
  }
  return out+escape(src.slice(prev))+'\n';
}
export class Studio{
  constructor(app){
    this.app=app;this.blit=screen($('#preview'));this.drafts={};this.dec=true;this.custom=null;
    this.names=['z','a','b','c','d','e','f','g','h','i','j','k','t','sp','fp','lr'];
    this.grid=$('#matrix');this.g=this.grid.getContext('2d',{alpha:false});
    this.board=new Board(app.layout,app.pairs);this.pin=this.board.drivers[this.board.p.pc[0]];
    $('#flip').onclick=()=>this.corrupt();
    this.cursor=false;this.chipRunning=false;this.chipLag=0;
    this.defaults={...app.src,square:demo};
    $('#sample').innerHTML=opts(Object.keys(samples).slice(0,-1));
    $('#sample').onchange=e=>this.open(e.target.value);
    $('#reloadCode').onclick=()=>{
      if(this.drafts[this.example]===undefined||this.drafts[this.example]===this.defaults[this.example]){this.build();return}
      modal('还原当前示例','<p>还原会覆盖当前页里这份示例的改动。可以先点保存源码，留下自己的版本。</p><button class="action" id="restore">还原示例</button>');
      $('#restore').onclick=()=>{$('dialog').close();delete this.drafts[this.example];this.open(this.example)};
    };
    $('#build').onclick=()=>this.build();
    $('#src').oninput=()=>{this.drafts[this.example]=$('#src').value;this.paintCode()};
    $('#src').onkeydown=e=>{
      if(e.key==='Tab'){
        e.preventDefault();const t=e.target;t.setRangeText('  ',t.selectionStart,t.selectionEnd,'end');t.oninput();
      }
    };
    $('#src').onscroll=()=>this.sync();
    $('#saveSrc').onclick=()=>download(this.example+'.gl',$('#src').value);
    $('#binary').onclick=()=>{if(this.program)download(this.example+'.f32',this.program.bin)};
    $('#stop').onclick=()=>{
      if(!this.editorCPU||this.editorCPU.halted){this.build();return}
      this.live=!this.live;this.drawEditor();
    };
    $('#debug').onclick=()=>{
      if(!this.program||this.builtText!==$('#src').value)this.build();
      if(!this.program)return;
      this.custom={...this.program,src:this.builtText,example:this.example};
      $('#target').innerHTML=opts(['custom','math','lighthouse','nebula','hello','glow']);$('#target').value='custom';
      this.app.switch('chip');this.resetChip();
    };
    $('#target').innerHTML=opts(['math','lighthouse','nebula','hello','glow']);
    $('#target').onchange=$('#resetChip').onclick=()=>this.resetChip();
    $('#step').onclick=()=>{this.chipRunning=false;this.timeline.step();this.drawChip()};
    $('#back').onclick=()=>{this.chipRunning=false;this.timeline.undo();this.drawChip()};
    $('#runChip').onclick=()=>{
      if(this.timeline.cpu.halted)this.resetChip();
      this.chipRunning=!this.chipRunning;this.chipLag=0;this.drawChip();
    };
    $('#format').onclick=()=>{this.dec=!this.dec;this.drawChip()};
    $('#where').oninput=()=>this.showWord();
    this.grid.onpointerdown=e=>{
      const r=this.grid.getBoundingClientRect();
      const x=Math.floor(184*(e.clientX-r.left)/r.width),y=Math.floor(112*(e.clientY-r.top)/r.height);
      if(x<0||x>=184||y<0||y>=112)return;
      this.pin=this.board.desc.start+y*184+x;this.drawChip();
    };
    $('#regs').innerHTML=this.names.map(n=>'<div><span>'+n+'</span><b></b></div>').join('');
    this.regs=$$('#regs>div');
    this.pageData();this.open('nebula');
  }
  sync(){
    $('#numbers').scrollTop=$('#colors').scrollTop=$('#src').scrollTop;
    $('#colors').scrollLeft=$('#src').scrollLeft;
  }
  open(k){
    this.example=k;$('#sample').value=k;
    const t=$('#src');t.value=this.drafts[k]??this.defaults[k];
    t.scrollTop=t.scrollLeft=0;this.paintCode();this.build();
  }
  paintCode(){
    const src=$('#src').value,n=src.split('\n').length;
    text('#filename',this.example+'.gl');text('#dirty',this.defaults[this.example]===src?'':'•');
    text('#loc',n+' 行');
    $('#colors').innerHTML=highlight(src);
    text('#numbers',Array.from({length:n},(_,i)=>i+1).join('\n')+'\n');this.sync();
    $('#binary').disabled=!this.program||this.builtText!==src;
    $('#debug').disabled=!this.program&&this.failedText===src;
  }
  build(){
    this.live=false;this.editorCPU=null;this.program=null;this.lastFrame=0;
    const s=$('#src').value;
    $('#binary').disabled=$('#debug').disabled=$('#stop').disabled=true;
    try{
      const p=compile(this.app.compiler,s);this.builtText=s;this.program=p;
      this.editorCPU=this.instantiate(p.bin,this.example,s);
      this.live=true;this.lag=0;this.runEditor();
      if(this.example==='lighthouse')$('#build').focus();
      $('#binary').disabled=$('#debug').disabled=$('#stop').disabled=false;
      $('.live').classList.remove('error');
    }catch(e){
      this.failedText=s;text('#outStatus','编译未通过');text('#output',e.message);
      $('.live').classList.add('error');$('#retValue').hidden=false;text('#retValue','!');
      this.blit(new Machine());
      if(e.line){
        const t=$('#src'),index=s.split('\n').slice(0,e.line-1).join('\n').length+(e.line>1?1:0);
        t.focus();t.setSelectionRange(index,s.indexOf('\n',index)<0?s.length:s.indexOf('\n',index));
        t.scrollTop=Math.max(0,(e.line-4)*parseFloat(getComputedStyle(t).lineHeight));this.sync();
      }
    }
  }
  instantiate(bin,k,src){
    if(k==='mirror')return nest(this.app.src,this.app.stage2.bin,'math',2,bin).cpu;
    const cpu=new Machine().reset(bin,k==='lighthouse'?this.app.art:null);
    if(k==='glow')cpu.source(src);
    return cpu;
  }
  runEditor(){
    if(!this.live)return;
    const cpu=this.editorCPU;
    let mask=0;this.app.held.forEach(key=>mask|=keyMap[key]);cpu.m[IO.keys]=mask;
    cpu.run(3400000);
    if(cpu.halted)this.live=false;
    if(cpu.reason==='budget'&&cpu.cycles-this.lastFrame>24000000)this.live=false;
    if(cpu.reason==='frame')this.lastFrame=cpu.cycles;
    if(this.app.tab==='edit')this.app.sound.update(cpu,false);
    this.drawEditor();
  }
  drawEditor(){
    const c=this.editorCPU;
    const visible=this.blit(c);
    const o=$('#retValue');o.hidden=visible;
    text(o,c.fault?'!':c.halted?number(c.r[1]):this.live?'…':'Ⅱ');
    const state=c.fault?'非法指令 '+c.fault:c.halted?'程序返回 '+number(c.r[1]):this.live?'运行中':'已暂停';
    text('#outStatus',state);
    const info=c.fault?'当前指令位于 $'+hex(c.pc,5):c.reason==='budget'&&!this.live?'长时间没有提交画面，已暂停。':this.example==='lighthouse'?'点击运行结果后用方向键和空格操作，X 留下回声。':this.example==='glow'?'输入区放的是当前这份编译器源码。返回值是输出指令数。':'';
    text('#output','源码编译用了 '+number(this.program.cycles)+' 拍，生成 '+number(this.program.bin.length)+' 条指令。\n运行 '+number(c.cycles)+' 拍，提交 '+number(c.frames)+' 帧。'+(c.text?'\n字符输出　'+c.text:'')+(info?'\n'+info:this.example==='mirror'?'\n此处装入三层机器，最内层计算 10 的阶乘。':''));
    text('#stop span',c.halted?'重跑':this.live?'暂停':'继续');icon($('#stop i'),this.live?'pause':'run');
  }
  showChip(){if(!this.timeline)this.resetChip();else this.drawChip()}
  corrupt(){
    this.chipRunning=false;this.drawChip();
    const b=this.board,c=this.timeline.cpu,other=new Board(b.desc,b.nodes).inspect(c,this.pin);
    const changes=[];
    let delta=0;
    for(let i=b.desc.start;i<b.bits.length;i++)delta+=b.bits[i]^other.bits[i];
    const diff=(where,x,y)=>{if(x!==y)changes.push(where+'　'+x+' → '+y)};
    diff('PC',b.pc,other.pc);
    b.desc.regs.forEach((pins,i)=>diff(this.names[i+1],b.read(pins,b.future),other.read(pins,other.future)));
    diff('停机',+b.halt,+other.halt);diff('非法指令',+b.illegal,+other.illegal);
    diff('写内存',b.storing,other.storing);
    if(b.storing&&other.storing){diff('写入地址',b.addr,other.addr);diff('写入值',b.value,other.value)}
    const p=this.pin;
    modal('如果这个门算反了','<h3>G'+(p-b.desc.start)+'　'+b.bits[p]+' → '+other.bits[p]+'</h3><p>用一份电路副本重算当前这一拍。把选中的门反相后，共有 '+number(delta)+' 个门的输出发生了变化，含选中的门。</p><pre>'+
      (changes.length?'下一拍的差异\n'+escape(changes.join('\n')):'下一拍的寄存器、PC 和外部写入都相同。')+
      '</pre><p>有些信号这次用不上，翻转也不会影响结果。原始处理器仍停在第 '+number(c.cycles)+' 拍。</p><button class="action" id="focusPC">试试 PC 的最低位</button>');
    $('#focusPC').onclick=()=>{$('dialog').close();this.pin=b.drivers[b.p.pc[0]];this.corrupt()};
  }
  resetChip(){
    this.chipRunning=false;this.chipLag=0;
    const key=$('#target').value,src=this.defaults[key];
    const prog=this.prog=key==='custom'?this.custom:{...compile(this.app.compiler,src),example:key,src};
    this.lines=prog.src.split('\n');
    this.timeline=new Timeline(this.instantiate(prog.bin,prog.example,prog.src),this.board);
    this.drawChip();
  }
  showWord(){
    const i=Math.max(0,Math.min(262143,Number($('#where').value)|0));
    const w=this.timeline.cpu.m[i];text('#val',this.dec?w:'$'+hex(w));
  }
  drawChip(){
    const b=this.board,c=this.timeline.cpu,ctx=this.g;
    ctx.fillStyle='#161628';ctx.fillRect(0,0,736,448);
    for(let i=0;i<20608;i++){
      const j=i+b.desc.start,x=i%184*4,y=Math.floor(i/184)*4;
      ctx.fillStyle=b.bits[j]?(b.last[j]?'#ffcc56':'#fff3b0'):(b.last[j]?'#64587a':'#323456');
      ctx.fillRect(x,y,3,3);
    }
    const idx=this.pin-b.desc.start;
    ctx.strokeStyle='#73fff1';ctx.lineWidth=2;ctx.strokeRect(idx%184*4-4,Math.floor(idx/184)*4-4,11,11);
    const w=c.m[c.pc],op=w>>>24,row=this.prog.map[c.pc]||0;
    text('#pin','G'+idx+'　'+b.gate(this.pin));text('#ones',number(b.ones)+' / 20,608 亮');
    text('#clock','第 '+number(c.cycles)+' 拍');text('#verified','已核对 '+number(this.timeline.checked)+' 拍');
    text('#address','PC  $'+hex(c.pc,5));text('#raw','0x'+hex(w));
    text('#inst',dis(w));
    const desc=c.halted?'已停机，返回值为 '+c.r[1]:b.halt?'下一拍停机':b.storing?'将 '+b.value+' 写到地址 '+b.addr:
      b.write?(op===5?'读取地址 '+b.addr+'，':'')+'将 '+b.result+' 写入 '+this.names[b.reg]+(op===9?' 并跳到 $'+hex(b.pc,5):''):'下一拍到 $'+hex(b.pc,5);
    text('#meaning',desc);text('#sourceLine',c.pc<3?'入口与停机指令':'L'+row+'  '+(this.lines[row-1]||'').trim());
    this.regs.forEach((e,i)=>{
      text(e.lastElementChild,this.dec?c.r[i]:'$'+hex(c.r[i]));
      e.classList.toggle('pending',!!b.write&&i===b.reg);
    });
    text('#format',this.dec?'切换十六进制':'切换十进制');this.showWord();
    $('#back').disabled=!this.timeline.stack.length;$('#step').disabled=c.halted;
    $('#flip').disabled=c.halted;
    if(c.halted)this.chipRunning=false;
    text('#runChip span',this.chipRunning?'暂停':c.halted?'重跑':'连跑');
    icon($('#runChip i'),this.chipRunning?'pause':'run');
    text('#checkResult',c.halted?'已停机，寄存器与程序计数器核对通过。':'亮框选中 G'+idx+'，逻辑深度为 '+b.depth[this.pin]+' 层。');
  }
  pageData(){
    const {proof}=this.app;
    const {totals:t,witness:w}=proof;
    $('#facts').innerHTML=[['逻辑门与触发器','20,608 + 498'],['电路单拍形式验证','通过'],['门级自编译','2,102,867 拍'],['门级通关逐帧内存核对',number(t.frames)+' 帧一致']].map(([a,b])=>'<div class="fact"><span>'+a+'</span><b>'+b+'</b></div>').join('');
    $('#evidence').onclick=()=>modal('离线硬件复验记录','<h3>任意状态下，下一拍都正确吗</h3><p>给定任意二进制寄存器、指令、复位信号和读取数据，将 Verilog 处理器走一步后的全部寄存器、程序计数器和有效总线行为，与独立写出的规则对照。SAT 求解器未找到反例，单拍证明通过。它只覆盖电路和这份规则的一致性。</p><h3>故意改坏一位会怎样</h3><p>在单独的电路副本上，将条件跳转 JZ 的目标地址最低位反相。求解器找到了反例。</p><pre>PC = '+w.from+'　指令 = 0x'+hex(w.instruction)+'\n目标地址应为 '+w.expected+'，故障版本跳到了 '+w.actual+'。</pre><h3>再让两种模型分别跑完六关</h3><p>RTL 由硬件描述生成。NET 由 11,602 个与门、9,006 个非门和 498 个触发器组成。SEED 运行引导程序，BOOT 让编译器编译自己，FIRST 运行至游戏第一帧。单独测这三个任务时，每拍核对取指和写入，最后检查全部内存。</p><p>两种模型各自跑了 '+number(t.cycles)+' 拍。每次提交画面后逐字比较全部内存，各核对 '+number(t.memoryWords)+' 个 32 位字，其中有 '+number(t.framebufferWords)+' 个像素。六关共收集 '+t.stars+' 颗星光，掉落 '+t.falls+' 次。以下是随文件保存的运行日志。</p><pre>'+escape(proof.records)+'</pre>');
    $('#bootSource').onclick=()=>this.app.showEditor('glow');
    $('#redo').onclick=()=>this.bootstrap(true);
    $('#upgrade').onclick=()=>this.extend();
    $('#tryNew').onclick=()=>this.app.showEditor('square');
    this.bootstrap(false);
  }
  async bootstrap(animate){
    const {seed,src}=this.app;
    $('#redo').disabled=true;$('#upgrade').disabled=true;
    $('#chain').innerHTML=['引导程序','第一代编译器','第二代编译器'].map(title=>'<div class="stage"><i class="cartridge"></i><h3>'+title+'</h3><div class="bytes">—</div><p>等待编译</p></div>').join('');
    text('#sha','');text('#verdict','正在检查原版 Glow 编译器…');
    let bin=seed,last;
    try{
      for(const [i,el] of $$('.stage').entries()){
        if(animate)await wait(i?440:120);
        const product=i===0?null:compile(bin,src.glow);
        last=bin;if(i)bin=product.bin;
        el.querySelector('.bytes').innerHTML=number(bin.length)+' <small>条指令</small>';
        text(el.querySelector('p'),i?'上一代执行了 '+number(product.cycles)+' 拍':'由 Python 引导编译器生成');
        el.classList.add('done');
      }
      const same=equal(bin,last);
      text('#verdict',same?'两代机器码逐字节相同，共 '+number(bin.byteLength)+' 字节':'两代机器码有差异');
      const hash=await sha(bin);
      text('#sha','SHA-256  '+hash);
    }catch(e){text('#sha',e.message)}
    finally{$('#redo').disabled=false;$('#upgrade').disabled=false}
  }
  async extend(){
    const app=this.app;
    $('#upgrade').disabled=true;$('#redo').disabled=true;$('#progress').replaceChildren();
    try{
      const r=evolve(app.stage2.bin,app.src.glow);
      for(const [line,label] of [
        ['原版在第 1 行拒绝 #12，也无法编译使用 # 的新版源码。','语法错误'],
        ['用原语法生成 '+number(r.bridge.bin.length)+' 条指令的过渡版本。','加入 #'],
        ['新版用 #2 表示 4，再次编译自己，'+number(r.evolved.bin.length)+' 条指令全部相同。','自举通过'],
        ['运行新程序，得到 12² + 5² 的结果。',String(r.value)]
      ]){
        await wait(340);
        const item=document.createElement('li');item.textContent=line;$('#progress').append(item);text('#guess',label);
      }
      app.compiler=r.again.bin;
      if(this.drafts.glow===this.defaults.glow)delete this.drafts.glow;
      this.defaults.glow=r.next;text('#bootSource','看新版源码');
      if(this.example==='glow'&&!this.drafts.glow)this.open('glow');
      if(!$('#sample option[value="square"]'))$('#sample').insertAdjacentHTML('beforeend',opts(['square']));
      text('#compilerName','已启用平方语法。#12 表示 12 × 12，刷新页面可还原。');
      $('#tryNew').hidden=false;text('#upgrade','再验一次');
    }finally{$('#upgrade').disabled=false;$('#redo').disabled=false}
  }
  tick(dt){
    if(this.app.tab==='edit'&&this.live){
      this.lag+=dt;
      if(this.lag>=1/30){this.runEditor();this.lag=0;}
    }
    if(this.app.tab==='chip'&&this.chipRunning){
      this.chipLag+=dt*Number($('#rate').value);
      if(this.chipLag<1)return;
      const n=Math.min(120,Math.floor(this.chipLag));this.chipLag-=Math.floor(this.chipLag);
      for(let j=0;j<n&&!this.timeline.cpu.halted;j++)this.timeline.step();
      this.drawChip();
    }
  }
}
