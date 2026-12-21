from pathlib import Path
import json,re,collections
import sys
root,proofdir=map(Path,sys.argv[1:3])
read=lambda p:json.loads(p.read_text())
def put(p,s):p.write_text(s)
def j(p,x):put(p,json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
proof=read(proofdir/'geometry-proof.json')['counties'];cross=read(proofdir/'cross-check.json')
m=root/'assets/village-elections/manifest.json';d=read(m); totals=collections.Counter(); allcodes=set()
cv=root/'history-village-core.js'; text=cv.read_text()
pattern=r'const indigenous2020Central=Object.freeze\((\{[^\n]+\})\);'
maps=json.loads(re.search(pattern,text)[1])
for b,n in (('plains',10),('mountain',11)):
 ds=next(x for x in d['datasets'] if x['id']=='2020-legislative-'+b)
 known={x['code'] for x in ds['counties']}
 codes=sorted(k.split('-')[-1] for k in proof if k.startswith(b+'-') and k.split('-')[-1] not in known)
 assert len(known)==10 and len(codes)==12
 allcodes.update(codes)
 for c in codes:
  key=b+'-'+c
  shard=read(proofdir/(key+'.json'));o=proof[key];x=cross[key]
  assert not o['block'] and x['exact']==o['votes'] and not x['missing'] and not x['extra'] and not x['discrepancies']
  if c=='10020':
   assert o['referenceMatches']==0 and [(u['unitType'],u['sourceCode'],len(u['votes'])) for u in shard['units']]==[('unresolved',None,n)]*2
  else:
   src=read(root/f'assets/village-elections/2020-legislative-party/{c}.json')
   ref=src['historicalReferenceScope'];assert ref['date']=='2019-11-21'
   prev={(u['townCode'],u['originalReportingCode'],u['nameOfficial']):ref['unitCodes'][u['id']] for u in src['units'] if u['unitType']=='village' and u['id'] in ref['unitCodes']}
   matched={u['id']:prev[k] for u in shard['units'] if u['unitType']=='village' and (k:=(u['townCode'],u['originalReportingCode'],u['nameOfficial'])) in prev}
   assert len(matched)==o['referenceMatches'] and len(set(matched.values()))==len(matched)
   maps.setdefault(c,len(matched));assert maps[c]==len(matched)
   shard['historicalReferenceScope']=dict(version=ref['version'],date=ref['date'],unitCodes=matched)
  shard['verification']['taiwanvotes']={'status':'same_cec_derivative_crosscheck','matched':x['exact'],'missing':0,'extra':0,'conflicts':0,'url':x['url'],'sha256':x['sha256']}
  p=root/f'assets/village-elections/2020-legislative-{b}/{c}.json';assert not p.exists();j(p,shard)
  k=collections.Counter(u['unitType'] for u in shard['units'])
  ds['counties'].append(dict(code=c,name=shard['county'],file=str(p.relative_to(root)),units=o['units'],villages=k['village'],combined=k['combined'],unresolved=k['unresolved'],towns=len({u['townCode'] for u in shard['units']})))
  for x,y in [('unitCount','units'),('candidateVoteCells','votes'),('parentChecks','checks')]:ds[x]+=o[y]
  totals.update({k:o[k] for k in ('units','votes','statistics','checks','referenceMatches','referencePositiveValidVotes','referenceZeroValidVotes')})
 assert ds['unitCount']==7653 and len(ds['counties'])==22
 ds['coverage'].update(includedCounties=22,scope='22 县市中选会原表；保留嘉义市东西区两个原印统计单元，不拆分为村里。地图为 2019-11-21 历史参考，非选举当日法定边界；无法可靠对图形的原印单元仅显示表格。')
j(m,d)
put(cv,re.sub(pattern,"const indigenous2020Central=Object.freeze("+json.dumps(maps,separators=(',',':'))+");",text))
p=root/'scripts/village-reconciliation.cjs'
old="['10004','10005','10007','10008','10009'].includes(s.countyCode)"
assert p.read_text().count(old)==1
put(p,p.read_text().replace(old,json.dumps(sorted(allcodes|{'10004','10005','10007','10008','10009'}),separators=(',',':'))+'.includes(s.countyCode)'))
p=root/'tests/history-dated-village-map.test.cjs'
put(p,p.read_text().replace(':1665',':6990').replace('[24973,23]','[35623,23]'))
p=root/'tests/village-browser.mjs'
put(p,p.read_text().replace("route('legislative',2020,'宜兰县','all')","route('legislative',2016,'连江县','all')").replace('/10\\/22 县市，其他县市待核/','/1\\/22 县市，其他县市待核/'))
for f in ['index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;put(p,p.read_text().replace('20261222-party-2016-all-v1','20261222-native-2020-all-v1').replace('20261222-2016-party-kh94-v1','20261222-native-2020-all-v1'))
print(maps,totals)
