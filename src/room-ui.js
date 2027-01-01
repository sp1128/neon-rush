import {totalKm,totalBends} from './itinerary.js'
import {cars,tracks,paints} from './catalog.js'
import {icon} from './icons.js'
import {heading,action,tabs,thumbs,seriesPreview} from './layout.js'
import {timeText,pad} from './util.js'

const primary=(id,text,ok=true)=>'<button type="button" data-do="'+id+'" class="primary" '+(ok?'':'disabled')+'>'+text+'</button>'
function badge(seat,self,owner){
   const driver=cars[seat.type]
   let paint=paints[seat.paint]
   const active=self===seat.id
   return `<div class="driver ${active?'mine':''}">
     <em>${pad(seat.id)}</em>
     <div class="which"><b>${active?'你':seat.time!==undefined?pad(seat.id)+' 号车手':'车手'}${owner?'<i>房主</i>':''}</b>
     <small><span style="background:#${paint.hex.toString(16).padStart(6,'0')}"></span>${driver.name} ${driver.tag} · ${paint.name}</small></div>
   </div>`
}
export function waiting(link){
   const {config,people,id,legacy,code}=link
   const show=!!(id!=null&&config&&people?.some(x=>x.id===id))
   const title=heading('好友对战',legacy?'LOCAL RACE':'ONLINE RACE')
   const connecting=legacy?'正在连接同网房间…':'正在连接联机房间…'
   const invite=!legacy&&id!=null&&code&&!link.error
      ?`<div class="occupants room-invite"><b>房间码 ${code}</b>${action('shareRoom','复制邀请链接','secondary')}</div>`
      :''
   if(!show||link.error){
      return title+`<div class="scroller waiting"><div class="link-status">${icon('group')}<span>${link.error||connecting}</span></div>
      ${invite}</div>
      <div class="dialog-foot">${action('close','返回车库','secondary')}${link.error?primary('join','再次连接'):''}</div>`
   }
   const me=people.find(o=>o.id===id),owner=people[0].id===id
   const ready=people.length>1&&people.every((o,i)=>o.here&&(i===0||o.ready))
   const track=tracks[config.track],series=config.series
   const kind=config.precision?' · 窄门挑战':''
   const note=people.length===1
      ?(legacy?'让好友扫电脑上的同一个二维码，选好赛车后点「好友对战」。':'把邀请链接发给好友，好友打开后点「好友对战」即可加入（打开链接会自动进房）。')
      :series?'每图一圈。穿过光门继续比赛，按全程用时排名。'
      :legacy?'房主选择赛道和圈数，其他车手点击准备。比赛期间请保持启动窗口开启。':'房主选择赛道和圈数，其他车手点击准备。'
   const header=series?`<div class="plan-label"><b>${series.length} 图串联${kind}</b><small>${totalKm(series)} KM  /  ${totalBends(series)} 弯</small></div>
      ${seriesPreview(series)}
      ${owner?`<div class="room-edit">${action('roomSeries',icon('map')+'编辑串联路线','secondary')}</div>`:''}`:
    `<div class="link-map"><img src="${thumbs[config.track]}" alt=""><div><em>${track.en}</em><b>${track.name}</b><small>${config.laps} 圈${kind} · 无碰撞</small></div>
       ${owner?'<div class="map-arrows">'+action('priorMap',icon('back'),'secondary')+action('afterMap',icon('next'),'secondary')+'</div>':''}
     </div>
     ${owner?'<div class="field room-laps"><span>比赛圈数</span>'+tabs('roomLaps',['1 圈','2 圈','3 圈'],config.laps-1)+'</div><div class="room-edit">'+action('editRoom',icon('map')+'选图与窄门','secondary')+action('roomSeries',icon('flag')+'多图串联','secondary')+'</div>':''}`
   return title+`<div class="scroller waiting">
     ${header}
     <div class="occupants"><b>${icon('group')} 已加入 ${people.length} / 6</b><span>${people.length===1?'等待好友加入':ready?'全员就绪':'等待车手准备'}</span></div>
     ${invite}
     <div class="grid-list">${people.map((o,i)=>`<div class="team">${badge(o,id,i===0)}<span class="ready${(o.here&&(i===0||o.ready))?' yes':''}">${!o.here?'结算中':i===0||o.ready?'已就绪':'未准备'}</span></div>`).join('')}</div>
     <p class="mode-note">${note}</p>
   </div>
   <div class="dialog-foot">${action('close','离开房间','secondary')}${owner?primary('begin','开始比赛 '+icon('flag'),ready):primary('ready',me.ready?'取消准备':'准备 '+icon('check'))}</div>`
}
export function runningMenu(){
   return heading('好友对战','RACING',false)+`<div class="scroller pause"><p class="mode-note">比赛仍在进行。离开后，本场将记为未完赛。</p>
   ${action('keepRacing',icon('resume')+'继续驾驶','primary')}
   ${action('quitRace','退出本场','secondary')}</div>`
}
export function scoreboard(link){
   const {match,board,final,id}=link
   const ordered=match.seats.map(seat=>{
      const score=board?.find(q=>q[0]===seat.id)
      return {...seat,time:score?.[1]||0,out:score?.[2]||false,splits:score?.[3]||[]}
   }).sort((a,b)=>a.out!==b.out?Number(a.out)-Number(b.out):a.time&&b.time?a.time-b.time:a.time?-1:b.time?1:0)
   const series=match.series
   const fastest=series?.map((_,i)=>Math.min(...ordered.map(o=>o.splits[i]||Infinity)))
   const breakdown=series?`<div class="lap-report" style="--legs:${series.length}">
       <strong>分段</strong>${series.map(i=>`<b style="color:${tracks[i].color}">${tracks[i].name}</b>`).join('')}
       ${ordered.map(o=>`<b>${o.id===id?'你':pad(o.id)+' 号'}</b>${series.map((_,i)=>`<span class="${o.splits[i]===fastest[i]?'top-leg':''}">${o.splits[i]?timeText(o.splits[i]):'—'}</span>`).join('')}`).join('')}</div>`:''
   const place=ordered.findIndex(o=>o.id===id)+1
   const local=ordered[place-1]
   const tag=final?(local.out?'未完赛':place===1?'夺得冠军':'第 '+place+' 名'):'等待完赛'
   return heading(tag,link.legacy?'LOCAL RACE':'ONLINE RACE',false)+`<div class="scroller waiting">
    <div class="occupants"><b>${icon('flag')} ${series?series.length+' 图串联 · '+totalKm(series)+' KM':tracks[match.track].name+' · '+match.laps+' 圈'}${match.precision?' · 窄门':''}</b><span>完赛 ${ordered.filter(o=>o.time>0).length} / ${ordered.length}</span></div>
    ${ordered.map((o,i)=>`<div class="team result-item"><strong class="rank">${o.time?pad(i+1):'–'}</strong>${badge(o,id,false)}<strong class="race-total">${o.out?'未完赛':o.time?timeText(o.time,3):'比赛中'}</strong></div>`).join('')}
    ${breakdown}<p class="mode-note">${final?'本场按完赛用时排名。返回房间可和好友再赛一场。':'已记录你的成绩。第一位车手冲线 60 秒后结束比赛。'}</p></div>
    <div class="dialog-foot">${action('quitRace','返回车库','secondary')}${primary('again','返回房间 '+icon('group'),final)}</div>`
}
