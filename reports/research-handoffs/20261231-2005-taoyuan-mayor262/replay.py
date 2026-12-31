import json,hashlib,zipfile,collections
from pathlib import Path
P=Path; J=lambda x:json.loads(P(x).read_bytes()); H=lambda x:hashlib.sha256(P(x).read_bytes()).hexdigest();jsonline=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n'
s=J('mayor.json');t=J('township.json');keys=['taoyuan2005Township63Reference','taoyuan2005Township64Reference','taoyuan2005Township135Reference']; files=['assets/village-history/2011-01-01/10003-'+x+'-reference.json' for x in ['2008','2005-township-stable63','2005-township-stable64','2005-township-stable135']]; geos=[J(f'geo{i}.json') for i in range(4)]; features={f['id']:f for g in geos for f in g};assert len(features)==411
for i in range(4):assert H(f'geo{i}.json')==t[keys[-1]]['geometrySHA256s'][i]
for i,k in enumerate(keys):assert H(f'proof{i}.json')==t[k]['proofSHA256']
for i,x in enumerate(s['provenance'][:3]):assert H(f'cec{i}.json')==x['sha256']
ris=[]
for i,x in enumerate(s['provenance'][13:16]):
 assert H(f'ris{i}.zip')==x['sha256'];z=zipfile.ZipFile(f'ris{i}.zip');r={}
 for line in z.read(z.namelist()[0]).splitlines():
  code,name=line.split(b',',1);code=code.decode('ascii');
  if code.startswith('10003'):r[code]=name.decode('cp950',errors='replace').strip()
 ris.append(r)
rawv=collections.defaultdict(list);rawp={}
for rows in J('cec0.json').values():
 for r in rows:
  k=':'.join(r[c] for c in ('prv_code','city_code','area_code','dept_code','li_code'));rawv[k].append(r)
for rows in J('cec1.json').values():
 for r in rows:
  k=':'.join(r[c] for c in ('prv_code','city_code','area_code','dept_code','li_code'));assert k not in rawp;rawp[k]=r
statkeys={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
by={u['archiveReportingKey']:u for u in s['units']};tb={u['id']:u for u in t['units']};ca={c['id']:c for c in s['candidates']};rows=[];unitCodes={};counts=collections.Counter();prior=set(s['historicalReferenceScope']['unitCodes'])
for i,k in enumerate(keys):
 p=J(f'proof{i}.json'); q=t[k]
 assert all(x==y for x,y in zip(q['unitCodes'].values(),p['unitCodes'].values()))
 for tid,mapid in q['unitCodes'].items():
  u=by[tid];v=tb[tid];g=features[mapid];assert all(u[f]==v[f] for f in ['townCode','townOfficial','nameOfficial','unitType','boundaryStatus','sourceCode']) and u['unitType']=='village' and u['id'] not in prior and u['id'] not in unitCodes and u['sourceCode'] is None
  assert g['townId']==u['townCode'] and g['nameOfficial']==u['nameOfficial'] and g['county']==u['county'] and g['d'] and not g.get('wholeGroupOnly')
  assert all(m[mapid]==u['nameOfficial'] for m in ris),(mapid,u['nameOfficial'],[m.get(mapid) for m in ris]);rr=rawv[u['id']];rp=rawp[u['id']];assert len(rr)==len(u['votes'])==3 and all(r['area_name']==u['nameOfficial'] for r in rr) and rp['area_name']==u['nameOfficial'];assert [(ca[c]['number'],ca[c]['nameOfficial'],n)for c,n in u['votes']]==[(str(r['cand_no']),r['cand_name'],r['ticket_num']) for r in rr];assert u['statistics']=={f:rp[r]for f,r in statkeys.items()};assert sum(n for c,n in u['votes'])==u['statistics']['valid_votes'];unitCodes[u['id']]=mapid;counts[u['town']]+=1
  rows.append({k:u[k]for k in ('id','archiveReportingKey','originalReportingKey','nameOfficial','townOfficial','townCode','votes','statistics')}|{'mapId':mapid,'townshipReferenceId':tid,'priorProof':q['proofFile']})
assert len(rows)==262 and len(set(unitCodes.values()))==262
# Official township-level aggregate comparison including all 462 county shard units.
for r in J('cec2.json')['10_003_00_000_0000']:
 us=[u for u in s['units'] if u['id'].split(':')[3]==r['dept_code']];assert us
 assert {f:sum(u['statistics'][f]for u in us)for f in statkeys}=={f:r[k]for f,k in statkeys.items()},(r['dept_code'],len(us))
proof={'schemaVersion':1,'scope':'2005-12-03 桃园县长同日乡镇已认证参考矢量262个，原票统计独立复放；不声称当日法定边界','base':'0a9f857928bcb3ef981ede03790da90b283d0ae7','sourceFile':'assets/village-elections/2005-mayor-regional/10003.json','oldShardSHA256':H('mayor.json'),'townshipSourceFile':'assets/village-elections/2005-township-regional/10003.json','townshipSourceSHA256':H('township.json'),'exactElectionDayBoundary':False,'cecOriginals':[dict(url=x['url'],sha256=x['sha256'],bytes=P(f'cec{i}.json').stat().st_size)for i,x in enumerate(s['provenance'][:3])],'risOriginals':[dict(url=x['url'],sha256=x['sha256'],bytes=P(f'ris{i}.zip').stat().st_size)for i,x in enumerate(s['provenance'][13:16])],'geometry':{'files':files,'sha256s':[H(f'geo{i}.json')for i in range(4)],'lengths':[len(x)for x in geos],'priorProofs':[dict(path=t[k]['proofFile'],sha256=t[k]['proofSHA256'])for k in keys],'sourceTopologyInheritedVerified':True},'summary':{'selected':262,'selectedVoteCells':786,'selectedStatisticsCells':1048,'countyUnits':462,'townAggregatesExact':13,'counts':dict(counts),'noVoteChange':True,'noNewGeometryFiles':True},'rows':rows,'unitCodes':unitCodes}
P('proof.json').write_text(jsonline(proof));print(proof['summary']);print(H('proof.json'))
