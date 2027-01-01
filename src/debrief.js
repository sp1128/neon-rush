import {mod} from './util.js'

// Keep the report separate from steering and timing. Distances are measured
// against the real course centre line, including the first metres of the exit.
export function inspectCorner(race){
 const {p,lesson}=race
 if(!lesson)return
 for(const t of lesson.turns){
   if(p.prevS<t.start&&p.s>=t.start)race.entrySpeeds.set(t.section,Math.round(p.prevV*3.6))
 }
}
export function noteImpact(race,divider){
 if(race.mode===3)return
 const {p,road}=race
 race.impacts.push({s:mod(p.s,road.length),speed:Math.round(3.6*p.prevV),side:p.wallSign,divider,drift:p.drifting})
}
export function toughest(race){
 if(race.lesson||race.series||race.precision||!race.impacts.length)return null
 let suggestion=null
 for(const [idx,lesson] of race.road.practice.entries()){
    const from=lesson.turns[0].start-33
    const hits=race.impacts.reduce((n,a)=>n+Number(a.s>=from&&a.s<lesson.end),0)
    if(hits>(suggestion?.hits||0))suggestion={idx,name:lesson.name,hits}
 }
 return suggestion
}
function gap(s,t){return Math.max(0,t.start-s,s-t.end)}
export function report(race){
 const {lesson,stats,impacts}=race
 const cells=lesson.turns.map((t,j)=>({
     turn:t,num:j+1,name:(t.sign<0?'左':'右')+t.degrees+'°',
     speed:race.entrySpeeds.get(t.section),
     done:lesson.cut?!!stats.shortcuts:race.mastery.has(t.section),crash:null
 }))
 for(const a of impacts){
    const cell=cells.reduce((best,c)=>gap(a.s,c.turn)<gap(a.s,best.turn)?c:best)
    cell.crash??=a
 }
 const hit=cells.find(c=>c.crash),miss=cells.find(c=>!c.done)
 let text
 if(hit){
    const {turn:t,crash:a,num}=hit
    const label='第 '+num+' 弯'
    if(a.divider)text='撞到分隔栏。入弯前向'+(t.sign>0?'右':'左')+'靠，先让整辆车对准绿色入口。'
    else if(a.s<t.start-12)text=label+'前碰栏。先稳住车身，再按提示转向。'
    else if(a.side===t.sign)text=label+'碰到内栏。提前松方向，车头转过头时轻点反向。'
    else if(!a.drift)text=label+'冲到外栏。入弯前短刹，再同时按方向和漂移。'
    else text=label+'漂得太宽。入弯前多刹一会，漂移中可再点刹。'
 }else if(miss)text=lesson.cut?'从绿门内侧进入，在分隔栏结束后回到主路。':'第 '+miss.num+' 弯漂移不足。向'+(miss.turn.sign<0?'左':'右')+'起漂，过了弯心再松开漂移。'
 else if(lesson.cut)text='顺利通过近道，获得额外能量。出弯回正后可以接氮气。'
 else if(stats.perfect===lesson.turns.length)text=stats.chains?'全部完美漂移，连漂 '+stats.chains+' 次。试着在最后一个弯的出口接氮气。':'漂移出弯很干净。试试在松漂移前短按反方向，触发反打小喷。'
 else text='这次没有碰栏。车头对准出口再松漂移，小喷会更持久。'
 return {cells,text}
}
