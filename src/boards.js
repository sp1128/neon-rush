import {canvas2d,rand,PI,TAU,lerp} from './util.js'
import {tex} from './geo.js'
import {tracks} from './catalog.js'

let kit
const white='#efffff',cyan='#3aeaff',pink='#ff157d',lime='#d7ff34',blue='#3730be',ink='#070725'
function letter(c,v,x,y,w,h,fill=white,font='900 140px Dash',skew=-.17){
 c.save()
 c.font=font
 c.fillStyle=fill
 const m=c.measureText(v)
 let scaleY=h/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||1)
 c.translate(x,y+h)
 c.transform(1,0,skew,1,0,0)
 c.scale(w/m.width,scaleY)
 c.fillText(v,0,-m.actualBoundingBoxDescent)
 c.restore()
}
function polygon(c,points,col){
 c.fillStyle=col;c.beginPath()
 for(let p of points)c.lineTo(...p)
 c.closePath();c.fill()
}
function stripe(c,x,y,w,h,col){
 polygon(c,[[x+h*.32,y],[x+w+h*.32,y],[x+w,y+h],[x,y+h]],col)
}
function chevron(c,x,y,w,h,col){
 polygon(c,[[x,y],[x+.46*w,y],[x+w,y+h*.5],[x+.46*w,y+h],[x,y+h],[x+.53*w,y+h*.5]],col)
}
function cat(c,x,y,r,col){
 c.save();c.translate(x,y);c.scale(r/100,r/100)
 for(let s of [-1,1]){
   c.save();c.scale(s,1)
   polygon(c,[[0,-48],[44,-51],[104,-106],[84,-19],[95,10],[46,78],[0,99]],col)
   polygon(c,[[0,-41],[43,-42],[81,-76],[69,-20],[83,4],[45,58],[0,90]],ink)
   polygon(c,[[0,-58],[48,-48],[41,-28],[13,-4],[0,33]],col)
   polygon(c,[[12,42],[22,8],[76,-20],[51,22]],col)
   polygon(c,[[23,19],[61,-3],[48,13]],white)
   polygon(c,[[0,65],[29,45],[26,58],[0,82]],white)
   c.restore()
 }
 c.restore()
}
function labelAtlas(){
 let c=canvas2d(2048,2048,false),parts={}
 c.fillStyle=ink;c.fillRect(0,0,2048,2048)
 function draw(id,x,y,w,h,fn){
   parts[id]=[x+2,y+2,w-4,h-4]
   c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip()
   fn(w,h);c.restore()
 }
 function bg(w,h,col=ink){c.fillStyle=col;c.fillRect(0,0,w,h)}
 function grad(w,h,a,b){
   let l=c.createLinearGradient(0,0,w,h);l.addColorStop(0,a);l.addColorStop(1,b);bg(w,h,l)
 }
 function stripes(w,h){
   for(let s=0;s<9;s++)stripe(c,w-218+s*24,0,11,h,pink)
 }
 const cn='900 144px Han, sans-serif'
 draw('gate',0,0,1536,256,(w,h)=>{
   bg(w,h);c.fillStyle=cyan;c.fillRect(0,0,w,9);c.fillStyle=pink;c.fillRect(0,h-10,w,9)
   letter(c,'NEON',291,49,434,151,white)
   letter(c,'RUSH',759,49,441,151,cyan)
   for(let s=0;s<3;s++){
     chevron(c,22+s*68,54,110,145,s===2?white:cyan)
     c.save();c.translate(w,0);c.scale(-1,1);chevron(c,22+s*68,54,110,145,s===2?white:pink);c.restore()
   }
 })
 draw('check',1536,0,256,128,(w,h)=>{
   for(let i=0;i<8;i++)for(let j=0;j<4;j++){
     c.fillStyle=(i+j)%2?white:ink;c.fillRect(i*32,j*32,32,32)
   }
 })
 draw('finish',1536,128,512,128,(w,h)=>{
   bg(w,h,'#100d25')
   for(let i=0;i<3;i++)for(let j=0;j<5;j++){
      c.fillStyle=(i+j)%2?white:ink
      c.fillRect(3+i*24,4+j*24,24,24)
      c.fillRect(w-27-i*24,4+j*24,24,24)
   }
   stripe(c,95,16,7,94,'#ff7946')
   letter(c,'FINISH',134,24,252,80,white)
   stripe(c,391,16,7,94,'#ff7946')
 })
 draw('neon',0,256,1024,256,(w,h)=>{
   bg(w,h,'#131032')
   for(let i=0;i<6;i++)stripe(c,i*30-55,0,17,h,cyan)
   letter(c,'极夜竞速',212,46,560,153,white,cn)
   stripes(w,h)
 })
 draw('rush',1024,256,1024,256,(w,h)=>{
   bg(w,h,cyan)
   letter(c,'N',65,45,160,169,ink);letter(c,'R',239,45,160,169,ink)
   letter(c,'N E O N',511,47,421,62,ink,'800 90px Tech')
   letter(c,'R U S H',498,141,416,62,ink,'800 90px Tech')
   stripe(c,430,39,5,180,ink)
 })
 draw('cat',0,512,768,384,(w,h)=>{
   grad(w,h,'#2c1262','#ae003c')
   for(let j=0;j<7;j++)stripe(c,j*45-25,0,29,h,'#1a082e')
   cat(c,187,192,134,pink)
   letter(c,'VOLT',373,74,322,109,white)
   letter(c,'雷霆驱动',361,219,319,71,white,cn)
 })
 draw('nova',768,512,768,384,(w,h)=>{
   grad(w,h,'#0090e2','#1a1367')
   for(let i=0;i<10;i++)chevron(c,470+i*36,0,211,h,i%2?cyan:'#1151bf')
   letter(c,'NOVA',29,65,406,151,white)
   letter(c,'S Y S T E M S',38,250,379,45,cyan,'800 100px Tech')
 })
 draw('turn',1536,512,512,384,(w,h)=>{
   bg(w,h,'#100c25')
   for(let j=0;j<3;j++)chevron(c,j*155+9,43,181,294,white)
 })
 for(let i=0;i<tracks.length;i++){
   draw('course'+i,0,896+64*i,1024,64,(w,h)=>{
     c.scale(1,4/9);h=144
     bg(w,h)
     let col=[cyan,'#ff7141','#7cfcff','#94ffad','#ff7550','#55ffd5'][i]||tracks[i].color
     stripe(c,-12,0,141,h,col)
     letter(c,'0'+(i+1),14,29,111,88,ink,'900 120px Dash')
     letter(c,tracks[i].name,189,33,344,76,white,cn)
     letter(c,tracks[i].en,579,47,399,48,col,'800 90px Tech')
   })
 }
 const text=['极夜','星港','动力','曙光','光年','极速','超频','巅峰']
 for(let i=0;i<8;i++)draw('ad'+i,1024+(i%4)*256,896+Math.floor(i/4)*576,256,576,(w,h)=>{
   let col=[cyan,pink,white,lime,cyan,white,white,lime][i]
   grad(w,h,['#1f0a7e','#270746','#e8005d','#df134e'][i%4],'#0c0932')
   c.strokeStyle=col;c.lineWidth=6;c.strokeRect(10,10,236,556)
   for(let j=0;j<2;j++)letter(c,text[i][j],31,52+j*214,198,194,col,cn,0)
   letter(c,'NEON   //   0'+(i+1),41,498,171,23,white,'800 75px Tech',0)
 })
 draw('arc',0,1472,512,576,(w,h)=>{
   grad(w,h,blue,'#0c073e')
   cat(c,256,239,177,cyan)
   letter(c,'V O L T',77,463,359,58,pink)
 })
 draw('inside',512,1472,512,160,(w,h)=>{
    bg(w,h,'#b9ff3f')
    for(let i=0;i<3;i++)chevron(c,7+i*33,15,62,133,ink)
    letter(c,'近道',172,34,175,87,ink,cn)
    for(let i=0;i<3;i++)chevron(c,378+i*33,15,62,133,ink)
 })
 for(let q=0;q<2;q++)draw(q?'hairpin':'turn90',512+256*q,1632,256,256,(w,h)=>{
    bg(w,h,'#0c0e25')
    c.strokeStyle='#ffc534';c.lineWidth=9
    c.strokeRect(8,8,w-16,h-16)
    c.strokeStyle=white;c.lineWidth=27
    c.beginPath()
    if(q){c.moveTo(67,207);c.lineTo(67,110);c.arc(128,110,61,PI,TAU);c.lineTo(189,151)}
    else {c.moveTo(63,209);c.lineTo(63,122);c.arc(91,122,28,PI,1.5*PI);c.lineTo(158,94)}
    c.stroke()
    polygon(c,q?[[145,135],[232,135],[189,207]]:[[144,44],[222,94],[144,144]],white)
 })
 draw('cuthead',512,1888,160,160,(w,h)=>{
    bg(w,h,ink)
    for(let j=-2;j<6;j++)stripe(c,-53+36*j,0,17,160,'#ffe563')
 })
 for(let j=0;j<2;j++)draw('distance'+j,672+176*j,1888,176,160,(w,h)=>{
    bg(w,h,white)
    letter(c,j?'50':'100',12,19,151,95,ink,'900 127px Dash',-.038)
    c.fillStyle=j?pink:blue;c.fillRect(0,129,w,33)
 })
 const atlas=tex(c,4)
 return {atlas,parts,paint:windowTexture()}
}
function windowTexture(){
  const c=canvas2d(512,1024,false),r=rand(716)
  c.fillStyle='#0e1434';c.fillRect(0,0,512,1024)
  for(let i=0;i<64;i++){
    let color=['#2263be','#c3dfff','#97a4ff','#1b2861','#162661','#1a3369','#2e5498','#f6919b','#553d91'][r()*9|0]
    if(r()>.8){c.fillStyle='#090e28';c.fillRect(0,i*16,512,16);continue}
    let fill=r()*.84
    for(let j=0;j<32;j++){
      if(r()>fill)continue
      c.fillStyle=color;c.globalAlpha=.26+r()*.74
      c.fillRect(16*j,i*16,13,10)
      c.fillStyle='#cdffff';c.globalAlpha=r()*.28;c.fillRect(16*j,i*16,12,2)
    }
    c.globalAlpha=1
    if(r()<.13){c.fillStyle='#17255a';c.fillRect(0,i*16+12,512,3)}
  }
  for(let i=0;i<18;i++){
    c.fillStyle=r()<.5?'#1921565a':'#090d1f97'
    c.fillRect(r()*512,0,3+r()*30,1024)
  }
  let t=tex(c,2)
  return t
}
export function boards(){return kit??(kit=labelAtlas())}
export function sign(g,name,lt,rt,rb,lb,c=0xffffff){
 const [x,y,w,h]=boards().parts[name]
 const l=x/2048,r=(x+w)/2048,t=1-y/2048,b=1-(y+h)/2048
 g.quad(lt,rt,rb,lb,c,2,[l,t,r,t,r,b,l,b])
}
