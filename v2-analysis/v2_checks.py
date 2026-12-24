"""Exploratory checks behind v2-product-plan.md. Read-only on v1 data. Run: python3 v2-analysis/v2_checks.py"""
import json, os, statistics as st, random, sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT); sys.path.insert(0,ROOT)
from parse_tables import load, SUMMER, WINTER
D=json.load(open('app/public/data/olympics.json')); G=D['games']
Y={'summer':SUMMER,'winter':WINTER}
T={(s,y):load(s.capitalize(),y)['rows'] for s in Y for y in Y[s]}
AL={'URS':['URS','EUN','RUS','ROC'],'RUS':['RUS','ROC','EUN','URS'],'GER':['GER','FRG','EUA'],'FRG':['FRG','EUA','GER'],'GBR':['GBR','GBR2'],'YUG':['YUG']}
def nat(s,y,c,m='gold'):
    r=T[(s,y)]
    for k in AL.get(c,[c]):
        if k in r: return sum(r[k].values()) if m=='total' else r[k][m]
    return 0
def tot(s,y,m='gold'): return sum((sum(v.values()) if m=='total' else v[m]) for v in T[(s,y)].values())
def share(s,y,c,m='gold'): return 100*nat(s,y,c,m)/tot(s,y,m)
since=lambda y0,se=None:[g for g in G if g['year']>=y0 and (not se or g['season']==se)]
# parser sanity vs production data
bad=[(g['id'],nat(g['season'],g['year'],g['noc']),g['home']['medals']['gold']) for g in G if nat(g['season'],g['year'],g['noc'])!=g['home']['medals']['gold']]
print('host gold mismatches raw vs production:',bad)
def boot(x,f=st.median,n=20000):
    r=random.Random(7); b=sorted(f([r.choice(x) for _ in x]) for _ in range(n)); return round(b[int(.025*n)],2),round(b[int(.975*n)],2)
print('\n== 1. Size of boost by start year (home minus last Games attended)')
for y0 in (1896,1948,1964,1988,1992,2000):
    for se in (None,'summer','winter'):
        x=[g['home']['medals']['gold']-g['baselineBefore']['medals']['gold'] for g in since(y0,se) if g['baselineBefore']]
        print(y0,se or 'both','n',len(x),'up/same/down',sum(v>0 for v in x),sum(v==0 for v in x),sum(v<0 for v in x),'mean',round(st.mean(x),1),'median',st.median(x),'boot95 median',boot(x),'mean',boot(x,st.mean))
print('\n== 2. Timeline of gold share, T-2..T+2 Games, hosts since 1988 with real neighbours')
for y0 in (1964,1988):
  for se in ('summer','winter'):
    rows=[]
    for g in since(y0,se):
        ys=Y[se]; i=ys.index(g['year'])
        rows.append((g['id'],[ (share(se,ys[i+k],g['noc']) if 0<=i+k<len(ys) else None) for k in (-2,-1,0,1,2)],[ (nat(se,ys[i+k],g['noc']) if 0<=i+k<len(ys) else None) for k in (-2,-1,0,1,2)]))
    if y0==1988:
        for r in rows: print(r[0],[None if v is None else round(v,1) for v in r[1]],r[2])
    for full in (True,False):
        q=[r for r in rows if not full or None not in r[1]]
        c=[[r[1][k] for r in q if r[1][k] is not None] for k in range(5)]
        print(y0,se,'complete' if full else 'available','n',[len(v) for v in c],'mean share',[round(st.mean(v),2) for v in c],'median',[round(st.median(v),2) for v in c],'mean golds',[round(st.mean([r[2][k] for r in q if r[2][k] is not None]),1) for k in range(5)])
print('\n== 3. Was the host already rising? share change T-2->T-1 vs T-1->T0')
for se in (None,'summer','winter'):
    a=[];b=[]
    for g in since(1988,se):
        s=g['season'];i=Y[s].index(g['year']); v=[share(s,Y[s][i+k],g['noc']) for k in(-2,-1,0)]
        a.append(v[1]-v[0]); b.append(v[2]-v[1])
    print(se or 'both',len(a),'pre-change mean/median',round(st.mean(a),2),round(st.median(a),2),'host change',round(st.mean(b),2),round(st.median(b),2),'pre-change up',sum(v>0 for v in a),'host jump bigger than prior change',sum(y>x for x,y in zip(a,b)))
