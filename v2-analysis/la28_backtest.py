"""Leave-one-out test: does adding the other Summer hosts' median share gain beat assuming no change? Hosts since 1988."""
import json, os, statistics as st
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
G=[g for g in json.load(open('app/public/data/olympics.json'))['games'] if g['season']=='summer' and g['year']>=1988]
n=lambda x:x['medals']['gold']; aw=lambda x:x['awarded']['gold']; s=lambda x:n(x)/aw(x)
E=[];N=[];inside=0
for g in G:
    o=[s(h['home'])-s(h['baselineBefore']) for h in G if h is not g]; b=s(g['baselineBefore']); A=aw(g['home'])
    p=(b+st.median(o))*A; lo,hi=(b+min(o))*A,(b+max(o))*A; q=b*A; r=n(g['home']); inside+=lo<=r<=hi
    E.append(abs(p-r)); N.append(abs(q-r)); print(g['id'],'predicted',round(p,1),'range',round(lo,1),round(hi,1),'no-change',round(q,1),'actual',r)
print('mean miss: with home boost',round(st.mean(E),1),'| no change',round(st.mean(N),1),'| inside range',inside,'of',len(G))
