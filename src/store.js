import {clamp} from './util.js'
import {cars,tracks,paints,isDownhill,validSeries,linked} from './catalog.js'
const NS='neonrush.v2.'
function read(key,fallback){
 try{
   const data=JSON.parse(localStorage.getItem(NS+key))
   if(data&&typeof data==='object')return data
 }catch{}
 return fallback
}
function save(key,data){
 try{localStorage.setItem(NS+key,JSON.stringify(data));return true}catch{return false}
}
export const prefs=Object.assign({
 type:0,paints:[6,1,2,3,4,5],series:null,precision:false,track:0,mode:0,exercise:0,difficulty:1,laps:2,downhill:true,landscape:true,auto:true,assist:true,hints:true,sound:true,music:true,
 manualMini:false,driftStyle:0,buttonSize:1,padStyle:0,keyOpacity:.78,effectsVolume:.92,boostVolume:null,boostTone:0,motorVolume:.79,musicVolume:.56,song:0,sensitivity:1,volume:.6,motion:true,ghost:true,quality:'auto',camera:0,vibration:true,lite:false
},read('settings',legacySettings()))
function legacySettings(){
 try{const old=JSON.parse(localStorage.getItem('neonrush.v1.settings'));return old?{...old}:{}}catch{return {}}
}
function valid(x,n){return Number.isInteger(x)&&x>=0&&x<n}
for(let [key,n] of [['type',cars.length],['track',tracks.length],['mode',3],['exercise',3],['difficulty',3],['camera',3]])if(!valid(prefs[key],n))prefs[key]=0
if(![1,2,3].includes(prefs.laps))prefs.laps=2
if(![.81,1,1.21].includes(prefs.sensitivity))prefs.sensitivity=1
if(!['auto',0,1,2,3].includes(prefs.quality))prefs.quality='auto'
if(typeof prefs.manualMini!=='boolean')prefs.manualMini=false
if(!valid(prefs.driftStyle,3))prefs.driftStyle=0
if(![0,1,2].includes(prefs.buttonSize))prefs.buttonSize=1
if(!valid(prefs.padStyle,2))prefs.padStyle=0
if(!valid(prefs.boostTone,2))prefs.boostTone=0
if(!valid(prefs.song,4))prefs.song=0
for(const [key,defaultValue] of Object.entries({volume:.6,effectsVolume:.92,boostVolume:null,motorVolume:.79,musicVolume:.56,keyOpacity:.78})){
  prefs[key]=Number.isFinite(prefs[key])?clamp(prefs[key],key==='keyOpacity'?.35:0,1):defaultValue
}
// Migrate the old effects fader once. An old muted setup should stay muted.
prefs.boostVolume=Number.isFinite(prefs.boostVolume)?clamp(prefs.boostVolume):Math.round(prefs.effectsVolume*81)/100
for(const key of ['downhill','landscape','auto','assist','hints','sound','music','motion','ghost','vibration','lite'])if(typeof prefs[key]!=='boolean')prefs[key]=key!=='lite'
if(!Array.isArray(prefs.paints))prefs.paints=[]
prefs.paints=cars.map((car,i)=>valid(prefs.paints?.[i],paints.length)?prefs.paints[i]:i?car.base:6)
if(validSeries(prefs.series)&&prefs.mode!==2)prefs.track=prefs.series[0]
else prefs.series=null
prefs.precision=prefs.precision===true
export function remember(){save('settings',prefs)}
export const recordId=d=>{
 const route=linked(d)?1:d.mode===2?1:isDownhill(d)?0:d.laps
 let id=[linked(d)?d.series[0]:d.track,d.mode,route,d.mode===0?d.difficulty:d.mode===2?d.exercise:0].join('.')
 if(linked(d))id+='.'+d.series.join('-')
 if(d.precision&&d.mode!==2)id+='.g'
 return id
}
const records=read('records',{})
let memory={}
export const best=d=>records[recordId(d)]
export function fetchGhost(){
 const key='ghost.'+recordId(prefs)
 if(!prefs.ghost||prefs.mode!==1)return null
 let data=memory[key]||read(key,null)
 if(!data||!valid(data.type,cars.length)||!valid(data.paint,7)||!Array.isArray(data.frames)||data.frames.length>7200)return null
 if(!data.frames.every(f=>Array.isArray(f)&&f.length===7&&f.every(Number.isFinite)))return null
 return data
}
export function recordRun(race){
 const key=recordId(prefs),old=records[key],time=race.result.time
 if(race.lesson&&!race.result.passed)return {improved:false,old:old?.time,saved:true}
 const improved=!old||time<old.time
 const lap=Math.min(...race.lapTimes,old?.lap||Infinity)
 const runs=(old?.runs||0)+1
 const wins=(old?.wins||0)+(race.mode===0&&race.place===1?1:0)
 const p=race.p
 memory.runs=(memory.runs||0)+1
 records[key]=improved?{runs,wins,time,lap,type:p.type,paint:p.paint,top:race.stats.max,place:race.place}:{...old,runs,wins,lap}
 if(improved&&(race.downhill||race.series))records[key].splits=race.sectorTimes.slice()
 const ok=save('records',records)
 if(improved&&race.mode===1){
    let name='ghost.'+key,data={type:p.type,paint:p.paint,frames:race.replay}
    memory[name]=data
    save(name,data)
 }
 return {improved,old:old?.time,saved:ok}
}
export function history(){
 return Object.entries(records).map(([key,value])=>{
    const [track,mode,laps,difficulty]=key.split('.').map(Number)
    const route=key.split('.')[4]?.split('-').map(Number)
    return {track,mode,laps,difficulty,precision:key.endsWith('.g'),series:validSeries(route)?route:null,...value}
 }).filter(o=>valid(o.track,tracks.length)&&valid(o.type,cars.length)&&valid(o.mode,3)&&valid(o.difficulty,3)&&o.time>0)
}
