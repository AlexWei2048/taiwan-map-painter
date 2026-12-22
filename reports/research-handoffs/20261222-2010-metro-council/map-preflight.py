import json,collections,pathlib
p=json.load(open('preflight.json'));src=pathlib.Path('../2010-metro-mayor');codes={'01000':'63000','02000':'65000','03000':'66000','04000':'67000','05000':'64000'}
maps={}
for old,c in codes.items():
 g=json.load(open(src/'materialized'/f'{c}-map.json'))
 by=collections.defaultdict(list)
 for f in g:by[(f['townId'],f['nameOfficial'])].append(f)
 maps[old]=by
out={}
for k,d in p.items():
 old,ballot=k.split('-');c=codes[old];by=maps[old];match={};held={};use=collections.defaultdict(list)
 for key,v in d['rows'].items():
  tc=v['townCode'];name=v['nameOfficial']
  if c=='64000' and tc=='64000000' and v['townOfficial']=='那瑪夏區':tc='64000380'
  f=by[(tc,name)]
  if len(f)==1:
   match[key]=[f[0]['id'],tc,f[0]['originalReportingKey']];use[f[0]['id']].append(key)
  else:held[key]=['reference_geo_not_matched',tc,name,len(f)]
 for gid,keys in use.items():
  if len(keys)>1:
   for key in keys:held[key]=['duplicate_geo_within_ballot',gid];match.pop(key,None)
 out[k]={'mapped':match,'held':held}
 print(k,len(match),len(held),list(held.items())[:2])
pathlib.Path('map-preflight.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
print('total',sum(len(x['mapped']) for x in out.values()),sum(len(x['held']) for x in out.values()))
