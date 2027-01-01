import {courses} from './course.js'
import {tracks,isDownhill} from './catalog.js'
import {prefs,best} from './store.js'
import {icon,iconButton} from './icons.js'

const tips=[
 ['110° 右弯接 85° 左弯。第一个弯出了弯心就开始回正，等车头摆直再向左。','两个掉头弯之间有 79 米。第一个弯松漂移拿小喷，经过蓝色加速带后向左起漂。','入弯先靠右，让整车对准绿色入口。贴着内侧通过分隔栏，再回到大路。'],
 ['进隧道前点刹。右转掉头后留在路面右半边，给下一个左弯留出空间。','两个直角弯中间只有 13 米。先向左，出弯时松方向，接着向右打方向。','第一个发卡弯向左。出口到下一个发卡弯只有 31 米，先收住车尾再反向起漂。'],
 ['首个右弯后立即向左掉头，随后再向右。先练好三次换向，再试着提速。','连续右转 270° 上桥。保持漂移，间歇松开方向，避免越转越紧。','右转后立刻接 195° 左回头。右弯后半段就要准备向左反打，别急着喷氮气。'],
 ['左右交替四个 174° 发卡弯。入弯前短刹，车头对准出口后松开漂移。','绕塔向右下坡 495°。漂移中短松方向拉开弧线，靠近外栏时再轻点刹车。','进冰洞前右转，出洞前向左掉头。把氮气留到第二个弯道的出口。'],
 ['从左弯开始，左右交替六次。第二对弯只隔 24 米，松掉方向收车尾，马上反打。下坡时刹车要早一点。','右弯出口到 152° 左掉头只隔约 18 米。先把车摆直，再向左起漂，松开漂移后再开氮气。','先向左靠，穿过山脚绿门。弯中轻点方向控制半径，车尾离开分隔栏以后再加速。'],
 ['向左入弯再向右折返。看准灯塔方向，在最后一个左弯出口摆直车头。','左转 185°。车头转过半圈后稍松方向，注意海底隧道内的下一组灯带。','从右发卡接左、右两个急弯。第一弯过早开氮气容易冲墙，等第三个弯的出口再加速。'],
 ['先右后左，前两弯下坡，方向回正就准备反打。第三个弯到最后一个左弯只隔约 23 米。','冲过沙丘后先右转。两个 170° 发卡之间留一点刹车距离，出第二个弯再开氮气。','上坡靠右，对准日冕下的绿门。入弯前点刹，别让车尾扫到左侧的分隔栏。'],
 ['四次交替掉头。先右转，第二次向左时提早收油。最后一弯出口能看到磁轨。','右、左、右三次快速换向。中间直道只有 16 米，先摆正车头，别急着用小喷。','进桥前先向左并线，轻点刹车。穿过近道后把车摆直再上跳台。'],
 ['起步向右，注意第二个左弯。第四个发卡的入口只隔 23 米，连续反打时压住速度。','顺时针下降一圈又四分之一。持续按漂移，接近内栏时略松方向，出口朝右。','爬坡阶段从左侧进入绿色窄道，提前稳住方向。出口接长跳台，别朝右侧护栏甩尾。']
]
export function elevation(c){
 const ys=c.frames.map(f=>f.p[1])
 return [Math.min(...ys),Math.max(...ys)]
}
export function profile(c,selected){
 const [low,high]=elevation(c)
 const p=c.frames.filter((_,j)=>j%10===0).map(f=>f.p[1]-low)
 const n=p.length
 const d='M'+p.map((y,j)=>(520*j/(n-1)).toFixed(1)+','+(49-43*y/(high-low)).toFixed(1)).join(' L')
 return `<svg aria-label="海拔变化曲线" class="height-graph" viewBox="0 0 520 52" preserveAspectRatio="none">
   <path d="${d}V52H0Z" fill="currentColor" opacity=".11"/>
   <path d="${d}" stroke="currentColor" stroke-width="2" fill="none"/>
   ${selected?`<rect x="${520*selected.begin/c.length}" y="0" width="${520*(selected.end-selected.begin)/c.length}" height="52" fill="currentColor" opacity=".19"/>`:''}
 </svg>`
}
export function routeSvg(c,selected=-1,animated=false){
 const W=520,H=351
 const flat=p=>[p[0]+p[1]*.075,p[2]-p[1]*.27]
 const pt=c.frames.map(f=>flat(f.p)),xs=pt.map(a=>a[0]),ys=pt.map(a=>a[1])
 const left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top
 const k=Math.min((W-55)/w,(H-44)/h)
 const P=s=>{
    const [x,y]=flat(c.at(s).p)
    return [+(W*.5+(x-left-.5*w)*k).toFixed(1),+(H*.5+(y-top-.5*h)*k).toFixed(1)]
 }
 const path=(a,b)=>{
    let p=[]
    const count=Math.ceil((b-a)/4.26)
    for(let j=0;j<=count;j++)p.push(P(a+j/count*(b-a)).join(','))
    return 'M'+p.join('L')
 }
 const r=path(0,c.length)+(c.pointToPoint?'':'Z')
 const base=selected<0?'#dfedff':'#7c91c0'
 const turnClass=t=>t.cut?'#b6ff69':t.degrees>=141?'#ffb047':base
 const stripe=(route,col,width)=>`<path d="${route}" fill="none" stroke="${col}" stroke-width="${width}"/>`
 const stage=c.practice[selected]
 let html=`<svg class="route-map" role="img" aria-label="${tracks[c.index].name}赛道图" viewBox="0 0 ${W} ${H}" fill="none" stroke-linejoin="round" stroke-linecap="round">`
 html+='<g transform="translate(0 4)">'+stripe(r,'#111933',14)+stripe(r,'#24446b',10)+'</g>'
 html+=stripe(r,'#050b1c',13)
 if(stage)html+=stripe(path(stage.begin,stage.end),'#06bed5',12.4)
 html+=stripe(r,base,5.6)
 for(const t of c.turns)if(t.cut||t.degrees>=141){
    html+=stripe(path(t.start,t.end),turnClass(t),6.3)
 }
 if(c.index===2||c.index===3||c.index===5||c.index===8){
    const range=c.index===8?[c.anchor(12.85),c.anchor(13.31)]:c.index===5?[c.anchor(16.66),c.anchor(16.93)]:c.index===2?[c.anchor(8.15),c.anchor(8.61)]:[c.anchor(18.73),c.anchor(19.08)]
    html+=stripe(path(...range),'#0d132d',11)+stripe(path(...range),base,5.7)
 }
 if(stage){
    html+=stripe(path(stage.begin,stage.end),'#a7fcff',3)
 }
 if(c.pointToPoint){
   html+=`<circle cx="${P(0)[0]}" cy="${P(0)[1]}" r="7" fill="#42fff6" stroke="#07132c" stroke-width="3"/>`
 }
 const flag=P(c.pointToPoint?c.length:0)
 html+=`<g transform="translate(${flag})"><rect x="-10" y="-4" width="20" height="8" fill="#05061a" stroke="#eefdff" stroke-width="1"/><path d="M-10 -4H-5V0H0V-4H5V0H10V4H5V0H0V4H-5V0H-10Z" fill="#fff"/></g>`
 for(let s=76;s<c.length-44;s+=229){
    let [x,y]=P(s),[a,b]=P(s+4),ang=Math.atan2(b-y,a-x)*180/Math.PI
    html+=`<path transform="translate(${x} ${y}) rotate(${ang.toFixed(2)})" d="M-3 -3.4L1.6 0L-3 3.4" fill="none" stroke="#10224b" stroke-width="2.13"/>`
 }
 for(const p of c.pads)if(p.jump){
    html+=`<path transform="translate(${P(p.s)})" d="M0-7L7 0L0 7L-7 0Z" fill="#ff4f9d" stroke="#18112b" stroke-width="1.6"/>`
 }
 c.practice.forEach((t,i)=>{
    const a=P(t.turns[0].s),focus=i===selected
    html+=`<g transform="translate(${a})"><circle r="12" fill="#090c29" stroke="${focus?'#21ffff':'#bedfff'}" stroke-width="2"/><text text-anchor="middle" fill="${focus?'#27feff':'white'}" font-family="Dash" font-size="15" y="5">${i+1}</text></g>`
 })
 if(stage&&animated)html+=`<circle r="4.7" fill="white" stroke="#13ddff" stroke-width="2"><animateMotion path="${path(stage.begin,stage.end)}" dur="${Math.max(2.7,(stage.end-stage.begin)/118)}s" repeatCount="indefinite"/></circle>`
 return html+'</svg>'
}
function descentOverview(road){
 const length=road.valley
 return {
   index:road.index,length,pointToPoint:true,at:s=>road.at(s),
   frames:road.frames.slice(0,Math.ceil(length/road.step)),
   practice:road.practice.map(stage=>({...stage,end:Math.min(stage.end,length)})),
   turns:road.turns.filter(t=>t.start<length),
   cuts:road.cuts.filter(t=>t.a<length),
   pads:road.pads.filter(t=>t.s<length)
 }
}
export function guidePanel(d,idx){
 const c=isDownhill(d)?descentOverview(courses[d.track]):courses[d.track],t=tracks[d.track],lesson=c.practice[idx]
 const [low,high]=elevation(c)
 const stat=(n,label)=>`<div><strong>${n}</strong><span>${label}</span></div>`
 return `<div class="dialog-title"><h2><span class="slash"></span>${t.name}</h2><em>${c.pointToPoint?'单程下山':'TRACK 0'+(d.track+1)}</em>${iconButton('close','close','返回选图')}</div>
 <div class="scroller route-panel" style="--track:${t.color}">
   <div class="overview">
     ${routeSvg(c,idx,prefs.motion)}
     <div class="map-legend"><span>起终点</span><span>发卡与回旋</span><span>近道</span><span>跳板</span></div>
     ${profile(c,lesson)}
   </div>
   <div class="route-select">
     <div class="course-numbers">${stat((c.length/1000).toFixed(2),'公里')}${stat(c.turns.length,'弯道')}${stat(c.cuts.length,'近道')}${stat(Math.round(high-low)+' m','高差')}</div>
     <div class="route-heading">选一个路段练习</div>
     ${c.practice.map((seg,i)=>{
        const time=best({...d,mode:2,exercise:i})?.time
        return `<button type="button" class="stage-chip" data-do="previewStage" data-idx="${i}" aria-pressed="${i===idx}"><i>${i+1}</i><span>${seg.name}</span><small>${Math.round(seg.end-seg.begin)} m</small>${time?icon('check'):icon('next')}</button>`
     }).join('')}
     <p class="stage-note">${tips[d.track][idx]}</p>
   </div>
 </div>
 <div class="dialog-foot"><button class="secondary" type="button" data-do="close">${icon('back')}返回选图</button><button type="button" class="secondary watch" data-do="showDemo">${icon('resume')}看示范</button><button type="button" class="primary" data-do="tryStage">练习这一段${icon('drift')}</button></div>`
}

