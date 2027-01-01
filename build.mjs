import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync} from 'node:fs'
import path from 'node:path'
const entry=process.env.ENTRY||'src/main.js'
const output=process.argv[2]||'build/index.html'
const css=['main','dialog','hud','sizes','room','championship','studio'].map(s=>'src/'+s+'.css').filter(s=>existsSync(s)).map(s=>read(s,'utf8')).join('\n')
// Compile the alternate layout from exactly the same CSS. A 90° clockwise
// stage needs swapped breakpoints, logical viewport units and rotated cutouts.
// Unit lengths are measured from the visible viewport (including Safari bars).
const sides={top:'right',right:'bottom',bottom:'left',left:'top'}
const wide=css.replace(/@media[^{]+/g,rule=>rule
  .replace(/(min|max)-aspect-ratio:\s*(\d+)\/(\d+)/g,(_,m,a,b)=>(m==='min'?'max':'min')+'-aspect-ratio:'+b+'/'+a)
  .replace(/\b(width|height):/g,(_,axis)=>(axis==='width'?'height':'width')+':')
  .replace(/orientation:\s*(landscape|portrait)/g,(_,s)=>'orientation:'+(s==='portrait'?'landscape':'portrait')))
  .replace(/safe-area-inset-(top|right|bottom|left)/g,(_,s)=>'safe-area-inset-'+sides[s])
  .replace(/(\d*\.?\d+)v(w|h)\b/g,(_,n,axis)=>'calc('+n+' * var(--land-'+axis+'))')
const layoutCode=read('src/viewport.js','utf8')
// Raw assets are held in small inert HTML blocks. A single very large,
// multilingual JS source otherwise forces WebKit to keep multiple UTF-16
// copies of all the base64 data while the first frame is being built.
const bank=new Map()
const payloads={name:'inline-media',setup(builder){
 builder.onLoad({filter:/\.(webp|sfx)$/},args=>{
    const key='media-'+path.basename(args.path).replace(/\./g,'-')
    const value=(args.path.endsWith('.webp')?'data:image/webp;base64,':'')+read(args.path).toString('base64')
    if(bank.has(key)&&bank.get(key)!==value)throw Error('Duplicate asset: '+key)
    bank.set(key,value)
    return {loader:'js',contents:'const e=document.getElementById('+JSON.stringify(key)+');const data=e.textContent;e.remove();export default data'}
 })
}}
const bundle=await build({entryPoints:[entry],plugins:[payloads],define:{__TEST__:process.env.TEST?'true':'false'},target:['safari14','chrome80','firefox90'],loader:{'.webp':'dataurl','.sfx':'base64'},bundle:true,format:'iife',charset:'utf8',write:false,minify:!process.env.READABLE,legalComments:'none'})
function face(name,p,w){
 return '@font-face{font-family:'+name+';font-style:normal;font-display:swap;font-weight:'+w+';src:url(data:font/woff2;base64,'+read(p).toString('base64')+') format("woff2")}\n'
}
const fonts=face("Dash","node_modules/@fontsource/barlow/files/barlow-latin-900-normal.woff2",900)+face("Tech","node_modules/@fontsource/oxanium/files/oxanium-latin-800-normal.woff2",800)+face("Han","assets/han.woff2","400 900")
const copyright=['three','@fontsource/oxanium','@fontsource/noto-sans-sc','@fontsource/barlow'].map(module=>module+'\n'+read('node_modules/'+module+'/LICENSE','utf8')).join('\n\n').replaceAll('--','- -')
const payloadHTML=[...bank.keys()].sort().map(k=>'<script type="application/octet-stream" id="'+k+'">'+bank.get(k)+'</script>').join('\n')
const html=read('src/index.html','utf8').replace('/*FONTS*/',()=>fonts).replace('/*EMBED*/',()=>css).replace('/*WIDE*/',()=>wide).replace('/*VIEWPORT*/',()=>layoutCode).replace('<!--MEDIA-->',()=>payloadHTML).replace('/*SCRIPT*/',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))+'\n<!--\n'+copyright+'\n-->'
mkdirSync(path.dirname(output),{recursive:true})
write(output,html)
console.log(output,(Buffer.byteLength(html)/1024/1024).toFixed(2)+' MiB')
