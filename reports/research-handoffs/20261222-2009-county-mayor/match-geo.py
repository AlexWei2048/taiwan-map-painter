import json,collections,pathlib
p=json.load(open('preflight.json'));out={}
affected={'10003':{'中壢市','楊梅鎮','八德市'},'10005':{'竹南鎮','頭份鎮'},'10016':{'馬公市'},'10020':{'東區','西區'}}
for c,q in p.items():
 path=pathlib.Path(c+'-geo-10012.json');by=collections.defaultdict(list)
 if path.exists():
  x=json.load(open(path))
  for g in x['objects'][c]['geometries']:
   u=g['properties'];by[(u['town'],u['name'])].append(u['id'])
 match={};hold={};use=collections.defaultdict(list)
 for key,v in q['rows'].items():
  tc=v['risTownCode'];name=v['nameOfficial'];town=v['townOfficial']
  if c=='10003':hold[key]=['atlas_county_code_normalized_to_post2014_city_not_verified',town,name];continue
  if town in affected.get(c,set()):hold[key]=['official_SEGIS_2010_boundary_adjustment_scope',town,name];continue
  geo=by[(tc,name)]
  if len(geo)==1:
   match[key]=geo[0];use[geo[0]].append(key)
  else:hold[key]=['reference_geo_not_unique',tc,name,len(geo)]
 for gid,keys in use.items():
  if len(keys)>1:
   for k in keys:hold[k]=['duplicate_reference',gid];match.pop(k,None)
 out[c]={'matched':match,'held':hold};print(c,len(match),len(hold),collections.Counter(v[0] for v in hold.values()))
pathlib.Path('geo-matches.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print('total',sum(len(v['matched']) for v in out.values()),sum(len(v['held']) for v in out.values()))
