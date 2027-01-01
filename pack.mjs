import {build} from "esbuild"
import {readFileSync as read, writeFileSync as write,mkdirSync} from 'node:fs'
import {join} from 'node:path'
const dir=process.argv[2]||'build/手机扫码'
mkdirSync(dir,{recursive:true})
const lic=['qrcode/license','dijkstrajs/LICENSE.md','ws/LICENSE'].map(file=>read('node_modules/'+file,'utf8')).join('\n\n')
const res=await build({entryPoints:['share.cjs'],bundle:true,loader:{'.webp':'dataurl'},platform:'node',format:'cjs',target:'node16',charset:'utf8',write:false,legalComments:'inline',minify:false,define:{'process.env.WS_NO_BUFFER_UTIL':'"1"','process.env.WS_NO_UTF_8_VALIDATE':'"1"'}})
write(join(dir,'station.cjs'),'/*\n'+lic+'\n*/\n'+res.outputFiles[0].text)
const cmd=[
 '@echo off',
 'setlocal',
 'chcp 65001 >nul',
 'title NEON RUSH',
 'cd /d "%~dp0"',
 'where.exe node.exe >nul 2>nul',
 'if errorlevel 1 (',
 ' echo 此电脑缺少 Node.js，手机启动器需要 Node.js 16 或更高版本。',
 ' echo 可直接用浏览器打开上一级目录的极夜竞速.html。',
 ' pause',
 ' exit /b 1',
 ')',
 'node.exe "%~dp0station.cjs"',
 'if errorlevel 1 pause',
 ''
].join('\r\n')
write(join(dir,'手机扫码开玩.cmd'),cmd)
