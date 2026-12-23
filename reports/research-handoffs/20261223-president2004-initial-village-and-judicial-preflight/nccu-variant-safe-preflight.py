"""Derive an unadmitted follow-on candidate, never merge source labels or combined groups."""
import json,collections as C,hashlib
from pathlib import Path
read=lambda p:json.load(open(p))
q=read('verified-archive.json');p=read('nccu-variant-preflight.json');old=read('verified-three-source-towns.json')
tr=str.maketrans({'廍':'部','豊':'豐','穀':'谷','菓':'果','鷄':'雞','峯':'峰','塩':'鹽','舘':'館','双':'雙','臺':'台'})
norm=lambda s:''.join(s.translate(tr).split())
safe=[r for r in p['candidates'] if '、' not in r[3] and norm(r[3])==norm(r[4])]
bad=C.defaultdict(set)
for co,k,t,*rest in p['held']:bad[co].add(t)
for r in p['candidates']:
 if r not in safe:bad[r[0]].add(r[2])
new={}
for co,x in q.items():
 add={k:r for k,r in x['rows'].items() if k not in old[co]['rows'] and r['townOfficial'] not in bad[co]}
 if add:new[co]=add
d={'safeVariants':safe,'newFullTownRows':new,'unresolvedTowns':{k:sorted(v)for k,v in bad.items()}}
assert len(safe)==36 and sum(len(x)for x in new.values())==595 and sum(len({r['townOfficial']for r in rows.values()}) for rows in new.values())==24
reg=read('registry.json');v=next(x for x in reg['versions']if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated');norm=lambda s:s.replace('臺','台');out={};total=0
for c,rows in new.items():
 dec=read(f'{c}-Dec2004.json');m=dec.get('historicalReferenceScope',{}).get('unitCodes',{});idx=C.defaultdict(list)
 for u in dec['units']:
  if u['id']in m and u['unitType']=='village':idx[norm(u['townOfficial']),u['nameOfficial']].append(u)
 file=Path(f'{c}-reference-geo.json');features={}
 if file.exists():
  raw=file.read_bytes();assert hashlib.sha256(raw).hexdigest()==v['renderSHA256ByCounty'][c];features={f['id']:f for f in json.loads(raw)}
 refs={}
 for k,r in rows.items():
  a=idx[norm(r['townOfficial']),r['name']]
  if len(a)!=1 or a[0].get('originalReportingCode')!=r['archiveCode'][2]:continue
  u=a[0];f=features.get(m[u['id']])
  if not f:continue
  assert f['nameOfficial']==r['name'] and norm(f['townOfficial'])==norm(r['townOfficial']) and f['townId']==u['townCode'] and f['d']
  refs[k]={'mapId':f['id'],'legislativeUnitId':u['id'],'townCode':u['townCode'],'name':u['nameOfficial'],'oldReportingCode':u['originalReportingCode'],'townOfficial':u['townOfficial']}
 out[c]={'count':len(refs),'refs':refs,'file':v['countyFiles'].get(c),'sha256':v['renderSHA256ByCounty'].get(c)};total+=len(refs)
assert total==217
d['mapEvidence']=out;d['mapTotal']=total;d['scope']='Preflight only. 36 orthographic name variants uniquely match NCCU 2 candidate votes and 4 original statistics, all full towns agree with CEC direct, fixed archive, TV, formal parent. Other name, merged groups and label-shift disputes held for separate primary evidence.'
json.dump(d,open('nccu-variant-safe-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
