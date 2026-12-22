from pathlib import Path
import json,hashlib,collections as C
root=Path('/tmp/isl1253/main');src=Path(__file__).parent;read=lambda p:json.loads((root/p).read_text());write=lambda p,d:(root/p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
P=json.load(open(src/'preflight.json'));M=json.load(open(src/'map-preflight.json'));W=json.load(open(src/'2026-directory-map-review.json'));ss={(y,c,t):(u,h) for y,c,t,u,h,n in json.load(open(src/'sources.json')) if n};reg=read('assets/village-geography.json');regBy={v['version']:v for v in reg['versions']};manifest=read('assets/village-elections/manifest.json');scope={};out={};cc={'65000':('新北市','新北市'),'68000':('桃园市','桃園市'),'66000':('台中市','臺中市'),'64000':('高雄市','高雄市')}
for y,date,refdate,oldver,ver in [(2014,'2014-11-29','2014-07-01','atlas-10309-six-metro-mayor-corroborated','atlas-10309-mountain-chief-corroborated'),(2022,'2022-11-26','2022-11-18','atlas-111-local-2022','atlas-111-mountain-chief-corroborated'),(2026,'2026-11-28','2026-11-26',None,'nlsc-2026-mountain-chief-corroborated')]:
 H=read(f'assets/history-local-{y}.json' if y==2014 else f'assets/history-{y}.json');formal={x['contest_id']:x for x in H['contests']};cand=C.defaultdict(dict)
 for x in H['candidacies']:cand[x['contest_id']][x['ballot_number']]=x
 files={};hashes={}
 if oldver:
  old=regBy[oldver];files={c:old['countyFiles'][c] for c in cc};hashes={c:hashlib.sha256((root/f).read_bytes()).hexdigest() for c,f in files.items()}
 else:
  # Subset of the exact checksummed NLSC current file, enrich only the original CEC official name from the separately pinned national directory. Coordinates are not regenerated.
  current={}
  for i in range(1,6):
   for x in read(f'assets/map-villages-current-{i}.json'):current[x['id']]=x
  for c in cc:
   q=W[f'{y}-{c}'];assert not q['held'];features=[]
   for x in q['exactReferenceMatches']:
    f=current[x['id']];r=x['projectReference'];assert f['county']==r['county'] and f['town']==r['town'] and f['name']==r['name'] and f['townId']==x['townCode'];features.append(dict(f,nameOfficial=x['officialName']))
   fn=f'assets/village-history/2026-11-26-mountain-chief/{c}.json';(root/fn).parent.mkdir(exist_ok=True);write(fn,features);files[c]=fn;hashes[c]=hashlib.sha256((root/fn).read_bytes()).hexdigest()
  old=dict(available=True,status='historical_reference',datePrecision='day',source='assets/map-villages-current.json',attribution='内政部国土测绘中心2026-11-26历史参考；中选会当届全国村里目录精确代码核验（#810）',license='https://data.gov.tw/license',exactElectionDayBoundary=False,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)')
 v=dict(old,version=ver,date=refdate,displayDate=refdate+'（山地少数民族区长历史参考）',electionScope={date:{'township':['mountain']}},countyFiles=files,renderSHA256ByCounty=hashes,sha256=hashlib.sha256(''.join(hashes[c] for c in sorted(hashes)).encode()).hexdigest());reg['versions'].append(v)
 d=dict(id=f'{y}-township-mountain',year=y,office='township',ballot='mountain',counties=[],unitCount=0,candidateVoteCells=0,parentChecks=0,boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',coverage={'status':'partial','expectedCounties':4,'includedCounties':4,'scope':'四直辖市六个山地少数民族区长选区；正式数据与普通乡镇长独立，同届参考图非当届法定边界。'},sourceFiles=[])
 for c,(city,official) in cc.items():
  q=P[f'{y}-{c}'];assert not q['issues'] and not q['tvDiff'] and not q['tvExtra'];mapProof={k:(id,n) for k,id,n in M[f'{y}-{c}']['matched']} if oldver else {':'.join([x['townCode'],'0'+x['id'][-3:]]):(x['id'],x['officialName']) for x in W[f'{y}-{c}']['exactReferenceMatches']};assert len(mapProof)==q['units']
  cs=[];rows=[];m={}
  for i in sorted({u['formalContestId'] for u in q['rows'].values()}):
   for n,x in sorted(cand[i].items(),key=lambda p:int(p[0])):
    cs.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
  for k,u in q['rows'].items():
   tc=u['townCode'];vc=u['sourceVillage'];i=u['formalContestId'];id=':'.join([c[:2],c[2:],'00',tc[-3:],vc]);code=tc+vc;g,n=mapProof[k];assert g==tc+vc[-3:] and n==u['nameOfficial'];m[id]=g
   mayor=read(f'assets/village-elections/{y}-mayor-regional/{c}.json');oldid=u['mayorMatches'][0][0];oldname=next(x['name'] for x in mayor['units'] if x['id']==oldid)
   rows.append(dict(id=id,county=city,countyOfficial=official,countyCode=c,town=u['town'],townOfficial=u['townOfficial'],townCode=tc,name=oldname,nameOfficial=u['nameOfficial'],sourceCode=code,originalReportingCode=vc,districtCode='00',contestId=i,unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[cand[i][n]['candidacy_id'],v] for n,v in sorted(u['votes'].items(),key=lambda p:int(p[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
  prov=[]
  for t,delivery in [('tickets','official_public_direct_village_candidate_votes'),('profiles','official_public_direct_village_voting_statistics'),('tv','same_source_family_crosscheck')]:
   u,h=ss[y,c,t];prov.append(dict(url=u,sha256=h,access='record',delivery=delivery,sameSourceFamilyAsCEC=t=='tv'))
  fn=f'assets/village-elections/{y}-township-mountain/{c}.json';(root/fn).parent.mkdir(exist_ok=True)
  write(fn,dict(schemaVersion=1,year=y,nature='regular',electionDate=date,office='township',ballot='mountain',countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date=refdate,unitCodes=m),candidates=cs,units=rows,provenance=prov,verification=dict(cec={'status':'record','directVoteCells':q['votes'],'directStatisticsFields':q['statistics']},nccu={'status':'not_checked_at_village','note':'政大公职资料库列乡镇长但未取得独立山地自治区长该届村里票表；2026目录尚无该届，不虚报。'},taiwanvotes={'status':'record','sameSourceFamilyAsCEC':True,'exactVoteCells':q['votes']},formalChecks=q['formalChecks'],decision='当届中选会D1区长直接村里表与TaiwanVotes逐格一致，实际六个山地自治区长正式上级统计闭合；2026正式库历史标签regional仅为兼容，依据原D1独立票种，不混用普通乡镇长。历史参考非法律边界。')))
  d['counties'].append(dict(code=c,name=city,file=fn,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=q['towns']));d['unitCount']+=len(rows);d['candidateVoteCells']+=q['votes'];d['parentChecks']+=q['formalChecks'];d['sourceFiles']+=prov;scope[f'{y}-{c}']={u['id']:[u['nameOfficial'],u['townCode'],u['contestId'],m[u['id']]] for u in rows};out[f'{y}-{c}']=dict(units=len(rows),votes=q['votes'],statistics=q['statistics'],checks=q['formalChecks'],maps=len(m),version=ver)
 assert not any(x['id']==d['id'] for x in manifest['datasets']);manifest['datasets'].append(d);print(y,d['unitCount'],d['candidateVoteCells'],d['parentChecks'])
write('assets/village-elections/manifest.json',manifest);(root/'assets/village-geography.json').write_text(json.dumps(reg,ensure_ascii=False,indent=2)+'\n');(src/'scope-index.json').write_text(json.dumps(scope,ensure_ascii=False,separators=(',',':'))+'\n');(src/'summary.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
