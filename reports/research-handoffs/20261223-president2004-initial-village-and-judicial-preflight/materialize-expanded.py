import json,collections as C,hashlib,gzip
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:x.replace('臺','台')
p=Path('.');root=p/'expanded';base=p/'base'
read=lambda x:json.load(open(x))
def dump(f,x):
 q=root/f;q.parent.mkdir(parents=True,exist_ok=True);q.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
proof=json.loads(gzip.decompress((p/'proof-expanded.json.gz').read_bytes()));q=proof['counties'];mp=proof['mapProof']['county'];H=read(p/'formal.json');M=read(base/'assets/village-elections/manifest.json');G=read(base/'assets/village-geography.json')
version='atlas-segis-201101-2004-presidential-initial-corroborated';scope='president2004_initial_three_source_towns';refs={};summary={}
prior=next(v for v in G['versions']if v['version']==proof['mapProof']['sourceRegistryVersion'])
pub=proof['sourcePins'];dc=pub['direct'];mir=pub['mirror'];nccu=pub['nccu']
data=dict(id='2004-president-regional',year=2004,office='president',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(status='partial',expectedCounties=25,includedCounties=24,scope='2004-03-20中选会初始开票版本；316乡24县市逐村原表及三源核验。司法重验全国结果独立标注；未取得县乡村重验表，不推配。2011历史参考非当届法定边界。'))
assert not any(x['id']==data['id']for x in M['datasets'])
for co,x in q.items():
 if not x['rows']:continue
 county=x['county'];coO=x['countyOfficial'];con=next(c for c in H['contests']if c['county_name']==county);ca={int(c['ballot_number']):c for c in H['candidacies']if c['contest_id']==con['contest_id']}
 assert list(sorted(ca))==[1,2]
 candidates=[dict(id=c['candidacy_id'],number=str(n),name=c['candidate_name'],nameOfficial=c['candidate_name_official'],party=c['party_name'],candidacyRef=c['candidacy_id'],officialElected=c['elected_official'],listBallot=False,contestId=con['contest_id'],gender=c.get('gender'),incumbent=c.get('incumbent_at_election'))for n,c in sorted(ca.items())]
 dec=read(p/f'{co}-Dec2004.json');decNames=C.defaultdict(list);decTowns=C.defaultdict(set)
 for u in dec['units']:
  decNames[norm(u['townOfficial']),u['nameOfficial']].append(u);decTowns[norm(u['townOfficial'])].add(u['townCode'])
 fn=f'assets/village-elections/2004-president-regional/{co}.json';units=[];maps={};original=mp[co]['refs']
 for k,r in x['rows'].items():
  dep,li=k.split(':');o,d,l=r['archiveCode'];uid=f'{co[:2]}:{co[2:]}:00:{dep}:{li}';townOfficial=next(row['town_official']for row in H['rows']if row['level']=='town'and row['county']==county and row['town']==r['town'])
  dnames=decNames[norm(townOfficial),r['name']];tcs=decTowns[norm(townOfficial)];ref=original.get(k);tc=ref['townCode']if ref else next(iter(tcs))if len(tcs)==1 else r['risTownCode']if not r['risTownCode'].endswith('000')else f'source:2004-president:{co}:{townOfficial}'
  if ref:maps[uid]=ref['mapId'];assert ref['name']==r['name']and ref['oldReportingCode']==l and tc==ref['townCode']
  name=dnames[0]['name']if len(dnames)==1 else cc.convert(r['name']).replace('臺','台')
  u=dict(id=uid,county=county,countyOfficial=coO,countyCode=co,town=r['town'],townOfficial=townOfficial,townCode=tc,name=name,nameOfficial=r['name'],sourceCode=None,originalReportingCode=li,originalReportingKey=uid,archiveReportingKey=f'{o[:2]}:{o[2:]}:00:{d}:{l}',profileArchiveReportingKey=':'.join(r['profileArchiveCode']),districtCode='00',contestId=con['contest_id'],unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[[ca[n]['candidacy_id'],r['votes'][n-1]]for n in (1,2)],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',tallyBasis='initial_opening_2004_03_20')
  variant=proof['orthographyAdjudications'].get(co+':'+k)
  if variant:u['nccuNameVariant']=variant
  if ref:u.update(historicalHouseholdVillageCode=ref['mapId'],sameYearLegislativeUnitId=ref['legislativeUnitId'],historicalHouseholdVillageCodeEvidence='2004年3月原村票与12月区域民代原报告名、乡镇、原里代码一致；2011历史参考，非当届法定界。')
  units.append(u)
 prov=[dict(url=z[1],sha256=z[2],access='record',delivery='official_direct_initial_vote')for z in dc if z[0].startswith(co+'-')]
 prov += [dict(url=z[1],sha256=z[2],access='record',delivery='fixed_original_CEC'if z[0].endswith('-mirror.csv')else 'TaiwanVotes_same_source')for z in mir if z[0].endswith('-mirror.csv')or z[0]==co+'-tv.csv']
 prov += [dict(url=z[1],sha256=z[2],access='record',delivery='NCCU_mirror_initial_village')for z in nccu]
 coverage=dict(status='partial'if x['acceptedUnits']<x['rawUnits']else 'complete',includedOriginalUnits=len(units),excludedOriginalUnits=x['rawUnits']-len(units),remainingTowns=sorted({*x['held'].keys(),*x['nccuHeldTowns']}),scope='中选会初次开票版本，下级司法重验资料未取得；只入原票逐村及全乡上级闭合和三源同粒度精确核验，31个正式采用异体字用同乡六项数值唯一对应且保留原名。')
 s=dict(schemaVersion=1,year=2004,nature='regular',electionDate='2004-03-20',office='president',ballot='regional',countyCode=co,county=county,mapRenderable=False,boundaryVersion=None,coverageScope=scope,tallyBasis='initial_opening_2004_03_20',judicialRecountLowerLevelAvailable=False,candidates=candidates,units=units,coverage=coverage,historicalReferenceScope=dict(version=version,date='2011-01-01',unitCodes=maps),provenance=prov,verification={'cec':{'status':'record','directOriginalCrosschecked':True,'version':'initial_opening_2004_03_20'},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True},'nccu':{'status':'village_and_town_crosschecked','sameSourceFamilyAsCEC':True}},decision='司法11/4判决全国两组得票6461177、6435614；县市附表及乡村重验未取，初次开票单独标记，不反推差额。')
 dump(fn,s);data['counties'].append(dict(code=co,name=county,file=fn,units=len(units),villages=len(units),combined=0,unresolved=0,towns=len({u['town']for u in units})));data['unitCount']+=len(units);data['candidateVoteCells']+=2*len(units)
 refs[co]={'county':county,'rows':len(units),'n':len(maps),'file':mp[co]['file']if maps else None,'hash':mp[co]['renderSHA256']if maps else None}
 summary[co]={'units':len(units),'maps':len(maps),'positiveMapped':sum(u['statistics']['valid_votes']>0 and u['id']in maps for u in units),'towns':len({u['town']for u in units})}
