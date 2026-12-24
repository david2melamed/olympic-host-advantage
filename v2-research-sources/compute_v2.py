"""Recomputes every derived number in v2-substance-research.md."""
import json, os, statistics as st
H=os.path.dirname(os.path.abspath(__file__))
rows={r['game']:r for r in json.load(open('/workspace/olympics-host/rows.json'))}
A=json.load(open(H+'/olympedia_athletes.json'))
A['RUS']={**A['RUS'],'2018W':167}  # competed as OAR; Olympedia page ROC
cost={'1976S':7.1,'2004S':3.1,'2008S':8.3,'2010W':3.2,'2012S':16.8,'2014W':28.9,'2016S':23.6,'2018W':3.4,'2020S':13.7,'2022W':8.7,'2024S':8.7}
def f(x,n=2): return 'n/a' if x is None else f'{x:.{n}f}'
print('COST game host | t-1 t0 t+1 (G/T) | dG dT | $bn/G $bn/T | dGavg dTavg $bn/G $bn/T')
for g,c in cost.items():
    r=rows[g];a,b,p=r['m1'],r['0'],r['p1']
    dg,dt=b['G']-a['G'],b['T']-a['T']
    if p: eg,et=b['G']-(a['G']+p['G'])/2,b['T']-(a['T']+p['T'])/2
    else: eg=et=None
    q=lambda d: c/d if d and d>0 else None
    print(g,r['host'],r['m1_g'],[(x['G'],x['T']) if x else None for x in(a,b,p)],dg,dt,f(q(dg),3),f(q(dt),3),eg,et,f(q(eg),3),f(q(et),3))
print('ATHLETES game n | T/100 | G/100 | marginal medals per 100 extra athletes')
agg=[]
for g in ['2004S','2008S','2010W','2012S','2014W','2016S','2018W','2020S','2022W','2024S','2026W','2000S','1996S','1992S','1988S']:
    r=rows[g];h=r['host'];n=[A[h].get(k) if k else None for k in(r['m1_g'],g,r['p1_g'])]
    m=[r['m1'],r['0'],r['p1']]
    t=[100*x['T']/y if x and y else None for x,y in zip(m,n)];gg=[100*x['G']/y if x and y else None for x,y in zip(m,n)]
    print(g,h,n,[f(x,1) for x in t],[f(x,2) for x in gg],f(100*(m[1]['T']-m[0]['T'])/(n[1]-n[0]),1) if n[0] and n[1]!=n[0] else '-')
    if n[0]: agg.append((g,n[0],n[1],m[0]['T'],m[1]['T'],m[0]['G'],m[1]['G'],t[0],t[1],gg[0],gg[1]))
for lab,s in [('all15',agg),('10 modern 2004-2024',[x for x in agg if '2004'<=x[0][:4]<='2024']),('summer10',[x for x in agg if x[0][-1]=='S'])]:
    S=lambda i:sum(x[i] for x in s)
    print(lab,len(s),'pooled T/100',f(100*S(3)/S(1)),f(100*S(4)/S(2)),'G/100',f(100*S(5)/S(1)),f(100*S(6)/S(2)),'T/100 down in',sum(x[8]<x[7] for x in s),'G/100 up in',sum(x[10]>x[9] for x in s),'athletes',S(1),S(2),'medals',S(3),S(4),'golds',S(5),S(6))
print('FORECAST')
S=['1988S','1992S','1996S','2000S','2004S','2008S','2012S','2016S','2020S','2024S']
D={}
for g in S:
    r=rows[g];a,b=r['m1'],r['0'];D[g]=dict(dG=b['G']-a['G'],dT=b['T']-a['T'],pG=b['shG']-a['shG'],pT=b['shT']-a['shT'],rG=b['G']/a['G'],rT=b['T']/a['T'],s0=a['shG'],s0T=a['shT'])
    print(g,r['host'],(a['G'],a['T']),(b['G'],b['T']),(r['p1']['G'],r['p1']['T']) if r['p1'] else None,{k:round(v,2) for k,v in D[g].items()},a['allG'],b['allG'],a['allT'],b['allT'])
