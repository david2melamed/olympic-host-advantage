from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage
D='/workspace/olympic-host-advantage/design/src/'
src=Image.open(D+'centerpiece-v1.jpg').convert('RGB')
S=2
im=src.resize((src.size[0]*S,src.size[1]*S), Image.LANCZOS)
a=np.asarray(im).astype(float)
H,W,_=a.shape
T=np.array([244.,241.,234.])
lum=a.mean(2)

# --- object mask (stacks, falling coins, plinths), hand-bounded generously then refined
obj=(np.asarray(Image.open(D+'objmask.png')).astype(float)/255)>0.5
obj=ndimage.binary_fill_holes(obj)
# drop the cast shadow tail to the right of right plinth: shadow is low-contrast -> remove by restricting to columns before shadow
# find right edge of right plinth by looking at strong edges
lab,n=ndimage.label(obj)
sizes=ndimage.sum(obj,lab,range(1,n+1))
keep=[i+1 for i,s in enumerate(sizes) if s>400]
obj=np.isin(lab,keep)
# remove cast shadow: pixels to the right of the plinth that are only mildly darker
# estimate plinth right edge: column where object bottom is plinth
cols=np.where(obj[int(560*S)])[0]
right_edge=cols.max()
print('right edge at stack row', right_edge)
# shadow region: x > right_edge+6 and y > plinth mid
shadow_zone=np.zeros_like(obj); shadow_zone[int(520*S):, right_edge+4:]=True
obj[shadow_zone]=False
obj=ndimage.binary_opening(obj,iterations=2)
obj=ndimage.binary_fill_holes(obj)

# --- background reference: median of far-left strip per row, plus gentle horizontal gradient from far right
# model background from original: use left border and right border
bg=a.copy()
L=np.median(a[:, :int(150*S)],axis=1)
R=np.median(a[:, int(1130*S):],axis=1)
xs=np.linspace(0,1,W)[None,:,None]
bg=L[:,None,:]*(1-xs)+R[:,None,:]*xs
bg=np.asarray(Image.fromarray(bg.clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(40))).astype(float)

# darkness relative to bg (shadows are darker, same hue)
dark=(bg.mean(2)-lum)
# alpha: objects fully opaque; shadows partially
hard=ndimage.gaussian_filter(obj.astype(float),1.2)
# shadow alpha: proportional to darkening, only where darker than bg
zone=np.zeros_like(obj); zone[int(470*S):int(680*S), int(200*S):int(1200*S)]=True
sh=np.clip((dark-3.0)/70.0,0,1)*zone
sh=ndimage.gaussian_filter(sh,2.0)
alpha=np.clip(np.maximum(hard,sh*0.85),0,1)
# suppress tiny noise in far background
alpha[alpha<0.03]=0

# object colour: shift toward neutral so plinths read as pale limestone (slight), keep metals
# white balance based on background: gain = T / bg_global
bg_global=np.median(a[:int(80*S), :int(150*S)].reshape(-1,3),axis=0)
print('bg_global',bg_global)
gain=T/bg_global
objc=a*gain
# keep saturation of metals: blend gain-corrected with original by saturation
mx=a.max(2); mn=a.min(2); sat=(mx-mn)/np.maximum(mx,1)
wmetal=np.clip((sat-0.18)/0.15,0,1)[...,None]
objc=objc*(1-wmetal*0.55)+a*(wmetal*0.55)

# shadow colour: multiply target by darkening ratio
ratio=np.clip(a/np.maximum(bg,1),0,1)
shadowc=T[None,None,:]*ratio

isobj=ndimage.gaussian_filter(obj.astype(float),1.2)[...,None]
col=objc*isobj+shadowc*(1-isobj)
out=T[None,None,:]*(1-alpha[...,None])+col*alpha[...,None]
out=out.clip(0,255).astype('uint8')
Image.fromarray(out).save(D+'centerpiece-clean.png')
Image.fromarray((alpha*255).astype('uint8')).save(D+'alpha3.png')
