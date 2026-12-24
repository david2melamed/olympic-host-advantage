from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage
src=Image.open('/workspace/olympic-host-advantage/design/src/centerpiece-v1.jpg').convert('RGB')
W0,H0=src.size
S=2
im=src.resize((W0*S,H0*S), Image.LANCZOS)
a=np.asarray(im).astype(float)
H,W,_=a.shape
# background model from border strips
bg=a.copy()
mask=np.zeros((H,W),bool)
mask[int(150*S):int(660*S), int(225*S):int(1060*S)]=True
for y in range(H):
    xs=np.where(mask[y])[0]
    if len(xs)==0: continue
    x0,x1=xs[0],xs[-1]
    l=a[y,max(x0-12,0):x0].mean(0); r=a[y,x1+1:x1+13].mean(0)
    t=np.linspace(0,1,x1-x0+1)[:,None]
    bg[y,x0:x1+1]=l*(1-t)+r*t
bg=np.asarray(Image.fromarray(bg.clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(30))).astype(float)
target=np.array([244.,241.,234.])
dist=np.linalg.norm(a-bg,axis=2)
# object = far from background model
obj=(dist>22).astype(float)
obj=ndimage.binary_closing(obj>0,iterations=3).astype(float)
obj=ndimage.binary_fill_holes(obj>0).astype(float)
# keep shadows: shadows are darker but similar hue; treat moderately darker pixels near floor as background-correctable partially
soft=ndimage.gaussian_filter(obj,6)
w=np.clip(soft,0,1)
# feather: object weight
Image.fromarray((w*255).astype('uint8')).save('/workspace/olympic-host-advantage/design/src/objmask.png')
corr=(target-bg)
out=a+corr*(1-w)[...,None]
out=out.clip(0,255)
Image.fromarray(out.astype('uint8')).save('/workspace/olympic-host-advantage/design/src/centerpiece-graded2.png')
