import json
d=json.load(open('/workspace/olympic-host-advantage/olympic_hosts.json'))
H=d['hosts']
def avg(vals):
  vals=[v for v in vals if v is not None]; return sum(vals)/len(vals) if vals else None
M=['gold','silver','bronze','total']
for season in [None,'Summer','Winter']:
  for y0 in [1896,1948,1992]:
    hs=[h for h in H if (season is None or h['season']==season) and h['year']>=y0]
    for key in ['t_minus_1','nearest_appearance_before']:
      b={m:avg([(h.get(key) or {}).get(m) for h in hs]) for m in M}
      sur={}
      for m in M:
        vv=[]
        for h in hs:
          a=(h.get(key) or {}).get(m); c=(h.get('t_plus_1') or {}).get(m)
          if a is not None and c is not None: vv.append((a+c)/2)
        sur[m]=avg(vv)
      ho={m:avg([h[m] for h in hs]) for m in M}
      f=lambda D:' '.join(f"{D[m]:.1f}" if D[m] is not None else '-' for m in M)
      print(season,y0,len(hs),key,'prev',f(b),'| sur',f(sur),'| home',f(ho))
for h in H:
  if h['country']=='United Kingdom' and h['year'] in (1908,1948,2012):
    p=h.get('t_minus_1') or {}; print(h['year'],h['season'],p.get('gold'),p.get('silver'),p.get('bronze'),'|',h['gold'],h['silver'],h['bronze'])
