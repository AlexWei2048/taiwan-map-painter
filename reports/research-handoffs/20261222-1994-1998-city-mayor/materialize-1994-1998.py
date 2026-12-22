import json,csv,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/islnext/main');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
M['datasets']=[x for x in M['datasets'] if x['id'] not in ('1994-mayor-regional','1998-mayor-regional')];G['versions']=[x for x in G['versions'] if x['version'] not in ('atlas-segis-201101-1994-city-mayor-corroborated','atlas-segis-201101-1998-city-mayor-corroborated')];F=Path('candidate-1994-1998');F.mkdir(exist_ok=True)
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
pins=json.load(open('pins.json'));direct=json.load(open('1994-1998-direct-pins.json'));tvpins=json.load(open('/tmp/isl2001mayor/tv-pins.json'));tvcheck=json.load(open('1998-tv-reconciliation.json'));scope={};sums={}
for y,date in [(1994,'1994-12-03'),(1998,'1998-12-05')]:
 D=json.load(open(f'{y}-early-preflight.json'));maps=json.load(open(f'{y}-early-map-preflight.json'))['maps'];ds=json.load(open(R/f'assets/history-local-{y}.json'))
 names={ (x[0],x[3],x[4]):x[5].strip() for x in csv.reader(open(f'{y}-elbase.csv',encoding='utf-8-sig'))}
 vs=f'atlas-segis-201101-{y}-city-mayor-corroborated';files={};hh={}
 d={'id':f'{y}-mayor-regional','year':y,'office':'mayor','ballot':'regional','counties':[],'boundaryVersion':None,'verification':'source_and_parent_reconciled','independentVerification':'partial','expectedVillageCount':None,'comparability':'unverified','unitCount':0,'candidateVoteCells':0}
 scope[y]={};sums[y]={}
 for p,co in [('01','63000'),('02','64000')]:
  cO=names[(p,'000','0000')];c=norm(cO);ct=[x for x in D['good'] if x['city']==c]
  if not ct:continue
  con=next(x for x in ds['contests'] if x['election_id']==f'{y}-mayor' and x['county_name']==c)
  cs={str(x['ballot_number']):x for x in ds['candidacies'] if x['contest_id']==con['contest_id']}
  can=[dict(id=x['candidacy_id'],number=n,name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=x['contest_id'],gender=x['gender'],incumbent=x['incumbent_at_election'])for n,x in cs.items()]
  for x in can:
   if x['number'] in ct[0]['nameVariants']:x['originalSourceNameVariant']=ct[0]['nameVariants'][x['number']]
  us=[];m={};bad=[x['town'] for x in D['bad'] if x['city']==c]
  for t in ct:
   for a in t['units']:
    n=a['nameOfficial'];uid=f'{y}:city-mayor:'+':'.join(a['key']);k=':'.join(a['key']);row=dict(id=uid,county=c,countyOfficial=cO,countyCode=co,town=t['town'],townOfficial=names[tuple(t['key'])],townCode=t['townCode'],name=norm(n),nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,archiveReportingKey=a['key'],districtCode='00',contestId=con['contest_id'],unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],a['stats'])),votes=[[cs[no]['candidacy_id'],v]for no,v in sorted(a['votes'].items(),key=lambda x:int(x[0]))],sourceGrain='official_original_village_record',sourceId='cec-village-direct',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
    if k in maps:
     m[uid]=maps[k];row['historicalHouseholdVillageCode']=maps[k];row['historicalHouseholdVillageCodeEvidence']='中选会完整区里原名册与13版RIS稳定完整名册对应2011历史参考；非当届法定界'
    us.append(row)
  if m:files[co]=prior['countyFiles'][co];hh[co]=prior['renderSHA256ByCounty'][co]
  prefix=f'{y}-{p}-';pns=[dict(id='cec-village-direct' if 'tickets-L' in x[0] else Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_direct_record')for x in direct if x[0].startswith(prefix) and x[3]]
  pns += [dict(id=Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_electronic_archive_or_nccu_mirror')for x in pins if Path(x[0]).name.startswith(f'{y}-') and (('el' in Path(x[0]).name) or (c[:2] in Path(x[0]).name and not(y==1994 and p=='02'))) and x[3]]
  if y==1998:
   tp=next(x for x in tvpins if x[0].startswith('縣市長_1997-98_') and cO+'.csv' in x[0]);assert tvcheck[c]['matched']==len(us) and not tvcheck[c]['differences'];pns.append(dict(id='taiwanvotes',url=tp[1],sha256=tp[2],access='record',delivery='TaiwanVotes_corroboration'))
  if y==1994 and p=='02':
   pns += [dict(id='cec-official-signed-roster',url='https://web.cec.gov.tw/api/file/1ea41526-c714-40c9-87d2-e3c126f00f3e.pdf',sha256='cf7b549ba677e7e3154a4fc599be7622e1e9d2acea01f12b0c0e786376472b36',printedPage=561,access='record',delivery='official_printed_city_results'),dict(id='nccu-party-city-return',url='https://vote.nccu.edu.tw/cec/D1994645.PDF',sha256='31f66a4a09e9342691ffb930b988f36db2a49c7cd647151d4f0a9178f1ec9d6b',access='record',delivery='NCCU_city_party_summary')]
  cov=dict(status='partial' if bad else 'complete',includedOriginalUnits=len(us),remainingTowns=bad)
  sh=dict(schemaVersion=1,year=y,nature='regular',electionDate=date,office='mayor',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=vs,date='2011-01-01',unitCodes=m),candidates=can,units=us,coverageScope='early_city_mayor_official_checked_towns',coverage=cov,provenance=pns,verification={'cec':{'status':'record','directVillageTables':True},'nccu':{'status':'partial_crosscheck','cityPartySummaryOnly':True,'villageMirrorWrongElection':True} if y==1994 and p=='02' else {'status':'record'},'taiwanvotes':{'status':'record','matches':len(us),'sameSourceFamilyAsCEC':True} if y==1998 else {'status':'not_listed'},'decision':'中选会直接逐村原表、固定电子档与正式区级四项和候选票闭合；1998台湾票逐项一致、政大姓名异文仅按同届市/号次/票数/政党/性别确认得票。1994台北政大逐村一致；1994高雄政大村里镜像实为2010，排除错届，官方签章印561及政大当届政党市级小计吻合，不声称政大逐村验证。参考几何非当届法定界。'})
  fn=f'assets/village-elections/{y}-mayor-regional/{co}.json';dump(F/fn,sh)
  vn=sum(len(u['votes'])for u in us);d['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len(ct)));d['unitCount']+=len(us);d['candidateVoteCells']+=vn
  scope[y][co]={'coverage':cov,'variants':{x['id']:x['originalSourceNameVariant'] for x in can if 'originalSourceNameVariant' in x},'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['archiveReportingKey'],u['contestId'],m.get(u['id']),list(u['statistics'].values()),u['votes']]for u in us}}
  sums[y][co]={'units':len(us),'votes':vn,'stats':4*len(us),'maps':len(m),'remaining':bad}
 d['coverage']=dict(expectedCounties=2,includedCounties=len(d['counties']),status='complete');M['datasets'].append(d)
 h=hashlib.sha256(''.join(hh[co] for co in sorted(hh)).encode()).hexdigest()
 G['versions'].append(dict(version=vs,date='2011-01-01',datePrecision='month',displayDate=f'2011-01（{y}直辖市长历史参考）',available=True,status='historical_reference',electionScope={date:{'mayor':['regional']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='当届完整区里名册与13版RIS稳定完整名册、参考几何唯一对应；非当届法定界。'))
dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-1994-1998-city-mayor';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'summary.json',sums)
for f in ('preflight-1994-1998.py','map-preflight-1994-1998.py','materialize-1994-1998.py','pins.json','1994-1998-direct-pins.json','1998-tv-reconciliation.json','1994-early-preflight.json','1998-early-preflight.json','1994-early-map-preflight.json','1998-early-map-preflight.json'):shutil.copyfile(f,report/f)
shutil.copyfile('/tmp/isl2001mayor/tv-pins.json',report/'tv-pins.json')
dump(report/'wrong-election-exclusion.json',{'1994-kaohsiung-nccu-village-mirror':{'status':'wrong-election','actualCandidates':['楊秋興','黃昭順','陳菊']},'official-published-book-url':{'url':'https://web.cec.gov.tw/api/file/96c73d1c-0597-45ac-aadc-1a27cff31e58.pdf','sha256':'9bffd6dd71153678bb9667466f1b4ba92375ffa7888de666e29195c92057e928','printedPage':837,'actualElection':'2010 combined Kaohsiung; not 1994'},'correct-signed-city-roster':{'url':'https://web.cec.gov.tw/api/file/1ea41526-c714-40c9-87d2-e3c126f00f3e.pdf','sha256':'cf7b549ba677e7e3154a4fc599be7622e1e9d2acea01f12b0c0e786376472b36','printedPage':561,'votesByNumber':[400766,13084,289110,7513,25413]},'nccu-city-party-summary':{'url':'https://vote.nccu.edu.tw/cec/D1994645.PDF','sha256':'31f66a4a09e9342691ffb930b988f36db2a49c7cd647151d4f0a9178f1ec9d6b','valid':735886,'KMT':400766,'DPP':289110,'NP':25413,'independent':20597}})
print(sums)
