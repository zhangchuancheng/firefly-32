import {compile,equal} from '../toolchain/f32.mjs';
import {Cabinet,keyMap} from './console.mjs';
import {$,$$,icon,text,Sound,modal,say} from './common.mjs';
import {Studio} from './lab.mjs';
import {Mirror} from './mirror.mjs';
const b64=(str,Type)=>new Type(Uint8Array.from(atob(str),ch=>ch.charCodeAt(0)).buffer);
const tabs=['play','edit','chip','boot','nest'];
function guide(){
  modal('萤火 32 使用手册',`
  <h3>在月港留下回声</h3>
  <p>左右方向键或 A、D 移动，空格或 Z 跳跃。站稳后按 X 会回到起点，留下一道重复刚才动作的回声。回声走完会留在原地，最多保留两道。每次最多记录约 34 秒。</p>
  <p>橙色开关变绿，光桥才会出现。把回声留在开关上，等桥亮了再走。星光是可选收集物。按 R 重开、P 暂停。点击关卡名能直接选关。「演示通关」只回放按键，你随时可以接手。按 Esc 退出大屏。</p>
  <h3>在机器里写程序</h3>
  <p>编程台支持修改游戏和示例。按 Ctrl + Enter 编译运行。Glow 用 <code>fn</code> 定义函数，<code>var</code> 声明变量，<code>loop (条件)</code> 循环，<code>ret</code> 返回。入口是无参数的 <code>main</code>。数值是有符号 32 位整数，位运算会截断到 32 位。</p>
  <pre>fn main() {
  ram[196608] = 16777215;
  ret 6 * 7;
}</pre>
  <p>每个内存地址对应一个 32 位字。屏幕左上角从 196608 开始，每行 320 点，共 180 行。把 RGB 颜色写进去，写 262128 提交画面。读 262129 获得按键掩码，左、右、跳、回声、重开依次为 1、2、4、8、16。写 262130 发声，写 262131 输出一个字符。</p>
  <h3>处理器与自举</h3>
  <p>处理器页的单步用综合后的布尔电路核对指令模拟器。每一拍都核对程序计数器和 15 个可写寄存器。逻辑门按求值顺序排列，点击能读数。「翻转一扇门」会用副本模拟该门本拍的输出反相。回退保留最近 2,048 拍。编程台的「逐条调试」从当前程序的首条指令开始。</p>
  <p>自举就是让编译器编译它自己的源码。打开自举实验可比较两代机器码，并给语言添加平方语法。升级仅在当前页面有效。屏幕、键盘、声音和内存由外部设备模型提供。本项目在软件中仿真芯片。</p>
  <h3>机中机</h3><p>用 Glow 实现一台同型号处理器。四层模式下，最外层先复制一份解释器到子机，子机再做一遍，最里面一台才执行阶乘。每层共用一块内存，实验程序按固定地址分区。切到别的页面会暂停运算。</p>`);
}
async function main(){
  const pack=JSON.parse($('#data').textContent);$('#data').remove();
  const seed=b64(pack.seed,Int32Array),art=b64(pack.art,Int32Array),pairs=b64(pack.nodes,Uint16Array);
  const src=pack.src,stage1=compile(seed,src.glow),stage2=compile(stage1.bin,src.glow);
  if(!equal(stage1.bin,stage2.bin))throw Error('两次编译结果不同');
  const app={seed,art,pairs,layout:pack.layout,src,routes:pack.routes,proof:pack.proof,stage1,stage2,compiler:stage2.bin,sound:new Sound(),tab:'play',held:new Set()};
  app.cab=new Cabinet(app);
  app.lab=new Studio(app);
  function switchTo(tab){
    if(!tabs.includes(tab))return;
    app.cab.release();app.held.clear();
    app.tab=tab;document.body.classList.remove('wide');
    for(const id of tabs)$('#'+id).hidden=id!==tab;
    $$('nav button').forEach(e=>e.setAttribute('aria-current',String(e.dataset.tab===tab)));
    if(tab==='chip')app.lab.showChip();
    if(tab==='edit')app.lab.sync();
    window.scrollTo(0,0);
  }
  app.switch=switchTo;app.showEditor=k=>{switchTo('edit');app.lab.open(k)};
  app.mirror=new Mirror(app);
  $$('nav button').forEach(e=>e.onclick=()=>switchTo(e.dataset.tab));
  $('#logo').onclick=()=>switchTo('play');$('#guide').onclick=guide;
  document.addEventListener('keydown',e=>{
    if($('dialog').open)return;
    if(e.code==='Escape')document.body.classList.remove('wide');
    if(app.tab==='edit'&&e.code==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();app.lab.build();return}
    if(['TEXTAREA','INPUT','SELECT'].includes(e.target.tagName)||e.ctrlKey||e.altKey||e.metaKey)return;
    if(app.tab==='play'&&e.code==='KeyP'){e.preventDefault();if(!e.repeat)app.cab.pause();return}
    const bit=keyMap[e.code];
    if(!bit||!['play','edit'].includes(app.tab))return;
    e.preventDefault();if(e.repeat)return;
    if(app.tab==='play')app.cab.key(e.code,bit);
    else app.held.add(e.code);
  });
  document.addEventListener('keyup',e=>{app.cab.up(e.code);app.held.delete(e.code)});
  window.addEventListener('blur',()=>{app.cab.release();app.held.clear()});
  switchTo('play');
  let prev=0;
  function tick(t){
    const dt=Math.max(0,Math.min(.1,(t-prev)/1000));prev=t;
    if(!document.hidden&&!$('dialog').open){
      if(app.tab==='play')app.cab.tick(dt);else if(app.tab==='nest')app.mirror.tick();else app.lab.tick(dt);
    }
    requestAnimationFrame(tick);
  }
  window.ready=true;$('#loading').hidden=true;requestAnimationFrame(tick);
}
main().catch(err=>{text('#loading','启动失败。'+err.message);console.error(err)});
