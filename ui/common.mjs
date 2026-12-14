export const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
export const number=n=>n.toLocaleString('en-US');
export const text=(s,v)=>{const e=typeof s==='string'?$(s):s;if(e.textContent!==String(v))e.textContent=v};
export const wait=t=>new Promise(resolve=>setTimeout(resolve,t));
export const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const paths={
nest:'M2 3H22V21H2ZM6 7H18V17H6ZM10 11H14V13H10Z',
game:'M8 6H6Q3 6 2 14T7 17L9 15H15L17 17Q23 22 22 14T18 6H8ZM6 10V14M4 12H8M15 12H15.2M18 10H18.2',
code:'M7 7L2 12 7 17M17 7L22 12 17 17M14 4L10 20',
chip:'M5 5H19V19H5ZM9 9H15V15H9ZM9 2V5M15 2V5M9 19V22M15 19V22M2 9H5M2 15H5M19 9H22M19 15H22',
loop:'M3 10A9 9 0 0 1 19 6L21 9M21 4V9H16M21 14A9 9 0 0 1 5 18L3 15M3 20V15H8',
book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
silent:'M3 9H6L11 4V20L6 15H3ZM16 9L22 15M16 15L22 9',
sound:'M3 9H6L11 4V20L6 15H3ZM16 9Q19 12 16 15M19 5Q25 12 19 19',
prev:'M15 5L8 12 15 19',next:'M9 5L16 12 9 19',
moon:'M17 19A9.5 9.5 0 0 1 8 3A10 10 0 1 0 21 16Z M17 3V9M14 6H20',
star:'M12 2L15.2 8.1 22 9.2 17 14 18 21 12 17.7 6 21 7 14 2 9.2 8.8 8.1Z',
film:'M2 5H22V19H2ZM7 5V19M2 10H7M2 14H7M12 9L17 12 12 15Z',
echo:'M3 16V12A9 9 0 0 1 21 12V16L18 19 15 16 12 19 9 16 6 19ZM8.5 10V12M15.5 10V12',
full:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
reset:'M4 11A8 8 0 1 1 6 18M3 5V11H9',
run:'M6 4L20 12 6 20Z',pause:'M7 5H9V19H7ZM15 5H17V19H15Z',
file:'M5 2H14L19 7V22H5ZM13 2V8H19M9 13H15M9 17H13',
save:'M12 3V15M7 10L12 15 17 10M4 16V20H20V16',
screen:'M2 4H22V17H2ZM12 17V21M7 21H17',
step:'M5 5L15 12 5 19ZM19 5V19',
close:'M6 6L18 18M6 18L18 6'
};
export function icon(e,k){
  if(e.dataset.draw===k)return;
  e.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(['run','pause','step'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>';
  e.dataset.draw=k;
}
$$('i[data-icon]').forEach(e=>icon(e,e.dataset.icon));
let noticeTimer;
export function say(msg){text('#notice',msg);$('#notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').hidden=true,2400)}
export function modal(title,html){
  text('dialog h2',title);$('article').innerHTML=html;
  $('#dialog').showModal();$('#dialog').scrollTop=0;
}
$('#close').onclick=()=>$('#dialog').close();
$('#dialog').onclick=e=>{const r=$('#dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#dialog').close()};
export function download(name,data){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data]));
  a.download=name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),2500);
}
export function screen(el){
  const ctx=el.getContext('2d',{alpha:false}),pic=ctx.createImageData(320,180);
  const out=new Uint32Array(pic.data.buffer);
  return cpu=>{
    const m=cpu.m;let used=false;
    for(let i=0;i<57600;i++){
      const c=m[i+196608];out[i]=0xff000000|((c&255)<<16)|(c&65280)|((c>>>16)&255);if(c)used=true;
    }
    ctx.putImageData(pic,0,0);return used;
  };
}
export async function sha(bytes){
  const data=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(data),n=>n.toString(16).padStart(2,'0')).join('');
}
export class Sound{
  constructor(){
    this.on=false;this.tick=0;
    $('#sound').onclick=()=>{
      if(!this.ctx){this.ctx=new AudioContext();this.volume=this.ctx.createGain();this.volume.connect(this.ctx.destination)}
      this.ctx.resume();this.on=!this.on;this.volume.gain.value=this.on?.46:0;
      $('#sound').title=$('#sound').ariaLabel=this.on?'关闭声音':'开启声音';
      icon($('#sound i'),this.on?'sound':'silent');this.note(74,.24,.09);this.note(81,.32,.06,.1);
    };
  }
  note(pitch,len,level,delay=0,type='triangle'){
    if(!this.on||!pitch)return;
    const c=this.ctx,t=c.currentTime+delay,g=c.createGain(),o=c.createOscillator();
    o.type=type;o.frequency.value=440*2**((pitch-69)/12);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.008);g.gain.exponentialRampToValueAtTime(.00001,t+len);
    o.connect(g);g.connect(this.volume);o.start(t);o.stop(t+len+.01);
  }
  update(c,play=true){
    for(const p of c.tones.splice(0)){
      this.note(p,.18,.105,0,'square');this.note(p>70?p+5:p+7,.31,.092,.065);
    }
    if(!this.on||!play)return;
    if(this.tick++%6===0){
      const k=Math.floor(this.tick/6)%64;
      const chords=[[50,57,62,66,69],[47,54,59,62,66],[43,50,55,59,62],[45,52,57,62,64]];
      const notes=chords[(k>>3)%4];
      this.note(notes[[0,2,3,1,4,2,3,1][k%8]],.77,.069,.008);
      if(k%8===0)this.note(notes[0]-12,1.47,.11,.01,'sine');
      const t=[81,0,78,76,74,0,0,69,71,74,0,78,0,76,74,0,71,0,74,78,81,0,79,78,76,0,74,73,69,0,0,0][k%32];
      if(k>=32)this.note(t,.49,.048,.04,'sine');
    }
  }
}
