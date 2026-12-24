from PIL import Image
import numpy as np, sys
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)/255
mx=a.max(2); mn=a.min(2); d=mx-mn
r,g,b=a[...,0],a[...,1],a[...,2]
rc=(mx-r)/np.maximum(d,1e-6); gc=(mx-g)/np.maximum(d,1e-6); bc=(mx-b)/np.maximum(d,1e-6)
hue=np.where(mx==r, (g-b)/np.maximum(d,1e-6), np.where(mx==g, 2+(b-r)/np.maximum(d,1e-6), 4+(r-g)/np.maximum(d,1e-6)))
hue=(hue/6)%1*360
sat=np.where(mx>0,d/np.maximum(mx,1e-6),0)
m=(d>0.08)&(sat>0.2)
hh=hue[m]
hist,_=np.histogram(hh,bins=np.arange(0,91,5))
for i,v in enumerate(hist): print(f"{i*5:3d}-{i*5+5:3d}: {v}")
print('other hues >90:', int((hh>90).sum()))