M['datasets'].append(data);dump('assets/village-elections/manifest.json',M)
files={c:x['file']for c,x in refs.items()if x['n']};hashes={c:refs[c]['hash']for c in files};combined=hashlib.sha256(''.join(hashes[c]for c in sorted(hashes)).encode()).hexdigest()
G['versions'].append(dict(version=version,date='2011-01-01',datePrecision='month',displayDate='2011-01（2004领导人初始开票历史参考）',available=True,status='historical_reference',electionScope={'2004-03-20':{'president':['regional']}},countyFiles=files,sha256=combined,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hashes,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='3月初次票表与同年12月区域民代当届原名、原报告代码及乡镇相同，原2011历史参考形状；非当届法定界。司法重验县乡村数未取得。'))
dump('assets/village-geography.json',G)
H['judicialRecount']={**proof['judicialNationwide'],'initialNational':proof['initialNational'],'displayBasis':'Judicial national candidate votes are the adjudicated result; local maps and tables are official initial count, separately labelled; no claim CEC recertification.'}
dump('assets/history-president-2004.json',H)
dump('reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/materialized-summary.json',{'counties':summary,'mapPins':refs,'versionSha256':combined})
print('materialized',data['unitCount'],data['candidateVoteCells'],sum(s['maps']for s in summary.values()),sum(s['positiveMapped']for s in summary.values()))
