// Runs before the media blocks so the first loading frame can already be wide.
// There are two coordinate spaces: physical viewport and landscape game stage.
// Keep zoom compensation on the body, independently of this stage transform.
(function(){
  const root=document.documentElement,stage=document.getElementById('stage')
  const nativeStyle=document.getElementById('uprightCSS'),wideStyle=document.getElementById('wideCSS')
  // A page with an existing minimum zoom can report innerWidth in already
  // scaled CSS pixels. Media queries still use the full layout viewport.
  function extent(){
    const view=window.visualViewport
    const zoomed=view&&view.scale>1.001&&Number.isFinite(view.scale)
    return {x:Math.max(1,zoomed?root.clientWidth:innerWidth),y:Math.max(1,zoomed?root.clientHeight:innerHeight)}
  }
  const phone=(x,y)=>Math.min(x,y)<=600&&(
       matchMedia('(pointer:coarse)').matches||
       navigator.maxTouchPoints>0&&(!matchMedia('(pointer:fine)').matches||/iPhone|Android.*Mobile/i.test(navigator.userAgent)))
  const ui=window.raceScreen={turned:false,width:0,height:0,auto:true,fit,request,release,snapshot,point,rect,extent}
  let pending=false,locked=false,generation=0
  function fit(auto=ui.auto){
    const {x,y}=extent()
    const mobile=phone(x,y),portrait=y>x*1.069
    const turned=auto&&mobile&&portrait
    const changed=turned!==ui.turned
    ui.mobile=mobile;ui.auto=auto
    ui.width=turned?y:x;ui.height=turned?x:y
    if(changed){
      ui.turned=turned
      wideStyle.media=turned?'all':'not all'
      nativeStyle.media=turned?'not all':'all'
      root.classList.toggle('sideways',turned)
    }
    if(turned){
       root.style.setProperty('--land-w',y/100+'px')
       root.style.setProperty('--land-h',x/100+'px')
       stage.style.width=y+'px'
       stage.style.height=x+'px'
       stage.style.transform='translateX('+x+'px) rotate(90deg)'
    }else if(changed){
       stage.style.removeProperty('width')
       stage.style.removeProperty('height')
       stage.style.removeProperty('transform')
    }
    const btn=document.getElementById('wideToggle')
    if(btn){
       btn.hidden=!(mobile&&portrait)
       btn.title=turned?'切回竖屏，跟随设备':'开启自动横屏'
       btn.setAttribute('aria-label',btn.title)
       btn.querySelector('span').textContent=turned?'竖屏':'横屏'
    }
    if((!auto||!mobile)&&(locked||pending))release()
    return changed
  }
  // Orientation lock is a progressive enhancement. A refusal or an
  // unsupported API must never hold up the countdown or force fullscreen.
  function request(){
    if(!ui.auto||!ui.mobile||pending||locked||document.hidden)return
    const stamp=++generation
    try{
       if(!window.screen.orientation||typeof screen.orientation.lock!=='function')return
       pending=true
       Promise.resolve(screen.orientation.lock('landscape')).then(()=>{
          if(stamp!==generation){
            if(!ui.auto||!ui.mobile)release()
            return
          }
          locked=true;pending=false
       },()=>{if(stamp===generation)pending=false})
    }catch{pending=false}
  }
  function release(){
    generation++;pending=locked=false
    try{screen.orientation.unlock()}catch{}
  }
  // Capture the stage once per finger, before :active and .held. Do not force
  // layout on pointermove. The transform also covers a pre-existing pinch.
  function snapshot(){
    const b=stage.getBoundingClientRect()
    return {x:b.left,y:b.top,r:b.right,k:ui.width/Math.max(1,ui.turned?b.height:b.width),turn:ui.turned}
  }
  function point(e,m){
    return m.turn?{x:(e.clientY-m.y)*m.k,y:(m.r-e.clientX)*m.k}:
       {x:(e.clientX-m.x)*m.k,y:(e.clientY-m.y)*m.k}
  }
  function rect(el,m=snapshot()){
    const b=el.getBoundingClientRect()
    const left=m.turn?(b.top-m.y)*m.k:(b.left-m.x)*m.k
    const top=m.turn?(m.r-b.right)*m.k:(b.top-m.y)*m.k
    const width=(m.turn?b.height:b.width)*m.k,height=(m.turn?b.width:b.height)*m.k
    return {left,top,width,height,right:left+width,bottom:top+height}
  }
  let auto=true
  try{auto=JSON.parse(localStorage.getItem('neonrush.v2.settings')||'{}').landscape!==false}catch{}
  fit(auto)
  const early=()=>fit()
  window.addEventListener('resize',early)
  ui.ready=()=>window.removeEventListener('resize',early)
  window.addEventListener('pagehide',()=>{if(locked||pending)release()})
}());
