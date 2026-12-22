import json,collections as C,hashlib,gzip,shutil,re,copy
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:re.sub(r'\s+','',x).replace('臺','台');simp=lambda x:cc.convert(x).replace('臺','台').strip()
R=Path('/tmp/isl1288/main');F=Path('candidate');A=json.load(open('adjudication.json'));M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));P=json.load(open('pins.json'))+json.load(open('cec-2002-2006-pins.json'));N=json.load(open('nccu-pins.json'));T=json.load(open('tv-pins.json')); dates={1994:'1994-12-03',1998:'1998-12-05',2002:'2002-12-07',2006:'2006-12-09'}; townmap=C.defaultdict(set);mayors={}
for y in dates:
 for co in ['63000','64000']:
  f=R/f'assets/village-elections/{y}-mayor-regional/{co}.json'
  if not f.exists():continue
  s=json.load(open(f));a=C.defaultdict(list)
  for u in s['units']:
   if u['unitType']=='village':a[norm(u['townOfficial']),norm(u['nameOfficial'])].append(u);townmap[u['county'],norm(u['townOfficial'])].add(u['townCode'])
  mayors[y,co]=(s,a)
def dump(f,x,indent=None):f.parent.mkdir(parents=True,exist_ok=True);f.write_text(json.dumps(x,ensure_ascii=False,indent=indent,separators=None if indent else (',',':'))+'\n')
res={};evidence={}
for y,date in dates.items():
 h=json.load(open(R/f'assets/history-local-{y}.json'));contests={q['contest_id']:q for q in h['contests'] if q['election_id']==f'{y}-council' and q['electorate']=='regional'};ro=C.defaultdict(dict)
 for x in h['candidacies']:
  if x['contest_id']in contests:ro[x['contest_id']][int(x['ballot_number'])]=x
 ds=next((d for d in M['datasets']if d['id']==f'{y}-council-regional'),None)
 if ds is None:
  ds=dict(id=f'{y}-council-regional',year=y,office='council',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=25 if y==1994 else 2,includedCounties=0,status='partial',scope='直辖市议员区域票正式原件层级；县市议员其他实际场次另保留缺口。'));M['datasets'].append(ds)
 else:ds['coverage']['scope']+=' '+date+'台北、高雄区域票单独核对当届选区与乡镇父项。';ds['coverage']['expectedCounties']=25
 old=next(x for x in G['versions'] if x['version']==f'atlas-segis-201101-{y}-city-mayor-corroborated');ver=copy.deepcopy(old);ver['version']=f'atlas-segis-201101-{y}-metro-council-corroborated';ver['electionScope']={date:{'council':['regional']}};ver['displayDate']=f'2011-01（{y}直辖市议员历史参考）';ver['notes']='同日市长原始村里名册、议员原始区里名册及明确选区范围逐项匹配；沿用已具独立版次证据的参考形状，非当届法定界。';G['versions'].append(ver)
 for co in ['63000','64000']:
  us=[];mp={};c='台北市' if co=='63000'else '高雄市';city=c[:2];rr=[r for r in A['accepted']if r['year']==y and r['countyCode']==co];roster=[];used=set();m=mayors.get((y,co));excluded=sum(1 for x in A['held']if x['key'][0]==('01'if co=='63000'else '02')) # generic held keys duplicated across years; use original scope count instead
  rawbase=__import__('csv').reader(open(f'{y}-區域-elbase.csv',encoding='utf-8-sig'));total=sum(x[0]==('01'if co=='63000'else '02')and x[4]!='0000'for x in rawbase);assert total>=len(rr)
  for r in rr:
   tid=next(iter(townmap[c,norm(r['town'])]));assert len(townmap[c,norm(r['town'])])==1;ct=contests[r['contest']];assert ct['election_date']==date and simp(r['town']) in ct['scope_names'];used.add(r['contest']);ids=ro[r['contest']];key=r['key'];uid=':'.join(key);st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats']));vs=[[ids[int(n)]['candidacy_id'],v]for n,v in sorted(r['votes'].items(),key=lambda x:int(x[0]))]
   row=dict(id=uid,county=c,countyOfficial=ct['county_name_official'],countyCode=co,town=simp(r['town']),townOfficial=r['town'],townCode=tid,name=simp(r['name']),nameOfficial=r['name'],sourceCode=None,originalReportingCode=key[4],originalReportingKey=uid,originalTownKey=key[:4],districtCode=str(r['district']),contestId=r['contest'],unitType='village',memberSourceCodes=[],statistics=st,votes=vs,sourceGrain='official_aggregate_village_record',sourceId='cec-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceAdjudication=r['decision'])
   if r['nccuNameVariant']:row['nccuOriginalVillageNameVariant']=r['nccuNameVariant']
   if m:
    matches=m[1].get((norm(r['town']),norm(r['name'])),[])
    if len(matches)==1:
     mu=matches[0];code=m[0]['historicalReferenceScope']['unitCodes'].get(mu['id']);assert mu['townCode']==tid
     if code:assert code.startswith(tid);mp[uid]=code;row.update(historicalHouseholdVillageCode=code,sameDayMayorVillageRecord=mu['id'],historicalHouseholdVillageCodeEvidence='同日市长及议员官方原始区里名册、议员实际选区范围唯一相符；仅沿用原已核2011历史参考。')
   us.append(row)
  for cid in sorted(used):
   for no,x in sorted(ro[cid].items()):roster.append(dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=cid,districtCode=str(contests[cid]['district_number']),gender=x['gender'],incumbent=x['incumbent_at_election']))
  src=[]
  for x in P:
   if x[3] and x[0].startswith(f'{y}-區域-'):src.append(dict(id='cec-votes'if 'elctks'in x[0]else 'cec-'+Path(x[0]).stem.split('-')[-1],url=x[1],sha256=x[2],access='record',delivery='fixed_original_archive'))
  for x in N:
   if x[3] and x[0].startswith(f'{y}-{city}-'):src.append(dict(id='nccu-votes'if 'votes'in x[0]else 'nccu-stats',url=x[1],sha256=x[2],access='record',delivery='nccu_published_table_mirror'))
  for x in T:
   if x[3] and x[0].startswith('縣市議員_') and ('臺北市'if city=='台北'else '高雄市')in x[0] and str(y) in x[0]:src.append(dict(id='tv-votes',url=x[1],sha256=x[2],access='record',delivery='taiwanvotes_village_csv'))
  # TaiwanVotes cycles use previous-year prefix; exact year can be checked via explicit cycle dictionary.
  if not any(x['id']=='tv-votes'for x in src):
   cyc={1994:'1994',1998:'1997-98',2002:'2001-02',2006:'2005-06'}[y];xx=next(x for x in T if x[3]and x[0]==f'縣市議員_{cyc}_{"臺北市"if city=="台北"else "高雄市"}.csv');src.append(dict(id='tv-votes',url=xx[1],sha256=xx[2],access='record',delivery='taiwanvotes_village_csv'))
  cov=dict(status='complete'if total==len(us)else 'partial',includedOriginalUnits=len(us),expectedOriginalUnits=total,heldOriginalUnits=total-len(us));sh=dict(schemaVersion=1,year=y,nature='regular',electionDate=date,office='council',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver['version'],date='2011-01-01',unitCodes=mp)if mp else None,candidates=roster,units=us,coverageScope='metro_council_1994_2006_reconciled',coverage=cov,provenance=src,verification={'cec':{'status':'record'},'nccu':{'status':'record'},'taiwanvotes':{'status':'record'},'decision':'三源逐里得票、政大与CEC统计；以候选人、实际选区县市和乡镇父项核对。原表漏列候选、重复票或交换统计须两源共同且逐乡、选区父项闭合方可裁定；原异文保留，163行乡父项不合未入库；地图仅历史参考。'})
  if not mp:sh.pop('historicalReferenceScope')
  f=f'assets/village-elections/{y}-council-regional/{co}.json';assert not (R/f).exists();dump(F/f,sh);n=sum(len(x['votes'])for x in us);ds['counties'].append(dict(code=co,name=c,file=f,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len({x['townCode']for x in us})));ds['unitCount']+=len(us);ds['candidateVoteCells']+=n;res[f'{y}-{c}']={'groups':len(us),'voteCells':n,'statistics':len(us)*4,'referenceLinks':len(mp),'held':total-len(us)};evidence[f'{y}-{co}']={u['id']:[u['sourceAdjudication'],u['statistics'],u['votes'],u.get('sameDayMayorVillageRecord'),mp.get(u['id'])]for u in us}
 ds['counties'].sort(key=lambda x:x['code']);ds['coverage']['includedCounties']=len(ds['counties']);ds['coverage']['status']='partial'
dump(F/'assets/village-elections/manifest.json',M);dump(F/'assets/village-geography.json',G,2);report=F/'reports/research-handoffs/20261222-metro-council-1994-2006';report.mkdir(parents=True,exist_ok=True);dump(report/'summary.json',res,2);dump(report/'source-pins.json',{'cec':P,'nccu':N,'taiwanvotes':T},2);dump(report/'adjudication-summary.json',{'summary':A['summary'],'held':A['held']},2);(report/'accepted-rows.json.gz').write_bytes(gzip.compress(json.dumps(evidence,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));
for f in ('crosscheck.py','tvcheck.py','adjudicate.py','materialize.py'):shutil.copyfile(f,report/f)
print(res);print({k:sum(v[k]for v in res.values())for k in next(iter(res.values()))})
