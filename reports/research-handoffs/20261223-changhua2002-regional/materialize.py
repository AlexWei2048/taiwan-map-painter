from pathlib import Path
import json,hashlib,collections as C,copy
root=Path('.');src=Path('../council2002');data=json.load(open(src/'changhua-replay.json'));assert not data['bad'] and len(data['good'])==26
read=lambda p:json.load(open(p))
dump=lambda p,x:Path(p).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
base=read('assets/history-local-2002.json');mf=read('assets/village-elections/manifest.json');geo=read('assets/village-geography.json')
p=read('assets/village-elections/2002-council-plains/10007.json');t=read('assets/village-elections/2002-township-regional/10007.json')
idx=lambda sh:{(u['townCode'],u['nameOfficial']):u for u in sh['units'] if u['unitType']=='village'}
pi=idx(p);ti=idx(t);pm=p['historicalReferenceScope']['unitCodes'];tm=t['historicalReferenceScope']['unitCodes']
g=next(v for v in geo['versions'] if v['version']==p['historicalReferenceScope']['version']);assert g['exactElectionDayBoundary'] is False
geomPath=g['countyFiles']['10007'];gb=Path(geomPath).read_bytes();assert hashlib.sha256(gb).hexdigest()==g['renderSHA256ByCounty']['10007'];gg=read(geomPath);gi={z['id']:z for z in gg};assert len(gi)==len(gg)
conts={x['contest_id']:x for x in base['contests'] if x['election_id']=='2002-council' and x['election_date']=='2002-01-26' and x['county_name']=='彰化县' and x['electorate']=='regional'}
cs=C.defaultdict(dict)
for x in base['candidacies']:
 if x['contest_id'] in conts:cs[x['contest_id']][str(int(x['ballot_number']))]=x
rs={(a['townCode'],r['nameOfficial'])for a in data['good']for r in a['rows']};assert rs==set(pi) and len(rs)==586
units=[];maps={};cert={};parents={};roster=[]
for cid,q in sorted(conts.items()):
 for no,c in sorted(cs[cid].items(),key=lambda x:int(x[0])):
  roster.append(dict(id=c['candidacy_id'],number=c['ballot_number'],name=c['candidate_name'],nameOfficial=c['candidate_name_official'],party=c['party_name'],candidacyRef=c['candidacy_id'],officialElected=c['elected_official'],contestId=cid,districtCode=str(q['district_number']),gender=c['gender'],incumbent=c['incumbent_at_election']))
for a in data['good']:
 tc=a['townCode'];cid=a['contestId'];dc=str(a['district']);pk=a['officialTownKey'];parents[cid+'|'+tc]={'town':a['town'],'code':pk,'statistics':a['officialParent'],'votes':a['officialCandidateVotes']}
 for r in a['rows']:
  n=r['nameOfficial'];o=pi[tc,n];v=ti.get((tc,n));uid=':'.join(pk[:4])+':'+hashlib.sha256(n.encode()).hexdigest()[:14]
  vs=[[cs[cid][no]['candidacy_id'],x]for no,x in sorted(r['votes'].items(),key=lambda z:int(z[0]))]
  st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats']))
  u=dict(id=uid,county='彰化县',countyOfficial='彰化縣',countyCode='10007',town=o['town'],townOfficial=a['town'],townCode=tc,name=o['name'],nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=pk,originalCECRISTownCode=tc,districtCode=dc,contestId=cid,unitType='village',memberSourceCodes=[],statistics=st,votes=vs,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='printed',derivedVoteZeros=[],directCECOriginalVillageVotesCrosschecked=False,taiwanVotesVillageVotesCrosschecked=True)
  m=pm.get(o['id'])
  if m and v and tm.get(v['id'])==m:
   f=gi[m];assert f['nameOfficial']==n and f['townId']==tc and f['d'] and m.startswith(tc)
   maps[uid]=m;u['historicalHouseholdVillageCode']=m
   u['historicalHouseholdVillageCodeEvidence']='2002-01-26同日平地议员及乡镇市长已核村名、乡镇码、历史参考代码三者一致；2011历史参考，非投票日法定界。'
  cert[uid]=[n,tc,o['town'],a['town'],cid,dc,maps.get(uid),r['stats'],vs,pk,o['id'],v['id'] if uid in maps else None]
  units.append(u)
