import json,csv,collections as C,hashlib
from pathlib import Path
P=json.load(open('proof.json')); H=json.load(open('history-local-2006.json')); council=json.load(open('regional-council.json')); M=json.load(open('manifest.json')); G=json.load(open('village-geography.json'))
D=Path('candidate'); D.mkdir(exist_ok=True)
def put(f,v):p=D/f;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
def fp(f):return hashlib.sha256(Path(f).read_bytes()).hexdigest()
for name,url,expected,actual in P['sourcePins']:assert fp(name)==expected and (actual is None or actual==expected),(name,fp(name),expected)
source=C.defaultdict(dict); stats={};base={}
for r in csv.reader(open('2006-elbase.csv',encoding='utf-8-sig')):
 if r[0]=='02' and r[4]!='0000':base[r[4]]=(r[3],r[5].strip())
for r in csv.reader(open('2006-elctks.csv',encoding='utf-8-sig')):
 if r[0]=='02' and r[4]!='0000' and r[5]=='0':source[r[4]][int(r[6])]=int(r[7])
for r in csv.reader(open('2006-elprof.csv',encoding='utf-8-sig')):
 if r[0]=='02' and r[4]!='0000' and r[5]=='0':stats[r[4]]=[int(r[i]) for i in [9,8,6,7]]
ct=next(c for c in H['contests'] if c['contest_id']=='2006-mayor:高雄市:regional:高雄市'); cn=sorted([r for r in H['candidacies'] if r['contest_id']==ct['contest_id']],key=lambda x:int(x['ballot_number']))
can=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=x['contest_id'],gender=x['gender'],incumbent=x['incumbent_at_election'])for x in cn]
refs=council['historicalReferenceScope']['unitCodes']; cu={(r['townOfficial'].strip(),r['nameOfficial'].strip()):r for r in council['units']}; tmap={r['townOfficial'].strip():r['town'] for r in council['units']}; fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']; units=[]; links={}; prov=[]
for r in P['good']:
 code=r['code'];u=cu[r['town'],r['name']]; assert (u['originalReportingCode'],u['townCode'])==(code,r['townCode']); assert base[code][1]==r['name'] and source[code]==dict(enumerate(r['votes'],1)) and stats[code]==r['stats']
 key=['02',base[code][0],code];id='2006:city-mayor:'+':'.join(key)
 item=dict(id=id,county='高雄市',countyOfficial='高雄市',countyCode='64000',town=u['town'],townOfficial=r['town'],townCode=r['townCode'],name=u['name'].strip(),nameOfficial=r['name'],sourceCode=None,originalReportingCode=None,originalReportingKey=None,archiveReportingKey=key,districtCode='00',contestId=ct['contest_id'],unitType='village',memberSourceCodes=[],statistics=dict(zip(fields,r['stats'])),votes=[[x['id'],v]for x,v in zip(can,r['votes'])],sourceGrain='official_original_village_record',sourceId='cec-initial-printed',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',tally_basis='initial_opening')
 if u['id'] in refs:
  links[id]=refs[u['id']]; item['historicalHouseholdVillageCode']=links[id];item['historicalHouseholdVillageCodeEvidence']='同日议员验收名册逐区、逐里原印名称及代码相符；2011历史参考并非当届法定界。'
 units.append(item)
for x in P['sourcePins'][:11]:
 prov.append(dict(id='cec-initial-printed' if x[0]=='official.pdf' else x[0],url=x[1],sha256=x[2],access='record',delivery='original_evidence'))
cov=dict(status='partial',includedOriginalUnits=457,expectedOriginalUnits=459,heldOriginalUnits=2,remainingTowns=['左营区'])
a=dict(schemaVersion=1,year=2006,nature='regular',electionDate='2006-12-09',office='mayor',ballot='regional',countyCode='64000',county='高雄市',mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version='atlas-segis-201101-2006-city-mayor-corroborated',date='2011-01-01',unitCodes=links),candidates=can,units=units,coverageScope='kaohsiung2006_initial_printed_village_return',coverage=cov,tallyBasis='initial_opening_2006_12_09',judicialRecountLowerLevelAvailable=False,provenance=prov,verification={'cec':{'status':'record','directVillageTables':True,'printedStations':839},'nccu':{'status':'record'},'taiwanvotes':{'status':'record','matches':457,'sameSourceFamilyAsCEC':True},'decision':'839所原表依印明里名汇总；457里三源四统计及5候选得票并电子原档逐项一致；左营廍北/廍南原印与电子反置两行隔离。正式父项11区逐字段对账，原始开票并非司法验票后村里结果，历史参考不是当届法定边界。'})
assert len(units)==457 and len(links)==200 and len(set(links.values()))==200
parents={}
for town,t in tmap.items():
 rs=[r for r in P['stations'].values() if r['town']==town]; votes=[sum(r['votes'][i]for r in rs)for i in range(5)]; st=[sum(r['stats'][i]for r in rs)for i in range(4)]
 formal=sorted([r for r in H['rows']if r['type']=='mayor' and r['county']=='高雄市' and r['level']=='town' and r['town']==t],key=lambda r:int(r['number'])); profile=next(r for r in H['townProfiles']if r['office']=='mayor' and r['county']=='高雄市' and r['town']==t)
 assert votes==[r['votes']for r in formal] and st==[profile[k]for k in fields]
 parents[t]={'votes':votes,'statistics':st,'stationCount':len(rs)}
for r in units:
 found=next(x for x in P['good'] if x['code']==r['archiveReportingKey'][-1]);r['printedStationIds']=found['stationIds']
proof=dict(coverage=cov,parents=parents,units={r['id']:[r['nameOfficial'],r['townCode'],r['town'],r['archiveReportingKey'],r['contestId'],links.get(r['id']),list(r['statistics'].values()),r['votes'],r['printedStationIds']]for r in units},held=[x[2] for x in P['held']],sourcePins=P['sourcePins'],stationRows=P['stations'])
put('assets/village-elections/2006-mayor-regional/64000.json',a)
put('reports/research-handoffs/20261223-2006-kaohsiung-mayor/proof.json',proof)
d=next(x for x in M['datasets'] if x['id']=='2006-mayor-regional');d['counties'].append(dict(code='64000',name='高雄市',file='assets/village-elections/2006-mayor-regional/64000.json',units=457,villages=457,combined=0,unresolved=0,towns=11));d['unitCount']+=457;d['candidateVoteCells']+=2285;d['coverage']['includedCounties']=2
put('assets/village-elections/manifest.json',M)
v=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2006-city-mayor-corroborated');vc=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2006-metro-council-corroborated');v['countyFiles']['64000']=vc['countyFiles']['64000'];v['renderSHA256ByCounty']['64000']=vc['renderSHA256ByCounty']['64000'];v['sha256']=vc['sha256'];v['notes']+=' 高雄市长457原印里三源及同日议员验收名册200里匹配；历史参考非当届法定界。'
put('assets/village-geography.json',G)
print('candidate',len(units),len(links),len(parents),fp(D/'reports/research-handoffs/20261223-2006-kaohsiung-mayor/proof.json'))
