import {studioMarkup} from './studio.js'
import {presets,totalKm,totalBends} from './itinerary.js'
import {icon,iconButton,wordmark,arrows,emblem} from './icons.js'
import {cars,paints,modes,tracks,difficulties,isDownhill,grades,linked,validSeries} from './catalog.js'
import {prefs,best,history} from './store.js'
import {album,pickSong} from './music.js'
import {report,toughest} from './debrief.js'
import {courses} from './course.js'
import {timeText,pad} from './util.js'
import first from '../assets/track0.webp'
import second from '../assets/track1.webp'
import third from '../assets/track2.webp'
import fourth from '../assets/track3.webp'
import fifth from '../assets/track4.webp'
import sixth from '../assets/track5.webp'
import seventh from '../assets/track6.webp'
import eighth from '../assets/track7.webp'
import ninth from '../assets/track8.webp'
export const thumbs=[first,second,third,fourth,fifth,sixth,seventh,eighth,ninth]
export const $=id=>document.getElementById(id)
export const action=(id,str,cl='')=>`<button type="button" class="${cl}" data-do="${id}">${str}</button>`
export const isTouch=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&!matchMedia('(pointer:fine)').matches||document.body.classList.contains('touch')
export const clickKey=(key,text)=>`<span class="hotkey"><kbd>${key}</kbd>${text}</span>`
export const hintKeys=()=>`<span class="hotkey"><kbd>A</kbd><kbd>D</kbd>转向</span>${clickKey('空格','漂移')}${clickKey('Shift','氮气')}`
const icons=[['record','trophy','个人战绩'],['sound','sound','音效'],['guide','help','操作说明'],['settings','settings','游戏设置'],['expand','expand','全屏']]
export function install(){
 $('home').innerHTML=`
 <div id="scrub" aria-hidden="true"></div>
 <header>${wordmark}<nav aria-label="功能"><button type="button" id="wideToggle" class="square" data-do="orientation" hidden>${icon('turnPhone')}<span>竖屏</span></button>${icons.map(a=>iconButton(...a)).join('')}</nav></header>
 <div class="garage-info">
   <div class="garage-label"><span class="slash"></span><span>我的车库</span><em class="lite-tag">轻量</em><span class="hair"></span><span class="count"><b id="carNo">01</b> / ${pad(cars.length)}</span></div>
   <div class="title-line"><div id="carName" aria-live="polite"></div>
     <div class="select-car">${iconButton('prev','back','上一辆赛车')}${iconButton('next','next','下一辆赛车')}</div>
   </div>
   <div id="carClass"></div>
   <div id="carStats">${['极速','加速','操控'].map((label,i)=>`<div class="stat">${icon(['speed','bolt','wheel'][i])}<span>${label}</span><div class="meter"><i></i></div><b></b></div>`).join('')}</div>
   <div class="paint-label"><span>车身涂装</span><span class="hair"></span><span id="paintName"></span></div>
   <div id="swatches" aria-label="选择车身涂装">${paints.map(({name,hex},i)=>`<button type="button" class="swatch" data-do="paint" data-paint="${i}" aria-label="${name}" title="${name}" style="--paint:#${hex.toString(16).padStart(6,'0')}"><i></i></button>`).join('')}</div>
 </div>
 ${studioMarkup()}
 <div class="spin-hint">${icon('rotate')}拖动查看赛车</div>
 <div class="dock">
   <button type="button" class="course-button" data-do="raceSetup" aria-label="选择赛道和比赛模式">
     <span class="course-image"><img id="coursePreview" alt=""></span>
     <span class="course-meta"><b id="courseTitle"></b><small id="courseDetails"></small></span>
     ${icon('next')}
   </button>
   <button type="button" data-do="guide" class="shortcuts">${hintKeys()}</button>
   <button type="button" class="start" data-do="start"><span>开始比赛</span>${arrows}</button>
 </div>
 `
 if(location.protocol==='http:'||location.protocol==='https:'){
    const dock=$('home').querySelector('.dock')
    dock.classList.add('local-play')
    dock.querySelector('.shortcuts').outerHTML=action('join',icon('group')+'好友对战','join-room')
 }
 if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)document.querySelector('button[data-do="expand"]').hidden=true
 syncLobby()
}
export function syncLobby(){
 const car=cars[prefs.type],track=tracks[prefs.track],paint=prefs.paints[prefs.type]
 $('carNo').textContent=pad(prefs.type+1)
 $('carName').innerHTML=`${car.name} <b>${car.tag}</b>`
 const feature=['全能过弯','转向灵活','极速领先','起步更快','漂移快充','氮气极速'][prefs.type]
 $('carClass').innerHTML=`<span>${car.series}</span><i></i>${car.type}<small>${feature}</small>`
 document.querySelectorAll('.stat').forEach((el,i)=>{
    el.querySelector('i').style.width=car.stats[i]+'%'
    el.querySelector('b').textContent=car.stats[i]
 })
 $('paintName').textContent=paints[paint].name
 document.querySelectorAll('.swatch').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===paint)))
 $('coursePreview').src=thumbs[prefs.track]
 document.querySelector('[data-do="start"] span').textContent=prefs.mode===2?'开始练习':'开始比赛'
 $('courseTitle').innerHTML=track.name+`<em>0${prefs.track+1}</em>`
 $('courseDetails').innerHTML=prefs.mode===2?'漂移练习<i></i>'+courses[prefs.track].practice[prefs.exercise].name:modes[prefs.mode].name+'<i></i>'+(prefs.mode===0?difficulties[prefs.difficulty]+'<i></i>':'')+(isDownhill(prefs)?'单程下山':prefs.laps+' 圈')
 if(linked(prefs)){
   $('courseTitle').innerHTML='多图串联<em>'+prefs.series.length+' 图</em>'
   $('courseDetails').textContent=prefs.series.map(i=>tracks[i].tag).join(' › ')+(prefs.precision?' · 窄门':'')
 }else if(prefs.mode!==2&&prefs.precision){
    $('courseDetails').innerHTML+='<i></i>窄门'
 }
 updateSound()
}
export function updateSound(){
 let b=document.querySelector('[data-do="sound"]')
 let value=prefs.sound&&prefs.volume>0
 b.innerHTML=icon(value?'sound':'mute')
 b.title=value?'关闭音效':'开启音效';b.setAttribute('aria-label',b.title)
}
export function outline(c,cls=''){
 let P=c.frames.filter((_,i)=>i%5===0).map(f=>[f.p[0],f.p[2]])
 let x0=Math.min(...P.map(a=>a[0])),z0=Math.min(...P.map(a=>a[1]))
 let w=Math.max(...P.map(a=>a[0]))-x0,h=Math.max(...P.map(a=>a[1]))-z0
 let points=P.map(([x,z])=>Math.round(x-x0)+','+Math.round(z-z0)).join(' ')
 return `<svg class="outline ${cls}" viewBox="-40 -40 ${w+80} ${h+80}" fill="none" aria-hidden="true"><polygon stroke="#0b0a28" stroke-width="40" stroke-linejoin="round" points="${points}"/><polygon stroke="currentColor" stroke-width="18" stroke-linejoin="round" points="${points}"/></svg>`
}
export const heading=(title,en,canClose=true)=>`<div class="dialog-title"><h2><span class="slash"></span>${title}</h2><em>${en}</em>${canClose?iconButton('close','close','关闭'):''}</div>`
export function tabs(id,labels,active){
 return `<div class="tabs">${labels.map((n,i)=>`<button type="button" data-do="${id}" data-idx="${i}" aria-pressed="${active===i}">${n}</button>`).join('')}</div>`
}
export function seriesPreview(ids){
 return `<div class="strip-plan">${ids.map((i,k)=>`<div style="--theme:${tracks[i].color}"><img alt="" src="${thumbs[i]}"><span>${pad(k+1)}</span><b>${tracks[i].name}</b></div>`).join('')}</div>`
}
export function chooseRace(d,room=false){
 const multi=Array.isArray(d.series)
 const ok=!multi||validSeries(d.series)
 const lessons=courses[d.track].practice,lesson=lessons[d.exercise||0]
 const downhill=!room&&!multi&&isDownhill(d),km=(courses[d.track].valley/1000).toFixed(2)
 const technique=lesson.cut?'提前靠向绿门，贴内侧穿过近道。':lesson.turns.length===1?'轻点方向修正漂移角度，出弯前回正。':'入弯前点刹，出弯松漂移。反向弯可以接连漂。'
 const toggle=`<button type="button" class="gate-toggle" data-do="precision" aria-pressed="${!!d.precision}"><i></i>窄门挑战</button>`
 const deck=`<div class="track-list">
   ${tracks.map((t,i)=>{
      const order=multi?d.series.indexOf(i)+1:Number(d.track===i)
      return `<button type="button" class="track-option" aria-pressed="${!!order}" data-do="course" data-idx="${i}" style="--theme:${t.color}">
       <img src="${thumbs[i]}" alt="">
       <span class="track-caption">
         <em>${pad(i+1)} / ${t.en}</em>
         <b>${t.name}</b>
         <small>${((i===d.track&&downhill?courses[i].valley:courses[i].length)/1000).toFixed(2)} KM <i></i>${grades[t.level-1]}</small>
       </span>${outline(courses[i])}
       ${i>=6?'<span class="fresh">NEW</span>':''}
       <span class="chosen">${multi?pad(order):icon('check')}</span>
      </button>`
   }).join('')}
 </div>`
 const note=multi?`<div class="sequence">
   <div class="seq-header"><strong>赛道顺序 <b>${d.series.length} / 4</b></strong><button data-do="clearSeries" type="button">清空</button></div>
   <div class="seq-list">${d.series.map((i,k)=>`<div class="seq-step" style="--theme:${tracks[i].color}">
      <i>${pad(k+1)}</i><b>${tracks[i].name}</b>
      <button type="button" title="提前一位" data-do="earlier" aria-label="${tracks[i].name}提前一位" data-idx="${k}" ${k?'':'disabled'}>${icon('back')}</button>
      <button type="button" title="移除" data-do="course" aria-label="移除${tracks[i].name}" data-idx="${i}">${icon('close')}</button>
   </div>`).join('')}
   ${d.series.length<2?'<div class="empty-leg">再选 '+(2-d.series.length)+' 张地图</div>':''}
   </div>
   <div class="presets">${presets.map((v,j)=>`<button type="button" data-do="itinerary" data-idx="${j}" aria-pressed="${String(v.series)===String(d.series)}">${v.name}</button>`).join('')}</div>
   <p class="travel-tip">点地图添加或移除，每图一圈。穿过光门继续比赛。</p>
 </div>`:`<div class="track-note"><span>${downhill?'单程 '+km+' 公里 · 16 个弯，落差 160 米。':tracks[d.track].info}</span>${room?'':action('route',icon('map')+'赛道详解','route-link')}</div>`
 const controls=`<div class="fields">
    ${room?'':`<div class="field"><span>模式</span>${tabs('mode',modes.slice(0,multi?2:3).map(m=>m.name),d.mode)}</div>`}
    ${room?'':d.mode===2?`<div class="field exercise"><span>练习路段</span>${tabs('exercise',lessons.map(x=>x.name),d.exercise)}</div>`:d.mode===0?`<div class="field"><span>对手难度</span>${tabs('level',difficulties,d.difficulty)}</div>`:`<div class="field"><span>最佳残影</span>${tabs('ghost',['关闭','开启'],+d.ghost)}</div>`}
    ${multi?'':d.mode===2?`<div class="field target"><span>目标</span><b>${lesson.cut?'无碰撞通过近道':'无碰撞完成 '+lesson.turns.length+' 个弯道的漂移'}</b></div>`:!room&&d.track===4?`<div class="field length"><span>路线</span>${tabs('length',['下山','1 圈','2 圈','3 圈'],downhill?0:d.laps)}</div>`:`<div class="field"><span>圈数</span>${tabs('laps',['1 圈','2 圈','3 圈'],d.laps-1)}</div>`}
 </div>`
 const distance=multi?totalKm(d.series):((downhill?courses[d.track].valley:courses[d.track].length*d.laps)/1000).toFixed(2)
 const gateNote=d.precision&&d.mode!==2?'红白护栏会占据半幅路面，按提示从亮绿箭头一侧通过。':''
 const goal=multi?`<span class="journey">${distance} KM<i> / </i>${totalBends(d.series)} 弯</span>`:room?`<span class="journey">${distance} KM</span>`:''
 return heading(room?'房主选图':'比赛设置',room?'HOST SETUP':'RACE SETUP')+`
 <div class="race-toolbar">${tabs('format',['单图竞速','多图串联'],+multi)}${d.mode!==2?toggle:''}</div>
 <div class="scroller setup-content${d.mode===2?' exercises':''}${multi?' route-mode':''}">
    <div class="configuration">
       ${deck}
       <div class="right-setup">${note}${controls}
       <p class="mode-note">${gateNote||(room?'保存后其他车手需要重新准备。':d.mode===2?technique:d.mode===0?'与 5 位电脑车手同场竞速，率先冲线赢得冠军。':'挑战个人最佳用时。完成比赛后，可与自己的最佳残影同跑。')}</p></div>
    </div>
 </div>
 <div class="dialog-foot">${goal}
   ${room?'':`<span class="best">${icon('trophy')}${d.mode===2?'达标最佳':'个人最佳'} <strong>${timeText(ok?best(d)?.time:null)}</strong></span>`}
   <button type="button" class="primary" data-do="apply" ${ok?'':'disabled'}>${ok?room?'同步到房间':'确认选择':'至少选两图'}${icon('check')}</button>
 </div>`
}
export function showMusic(state='off'){
  const el=$('songBox')
  if(!el)return
  const id=pickSong(prefs.track,prefs.song),song=album[id]
  const busy=state==='playing'||state==='loading'
  el.dataset.song=id
  el.dataset.state=state
  $('songName').textContent=song.title+' · '+song.style
  $('songInfo').textContent='英文'+song.singer+'  /  '+song.bpm+' BPM'
  const btn=$('songPlay')
  btn.setAttribute('aria-pressed',String(busy))
  const title=busy?'停止试听':'试听'
  btn.setAttribute('aria-label',title+'《'+song.title+'》')
  btn.innerHTML=icon(busy?'stopSong':'playSong')+(state==='loading'?'准备中':busy?'停止':'试听')
  for(const el of $('card').querySelectorAll('[data-do="song"]')){
     el.setAttribute('aria-pressed',String(Number(el.dataset.idx)===prefs.song))
  }
}
export function settings(inRace,pipe){
 const dimensions=pipe?pipe.w+' × '+pipe.h:''
 const toggle=(key,label,info='')=>`<div class="field switch-row"><span>${label}${info?`<small>${info}</small>`:''}</span><button type="button" data-do="toggle" data-key="${key}" role="switch" aria-label="${label}" aria-checked="${prefs[key]}"><i></i></button></div>`
 const touch=isTouch()
 const slider=(key,label,min=0)=>{
    const n=Math.round((key==='volume'&&!prefs.sound?0:prefs[key])*100)
    return '<div class="field"><span>'+label+'</span><div class="slider"><input id="'+key+'" type="range" aria-label="'+label+'" min="'+min+'" max="100" value="'+n+'"><b id="'+key+'Text">'+n+'%</b></div></div>'
 }
 const section=(id,title)=>'<h3 class="pref-head" id="section'+id+'">'+title+'</h3>'
 return heading('游戏设置','SETTINGS  /  3.1')+`
 <div class="scroller">
    ${section(0,'驾驶操控')}
    ${touch?'<div class="field"><span>按键布局</span>'+tabs('padStyle',['手游','原版'],prefs.padStyle)+'</div>':''}
    ${touch?'<p class="pref-note">'+(prefs.padStyle?'左手方向和刹车，右手漂移。上滑点刹，向左滑接小喷。':'左手控制方向。右手按漂移，左滑点刹，斜向左上滑接小喷，上方是氮气。')+'双击漂移可快速出弯。</p>':''}
    <div class="field"><span>转向灵敏度</span>${tabs('sensitivity',['轻缓','标准','灵敏'],[.81,1,1.21].indexOf(prefs.sensitivity))}</div>
    <div class="field"><span>漂移灵敏度</span>${tabs('driftStyle',['柔和','标准','灵敏'],prefs.driftStyle)}</div>
    <div class="field"><span>出弯小喷</span>${tabs('miniMode',['自动首喷','手动'],+prefs.manualMini)}</div>
    ${touch?'<div class="field"><span>按键大小</span>'+tabs('buttonSize',['紧凑','标准','加大'],prefs.buttonSize)+'</div>'+slider('keyOpacity','按键不透明度',35):''}
    ${toggle('assist','转向回正','松开方向后快速收住侧滑')}
    ${toggle('auto','自动加速','关闭后需持续踩油门')}
    ${navigator.vibrate&&touch?toggle('vibration','触控振动'):''}
    ${section(1,'声音')}
    <div class="field tone-pick"><span>喷射音色</span>${tabs('boostTone',['低沉涡轮','轻柔气流'],prefs.boostTone)}</div>
    <div class="field audition"><span>试听</span><div class="tabs">${['小喷','双喷','氮气'].map((n,i)=>'<button type="button" data-do="listen" data-idx="'+i+'">'+icon('sound')+n+'</button>').join('')}</div></div>
    ${slider('boostVolume','喷射声')}
    ${slider('volume','总音量')}
    ${slider('motorVolume','引擎声')}
    ${slider('effectsVolume','其他音效')}
    ${section(3,'比赛配乐')}
    <div class="music-choices">${tabs('song',['随赛道',...album.map(s=>s.title)],prefs.song)}</div>
    <div id="songBox">
      <div class="song-bars" aria-hidden="true">${'<i></i>'.repeat(7)}</div>
      <div class="song-words" aria-live="polite"><strong id="songName"></strong><small id="songInfo"></small></div>
      <button class="song-play" type="button" data-do="listenMusic" id="songPlay"></button>
    </div>
    ${toggle('music','比赛音乐')}
    ${slider('musicVolume','音乐音量')}
    ${section(2,'画面和视角')}
    ${touch?'<div class="field"><span>手机方向</span>'+tabs('displayMode',['自动横屏','跟随设备'],prefs.landscape?0:1)+'</div>':''}
    <div class="field"><span>跟车视角</span>${tabs('cameraPref',touch?['竞速','远景','近景']:['标准','远景'],touch?prefs.camera:+(prefs.camera===1))}</div>
    <div class="field quality"><span>画面质量<small class="resolution" id="resolution">${dimensions}</small></span>${tabs('quality',['自动','流畅','高清','超清','极致'],['auto',0,1,2,3].indexOf(prefs.quality))}</div>
    ${toggle('hints','弯道提示','显示起漂时机和路面引导线')}
    ${toggle('motion','动态镜头','加速时的视角变化和震动')}
    ${inRace?'':'<div class="field"><span>显示模式<small>'+(document.body.classList.contains('lite')?'当前使用轻量画面':'低性能设备可切换为轻量画面')+'</small></span>'+action('renderer',document.body.classList.contains('lite')?'尝试 3D':'切换轻量模式','secondary')+'</div>'}
 </div>
 <div class="dialog-foot"><nav class="pref-jump" aria-label="设置分区">${['操控','声音','配乐','画面'].map((n,i)=>'<button type="button" data-do="prefJump" data-idx="'+[0,1,3,2][i]+'">'+n+'</button>').join('')}</nav>${action('close','完成'+icon('check'),'primary')}</div>`
}
export function help(){
 const key=(a,b)=>`<div class="keytip"><span>${a}</span><span>${b.map(k=>'<kbd>'+k+'</kbd>').join(' / ')}</span></div>`
 return heading('操作说明','HOW TO PLAY')+`
 <div class="scroller how">
  <p class="intro-tip">${icon('bolt')}${prefs.auto?'已开启自动加速，直道自动给油，急弯要主动刹车或漂移。':'已关闭自动加速，按住油门起步。'}</p>
  <div class="keys">
    ${key('左右转向',['A D','← →'])}${key('刹车',['S','↓'])}
    ${key('手动油门',['W','↑'])}${key('按住漂移',['空格'])}
    ${key('释放氮气',['Shift','N'])}${key(prefs.mode===2?'重练本段':'回到赛道',['R'])}
    ${key('小喷 / 双喷',['V','J'])}${key('切换视角',['C'])}${key('暂停比赛',['Esc','P'])}
  </div>
  <div class="tips">
   <p>${icon('flag')}<span><b>多图串联</b>单机或好友房选择 2 到 4 张地图，按顺序各跑一圈。光门连接下一张地图，车速和氮气延续到终点。联机时进度条上的彩点代表好友。</span></p>
   <p>${icon('map')}<span><b>窄门挑战</b>红白护栏向路心收窄，提前靠向绿色箭头一侧。小地图上的红点标出窄门。</span></p>
   <p>${icon('wheel')}<span><b>触屏驾驶</b>左手按方向，左右滑动换向。${prefs.padStyle?'右手按住漂移，上滑点刹，滑回松刹。':'右手按住漂移，左滑点刹，斜向左上滑接小喷。氮气在漂移上方。'}擦墙时往另一侧打方向即可脱离。</span></p>
   <p>${icon('drift')}<span><b>起漂</b>超过 58 km/h，在“起漂”提示出现时按住方向和漂移。柔和档会逐渐加大甩尾角度。长弯里看到“松方向”，先抬一下方向键，保持漂移。</span></p>
   <p>${icon('drift')}<span><b>快速出弯</b>车头对准出口后，松开方向和漂移，立刻连点两下漂移键（电脑连按两下空格）。车尾会加快回正，已获得的小喷仍可使用。</span></p>
   <p>${icon('drift')}<span><b>反打与连漂</b>车头转得太多时，轻点反方向修正。接反向弯时，可以按住漂移直接换向。</span></p>
   <p>${icon('mini')}<span><b>双喷</b>避开护栏，持续漂移过弯，出弯时松开漂移。${prefs.manualMini?'小喷亮起两格时，连点两次。':'第一喷自动释放，亮起“双喷”时再点一次。'}手机可以从漂移键滑到小喷键，电脑按 V。</span></p>
   <p>${icon('bolt')}<span><b>氮气连喷</b>手动模式可以打出氮气接两次小喷（CWW），或在两次小喷中间开氮气（WCW）。腾空和落地也能小喷。</span></p>
   <p>${icon('map')}<span><b>近道</b>提前靠近绿色入口，穿过内侧窄道且不碰栏杆，就能抄近路并获得加速。</span></p>
   <p>${icon('nitro')}<span><b>氮气加速</b>漂移、跟车和加速带可充能。每格能量可加速一次，蓝色加速带提速，粉色跳板腾空。</span></p>
  </div>
 </div>
 <div class="dialog-foot"><span></span>${action('close','知道了'+icon('check'),'primary')}</div>`
}
export function records(){
 const logs=history().sort((a,b)=>a.track-b.track||a.mode-b.mode||a.laps-b.laps||a.difficulty-b.difficulty)
 let count=logs.reduce((n,r)=>n+r.runs,0),wins=logs.reduce((n,r)=>n+r.wins,0)
 return heading('个人战绩','RECORDS')+`
  <div class="scroller records">
   <div class="summary"><span>完赛 <strong>${count}</strong></span><span>夺冠 <strong>${wins}</strong></span></div>
   ${logs.length?logs.map(r=>`<div class="log">
      <img src="${thumbs[r.track]}" alt="">
      <span><b>${r.series?r.series.map(i=>tracks[i].tag).join(' › '):tracks[r.track].name}</b><small>${r.precision?'窄门 · ':''}${modes[r.mode].name} · ${r.mode===2?courses[r.track].practice[r.difficulty].name:(r.mode?'':difficulties[r.difficulty]+' · ')+(r.series?r.series.length+' 图串联':r.laps===0?'单程下山':r.laps+' 圈')}</small></span>
      <span><strong>${timeText(r.time)}</strong><small>${cars[r.type].name} ${cars[r.type].tag}</small></span>
    </div>`).join(''):`<div class="empty">${icon('trophy')}完成首场比赛，记录你的最快成绩。</div>`}
  </div>
  <div class="dialog-foot"><span class="mode-note">成绩保存在当前浏览器</span>${action('close','返回','primary')}</div>
 `
}
export function pause(race){
 if(race.demo)return heading('示范暂停','REPLAY',false)+`
  <div class="scroller pause">
    <div class="paused-course"><span>${race.series?race.road.stage(race.p.s).name+' · 串联':tracks[prefs.track].name} <i> / </i> ${race.lesson.name}</span><strong>${timeText(race.time)}</strong></div>
    ${action('resume',icon('resume')+'继续观看','primary')}
    <div class="pair">${action('showDemo',icon('reset')+'从头看','secondary')}${action('restart',icon('drift')+'我来练','secondary')}</div>
    ${action('home',icon('home')+'返回车库','secondary')}
  </div>`
 return heading('比赛暂停','PAUSE',false)+`
  <div class="scroller pause">
    <div class="paused-course"><span>${race.series?race.road.stage(race.p.s).name+' · 串联':tracks[prefs.track].name} <i> / </i> ${modes[prefs.mode].name}</span><strong>${timeText(race.time)}</strong></div>
    ${action('resume',icon('resume')+'继续比赛','primary')}
    ${race.lesson?action('restart',icon('reset')+'重练本段','secondary'):'<div class="pair">'+action('recover',icon('wheel')+'手动复位','secondary')+action('restart',icon('reset')+'重新比赛','secondary')+'</div>'}
    <div class="pair">${action('guide',icon('help')+'操作说明','secondary')}${action('settings',icon('settings')+'设置','secondary')}</div>
    ${action('home',icon('home')+'返回车库','secondary')}
  </div>`
}
function lessonResult(race,record){
 const t=race.lesson,{stats,time}=race.result
 if(race.demo)return `<div class="scroller finish">
    <p class="kicker"><span class="slash"></span>${tracks[prefs.track].name} / ${t.name}</p>
    <h2>轮到你了 <em>YOUR TURN</em></h2>
    <div class="result-time"><div><small>示范用时 · 赤隼 R7</small><strong>${timeText(time,3)}</strong></div>
    <div><small>你的赛车</small><b>${cars[prefs.type].name} ${cars[prefs.type].tag}</b></div></div>
    <div class="splits"><div><span>完美漂移</span><em>${stats.perfect} / ${t.turns.length}</em></div><div><span>${t.cut?'穿过近道':'连漂次数'}</span><em>${t.cut?stats.shortcuts:stats.chains}</em></div></div>
    <p class="intro-tip">${icon('drift')}${t.cut?'提前对准绿色入口，沿内侧通过分隔栏。':t.angle>=270?'保持漂移，间歇松开方向来调整弧线。':'弯前点刹，转向的同时按漂移。车头对准出口后松开。'}</p>
 </div>
 <div class="dialog-foot result-buttons">${action('home',icon('home')+'返回车库','secondary')}${action('showDemo',icon('reset')+'再看一次','secondary')}${action('restart','我来练'+icon('drift'),'primary')}</div>`
 const done=race.mastery.size
 const passed=race.result.passed
 const title=passed?'挑战成功':'再接再厉'
 const {cells,text:tip}=report(race)
 const breakdown=cells.map(c=>{
    const status=c.crash?(c.crash.divider?'撞分隔栏':c.crash.side===c.turn.sign?'碰内栏':'碰外栏'):c.done?'完成':t.cut?'错过入口':'未完成'
    return `<div class="${c.crash?'bad':c.done?'passed':''}"><b>${c.name}</b><small>${c.speed??'–'} <i>km/h</i></small><span>${status}</span></div>`
 }).join('')
 return `<div class="scroller finish">
    <p class="kicker"><span class="slash"></span>${tracks[prefs.track].name} / ${t.name}</p>
    <h2>${title} <em>PRACTICE</em></h2>
    <div class="result-time"><div><small>路段用时</small><strong>${timeText(time,3)}</strong></div>
    ${record.improved?`<span class="pb">${icon('trophy')}个人新纪录</span>`:`<div><small>达标最佳</small><b>${timeText(record.old,3)}</b></div>`}</div>
    <div class="splits"><div><span>${t.cut?'穿过近道':'漂移过弯'}</span><em>${t.cut?stats.shortcuts+' / 1':done+' / '+t.turns.length}</em></div><div><span>碰撞次数</span><em>${stats.bumps}</em></div></div>
    <div class="bend-speeds${cells.length>4?' multi':''}" aria-label="入弯速度和完成情况">${breakdown}</div>
    <div class="lesson-tip"><p class="intro-tip">${icon(passed?'trophy':'drift')}${tip}</p>${action('showDemo',icon('resume')+'看示范','secondary watch')}</div>${record.saved?'':'<p class="mode-note">浏览器存储不可用，成绩仅在本次游戏中保留。</p>'}
 </div>
 <div class="dialog-foot result-buttons">${action('home',icon('home')+'返回车库','secondary')}${action('nextLesson','下一段'+icon('next'),'secondary')}${action('restart','再练一次'+icon('reset'),'primary')}</div>`
}
export function results(race,record){
 let {place,stats,laps,time}=race.result
 if(race.lesson)return lessonResult(race,record)
 const placeText=race.mode===1?'计时完成':place===1?'夺得冠军':'第 '+place+' 名'
 const fastest=Math.min(...laps),practice=toughest(race)
 return `<div class="scroller finish">
   <p class="kicker"><span class="slash"></span>${race.series?'多图串联':tracks[prefs.track].name}${race.precision?' · 窄门':''}${race.downhill?' · 单程下山':''}  /  ${modes[race.mode].name} ${race.mode===0?'· '+difficulties[race.difficulty]:''}</p>
   <h2>${placeText} <em>${race.mode===1?'FINISH':'0'+place+' / 06'}</em></h2>
   <div class="result-time"><div><small>完赛用时</small><strong>${timeText(time,3)}</strong></div>
   ${record.improved?`<span class="pb">${icon('trophy')}个人新纪录</span>`:`<div><small>个人最佳</small><b>${timeText(record.old,3)}</b></div>`}</div>
   <div class="splits">${race.downhill||race.series?race.result.sectors.map((s,i)=>`<div><span>0${i+1}　${race.road.sectors[i].name}</span><em>${timeText(s,3)}</em></div>`).join(''):laps.map((lap,i)=>`<div class="${fastest===lap?'fast':''}"><span>第 ${i+1} 圈</span><em>${timeText(lap,3)}</em></div>`).join('')}</div>
   <div class="result-stats">${[['最高时速',Math.round(stats.max),'km/h'],['漂移',stats.drifts,'次'],['氮气',stats.nitro,'次'],['腾空',stats.air,'次']].map(([a,b,c])=>`<div><small>${a}</small><strong>${b}</strong><em>${c}</em></div>`).join('')}</div>
   <div class="race-detail"><span>完美漂移<b>${stats.perfect}</b></span><span>连漂<b>${stats.chains}</b></span><span>双喷<b>${stats.doubles}</b></span><span>近道<b>${stats.shortcuts}</b></span><span>碰撞<b>${stats.bumps}</b></span></div>
   ${practice?`<button type="button" data-do="trainMistake" class="review">${icon('drift')}<b>${practice.name}</b><small>碰栏 ${practice.hits} 次</small><span>练习这段 ${icon('next')}</span></button>`:''}
   ${record.saved?'':'<p class="mode-note">浏览器存储不可用，成绩仅在本次游戏中保留。</p>'}
 </div>
 <div class="dialog-foot result-buttons">${action('home',icon('home')+'返回车库','secondary')}${race.series?action('editSeries','调整路线','secondary'):action('nextRace','下一赛道'+icon('next'),'secondary')}${action('restart','再来一局'+icon('reset'),'primary')}</div>`
}
