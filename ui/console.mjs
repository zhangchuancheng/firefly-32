import {Machine,compile,IO} from '../toolchain/f32.mjs';
import {levels} from '../rom/levels.mjs';
import {$,$$,text,modal,screen,say,icon} from './common.mjs';
export const keyMap={ArrowLeft:1,KeyA:1,ArrowRight:2,KeyD:2,Space:4,KeyZ:4,ArrowUp:4,KeyW:4,KeyX:8,ArrowDown:8,KeyR:16};
const pad2=n=>String(n).padStart(2,'0');
export class Cabinet{
  constructor(app){
    this.app=app;this.cpu=new Machine();this.blit=screen($('#display'));
    this.program=compile(app.compiler,app.src.lighthouse);
    this.keys=new Map();this.buffer=0;
    $('#prev').onclick=()=>this.load(this.stage+levels.length-1);
    $('#next').onclick=()=>this.load(this.stage+1);
    $('#levelTitle').onclick=()=>{
      modal('选择一关','<div class="pick">'+levels.map((l,i)=>'<button class="'+(i===this.stage?'chosen':'')+'">'+pad2(i+1)+'　'+l.name+'</button>').join('')+'</div>');
      $$('.pick button').forEach((e,i)=>e.onclick=()=>{$('dialog').close();this.load(i)});
    };
    $('#reset').onclick=$('#mReset').onclick=()=>this.load(this.stage);
    $('#pause').onclick=$('#mPause').onclick=()=>this.pause();
    $('#go').onclick=()=>this.won?this.load(this.stage+1):this.pause();
    $('#show').onclick=()=>this.load(this.stage,!this.auto);
    $('#showCode').onclick=()=>app.showEditor('lighthouse');
    $('#big').onclick=()=>document.body.classList.toggle('wide');
    $$('[data-key]').forEach(btn=>{
      btn.oncontextmenu=e=>e.preventDefault();
      btn.onpointerdown=e=>{
        if(e.button!==0)return;
        e.preventDefault();btn.setPointerCapture(e.pointerId);
        this.key('p'+e.pointerId,+btn.dataset.key);
      };
      btn.onpointerup=btn.onlostpointercapture=btn.onpointercancel=e=>this.up('p'+e.pointerId);
    });
    this.load(0);
  }
  get mask(){let mask=0;this.keys.forEach(v=>mask|=v);return mask}
  highlight(mask){
    if(this.lit===mask)return;
    this.lit=mask;$$('[data-key]').forEach(btn=>btn.classList.toggle('down',!!(mask&+btn.dataset.key)));
  }
  release(){this.buffer=0;this.keys.clear();this.highlight(0)}
  key(id,bit){
    if(this.won){if(bit===4)this.load(this.stage+1);else if(bit===16)this.load(this.stage);return}
    if(this.auto){this.auto=false;this.refresh()}
    if(this.paused)this.pause();
    if(bit===16){this.load(this.stage);return}
    this.keys.set(id,bit);this.buffer|=bit;this.highlight(this.mask);
  }
  up(id){this.keys.delete(id);this.highlight(this.mask)}
  load(index,auto=false){
    this.release();this.paused=false;this.auto=auto;this.won=false;this.cursor=0;this.acc=0;
    this.stage=index%levels.length;
    this.cpu.reset(this.program.bin,this.app.art);
    this.cpu.m[262100]=this.stage;
    this.screen();this.refresh();
  }
  pause(){
    if(this.won)return;
    this.paused=!this.paused;this.release();this.refresh();
  }
  refresh(){
    const e=levels[this.stage],m=this.cpu.m;
    text('#levelTitle',pad2(this.stage+1)+'　'+e.name);
    text('#hint',this.won?'已收集 '+m[262102]+' / 3 颗星光。按空格继续。':e.hint);
    text('#show span',this.auto?'结束演示':'演示通关');icon($('#show i'),this.auto?'reset':'film');
    $('#pilot').hidden=!this.auto||this.won||this.paused;
    text('.switches>div:last-child span',this.paused?'继续':'暂停');text('#mPause',this.paused?'继续':'暂停');
    $('#pause').ariaLabel=this.paused?'继续':'暂停';$('#overlay').hidden=!this.won&&!this.paused;
    if($('#overlay').hidden)text('#heroStars','');
    else{
      const last=this.stage===levels.length-1;
      text('#heroStars',this.won?'★'.repeat(m[262102])+'☆'.repeat(3-m[262102]):'');
      text('#card h2',this.paused?'已暂停':last?'月港的灯亮了':'灯塔已点亮');
      text('#card p',this.paused?e.hint:this.auto?'按键演示结束，轮到你了。':last?'你的回声还在海风里。':'下一站　'+levels[this.stage+1].name);
      text('#go',this.paused?'继续游戏':last?'回到第一关':'下一关');
    }
  }
  screen(){
    const c=this.cpu,m=c.m;
    let buttons=this.mask|this.buffer;
    if(this.auto)buttons=this.app.routes[this.stage].buttons[this.cursor++]||0;
    this.highlight(buttons);this.buffer=0;
    m[IO.keys]=buttons;
    if(c.run(12000000)!=='frame')throw Error('游戏在地址 '+c.pc+' 停止');
    this.blit(c);this.app.sound.update(c);
    $$('.stars i').forEach((b,j)=>b.classList.toggle('lit',j<m[262102]));
    $('.stars').ariaLabel='已收集 '+m[262102]+' 颗星光';
    text('#ghosts','回声 '+m[262104]+' / 2');
    if(m[262105]){
      this.won=true;this.release();this.refresh();
    }
    if(this.auto&&!this.won&&this.cursor>=this.app.routes[this.stage].buttons.length){
      this.auto=false;this.refresh();say('演示已结束');
    }
  }
  tick(dt){
    if(this.paused||this.won)return;
    this.acc+=dt*30;
    while(this.acc>=1&&!this.won){this.screen();this.acc--}
  }
}
