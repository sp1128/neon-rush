// On iOS a viewport tag is only a hint. Prevent the browser's gestures on
// the driving surface before it converts a second finger to a pinch or a
// rapid pair of taps to smart zoom. Keep ordinary menu taps and scroll intact.
export function protectDrivingSurface(){
   const root=document.documentElement, view=window.visualViewport
   const opts={capture:true,passive:false}
   const prevent=e=>{if(e.cancelable)e.preventDefault()}
   const driving=()=>root.classList.contains('driving')
   const racingTouch=e=>{
      if(!driving())return
      // Actions such as pause must retain the synthetic click from a single tap.
      if(e.target?.closest?.('[data-do]')&&e.touches?.length<2)return
      prevent(e)
   }
   for(const type of ['touchstart','touchmove','touchend'])document.addEventListener(type,racingTouch,opts)
   for(const type of ['gesturestart','gesturechange','gestureend','dblclick']){
      document.addEventListener(type,e=>{if(driving())prevent(e)},opts)
   }
   // Safari may enter a race already magnified. In this case fit just the
   // play surface to the visible rectangle. This also keeps the touch targets
   // and rendered controls in the same coordinate space.
   const fit=()=>{
      const b=document.body
      const screen=window.raceScreen
      if((!driving()&&!screen.mobile)||!view||!Number.isFinite(view.scale)||view.scale<=1.001){
         if(b.style.transform)for(const key of ['transform','width','height'])b.style.removeProperty(key)
         return
      }
      // A fixed-position body can itself shrink to the visual viewport.
      // Restore the layout size first, otherwise the inverse scale is applied
      // twice and the right-hand controls end up outside the body's clip.
      const {x,y}=screen.extent()
      b.style.width=x+'px';b.style.height=y+'px'
      const scale=1/view.scale
      b.style.transform='translate3d('+view.offsetLeft+'px,'+view.offsetTop+'px,0) scale('+scale+')'
   }
   view?.addEventListener('resize',fit)
   view?.addEventListener('scroll',fit)
   window.addEventListener('pageshow',fit)
   window.addEventListener('resize',fit)
   fit()
   return active=>{
      root.classList.toggle('driving',active)
      fit()
   }
}
// Native scrolling / range dragging on a 90-degree CSS layer varies by engine.
// Use the same logical axes as driving, only while the page is rotated.
// Let normal taps, keyboard adjustments and upright scrolling stay native.
export function bindTurnedMenu(){
   const screen=window.raceScreen,modal=document.getElementById('modal')
   let finger,coast=0,suppress=false
   const stop=()=>{cancelAnimationFrame(coast);coast=0}
   const cancel=()=>{stop();finger=null}
   const setSlider=(d,x)=>{
      const {input,track}=d
      const edge=Math.min(9,track.height*.34)
      const fraction=Math.max(0,Math.min(1,(x-track.left-edge)/(track.width-edge*2)))
      const v=Math.round(Number(input.min)+(Number(input.max)-Number(input.min))*fraction)
      if(+input.value!==v){
         input.value=v
         input.dispatchEvent(new Event('input',{bubbles:true}))
      }
   }
   function glide(d){
      let then=performance.now()
      const move=now=>{
         const dt=Math.max(1,Math.min(40,now-then))
         then=now
         if(!d.list.isConnected||!screen.turned||document.body.classList.contains('reduce'))return
         const before=d.list.scrollTop
         d.list.scrollTop+=d.speed*dt
         d.speed*=Math.exp(-dt/145)
         if(Math.abs(d.speed)>.037&&d.list.scrollTop!==before)coast=requestAnimationFrame(move)
      }
      coast=requestAnimationFrame(move)
   }
   modal.addEventListener('pointerdown',e=>{
      stop();suppress=false
      const list=e.target.closest('.scroller')
      if(!screen.turned||!list||finger||e.button!==0)return
      const map=screen.snapshot(),{x,y}=screen.point(e,map)
      const input=e.target.closest('input[type="range"]')
      finger={map,x,y,id:e.pointerId,list,last:y,t:e.timeStamp,start:list.scrollTop,
          input,track:input&&screen.rect(input,map),speed:0,axis:''}
      if(input)e.preventDefault()
   },true)
   modal.addEventListener('touchstart',e=>{
      if(screen.turned&&e.target.closest('input[type="range"]')&&e.cancelable)e.preventDefault()
   },{passive:false,capture:true})
   modal.addEventListener('pointermove',e=>{
      const d=finger
      if(!d||e.pointerId!==d.id)return
      if(!screen.turned||!d.list.isConnected)return cancel()
      const {x,y}=screen.point(e,d.map)
      const dx=Math.abs(x-d.x),dy=Math.abs(y-d.y)
      if(!d.axis){
         if(Math.max(dx,dy)<6)return
         d.axis=d.input&&dx>dy?'slider':'scroll'
         suppress=true
         try{d.list.setPointerCapture(e.pointerId)}catch{}
      }
      if(e.cancelable)e.preventDefault()
      if(d.axis==='slider')setSlider(d,x)
      else{
         d.list.scrollTop=d.start+d.y-y
         const elapsed=e.timeStamp-d.t
         if(elapsed>0)d.speed=Math.max(-2.5,Math.min(2.5,d.speed*.32+.68*(d.last-y)/Math.max(8,elapsed)))
         d.t=e.timeStamp;d.last=y
      }
   },{passive:false,capture:true})
   window.addEventListener('pointerup',e=>{
      const d=finger
      if(!d||d.id!==e.pointerId)return
      finger=null
      if(!screen.turned||!d.list.isConnected)return
      if(d.input&&d.axis!=='scroll'){
         setSlider(d,screen.point(e,d.map).x)
         d.input.dispatchEvent(new Event('change',{bubbles:true}))
      }else if(d.axis==='scroll'&&e.timeStamp-d.t<75)glide(d)
   },true)
   modal.addEventListener('click',e=>{
      if(suppress&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
      suppress=false
   },true)
   for(const type of ['pointercancel','resize','blur','pagehide'])window.addEventListener(type,cancel,true)
}
