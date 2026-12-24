from PIL import Image
import numpy as np, colorsys, sys
p=sys.argv[1]
a=np.asarray(Image.open(p).convert('RGB')).astype(float)/255
mx=a.max(2); mn=a.min(2); d=mx-mn
r,g,b=a[...,0],a[...,1],a[...,2]
h=np.zeros_like(mx)
m=d>0.06
# hue
rc=np.where(d>0,(mx-r)/np.maximum(d,1e-6),0)
gc=np.where(d>0,(mx-g)/np.maximum(d,1e-6),0)
bc=np.where(d>0,(mx-b)/np.maximum(d,1e-6),0)
hue=np.where(mx==r, (bc-gc), np.where(mx==g, 2+(rc-bc), 4+(gc-rc)))
hue=(hue/6)%1*360
sat=np.where(mx>0,d/np.maximum(mx,1e-6),0)
orange=m & (hue>=14) & (hue<=40) & (sat>0.35) & (mx>0.35)
print(p, 'orange-ish px', int(orange.sum()), 'of', orange.size)
if orange.sum():
    ys,xs=np.where(orange); print(' bbox',xs.min(),ys.min(),xs.max(),ys.max())
    sel=a[orange]; print(' mean rgb', (sel.mean(0)*255).round())
