// Neutral hardpoints are in chassis metres (+z aft). They are shared by
// the body, the driving effects and the pre-rendered low-power cars.
export const machines=[
 {ion:0xff4826,beam:0xff843b,tail:0xff182b,metal:0xd64324,tip:0xffdcc0,
  wing:[.164,.117,.123,1.255],drive:[[.685,.371,.154]],head:[.77,.556,-2.505],rear:[.746,.767,2.395],
  core:'熔焰八角核心',front:'隼翼日行灯',rim:'五辐锻造轮圈',back:'双焰矢量喷口',fin:'折翼式尾翼'},
 {ion:0x23e4ff,beam:0x19b8ff,tail:0xff285e,metal:0x4bb4d3,tip:0xccfcff,
  wing:[.188,.05,.09,1.142],drive:[[.619,.336,.106],[.855,.352,.091]],head:[.789,.594,-2.518],rear:[.726,.797,2.39],
  core:'双涡轮冷却舱',front:'冰蓝投射灯',rim:'双叉鱼骨轮圈',back:'四环涡轮',fin:'流线升降翼'},
 {ion:0x7d63ff,beam:0x6476ff,tail:0xff0c54,metal:0x6151cf,tip:0xc5e2ff,
  wing:[.143,.13,.169,1.128],drive:[[.284,.43,.167]],head:[.875,.563,-2.514],rear:[.723,.718,2.399],
  core:'六角脉冲核心',front:'星刃分体灯',rim:'涡扇封闭轮圈',back:'六角脉冲喷口',fin:'双垂尾飞翼'},
 {ion:0xffac14,beam:0xff7d0c,tail:0xff3022,metal:0xe59322,tip:0xffedb8,
  wing:[.116,.064,.104,1.436],drive:[[.716,.383,.165]],head:[.856,.588,-2.506],rear:[.768,.791,2.396],
  core:'三联蜂巢核心',front:'蜂巢矩阵灯',rim:'拉力锁圈',back:'蜂巢涡轮',fin:'双层竞速翼'},
 {ion:0x53fff3,beam:0x00efdb,tail:0xff1468,metal:0x1da791,tip:0xc7ffff,
  wing:[.168,.116,.201,1.079],drive:[[.75,.444,.142]],head:[.782,.509,-2.525],rear:[.736,.804,2.4],
  core:'极光环形核心',front:'双弧冰晶灯',rim:'螺旋镂空轮圈',back:'悬浮脉冲环',fin:'月牙分体翼'},
 {ion:0xff2445,beam:0xff3550,tail:0xff0828,metal:0xbd2836,tip:0xffb8ab,
  wing:[.157,.104,.092,1.379],drive:[[.445,.452,.158],[.806,.413,.099]],head:[.848,.574,-2.524],rear:[.749,.766,2.399],
  core:'双排十二缸进气栈',front:'雷矛竖灯',rim:'交叉碳纤轮圈',back:'四联加力喷口',fin:'鲨鳍贯穿翼'}
]
export const axleZ=[[-1.438,1.387],[-1.387,1.39],[-1.437,1.424],[-1.335,1.294],[-1.467,1.452],[-1.531,1.478]]
export const exhaustZ=x=>2.252+.044*(1-x*x)+.16
