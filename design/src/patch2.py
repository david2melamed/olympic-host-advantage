import re
p='/workspace/olympic-host-advantage/design/src/hero-mockup.html'
s=open(p).read()
s=s.replace("background:url('centerpiece-graded2.png')","background:url('centerpiece-clean.png')")
s=re.sub(r"\n  -webkit-mask-image:[^\n]*","",s)
s=re.sub(r"\n  mask-image:[^\n]*","",s)
s=s.replace(".tlabels.l{justify-content:flex-end;} .tlabels.r{justify-content:flex-start;}",
 ".tlabels.l{justify-content:flex-end;} .tlabels.r{justify-content:flex-start;}\n.tlabels span{background:rgba(250,248,244,.84);padding:4px 8px;border-radius:6px;box-shadow:0 0 0 1px rgba(220,215,204,.75);}\n.tlabels.l span{margin-right:-2px;} .tlabels.r span{margin-left:-2px;}")
open(p,'w').write(s)
print('mask' in s, 'centerpiece-clean' in s)
