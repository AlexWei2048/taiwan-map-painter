import json,collections,pathlib
p=json.load(open('preflight.json'));root=pathlib.Path('/tmp/isl1271/main');reg=json.load(open(root/'assets/village-geography.json'));r=next(v for v in reg['versions'] if v['version']=='atlas-segis-201101-2009-county-mayor-corroborated')
byCity={}
for c,path in r['countyFiles'].items():
 geo=json.load(open(root/path));by=collections.defaultdict(list)
 for f in geo:by[(f['townId'],f['nameOfficial'])].append(f)
 byCity[c]=by
out={}
for k,d in p.items():
 c,b=k.split('-');by=byCity.get(c,{});match={};held={};use=collections.defaultdict(list)
 for key,v in d['rows'].items():
  tc=v['townCode'];name=v['nameOfficial'];fs=by.get((tc,name),[])
  if len(fs)==1:
   f=fs[0];match[key]=[f['id'],tc,f['originalReportingKey']];use[f['id']].append(key)
  else:held[key]=['reference_geo_not_matched',tc,name,len(fs)]
 for gid,keys in use.items():
  if len(keys)>1:
   for key in keys:held[key]=['duplicate_geo_within_ballot',gid];match.pop(key,None)
 out[k]={'mapped':match,'held':held}
 print(k,len(match),len(held))
pathlib.Path('map-preflight.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
print('total',sum(len(x['mapped']) for x in out.values()),sum(len(x['held']) for x in out.values()))
