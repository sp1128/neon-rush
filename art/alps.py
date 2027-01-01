"""Build a seamless original ridgeline panorama in angular coordinates."""
from pathlib import Path
from PIL import Image
import numpy as np, cv2
A=Path(__file__).resolve().parent.parent/'assets'
W,H=4096,1024
rng=np.random.default_rng(22073)
pan=np.zeros((H,W,4),np.uint8)
x=np.arange(W)
def pattern(h,w):
  v=rng.normal(size=(h,w)).astype('float32')
  grid_x,grid_y=np.meshgrid(np.linspace(0,w,W,endpoint=False,dtype='float32'),np.linspace(0,h,ny,endpoint=False,dtype='float32'))
  return cv2.remap(v,grid_x,grid_y,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
def normalize(x):
  return (x-x.min())/(x.max()-x.min())
def color(a):return np.array(a,dtype=np.float32)[None,None,:]
ny=320
for order,(bottom,amplitude,count) in enumerate([(.085,.487,12),(.012,.369,17),(-.054,.299,27),(-.104,.23,40)]):
  t=np.linspace(0,1,ny,dtype=np.float32)[:,None]
  shift=(order+.52)*.47
  relief=pattern(2,count)*.55+pattern(4,count*2)*.21
  ridges=.68*pattern(5,count*2)+pattern(10,count*4)*.36
  relief=relief+.295*(1.-np.abs(ridges))
  for k in range(6):
     scale=2**k
     f=pattern(5*scale,count*2*scale)
     relief+=((.5-np.abs(f))*.26+f*.36)/scale**1.04
  fine=pattern(117,1540)
  relief+=fine*.023
  relief=normalize(relief)*np.clip(.95+.19*np.cos(32*x/W*np.pi+shift)[None,:],.65,1.17)
  e=bottom+amplitude*relief
  e=e-.81*(t-.385)**2-1.19*t**6
  # Derivatives in the azimuth and radial directions. Bright, broken snowfields
  # only accumulate on upward-facing ledges, exposing the darker rock below.
  dy,dx=np.gradient(e)
  dx=dx*W/6.28
  dy=dy*ny/.82
  norm=(1+dx*dx+dy*dy)**.5
  normal_y=1/norm
  az=x*2*np.pi/W
  sun=(np.sin(az+1.4)*dx+np.cos(az+1.4)*dy+.43)/norm
  illum=(sun*.46+.51)
  snow=np.clip((normal_y-.53+(e-.135)*1.67+.06*fine)*6.3,0,1)
  rgb=color([10,19,46])+illum[:,:,None]*color([29,57,70])
  rgb+=snow[:,:,None]*(color([29,49,74])+color([140,147,132])*illum[:,:,None])
  rgb+=color([18,23,38])*np.maximum(-sun[:,:,None],0)
  rgb+=np.maximum(sun[:,:,None],0)**2*color([29,9,32])
  rgb+=color([10,48,43])*np.maximum(normal_y[:,:,None]-.21,0)**1.9
  fog=np.clip(.46-.122*order+np.maximum(.165-e,0)*1.79,0,.83)
  rgb=rgb*(1-fog[:,:,None])+color([36,109,153])*fog[:,:,None]
  rgb*=1.-.089*order
  rgb=np.clip(rgb,0,255).astype(np.uint8)
  y=np.clip(np.rint((.74-e)/1.14*H),0,H-1).astype(int)
  # Project the profile of successively nearer transects.
  for i in range(1,ny):
    dy=y[i]-y[i-1]
    for j in range(0,int(dy.max())+1):
      vis=dy>=j
      r=y[i-1,vis]+j
      a=x[vis]
      pan[r,a,:3]=rgb[i,vis]
      pan[r,a,3]=255
Image.fromarray(pan,'RGBA').save(A/'alps.webp',quality=93,method=5)
out=Image.new('RGB',(W,H),(37,8,79))
out.paste(Image.fromarray(pan),mask=Image.fromarray(pan[:,:,3]))
out.resize((1710,428),Image.Resampling.LANCZOS).save(A.parent/'art/alps.jpg',quality=95)
