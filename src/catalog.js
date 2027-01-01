export const cars=[
 {name:'赤隼',tag:'R7',num:'07',series:'FALCON',type:'均衡型',stats:[92,91,88],vmax:292,accel:1,grip:1,drift:1,base:0},
 {name:'凌波',tag:'GT',num:'23',series:'TIDAL',type:'操控型',stats:[86,94,97],vmax:281,accel:1.055,grip:1.14,drift:1.18,base:1},
 {name:'星刃',tag:'X',num:'91',series:'NOVA',type:'极速型',stats:[99,85,83],vmax:306,accel:.925,grip:.94,drift:.93,base:2},
 {name:'狂蜂',tag:'S5',num:'55',series:'HORNET',type:'起步型',stats:[84,99,93],vmax:277,accel:1.18,grip:1.035,drift:.92,base:3},
 {name:'霜影',tag:'ZR',num:'36',series:'WRAITH',type:'集气型',stats:[89,88,95],vmax:286,accel:.964,grip:1.086,drift:1.38,base:4},
 {name:'玄雷',tag:'V12',num:'12',series:'THUNDER',type:'冲刺型',stats:[97,89,86],vmax:301,accel:.972,grip:.967,drift:.88,base:5,overdrive:5.8}
]
export const paints=[
 {name:'熔岩橙',hex:0xff510d,edge:0xffae28},
 {name:'电光蓝',hex:0x008dff,edge:0x43fff9},
 {name:'冰川白',hex:0xf2f6fc,edge:0xff344d},
 {name:'荧光黄',hex:0xdafd19,edge:0x52ffdc},
 {name:'极光紫',hex:0x9943ff,edge:0xff54eb},
 {name:'竞速红',hex:0xf40b37,edge:0xffc225},
 {name:'曜石黑',hex:0x222838,edge:0x12f8fa}
]
export const modes=[
 {name:'竞速赛',sub:'与 5 位电脑车手争夺冠军',en:'RACE'},
 {name:'计时赛',sub:'独自挑战个人最佳圈速',en:'TIME TRIAL'},
 {name:'漂移练习',sub:'选一段弯道反复练习',en:'PRACTICE'}
]
export const difficulties=['休闲','标准','专家']
export const tracks=[
 {name:'霓虹星港',en:'NEON HARBOR',laps:2,tag:'星港',level:1,info:'12 个弯 · 右转接左转，飞越光桥后连续两次掉头。',color:'#34ceff'},
 {name:'熔芯基地',en:'FUSION CORE',laps:2,tag:'工业区',level:2,info:'16 个弯 · 两组反向发卡弯，第二组中间仅隔 31 米。',color:'#ff9b55'},
 {name:'天穹矩阵',en:'SKY MATRIX',laps:2,tag:'云端',level:3,info:'17 个弯 · 270° 螺旋上桥，落地后紧接 195° 左回头。',color:'#c195ff'},
 {name:'极光雪岭',en:'AURORA RIDGE',laps:2,tag:'雪岭',level:4,info:'21 个弯 · 连续四个 174° 发卡弯，越过山口后螺旋下坡。',color:'#93ffb4'},
 {name:'赤枫山道',en:'CRIMSON PASS',laps:2,tag:'山道',level:5,info:'25 个弯 · 160 米落差，林间六连弯后飞越峡谷，再从山脚爬升。',color:'#ff926b'},
 {name:'潮汐回廊',en:'TIDAL CIRCUIT',laps:2,tag:'深海',level:3,info:'18 个弯 · 跨海桥交叉飞跃，两次潜入海底，挑战 185° 掉头。',color:'#48ffed'},
 {name:'曜金沙海',en:'SOLAR DUNES',laps:1,tag:'沙海',level:5,info:'21 个弯 · 沙谷四连急切，落地后连过两道 170° 发卡。',color:'#ffbe55'},
 {name:'幽蓝磁轨',en:'VOLT RAIL',laps:1,tag:'磁轨',level:6,info:'21 个弯 · 与磁悬浮列车并行，连过交错直角和 193° 左回头。',color:'#48bbff'},
 {name:'黑曜星渊',en:'VOID ORBIT',laps:1,tag:'星渊',level:7,info:'26 个弯 · 六连发卡接 450° 螺旋下坠，最紧弯半径仅 22 米。',color:'#ed8bff'}
]
export const grades=['入门','进阶','专家','极限','大师','地狱','巅峰']
export const validSeries=value=>Array.isArray(value)&&value.length>=2&&value.length<=4&&new Set(value).size===value.length&&value.every(i=>Number.isInteger(i)&&i>=0&&i<tracks.length)
export const linked=d=>d.mode!==2&&validSeries(d.series)
export const isDownhill=({track,mode,downhill,series})=>!validSeries(series)&&track===4&&(mode===0||mode===1)&&!!downhill
export const pilots=['夏至','阿洛','七号','星野','可可']
