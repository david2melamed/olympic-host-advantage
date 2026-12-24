p='/workspace/olympic-host-advantage/design/src/hero-mockup.html'
s=open(p).read()
rep=[
(".toggle-wrap{position:absolute;left:891px;top:712px;width:138px;display:flex;flex-direction:column;align-items:center;}",
 ".toggle-wrap{position:absolute;left:960px;top:713px;width:380px;margin-left:-190px;height:58px;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:16px;}"),
(".housing{position:relative;width:138px;height:64px;border-radius:32px;",
 ".housing{position:relative;width:132px;height:58px;border-radius:29px;flex:none;"),
(".thumb{position:absolute;top:5px;right:5px;width:54px;height:54px;border-radius:50%;",
 ".thumb{position:absolute;top:5px;right:5px;width:48px;height:48px;border-radius:50%;"),
(".tlabels{margin-top:12px;display:flex;align-items:center;gap:10px;font-size:11px;letter-spacing:.16em;font-weight:500;}",
 ".tlabels{display:flex;align-items:center;font-size:11.5px;letter-spacing:.18em;font-weight:500;width:108px;}\n.tlabels.l{justify-content:flex-end;} .tlabels.r{justify-content:flex-start;}"),
(".proof{height:46px;display:flex;align-items:center;gap:9px;",
 ".proof{height:46px;display:flex;align-items:center;gap:9px;white-space:nowrap;flex:none;"),
('''    <div class="housing">
      <div class="slot"></div>
      <div class="detent l"></div>
      <div class="thumb"><div class="led"></div></div>
    </div>
    <div class="tlabels mono"><span class="g">GUEST</span><span class="arr">↔</span><span class="h">HOST</span></div>''',
 '''    <div class="tlabels l mono"><span class="g">GUEST</span></div>
    <div class="housing">
      <div class="slot"></div>
      <div class="detent l"></div>
      <div class="thumb"><div class="led"></div></div>
    </div>
    <div class="tlabels r mono"><span class="h">HOST</span></div>'''),
]
for a,b in rep:
    assert a in s, a[:60]
    s=s.replace(a,b)
open(p,'w').write(s)
print('ok')
