from pathlib import Path
import json,hashlib,collections as C
root=Path('/tmp/isl1253/main');src=Path(__file__).parent;read=lambda p:json.loads((root/p).read_text());write=lambda p,d:(root/p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
proof=json.load(open(src/'mountain-chief-preflight.json'));refs=json.load(open(src/'reference-preflight.json'));sources={(c,t):(u,h) for c,t,u,h,n in json.load(open(src/'sources.json')) if n};h=read('assets/history-local-2018.json');cand=C.defaultdict(dict)
for x in h['candidacies']:cand[x['contest_id']][x['ballot_number']]=x
reg=read('assets/village-geography.json');orig={x['version']:x for x in reg['versions']};variant='atlas-10711-mountain-chief-corroborated';paths={c:orig[q['version']]['countyFiles'][c] for c,q in refs.items()};hashes={c:hashlib.sha256((root/p).read_bytes()).hexdigest() for c,p in paths.items()}
v=dict(orig['atlas-10711-mayor-corroborated'],version=variant,displayDate='2018-11-30（山地少数民族区长历史参考）',electionScope={'2018-11-24':{'township':['mountain']}},countyFiles=paths,renderSHA256ByCounty=hashes,sha256=hashlib.sha256(''.join(hashes[c] for c in sorted(hashes)).encode()).hexdigest());reg['versions'].append(v);(root/'assets/village-geography.json').write_text(json.dumps(reg,ensure_ascii=False,indent=2)+'\n')
m=read('assets/village-elections/manifest.json');assert not any(x['id']=='2018-township-mountain' for x in m['datasets'])
d={'id':'2018-township-mountain','year':2018,'office':'township','ballot':'mountain','counties':[],'unitCount':0,'candidateVoteCells':0,'parentChecks':0,'boundaryVersion':None,'verification':'source_and_parent_reconciled','independentVerification':'pending','expectedVillageCount':None,'comparability':'unverified','coverage':{'status':'partial','expectedCounties':4,'includedCounties':4,'scope':'2018四直辖市六个山地少数民族自治区长的37村里原始统计；同年另外普通乡镇长独立，不跨票种。历史参考边界，不认定选举当日法定界。'},'sourceFiles':[]}
cc={'65000':('新北市','新北市'),'68000':('桃园市','桃園市'),'66000':('台中市','臺中市'),'64000':('高雄市','高雄市')}
scope={};out=(root/'assets/village-elections/2018-township-mountain');out.mkdir(exist_ok=True)
for c,q in proof.items():
 city,official=cc[c];base=read(f'assets/village-elections/2018-mayor-regional/{c}.json');known={(u['townCode'],u['nameOfficial']):u for u in base['units']};rs={u['id']:u for u in refs[c]['rows']};cs=[];rows=[];mapids={}
 for i in q['signedScope']:
  for num,x in sorted(cand[i].items(),key=lambda p:int(p[0])):
   cs.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=num,name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 for u in q['rows']:
  ref=known[(u['townCode'],u['nameOfficial'])];rp=rs[u['id']];code=u['townCode']+u['sourceVillage'];assert ref['sourceCode']==code==rp['sourceCode'] and rp['referenceCode']==code[:8]+code[-3:]
  i=f"2018-township:{city}:mountain:{ref['town']}";assert set(cand[i])==set(u['votes'])
  rows.append(dict(id=u['id'],county=city,countyOfficial=official,countyCode=c,town=ref['town'],townOfficial=ref['townOfficial'],townCode=u['townCode'],name=ref['name'],nameOfficial=u['nameOfficial'],sourceCode=code,originalReportingCode=u['sourceVillage'],districtCode='00',contestId=i,unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[cand[i][n]['candidacy_id'],v] for n,v in sorted(u['votes'].items(),key=lambda p:int(p[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
  mapids[u['id']]=rp['referenceCode']
 prov=[]
 for t,delivery in [('tickets','official_public_direct_village_candidate_votes'),('profiles','official_public_direct_village_voting_statistics'),('tv','same_source_family_crosscheck')]:
  url,sha=sources[c,t];prov.append(dict(url=url,sha256=sha,access='record',delivery=delivery,sameSourceFamilyAsCEC=(t=='tv')))
 prov.append(dict(url='https://teds.nccu.edu.tw/files/super_pages/174_4aacff47.pdf#page=85',sha256=q['tedPDFSHA256'],access='record',delivery='corroboration_internal_table_caption',physicalPages=[85],note=q['decision']))
 f=f'assets/village-elections/2018-township-mountain/{c}.json';write(f,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='township',ballot='mountain',countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=variant,date='2018-11-30',unitCodes=mapids),candidates=cs,units=rows,provenance=prov,verification=dict(cec={'status':'record','delivery':'official_direct_village','directVoteCells':q['totals']['votes'],'directStatisticsFields':q['totals']['stats']},nccu={'status':'not_checked_at_village','cityTotals':q['tedInternalLowerTableCityTotals'],'outerHeadingConflictingTotals':q['tedOuterTopTableDifferentVoteTypeHeading'],'decision':q['decision']},taiwanvotes={'status':'record','sameSourceFamilyAsCEC':True,'exactVoteCells':q['totals']['votes']},formalChecks=q['totals']['formalChecks'],decision='四市六区当届直接村里数据；与现库乡镇选区候选人与四统计逐项一致，TaiwanVotes同源逐格核验；政大内部区长表总计吻合，外层标题冲突不作为独立村里证据。37个既有同日市长历史参考几何原名、代码核对，不冒认为当届准确边界。')))
 d['counties'].append(dict(code=c,name=city,file=f,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=len({x['townCode'] for x in rows})));d['unitCount']+=len(rows);d['candidateVoteCells']+=q['totals']['votes'];d['parentChecks']+=q['totals']['formalChecks'];d['sourceFiles']+=prov
 scope[c]={u['id']:[u['nameOfficial'],u['townCode'],u['contestId'],mapids[u['id']]] for u in rows}
m['datasets'].append(d);write('assets/village-elections/manifest.json',m);(src/'scope-index.json').write_text(json.dumps(scope,ensure_ascii=False,separators=(',',':'))+'\n')
print(d['unitCount'],d['candidateVoteCells'],d['parentChecks'],hashes,v['sha256'])
