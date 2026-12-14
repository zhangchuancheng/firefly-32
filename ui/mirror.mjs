import {Machine,dis} from '../toolchain/f32.mjs';
import {nest} from '../toolchain/nest.mjs';
import {$,$$,number,icon,text} from './common.mjs';
export class Mirror{
  constructor(app){
    this.app=app;this.job='deep';
    $('#factor').innerHTML=Array.from({length:12},(_,i)=>'<option>'+(i+1)+'</option>').join('');
    $('#factor').value='10';$('#factor').onchange=()=>this.reset();
    $$('[data-job]').forEach(b=>b.onclick=()=>{if(this.job!==b.dataset.job){this.job=b.dataset.job;this.reset()}});
    $('#mirrorCode').onclick=()=>app.showEditor('mirror');
    $('#mirrorReset').onclick=()=>this.reset();
    $('#mirrorGo').onclick=()=>{
      if(this.finished)this.reset();
      this.running=!this.running;this.paint();
    };
    this.reset();
  }
  reset(){
    this.running=this.finished=false;
    this.boot=this.job==='boot';this.depth=this.boot?1:this.job==='quick'?2:3;
    this.n=Number($('#factor').value);
    $$('[data-job]').forEach(b=>b.setAttribute('aria-pressed',String(this.job===b.dataset.job)));
    $('#numberLine').hidden=this.boot;
    const {src,stage2}=this.app;
    this.state=nest(src,stage2.bin,this.boot?'compiler':'math',this.depth,null,this.n);
    const direct=new Machine(this.state.leaf);
    if(this.boot)direct.source(src.glow);
    direct.run(12000000);
    this.expected=direct.cycles;
    let html='<div class="innerMark"><i></i><strong>'+(this.boot?'glow.gl':this.n+'!')+'</strong></div>';
    for(let i=this.depth;i>=0;i--){
      const name=['最外层','第二层','第三层','第四层'][i];
      html='<div class="layer cell'+i+'"><div><span>'+name+'　'+(i<this.depth?'解释器':this.boot?'编译器':'阶乘')+'</span><b></b></div>'+html+'<code></code></div>';
    }
    $('#layers').innerHTML=html;
    this.labels=$$('.layer b');this.instructions=$$('.layer>code').reverse();
    text('#answer','等待启动');
    text('#explain',this.boot?'外层只运行解释器。内层收到原版编译器和它的源码，目标是复现所有 '+number(stage2.bin.byteLength)+' 个字节。':'初始只装入外层解释器和最里面的阶乘程序。中间的解释器由上一层复制。切换任务或参数会复位。');
    this.paint();
  }
  paint(){
    const {cpu,counts}=this.state,clocks=counts();
    this.labels.forEach((el,i)=>{
      text(el,number(clocks[i])+' 拍');
      const pc=i===0?cpu.pc:cpu.m[(i-1)*16384+3043];
      const instruction=cpu.m[(16384*i+pc)&262143];
      text(this.instructions[i],i&&!clocks[i]?'等待上层启动':('PC '+String(pc).padStart(4,'0')+'   '+dis(instruction)));
    });
    const progress=Math.min(100,clocks.at(-1)/this.expected*100);
    $('#fill').style.width=progress+'%';
    text('#percent',Math.floor(progress)+'%');
    text('#ruler','最内层进度　'+number(clocks.at(-1))+' / '+number(this.expected)+' 拍');
    text('#mirrorGo span',this.running?'暂停':this.finished?'从头再跑':cpu.cycles?'继续':'启动实验');
    icon($('#mirrorGo i'),this.running?'pause':'run');
    if(!this.finished&&cpu.cycles)text('#answer',this.running?'正在逐层运行':'已暂停');
  }
  tick(){
    if(!this.running)return;
    const {cpu}=this.state,t=performance.now();
    try{
      do{cpu.run(330000)}while(cpu.reason==='budget'&&performance.now()-t<11);
      if(cpu.reason!=='budget'||cpu.cycles>1600000000){
        this.finished=true;this.running=false;
        const result=this.state.result(),leaf=result.counts.at(-1);
        if(leaf!==this.expected)throw Error('最内层拍数与直接运行不同');
        text('#answer',this.boot?number(result.answer*4)+' 字节完全相同':this.n+'! = '+number(result.answer));
        text('#explain','最内层直接运行需要 '+number(leaf)+' 拍。'+(this.depth+1)+' 层嵌套让最外层跑了 '+number(cpu.cycles)+' 拍，约为直接运行的 '+number(Math.round(cpu.cycles/leaf))+' 倍。'+(this.boot?'':'每层都传回了相同结果。'));
      }
    }catch(e){this.finished=true;this.running=false;text('#answer','实验未通过');text('#explain',e.message)}
    this.paint();
  }
}
