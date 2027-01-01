import hero from '../assets/track4.webp'
// Render only on the host computer. Each QR is generated on the local machine.
export function landing(links,code){
 const items=[['','常规车库'],['#pass','赤枫下山'],['#lite','轻量模式'],['#peak','巅峰三连']]
 const codes=url=>items.map(([hash,name],idx)=>`
  <div class="link" data-slot="${idx}" ${idx?'hidden':''}>
    ${code(url+hash)}
    <a class="address" href="${url+hash}">${url+hash}</a>
  </div>`).join('')
 const render=url=>`<div class="card">
   <div class="ticket">
     <div class="tabs" aria-label="选择手机入口">
      ${items.map(([,label],idx)=>`<button type="button" data-choice="${idx}" aria-pressed="${idx===0}">${label}</button>`).join('')}
     </div>
     ${codes(url)}
   </div>
   <div class="words">
     <div class="logo"><b>NR</b> NEON RUSH</div>
     <h1>极夜<span>竞速</span></h1>
     <h2>用手机相机扫码开玩</h2>
     <ol>
       <li>手机和电脑连接同一个可信 Wi-Fi。</li>
       <li>用 iPhone 自带相机扫码，轻点链接，在 Safari 打开。微信里的 HTML 附件可能只能预览。</li>
       <li>游戏会自动横屏。若已锁定竖屏，让前摄像头朝左。点「开始比赛」，左手转向，右手按漂移。</li>
     </ol>
     <a class="action" href="/play">在这台电脑上玩 <i>❯</i></a>
   </div>
 </div>`
 return `<!doctype html>
 <html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>极夜竞速 · 手机扫码开玩</title>
 <style>
 *{box-sizing:border-box} [hidden]{display:none!important}
 body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 88% -10%,#253e6b66,transparent 60%),radial-gradient(ellipse at 13% 70%,#43205370,transparent 65%),#040616;color:#f4faff;display:grid;place-items:center;font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif}
 main{width:min(94vw,1000px);padding:26px 0}
 .card{display:flex;flex-direction:row-reverse;align-items:stretch;position:relative;overflow:hidden;background:linear-gradient(105deg,#0d122fdd,#0b132e 70%);border-radius:14px;border:1px solid #51618d8f;margin-bottom:22px}
 .card:before{position:absolute;inset:0;background:linear-gradient(97deg,#0c0d2588,#0e132f9a 44%,#0c122d 65%),linear-gradient(180deg,transparent 3%,#0c122d 57%),url("${hero}") 5% 20%/75% auto no-repeat;opacity:.95;content:""}
 .words,.ticket{position:relative;z-index:1}
 .words{padding:clamp(20px,3.3vw,45px);flex:1;display:flex;flex-direction:column;justify-content:center}
 .logo{font:italic 900 14px system-ui;letter-spacing:3px;color:#bfffff}
 .logo b{color:#50ffff;font:italic 1000 22px system-ui;letter-spacing:-2px;margin-right:11px}
 h1{font:italic 1000 clamp(40px,5.8vw,66px)/1.12 system-ui;letter-spacing:3px;text-shadow:0 2px 30px #0008;margin:9px 0 29px}
 h1 span{color:#4ffaff}
 h2{margin:0;font-size:clamp(19px,2.1vw,23px)}
 ol{padding-left:1.52em;margin:8px 0 17px;max-width:475px}
 li,p{font-size:clamp(13px,1.5vw,16px);color:#d3ddfa;margin:5px 0}
 li::marker{font-weight:bold;color:#5dfffe}
 a{font-weight:700;color:#5efaff;text-decoration:none}
 .action{display:inline-flex;align-items:center;align-self:flex-start;gap:23px;padding:11px 26px;background:#46f6ff;border-radius:6px;box-shadow:0 0 28px #46f6ff11;color:#070f2b;font-weight:900}
 a:focus-visible,button:focus-visible{outline:3px solid #fff}
 .action:hover{background:#c1fcff}
 .ticket{width:43%;min-width:325px;display:flex;flex-flow:column;justify-content:center;align-items:center;padding:20px 19px 15px;background:#101b3cbb;box-shadow:-1px 0 #697fb746}
 .tabs{display:flex;gap:5px;margin-bottom:19px;justify-content:center;width:100%;max-width:348px}
 button{font:700 clamp(12px,1.26vw,14px)/1.45 system-ui;flex:auto;color:#c1cfea;border:1px solid #58688985;background:#1b2746;padding:9px 2px;border-radius:4px;cursor:pointer}
 button:hover{background:#293963}
 button[aria-pressed=true]{color:#54ffff;background:#10304d;border-color:#38ffff98}
 .link{width:100%;text-align:center}
 svg{display:block;width:min(34vw,39vh,292px);min-width:205px;margin:0 auto;background:white;border-radius:8px}
 .address{display:block;word-break:break-all;font-size:clamp(11px,1.16vw,14px);margin-top:16px}
 footer{display:grid;grid-template-columns:1fr 1fr;gap:16px 35px;font-size:14px;color:#a6b7d7}
 footer div{padding:0 6px}footer b{display:block;color:#f2f8ff;font-size:15px;margin-bottom:4px}
 @media(max-height:700px){main{padding:14px 0}.words{padding:23px 31px}h1{margin-bottom:14px}.card{margin-bottom:15px}}
 @media(max-width:720px){.card{flex-direction:column-reverse}.ticket{width:100%;min-width:0}svg{width:min(60vw,292px)}.words{padding:22px}footer{grid-template-columns:1fr}.card:before{background-size:cover}}
 </style>
 <main>${links.length?links.map(render).join(''):`<div class="card"><div class="words"><div class="logo">NEON RUSH</div><h1>极夜<span>竞速</span></h1>
 <h2>请先连接 Wi-Fi</h2><p>暂时没有可用的局域网地址。连上网络后重新打开启动器，即可生成二维码。</p>
 <a class="action" href="/play">在这台电脑上玩 ❯</a></div></div>`}
 <footer>
   <div><b>同网好友赛　2–6 人</b>每人先在车库选好赛车，再点「好友对战」。房主可以选「多图串联」，把 2 至 4 张地图连成一场。其他人点准备。联机时请保持电脑开机，保留启动窗口。</div>
   <div><b>只想自己玩</b>选「巅峰三连」连跑三张新图，挑战 68 个弯和 25 道窄门。加载困难时可改扫「轻量模式」。关闭电脑上的启动窗口会停止分享，重开后请扫新码。</div>
 </footer>
 </main><script>
 document.addEventListener('click',e=>{
    const el=e.target.closest('[data-choice]')
    if(!el)return
    const card=el.closest('.card'),active=el.dataset.choice
    for(const button of card.querySelectorAll('[data-choice]'))button.setAttribute('aria-pressed',String(button.dataset.choice===active))
    for(const slot of card.querySelectorAll('[data-slot]'))slot.hidden=slot.dataset.slot!==active
    card.querySelector('.action').href='/play'+${JSON.stringify(items.map(([hash])=>hash))}[Number(active)]
 })
 </script></html>`
}

