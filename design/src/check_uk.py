import json
d=json.load(open('/workspace/olympic-host-advantage/olympic_hosts.json'))
for h in d['hosts']:
  if h['year'] in (1908,1948,2012) and h['season']=='Summer':
    p=h.get('t_minus_1') or {}; n=h.get('t_plus_1') or {}
    print(h['year'],h['country'],h['noc'],'before',p.get('gold'),p.get('silver'),p.get('bronze'),p.get('total'),'| home',h['gold'],h['silver'],h['bronze'],h['total'],'| after',n.get('gold'),n.get('silver'),n.get('bronze'),n.get('total'), h.get('anomaly_flags'))
print(len(d['hosts']))
