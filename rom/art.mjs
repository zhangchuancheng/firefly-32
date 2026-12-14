// Original artwork for Echo Lighthouse. Integer pixels, seeded scenery, no downloaded artwork.
// Produces passive ROM data. Nothing here runs while a player is controlling the machine.
import fs from 'node:fs';
let seed=0x6122a;
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const R=(a,b)=>a+Math.floor((b-a+1)*rnd()),pick=a=>a[R(0,a.length-1)];
const img=new Int32Array(262144);
const blend=(a,b,t)=>{
  t=Math.max(0,Math.min(1,t));const c=(u,v)=>Math.round((u&255)*(1-t)+(v&255)*t);
  return c(a>>16,b>>16)<<16|c(a>>8,b>>8)<<8|c(a,b);
};
function pixels(w,h){
  const a=new Int32Array(w*h);
  const get=(x,y)=>a[(y|0)*w+(x|0)]||0;
  function p(x,y,c){x=Math.round(x);y=Math.round(y);if(x>=0&&x<w&&y>=0&&y<h)a[y*w+x]=c}
  function rect(x,y,s,t,c){for(let j=0;j<t;j++)for(let i=0;i<s;i++)p(x+i,y+j,c)}
  function line(x,y,u,v,c){
    const n=Math.max(Math.abs(u-x),Math.abs(v-y),1);
    for(let k=0;k<=n;k++)p(x+(u-x)*k/n,y+(v-y)*k/n,c);
  }
  function oval(x,y,s,t,c){
    for(let j=-t;j<=t;j++)for(let i=-s;i<=s;i++)if(i*i*t*t+j*j*s*s<=s*s*t*t)p(x+i,y+j,typeof c==='function'?c(x+i,y+j):c);
  }
  return {a,w,h,get,p,rect,line,oval};
}
const sky=pixels(320,180);
const {p,get,rect,line,oval}=sky;
const gradient=(colors,y)=>{
  for(let j=1;j<colors.length;j++){
    const [y0,a]=colors[j-1],[y1,b]=colors[j];
    if(y<=y1)return blend(a,b,(y-y0)/(y1-y0));
  }
  return colors.at(-1)[1];
};
const skycol=[[0,0x111441],[20,0x26225b],[43,0x59407e],[66,0xb45c92],[83,0xf27b8a],[107,0xffc076],[115,0xffdf95]];
const sea=[[114,0xc3668e],[121,0x794c88],[134,0x493e78],[150,0x303163],[178,0x101c40]];
const mx=213,my=46;
for(let y=0;y<180;y++)for(let x=0;x<320;x++){
  let c=gradient(y<114?skycol:sea,y+(x%2===y%2?-.54:.54));
  const d=Math.hypot(x-mx,y-my);
  if(y<114)c=blend(c,0xffcc9d,Math.exp(-Math.max(0,d-19)/24)*.46);
  if(y>114)c=blend(c,0xffad7f,Math.exp(-Math.abs(x-mx)/22)*.48);
  p(x,y,c);
}
for(let j=0;j<430;j++){
  const x=R(0,319),y=R(0,80);
  const k=R(0,36);
  p(x,y,blend(get(x,y),pick([0xfffaef,0xabdfff,0xffc879]),.13+.68*rnd()));
  if(k<=1&&y<60){
    const c=blend(get(x,y),0xffdfac,.63);
    rect(x-1,y,3,1,c);rect(x,y-1,1,3,c);p(x,y,0xfffee0);
  }
}
for(let i=0;i<4;i++){
  const x=R(32,301),y=R(3,35),s=R(6,19);
  for(let k=0;k<=s;k++)p(x-k,y+Math.floor(k*.47),blend(get(x-k,y),0xffdad4,k/s*.52));
  p(x-s,y+Math.floor(s*.47),0xffefcf);
}
oval(mx,my,24,24,(x,y)=>blend(get(x,y),0xffcf95,.16));
oval(mx,my,21,21,(x,y)=>blend(0xfff9c9,0xffce86,(y-my+8)/30));
for(let i=0;i<47;i++){
  const x=R(-17,17),y=R(-17,17);
  if(x*x+y*y<305)oval(mx+x,my+y,R(1,3),R(1,2),blend(get(mx+x,my+y),0xffb977,rnd()*.31));
}
function cloud(x,y,length,tall,power){
  const forms=[];
  for(let i=0;i<13;i++)forms.push([R(1,length-1),R(4,length/3),R(1,tall)]);
  for(let u=0;u<length;u++){
    let dy=0;
    for(const [q,w,h] of forms)dy=Math.max(dy,h*Math.sqrt(Math.max(0,1-((u-q)/w)**2)));
    dy=Math.round(dy*Math.sin(u/length*Math.PI)**.33);
    for(let j=0;j<dy;j++){
      const v=y-j,z=x+u;
      const col=j>=dy-1?0xffb384:j>dy*.61?0xde7189:j>dy*.39?0xa45083:0x67427b;
      p(z,v,blend(get(z,v),col,power));
    }
  }
  for(let j=0;j<12;j++){
    const a=x+R(-10,length),t=y+R(1,5);
    rect(a,t,R(2,17),1,blend(get(a,t),0xffad93,power*.46));
  }
}
for(const a of [[-20,46,100,8,.44],[55,55,86,8,.34],[167,59,47,4,.74],[239,41,110,8,.44],[9,73,92,9,.74],[132,83,75,9,.86],[210,74,117,10,.72],[-12,90,136,8,.9],[145,98,123,4,.76]])cloud(...a);
// Successive islands and cliff faces recede into peach haze.
for(let layer=0;layer<3;layer++){
  let jitter=0;
  const color=[0xbf5e82,0x874b7c,0x54396f][layer];
  for(let x=0;x<320;x++){
    jitter=.92*jitter+rnd()*2-1;
    const f=(Math.sin(x*.054+layer*3)*.4+Math.sin(x*.093+layer*4)*.28+Math.sin(.181*x)*.13);
    const y=94+layer*7+Math.round(f*14+jitter*1.4+6*Math.cos(x*.031+4));
    if(x>178&&x<255&&layer===2)continue;
    rect(x,y,1,115-y,blend(color,0xf58185,Math.max(0,Math.sin(x*.26))*.075));
  }
}
function house(x,y,col){
  const w=R(4,10),h=R(4,15);rect(x,y-h,w,h,col);
  for(let i=0;i<4;i++)rect(x-1+i,y-h-i,w+2-i*2,1,blend(col,0x221e52,.29));
  for(let j=0;j<h-1;j+=3)for(let k=1;k<w-1;k+=3)if(rnd()<.59)p(x+k,y-h+j+1,pick([0xff9e60,0xffdc87,0xdf7b73]));
  if(rnd()<.38)rect(x+2,y-h-5,1,4,col);
}
for(let j=0;j<95;j++){
  const x=R(-5,318);
  if(x>158&&x<247)continue;
  house(x,114,pick([0x503466,0x3e2f60,0x613b6e,0x4a3567]));
}
for(let j=0;j<2000;j++){
  const x=R(0,319),y=R(115,180);
  const a=Math.abs(x-mx)<R(2,8+(y-111)*.51);
  let c=a?pick([0xffcd83,0xffe399,0xff9683,0xff9672]):pick([0x9385cc,0xe97c91,0x131d4d]);
  rect(x,y,R(1,3+(y-115)*.094),1,blend(get(x,y),c,a?rnd()*.9:.04+rnd()*.25));
}
for(let i=0;i<60;i++){
  const x=R(0,319),y=R(113,118);
  if(Math.abs(x-mx)<40)continue;
  const c=pick([0xffdd8c,0xe9796e,0xff8d5c]);
  p(x,y,c);for(let k=0;k<6;k++)rect(x+R(-1,1),y+k*2+3,R(1,3),1,blend(get(x,y+4),c,rnd()*.6));
}
function pine(x,y,s,c,draw=sky){
  draw.rect(x,y-s,1,s,c);
  for(let j=0;j<s*.84;j++){
    const r=Math.floor((1-Math.abs(j%6-4)/9)*j*.28);
    draw.rect(x-r,y-s+j,r*2+1,1,c);
  }
}
for(let x=0;x<320;x++){
  if(x>47&&x<269)continue;
  const y=119+Math.round(7*Math.sin(x*.11)+5*Math.sin(x*.34));
  rect(x,y,1,132-y,0x24214d);
  if(rnd()<.32)pine(x,y+1,R(6,28),pick([0x282653,0x292356,0x1e214b]));
}
for(let x=0;x<320;x++)if(x<67||x>263){
  const base=177-Math.floor(11*Math.sin(x*.063+1));
  rect(x,base,1,181-base,0x101733);
  if(rnd()<.16)pine(x,base+4,R(10,25),0x111735);
}
for(let i=0;i<85;i++){
  const x=pick([R(0,34),R(286,319)]),y=R(168,182);
  oval(x,y,R(2,9),R(3,9),pick([0x0e1836,0x18214a,0x101837]));
  if(i%2===0)p(x,y-4,0xffc862);
}
img.set(sky.a,65536);
const areas=[[58600,65536],[123136,131072],[188672,196608],[254208,262095]];
function sprite(id,frame){
  const size=frame.a.length+2,bank=areas.find(([a,b])=>b-a>=size);
  if(!bank||img[54000+id])throw Error('sprite allocation: '+id+' '+JSON.stringify(areas));
  const ptr=bank[0];img[54000+id]=ptr;img[ptr]=frame.w;img[ptr+1]=frame.h;
  img.set(frame.a,ptr+2);bank[0]+=size;
}
function flip(frame){
  const dst=pixels(frame.w,frame.h);
  for(let y=0;y<frame.h;y++)for(let x=0;x<frame.w;x++)dst.p(frame.w-1-x,y,frame.get(x,y));
  return dst;
}
function cat(k,echo){
  const f=pixels(20,21);
  const pal=echo?[0x163553,0xacfff1,0x72e8eb,0x327396,0x46d5f6,0x0e426b,0xf7ffba]:
    [0x241d42,0xfff3cf,0xf5b888,0x8b4f6c,0xe94744,0x9e2847,0xffbd43];
  const [ink,warm,shade,fur,red,dark,gold]=pal;
  const art=[
    '    ##        ##    ',
    '    #w##    ##w#    ',
    '    #wss####ssw#    ',
    '    #swwwwwwwww#    ',
    '   #swwwwwwwwwww#   ',
    '   #swwwwwwwwwww#   ',
    '   #swwww#www#ww#   ',
    '   #swwww#www#ww#   ',
    '   #sswwwwwwwwww#   ',
    '    #sssswwwwww#    ',
    '     #rrrrrrrr#     ',
    '     #drddrdg#      ',
    '    #ff#wwwww#      ',
    '    #ss#wwwsws#     ',
    '    #sf#swwsws#     ',
    '     #sssssss#      ',
    '      #######       '];
  const dy=k===2||k===4?1:0;
  const colors={'#':ink,w:warm,s:shade,r:red,d:dark,g:gold,f:fur};
  const tail=3+(k%3);
  f.line(7,15,2,tail+10,ink);f.line(2,tail+10,1,tail+7,ink);
  f.rect(1,tail+8,3,4,ink);f.rect(2,tail+8,1,3,warm);f.line(3,tail+11,7,15,shade);
  art.forEach((s,y)=>[...s].forEach((c,x)=>{if(colors[c])f.p(x+1,y+dy,colors[c])}));
  f.line(7,10+dy,2,10+(k%2)*2,red);f.line(7,11+dy,3,11+(k%2)*2,dark);
  f.rect(1,9+(k%2)*2,3,2,red);
  f.p(12,8+dy,fur);f.p(13,8+dy,fur);f.p(9,8+dy,red);f.p(16,8+dy,red);
  if(k===1)for(const x of [10,14]){f.p(x,6,warm);f.p(x+1,7,ink)}
  const legs=k===3||k===5?[5,14]:k===2?[9,11]:[7,12];
  for(const x of legs){
    f.rect(x,16+dy,4,4-dy,ink);f.rect(x+1,16+dy,2,3-dy,shade);f.p(x+2,18,warm);
  }
  if(echo)for(let y=0;y<f.h;y+=3)for(let x=0;x<f.w;x++)if(f.get(x,y))f.p(x,y,blend(f.get(x,y),0x2887af,.35));
  return f;
}
for(let k=0;k<6;k++)for(let e=0;e<2;e++){
  const f=cat(k,e);sprite(1+e*12+k,f);sprite(7+e*12+k,flip(f));
}
// Floating basalt with moss, colored strata, tiny flowers and hanging vines.
for(let k=0;k<9;k++){
  const f=pixels(16,27);
  for(let i=0;i<16;i++){
    const s=13+Math.floor(4*Math.sin((i+k)*.31))+R(0,3);
    const end=(k<3?Math.max(0,7-i):k>5?Math.max(0,i-8):0);
    f.rect(i,0,1,Math.max(6,s-end),0x13172e);
    f.rect(i,3,1,Math.max(2,s-end-6),pick([0x262041,0x251e40,0x252346]));
    f.rect(i,4,1,R(1,5),pick([0x503755,0x663d59,0x4d3753]));
  }
  for(let i=0;i<9;i++){
    const x=R(0,14),y=R(4,11);f.rect(x,y,R(1,4),1,pick([0x905566,0x392447,0x181832]));
  }
  for(let i=0;i<16;i++){
    f.rect(i,1,1,R(2,5),0x185461);
    f.rect(i,1,1,R(1,3),pick([0x33896f,0x46ac80,0x629a6c]));
    f.p(i,0,pick([0xedc67e,0xb0d978,0xffdd92,0x83d28a]));
  }
  for(let j=0;j<3;j++){
    const x=R(0,15),n=R(5,23);
    f.rect(x,3,1,n,0x19505a);
    for(let i=5;i<n+2;i+=3)f.p(x+pick([-1,1]),i,pick([0x49a587,0x237477]));
  }
  sprite(30+k,f);
}
for(let k=0;k<7;k++){
  const f=pixels(16,10);
  for(let i=0;i<12;i++){
    const x=R(1,14),n=R(1,5);
    f.line(x,9,x-1,10-n,pick([0x245d64,0x358984,0x7cbe7d]));
    if(i%3===0){f.p(x-1,9-n,pick([0xffc956,0xff878c,0xffedaf]));f.p(x,9-n,0xffebbc);}
  }
  sprite(41+k,f);
}
const tower=pixels(42,69);
for(let i=0;i<43;i++){
  const a=6+(i>>3);
  tower.rect(21-a,23+i,2*a+1,1,0x211c40);
  tower.rect(22-a,23+i,a*2-1,1,i>10&&i<21?0xac3d56:0xa37681);
  tower.rect(22-a,23+i,a,1,i>10&&i<21?0xe85d4a:0xf8d7ad);
  tower.rect(22-a,23+i,2,1,i>10&&i<21?0xfa874b:0xffecbe);
  tower.rect(19+a,23+i,2,1,0x514164);
}
for(const y of [29,39,49]){
  tower.rect(19,y,4,6,0x2c2447);tower.rect(20,y+1,2,4,0xffab4f);
}
tower.rect(8,64,27,5,0x211c40);tower.rect(8,64,27,1,0xbe766c);
tower.rect(16,57,9,11,0x271d40);tower.oval(20,58,4,3,0x282042);
tower.rect(18,58,5,10,0x77405c);tower.p(22,62,0xffc468);
tower.rect(10,21,23,4,0x151b38);tower.rect(9,21,25,1,0xf49162);
tower.rect(13,12,17,9,0x202141);tower.rect(15,13,13,7,0x4c4772);
for(let i=0;i<9;i++)tower.rect(12+i,12-i,19-2*i,1,i<2?0x2c2247:0xb13451);
tower.rect(21,1,1,6,0x201b41);tower.rect(22,1,7,3,0xff694c);tower.p(29,1,0xe85451);
for(let i=0;i<4;i++)tower.rect(10+i*7,18,1,4,0x151c36);
sprite(50,tower);
const light=pixels(19,13);
light.oval(9,6,9,5,0xff9c4c);light.rect(3,3,13,7,0xffda6a);
light.rect(5,3,9,7,0xfffac0);light.rect(0,6,19,1,0xfff4ab);sprite(51,light);
for(let j=0;j<=1;j++){
  const f=pixels(24,7),a=j?0x91ffe3:0xffb138;
  f.rect(0,5,24,2,0x241a3e);f.rect(2,j?4:2,20,j?2:4,j?0x148b8c:0xa7533c);
  f.rect(3,j?4:1,18,2,a);f.rect(8,j?4:1,8,1,0xfff6b0);
  sprite(52+j,f);
  const b=pixels(16,8);
  if(j){
    b.rect(0,1,16,4,0x137786);b.rect(0,0,16,2,0x8dfff1);b.rect(2,2,11,1,0x4dccd0);
    for(let k=1;k<16;k+=4)b.rect(k,5,2,R(1,3),0x187e99);
  }else for(let k=0;k<16;k+=4)b.rect(k,1,2,1,0xe8adac);
  sprite(54+j,b);
}
for(let k=0;k<3;k++){
  const f=pixels(9,9);f.oval(4,4,3,3,0xf37b42);f.oval(4,4,2,2,0xffcc54);
  f.rect(4,0,1,9,0xffef90);f.rect(0,4,9,1,0xffef90);f.oval(4,4,1,1,0xfffee7);
  if(k===1)for(let i=0;i<9;i++){f.p(0,i,0);f.p(1,i,0);f.p(7,i,0);f.p(8,i,0)}
  if(k===2)for(let i=0;i<9;i++)for(let j=0;j<9;j++)if(f.get(i,j))f.p(i,j,0x77fff5);
  sprite(56+k,f);
}
const post=pixels(12,26);post.rect(2,2,2,24,0x211e3c);post.rect(2,1,9,2,0x211e3c);
post.rect(8,2,1,4,0x311e40);post.rect(6,6,5,7,0x873249);
post.rect(6,7,5,4,0xff8651);post.rect(7,7,3,4,0xffed84);post.rect(6,5,5,1,0x392046);
sprite(59,post);
for(let k=0;k<4;k++){
  const f=pixels(9,5);
  f.line(0,k,4,4,0x2a224b);f.line(4,4,8,k,0x2a224b);f.p(4,3,0x30214c);
  sprite(60+k,f);
}
const spark=pixels(3,3);spark.rect(1,0,1,3,0xffdb77);spark.rect(0,1,3,1,0xffdb77);spark.p(1,1,0xfffcec);sprite(64,spark);
const petals=pixels(8,5);petals.line(1,0,5,3,0xff9175);petals.line(3,0,7,3,0xefd589);sprite(65,petals);
const atlas={free:areas.map(([a,b])=>[a,b]),sprites:Array.from(img.slice(54000,54100)).filter(Boolean).length};
fs.writeFileSync('build/art.bin',img);
fs.writeFileSync('results/atlas.json',JSON.stringify(atlas,null,2));
console.log(atlas);