print('\n== 4. Twins: 5 non-host nations closest in gold share at the Games before')
import collections
for y0 in (1964,1988):
  for K in (3,5,8):
    out=[]
    for g in since(y0):
        if not g['before'] or not g['before']['competed']: continue
        s=g['season'];i=Y[s].index(g['year']);p,h=Y[s][i-1],g['year']
        own=set(AL.get(g['noc'],[g['noc']]))
        gone={'URS','GDR','EUN','TCH','YUG','FRG','ROC','RUS','GER','SCG'} # name breaks/bans make change meaningless
        c=[n for n in T[(s,p)] if n not in own and n not in gone]
        hs=share(s,p,g['noc']); hg=nat(s,p,g['noc'],'total')
        c.sort(key=lambda n:(abs(100*T[(s,p)][n]['gold']/tot(s,p)-hs),abs(sum(T[(s,p)][n].values())-hg)))
        tw=c[:K]; dt=st.mean(nat(s,h,n)-nat(s,p,n) for n in tw)
        dst=st.mean(share(s,h,n)-share(s,p,n) for n in tw)
        out.append((g['id'],nat(s,h,g['noc'])-nat(s,p,g['noc']),dt,share(s,h,g['noc'])-hs,dst,tw))
    print(y0,'K',K,'n',len(out),'host gold change mean/med',round(st.mean(o[1] for o in out),1),st.median(o[1] for o in out),'twins mean/med',round(st.mean(o[2] for o in out),2),round(st.median(o[2] for o in out),2),'gap med',round(st.median(o[1]-o[2] for o in out),1),'gap mean',round(st.mean(o[1]-o[2] for o in out),1),'host beat twins',sum(o[1]>o[2] for o in out))
    if y0==1988 and K==5:
        for o in out: print('  ',o[0],o[1],round(o[2],1),o[5])
print('\n== 5. Where the EXTRA medals came from (all colours), hosts with a reconciled sport split')
def split(gs,label):
    ex=collections.Counter(); med=[]; aw=collections.Counter()
    for g in gs:
        b,h=g['baselineBefore'],g['home']
        for k in('judged','timed','other'):
            ex[k]+=h['sportSplit'][k]['host']-b['sportSplit'][k]['host']; aw[k]+=h['sportSplit'][k]['awarded']
        med.append({k:100*h['sportSplit'][k]['host']/h['sportSplit'][k]['awarded']-100*b['sportSplit'][k]['host']/b['sportSplit'][k]['awarded'] for k in('judged','timed')})
    t=sum(ex.values()); print(label,len(gs),dict(ex),'pct of extra',{k:round(100*v/t) for k,v in ex.items()},'pct of awarded',{k:round(100*v/sum(aw.values())) for k,v in aw.items()},'judged gain>timed',sum(m['judged']>m['timed'] for m in med),'median pp',[round(st.median(m[k] for m in med),2) for k in('judged','timed')])
ok=lambda g:g['baselineBefore'] and g['baselineBefore'].get('sportSplit') and g['home'].get('sportSplit')
for y0 in(1964,1988):
  for se in('summer','winter'):
    gs=[g for g in since(y0,se) if ok(g)]; split(gs,f'{se} since {y0}')
    split([g for g in gs if g['id']!='2008-summer'],f'{se} since {y0} without Beijing 2008') if se=='summer' else None
print([ (g['id'],g['home']['sportSplit']['judged']['awarded']) for g in since(1964,'winter') if ok(g)])
print('\n== 6. Team size vs medals, hosts since 1988')
for se in('summer','winter'):
  for y0 in (1964,1988):
    q=[g for g in since(y0,se) if g['id'] not in('1980-summer','1984-summer') and g['baselineBefore']['delegation'] and g['home']['delegation'] and g['baselineBefore']['delegation']['athletes'] and g['home']['delegation']['athletes']]
    A0=sum(g['baselineBefore']['delegation']['athletes'] for g in q);A1=sum(g['home']['delegation']['athletes'] for g in q)
    M=[sum(g[k]['medals'][m] for g in q) for k in('baselineBefore','home') for m in('gold','total')]
    print(se,y0,'n',len(q),'athletes',A0,A1,round(A1/A0,2),'golds',M[0],M[2],round(M[2]/M[0],2),'medals',M[1],M[3],round(M[3]/M[1],2),'medals/100',round(100*M[1]/A0,1),round(100*M[3]/A1,1),'golds/100',round(100*M[0]/A0,1),round(100*M[2]/A1,1),'median team ratio',round(st.median(g['home']['delegation']['athletes']/g['baselineBefore']['delegation']['athletes'] for g in q),2),'eff up',sum(g['home']['medals']['total']/g['home']['delegation']['athletes']>g['baselineBefore']['medals']['total']/g['baselineBefore']['delegation']['athletes'] for g in q),[g['id'][:4] for g in q])