assert len(units)==len(cert)==586 and len(maps)==326 and len(set(maps.values()))==326
sources=[]
for n,url,sha,num in read(src/'pins.json'):
 sources.append(dict(id='nccu-votes' if n=='nccu-votes.csv' else 'nccu-stats' if n=='nccu-stats.csv' else 'tv-votes' if '彰化縣' in n else Path(n).stem,url=url,sha256=sha,access='record',delivery='nccu_published_table_mirror' if n.startswith('nccu') else 'taiwanvotes_village_csv' if '彰化縣' in n else 'fixed_original_archive_upper_levels_only'))
direct=read('../cec2002/pins.json')
for n,url,sha,num in direct:
 if n.startswith('T1-007-D') and num:sources.append(dict(id=n,url=url,sha256=sha,access='record',delivery='official_direct_town_parent'))
assert len(sources)==9
cov=dict(status='complete',includedOriginalUnits=586,remainingTowns=[])
sh=dict(schemaVersion=1,year=2002,nature='regular',electionDate='2002-01-26',office='council',ballot='regional',countyCode='10007',county='彰化县',mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=g['version'],date=g['date'],unitCodes=maps),candidates=roster,units=units,coverageScope='council2002_changhua_nccu_tv_parent_checked',coverage=cov,provenance=sources,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageVotesCrosschecked':False,'villageReturnStatus':'unavailable','villageReportingCodeStatus':'absent_in_fixed_archive'},'nccu':{'status':'record'},'taiwanvotes':{'status':'record','villageVotesCrosschecked':True,'independentOriginalProvenance':'unconfirmed'},'decision':'政大镜像和TaiwanVotes全586村7930票格逐名、同号、同实际选区完全相同；政大原印2344统计逐组闭合且26乡全数对账中选会固定档、直接乡级及正式选区。中选会本县村里L/T无公开原表，不声称三源村里独立核实或原行政村代码。326历史参考由同日已核两票种代码映射，边界仍待核。'})
path='assets/village-elections/2002-council-regional/10007.json';dump(path,sh)
vs=sum(len(x['votes']) for x in units);assert vs==7930
m=next(d for d in mf['datasets'] if d['id']=='2002-council-regional');assert not any(x['code']=='10007' for x in m['counties'])
m['counties'].append(dict(code='10007',name='彰化县',file=path,units=586,villages=586,combined=0,unresolved=0,towns=26));m['counties'].sort(key=lambda d:d['code']);m['unitCount']+=586;m['candidateVoteCells']+=vs;m['coverage']['includedCounties']=len(m['counties']);m['coverage']['scope']+=' 彰化县区域为政大／TaiwanVotes逐村票全量吻合、CEC固定与直接D乡及选区闭合的特例；无直接CEC村里表，非三源独立村里验证。';dump('assets/village-elections/manifest.json',mf)
proof=dict(schemaVersion=1,baseline='d8087b022705d07930535d4fadf7fdb39f602b64',scope='council2002_changhua_nccu_tv_parent_checked',countyCode='10007',electionDate='2002-01-26',sourcePins=sources,excludedCECNative=[x for x in direct if x[0].startswith('T1-007-') and not x[3]],units=cert,parents=parents,geometry=dict(path=geomPath,sha256=hashlib.sha256(gb).hexdigest(),version=g['version'],exactElectionDayBoundary=False,plainsFile='assets/village-elections/2002-council-plains/10007.json',townshipFile='assets/village-elections/2002-township-regional/10007.json'),counts=dict(towns=26,constituencies=len(conts),units=586,voteCells=vs,stats=2344,mapReferences=326),sourceLimit='NCCU and TaiwanVotes agree but original-source independence unconfirmed; direct CEC only town/district. No original village code. No present day geometry. 260 villages retained table-only.')
report='reports/research-handoffs/20261223-changhua2002-regional';dump(report+'/proof.json',proof)
print(proof['counts'])