def summ(gs):
    for k in ['dG','dT','pG','pT','rG','rT']:
        v=[D[g][k] for g in gs];q=st.quantiles(v,n=4,method='inclusive');print(' ',k,'min',f(min(v)),'q1',f(q[0]),'med',f(st.median(v)),'mean',f(st.mean(v)),'q3',f(q[2]),'max',f(max(v)))
print('n=10');summ(S)
no88=[g for g in S if g!='1988S'];print('n=9 (drop Seoul: t-1 was boycotted LA84)');summ(no88)
import math
x=[D[g]['s0T'] for g in no88];y=[D[g]['pT'] for g in no88];mx,my=st.mean(x),st.mean(y)
print('corr prior total share vs boost pp',f(sum((i-mx)*(j-my) for i,j in zip(x,y))/math.sqrt(sum((i-mx)**2 for i in x)*sum((j-my)**2 for j in y))))
x=[D[g]['s0'] for g in no88];y=[math.log(D[g]['rG']) for g in no88];mx,my=st.mean(x),st.mean(y)
print('corr prior gold share vs log gold ratio',f(sum((i-mx)*(j-my) for i,j in zip(x,y))/math.sqrt(sum((i-mx)**2 for i in x)*sum((j-my)**2 for j in y))))
p=rows['2024S']['0'];aG,aT=p['allG'],p['allT']
for nm,G,T in [('USA',40,126),('AUS',18,53)]:
    sG,sT=100*G/aG,100*T/aT;print(nm,'baseline',f(sG),f(sT))
    for ev in (329,351):
        tot=aT/aG*ev
        for lab,k in [('q1',0),('med',1),('q3',2)]:
            qG=st.quantiles([D[g]['pG'] for g in no88],n=4,method='inclusive')[k];qT=st.quantiles([D[g]['pT'] for g in no88],n=4,method='inclusive')[k]
            rg=st.quantiles([D[g]['dG'] for g in no88],n=4,method='inclusive')[k];rt=st.quantiles([D[g]['dT'] for g in no88],n=4,method='inclusive')[k]
            print('  ev',ev,lab,'share method G',f((sG+qG)/100*ev,1),'T',f((sT+qT)/100*tot,1),'| raw G',f(G+rg,1),'T',f(T+rt,1))
        print('  ev',ev,'no boost G',f(sG/100*ev,1),'T',f(sT/100*tot,1))
print('own-history gold ratios USA96',f(44/37),'share pp',f(D['1996S']['pG']),'AUS00',f(D['2000S']['pG']))
# leave-one-out check of the raw/share median rule
for k,lab in [('pG','gold'),('pT','total')]:
    e=[]
    for g in no88:
        m=st.median([D[h][k] for h in no88 if h!=g]);r=rows[g];a,b=r['m1'],r['0'];key='G' if k=='pG' else 'T'
        e.append((g,round((a['sh'+key]+m)/100*b['all'+key]-b[key],1)))
    print('LOO error',lab,e,'median abs',f(st.median([abs(z) for _,z in e]),1))
u=dict(Athens=53902896,Beijing=209343884,London=214641470,Rio=227212724,Tokyo=220906834,Paris=239344884)
k=list(u);[print('UK',a,'->',b,f(100*(u[b]/u[a]-1),1)+'%',u[b]-u[a]) for a,b in zip(k,k[1:])]
print('UK extra per extra gold Athens->Beijing',(u['Beijing']-u['Athens'])/10/1e6)
print('GBR/CAN/GRE tables')
G=json.load(open('/workspace/olympics-host/games.json'))
for n,ys in [('GBR',['1996S','2000S','2004S','2008S','2012S','2016S','2020S','2024S']),('CAN',['2002W','2006W','2010W','2014W','2018W','2022W','2026W']),('GRE',['1996S','2000S','2004S','2008S','2012S','2016S','2020S','2024S']),('BRA',['2012S','2016S','2020S','2024S']),('USA',['1988S','1992S','1996S','2000S','2016S','2020S','2024S'])]:
    print(n,[(y,(lambda m:(m.get('gold',0),sum(m.values())))(G[y]['medals'].get(n,{}))) for y in ys])