print('\n== 7. Cost (Oxford 2024 Table 1, bn 2022 USD) / extra golds')
C={'1988-winter':1.2,'1992-winter':2.1,'1994-winter':3.4,'1998-winter':2.2,'2002-winter':2.7,'2006-winter':4.7,'2010-winter':3.2,'2014-winter':28.9,'2018-winter':3.4,'2022-winter':8.7,'1992-summer':11.6,'1996-summer':4.7,'2000-summer':5.2,'2004-summer':3.1,'2008-summer':8.3,'2012-summer':16.8,'2016-summer':23.6,'2020-summer':13.7,'2024-summer':8.7}
for se in('summer','winter'):
    r=[]
    for g in since(1988,se):
        if g['id'] in C: r.append((g['id'],C[g['id']],g['home']['medals']['gold']-g['baselineBefore']['medals']['gold']))
    print(se,'n',len(r),'sum bn',round(sum(x[1] for x in r),1),'extra golds',sum(x[2] for x in r),'pooled bn/gold',round(sum(x[1] for x in r)/sum(x[2] for x in r),2),'median bn/gold (gainers)',round(st.median(x[1]/x[2] for x in r if x[2]>0),2))
    print('  ',[(x[0],x[1],x[2],round(x[1]/x[2],2) if x[2]>0 else None) for x in r])
print('\n== 8. How much of the boost is left one Games later, hosts since 1988')
for y0 in (1964,1988):
  for se in('summer','winter'):
    q=[(g['baselineBefore'],g['home'],g['after']) for g in since(y0,se) if g['after'] and g['after']['competed'] and g['id'] not in('1980-summer','1984-summer')]
    for unit in('medals','sharePct'):
        b,h,a=[[t[i][unit]['gold'] for t in q] for i in range(3)]
        B=sum(h)-sum(b);K=sum(a)-sum(b)
        r=random.Random(3);bs=[]
        for _ in range(10000):
            ix=[r.randrange(len(q)) for _ in q]; d=sum(h[i]-b[i] for i in ix)
            if d>0: bs.append(sum(a[i]-b[i] for i in ix)/d)
        bs.sort(); print(y0,se,unit,'n',len(q),'means',[round(st.mean(v),2) for v in(b,h,a)],'kept',round(100*K/B),'%  boot95',round(100*bs[250]),round(100*bs[-250]),'dropped/same/rose after',sum(x<y for x,y in zip(a,h)),sum(x==y for x,y in zip(a,h)),sum(x>y for x,y in zip(a,h)))
print('\n== 9. LA 2028 sketch: share change of summer hosts since 1988 on USA 2024')
x=sorted(g['home']['sharePct']['gold']-g['baselineBefore']['sharePct']['gold'] for g in since(1988,'summer'))
u=share('summer',2024,'USA'); print('changes',[round(v,2) for v in x],'USA 2024',nat('summer',2024,'USA'),round(u,2),'%','of',tot('summer',2024),'golds')
for ev in(329,351): print(ev,'golds at LA -> low/median/high',[round((u+v)/100*ev,1) for v in(x[0],st.median(x),x[-1])],'flat share',round(u/100*ev,1))
print('\n== 10. v1 all-host mean inflation'); e=[g for g in G if g['baselineBefore']]
tt=sum(g['home']['medals']['gold']-g['baselineBefore']['medals']['gold'] for g in e); big=sorted(((g['home']['medals']['gold']-g['baselineBefore']['medals']['gold'],g['id']) for g in e),reverse=True)[:6]
print(tt,len(e),big,'top4 share',round(100*sum(b[0] for b in big[:4])/tt))
