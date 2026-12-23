import json,csv,collections as C,gzip,hashlib,os,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台')
R=Path(os.environ.get('ISLAND_REPO_ROOT','/tmp/island1004/repo'));A=R/'assets/village-elections';M=json.load(open(A/'manifest.json'));G=json.load(open(R/'assets/village-geography.json'));D=json.load(open('label-diagnostic-proof.json'));X=json.load(open('closed-cycles.json'));V=json.load(open('adjudicated-village-screen.json'));S=json.load(open('../mayor/screen.json'));P=json.load(open('direct-nccu-town-proof.json'));L=json.load(open('..'+'/mayor/ris-pins.json'));root=Path('../mayor');oldproof=R/'reports/research-handoffs/20261222-1997-2001-mayor/scope-index.json.gz';idx=json.loads(gzip.decompress(oldproof.read_bytes()));out=R/'reports/research-handoffs/20261223-1997-2001-town-label-adjudication';out.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
def write(p,d):Path(p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
full={};files=[];stats=C.Counter()
for y in ('1997','2001'):
 formal=R/f'assets/history-local-{y}.json';h=json.load(open(formal));prior=json.loads(json.dumps(h));allupdates=[];labels={}
 for key,d in X.items():
  if not key.startswith(y+'-') or not d['closedAdjudicationCandidates']:continue
  co=key.split('-')[1];c=d['county'];src=S[key];changes={}
  p=R/f'assets/village-elections/{y}-mayor-regional/{co}.json';sh=json.load(open(p));oldCount=len(sh['units']);oldVotes=sum(len(u['votes'])for u in sh['units']);oldMap=len(sh['historicalReferenceScope']['unitCodes'])
  vv=R/f'assets/village-history/2011-01-01/{co}-2008-reference.json';geo={g['id']:g for g in json.load(open(vv))}
  rawbase={tuple(r[:5]):r[5]for r in csv.reader(open(root/f'{y}-elbase.csv',encoding='utf-8-sig'))};ck=next(k for k,v in rawbase.items()if v==src['county'] and k[3]=='000' and k[4]=='0000');b={norm(v):k for k,v in rawbase.items()if k[:2]==ck[:2]and k[3]!='000'and k[4]=='0000'}
  for cycle in d['closedAdjudicationCandidates']:
   for t in cycle:
    v=D[key][t];assert v['directNCCUStatsExact']and v['directNCCUVotesExact']and v['wholeRosterExactAll13'];alias=v['formalWrongLabelCandidate'];assert alias in cycle
    oldp=next(x for x in prior['townProfiles']if x['office']=='mayor'and x['county']==c and x['town']==t);oldv={x['number']:x['votes']for x in prior['rows']if x['type']=='mayor'and x['county']==c and x['level']=='town' and x['town']==t}
    ap=next(x for x in prior['townProfiles']if x['office']=='mayor'and x['county']==c and x['town']==alias);av={x['number']:x['votes']for x in prior['rows']if x['type']=='mayor'and x['county']==c and x['level']=='town'and x['town']==alias};ks=['registered_voters','ballots_cast','valid_votes','invalid_votes']
    assert [ap[k]for k in ks]==v['originalStats'] and av==v['originalVotes'];assert t not in changes
    row=next(x for x in h['townProfiles']if x['office']=='mayor'and x['county']==c and x['town']==t)
    for k,z in zip(ks,v['originalStats']):row[k]=z
    for row in h['rows']:
     if row['type']=='mayor'and row['county']==c and row['level']=='town'and row['town']==t:row['votes']=v['originalVotes'][row['number']]
    changes[t]={'oldStats':[oldp[k]for k in ks],'oldVotes':oldv,'adoptedStats':v['originalStats'],'adoptedVotes':v['originalVotes'],'sourceDirectNCCUTownName':v['currentNCCUPageName'],'officialOldVectorPreviouslyLabelledAs':alias,'stableTownCode':v['officialHistoricalTownCode'],'sourceProvinceVillageRoster':v['sourceVillageNames']}
   # Verify full cycle multiset unchanged per origin archive: county totals cannot move.
   assert sorted((tuple(changes[t]['oldStats']),tuple(sorted(changes[t]['oldVotes'].items())))for t in cycle)==sorted((tuple(changes[t]['adoptedStats']),tuple(sorted(changes[t]['adoptedVotes'].items())))for t in cycle)
  by={t:[] for t in changes}
  rawNames={norm(t):t for t in src['held']}
  can={a['number']:a for a in sh['candidates']};newMap=sh['historicalReferenceScope']['unitCodes']
  for u in V[key]['units']:
   t=u['town'];tc=u['townCode'];name=u['nameOfficial'];uid=f'nccu:{y}:{co}:{tc}:'+hashlib.sha256(name.encode()).hexdigest()[:16];z=changes[t];assert uid not in {u['id']for u in sh['units']};assert name in z['sourceProvinceVillageRoster']
   u2=dict(id=uid,county=c,countyOfficial=src['county'],countyCode=co,town=t,townOfficial=rawNames[t],townCode=tc,name=norm(name),nameOfficial=name,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=list(b[t]),districtCode='00',contestId=sh['candidates'][0]['contestId'],unitType='village',memberSourceCodes=[],statistics=dict(zip(ks,u['stats'])),votes=[[can[n]['id'],v]for n,v in sorted(u['votes'].items(),key=lambda q:int(q[0]))],sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis=u['invalidVotesBasis'],townLabelAdjudication='1997/2001_nccu_direct_closed_cycle_roster_verified')
   # Identify geometry by exact full town roster (all thirteen prior independently pinned copies) and feature identity.
   candidates=[f for f in geo.values()if f['townId']==tc.removeprefix('source:')and f['townOfficial']==rawNames[t]and f['nameOfficial']==name and f['county']==c and f.get('d')]
   if len(candidates)==1:
    f=candidates[0];assert f['id']not in newMap.values();newMap[uid]=f['id'];u2['historicalHouseholdVillageCode']=f['id'];u2['historicalHouseholdVillageCodeEvidence']='当届全乡镇政大原名单与2004–2008十三版户政完整码册一致；2011历史参考'
   sh['units'].append(u2);by[t].append(u2)
   idx[y][co]['units'][uid]=[name,t,tc,'village',u2['contestId'],u['invalidVotesBasis'],u['stats'],u['votes']]
  for t,rows in by.items():
   assert rows and [sum(a['statistics'][k]for a in rows)for k in ks]==changes[t]['adoptedStats']
   assert {n:sum(dict(a['votes'])[can[n]['id']]for a in rows)for n in can}==changes[t]['adoptedVotes']
  rem=sh['coverage']['remainingTowns'];assert all(t in rem for t in by);sh['coverage']['remainingTowns']=sorted(set(rem)-set(by));sh['coverage']['includedUnits']=len(sh['units'])
  if not sh['coverage']['remainingTowns']:sh['coverage']['status']='complete';assert sh['coverage']['includedUnits']==sh['coverage']['sourceUnits']
  sh['verification']['decision']+='；另对照政大县市原网页逐候选及四统计、两届中选会旧档整向量错位与13版户政完整名册，依法定当届乡镇名裁定闭合循环；县级及正式当选不变，未核范围保留。'
  sh['provenance'].extend([dict(id='nccu-direct-town-stats',url=P[key]['sourceURL'],sha256=P[key]['sha256'],delivery='nccu_direct_named_town_profile',access='record'),dict(id='nccu-direct-town-votes',url=next(iter(D[key].values()))['directNCCUVoteUrl'],sha256=next(iter(D[key].values()))['directNCCUVoteSHA256'],delivery='nccu_direct_named_town_votes',access='record')])
  idx[y][co]['coverage']=sh['coverage'];idx[y][co]['map']=newMap
  d0=next(a for a in M['datasets']if a['id']==y+'-mayor-regional');ce=next(x for x in d0['counties']if x['code']==co);newCount=len(sh['units']);newVotes=sum(len(u['votes'])for u in sh['units']);ce['units']=newCount;ce['villages']+=newCount-oldCount;ce['towns']+=len(by);d0['unitCount']+=newCount-oldCount;d0['candidateVoteCells']+=newVotes-oldVotes
  labels[key]={'changes':changes,'cycles':d['closedAdjudicationCandidates'],'unitsAdded':newCount-oldCount,'candidateVotesAdded':newVotes-oldVotes,'statisticsAdded':4*(newCount-oldCount),'mapsAdded':len(newMap)-oldMap,'pin':{'county':c,'rows':newCount,'n':len(newMap),'file':str(vv.relative_to(R))if newMap else None,'hash':sha(vv)if newMap else None}}
  # Verify no change in entire county sums for each applicable field and candidate.
  for k0 in ks:assert sum(a[k0]for a in prior['townProfiles']if a['office']=='mayor'and a['county']==c)==sum(a[k0]for a in h['townProfiles']if a['office']=='mayor'and a['county']==c)
  for n0 in can:assert sum(a['votes']for a in prior['rows']if a['type']=='mayor'and a['county']==c and a['level']=='town'and a['number']==n0)==sum(a['votes']for a in h['rows']if a['type']=='mayor'and a['county']==c and a['level']=='town'and a['number']==n0)
  write(p,sh);files.append(str(p.relative_to(R)))
  if newMap:
   g=next(z for z in G['versions']if z['version']=='atlas-segis-201101-'+y+'-mayor-nccu-corroborated');g['countyFiles'][co]=str(vv.relative_to(R));g['renderSHA256ByCounty'][co]=sha(vv)
  allupdates.extend([{'county':c,'town':t,**x}for t,x in changes.items()])
  for item in ('unitsAdded','candidateVotesAdded','statisticsAdded','mapsAdded'):stats[item]+=labels[key][item]
  stats['parentTownsCorrected']+=len(changes);stats['parentVoteCellsCorrected']+=sum(len(v['oldVotes'])for v in changes.values());stats['parentStatisticsCorrected']+=4*len(changes)
 assert prior['contests']==h['contests']and prior['candidacies']==h['candidacies']
 assert [x for x in prior['rows']if x['type']!='mayor'or x['level']!='town']==[x for x in h['rows']if x['type']!='mayor'or x['level']!='town']
 h['townLabelAdjudication']={'scope':'county mayor regional; direct NCCU named town record and full historical household village roster; CEC old label vector remains in receipt; only closed cycles','source':'reports/research-handoffs/20261223-1997-2001-town-label-adjudication/proof.json','towns':len(allupdates)}
 write(formal,h);files.append(str(formal.relative_to(R)));full.update(labels)
hashes={}
for y in ('1997','2001'):
 v=next(x for x in G['versions']if x['version']=='atlas-segis-201101-'+y+'-mayor-nccu-corroborated');v['sha256']=hashlib.sha256(''.join(v['renderSHA256ByCounty'][k]for k in sorted(v['renderSHA256ByCounty'])).encode()).hexdigest();hashes[y]=v['sha256']
write(A/'manifest.json',M);files.append('assets/village-elections/manifest.json');write(R/'assets/village-geography.json',G);files.append('assets/village-geography.json');oldproof.write_bytes(gzip.compress(json.dumps(idx,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));files.append(str(oldproof.relative_to(R)))
write(out/'proof.json',{'scope':'closed town label cycles; numerical values from direct named originals; preserve conflict for all other cycles','diagnostic':D,'directTownProfiles':P,'cycleScreen':X,'selected':full,'totals':dict(stats),'versionHashes':hashes,'risPins':L});files.append(str((out/'proof.json').relative_to(R)))
Path('correction-changes').write_text('\n'.join(files)+'\n');print(dict(stats));print({k:(v['unitsAdded'],v['mapsAdded'])for k,v in full.items()})
