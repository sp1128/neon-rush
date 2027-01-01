import {Race,STEP} from '../src/race.js'
import {driver} from './pilot.js'
import {cars,tracks} from '../src/catalog.js'
for(const frame of [12,8,6])for(const track of tracks.keys()){
  let line=[]
  for(const type of cars.keys()){
      const race=new Race({track,laps:1,type,mode:1,precision:true})
      let i=0,x,hits=0
      while(!race.result&&i<24000){
        if(i%frame===0)x=driver(race,3,frame*STEP)
        race.step(x)
        if(race.events.some(e=>e.name==='wall')&&race.road.gates.some(g=>g.start-5<race.p.s&&g.end+5>race.p.s))hits++
        i++;race.events.length=0
      }
      line.push(hits+'/'+race.stats.bumps+' '+Math.round(race.time))
  }
  console.log(frame,track,line.join('   '))
}
