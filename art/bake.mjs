import {build} from 'esbuild'
import {writeFileSync as write,readFileSync as read} from 'node:fs'
let b=await build({entryPoints:["art/bake.js"],loader:{'.webp':'dataurl'},bundle:true,format:'iife',write:false,minify:true})
let page=read('build/index.html','utf8').split('<body>')[0]+'<body><canvas></canvas><script>'+b.outputFiles[0].text+'</script>'
write("build/bake.html",page)
