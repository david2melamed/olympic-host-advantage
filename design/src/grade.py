from PIL import Image, ImageFilter
import numpy as np
src=Image.open('/workspace/olympic-host-advantage/design/src/centerpiece-v1.jpg').convert('RGB')
W0,H0=src.size
S=2  # upscale factor -> 2560x1440 source
im=src.resize((W0*S,H0*S), Image.LANCZOS)
a=np.asarray(im).astype(float)
H,W,_=a.shape
# background estimate: mask objects (central region) and inpaint by interpolation from surroundings
mask=np.zeros((H,W),bool)
mask[int(250*S):int(640*S), int(225*S):int(1050*S)]=True
bg=a.copy()
# per-row horizontal interpolation across masked span
for y in range(H):
    xs=np.where(mask[y])[0]
    if len(xs)==0: continue
    x0,x1=xs[0],xs[-1]
    l=a[y,max(x0-12,0):x0].mean(0); r=a[y,x1+1:x1+13].mean(0)
    t=np.linspace(0,1,x1-x0+1)[:,None]
    bg[y,x0:x1+1]=l*(1-t)+r*t
bgimg=Image.fromarray(bg.clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(25))
bg=np.asarray(bgimg).astype(float)
target=np.array([244,241,234],float)
# background-only correction: additive shift, applied with weight = background-likeness
out=a+(target-bg)
out=out.clip(0,255)
Image.fromarray(out.astype('uint8')).save('/workspace/olympic-host-advantage/design/src/centerpiece-graded.png')
print(bg[10,10], bg[700,1300], a[10,10])
