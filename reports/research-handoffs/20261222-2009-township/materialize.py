from pathlib import Path
from opencc import OpenCC
import collections as C,os,json
cc=OpenCC('t2s');root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent;load=lambda p:json.loads(Path(p).read_text())
def write(p,x,pretty=False):p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n')
H=load(root/'assets/history-local-2009.json');P=load(src/'preflight.json');N=load(src/'nccu-check.json');Q=load(src/'map-preflight.json');M=load(root/'assets/village-elections/manifest.json');G=load(root/'assets/village-geography.json')
A={x['contest_id']:x for x in H['contests']};Cands=C.defaultdict(dict)
for x in H['candidacies']:Cands[x['contest_id']][str(int(x['ballot_number']))]=x
src_index={(c,t):(u,h,n) for c,t,u,h,n in load(src/'sources.json')};arc=load(src/'archive-index.json');assert all('error' not in x for x in arc)
ver='atlas-segis-201101-2009-township-corroborated';pr=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2009-county-mayor-corroborated');v=dict(pr,version=ver,displayDate='2011-01（2009乡镇市长历史参考）',electionScope={'2009-12-05':{'township':['regional']}})
scope={};summ={};maps={}
d=dict(id='2009-township-regional',year=2009,office='township',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,parentChecks=0,sourceFiles=[],coverage=dict(status='partial',expectedCounties=14,includedCounties=14,scope='2009十四县普通乡镇市长3677原村里单位、3165历史参考关联；512保留票表，历史精确边界尚未验实。'))
for c,q in P.items():
 city=q['city'];g=Q[c];assert not any(q[f] for f in ['archiveMissingVotes','archiveExtraVotes','archiveMissingStats','archiveExtraStats','archiveVoteDiff','archiveStatsDiff','archiveNameDiff','tvDiff','tvExtra','rosterDiff','issues']);assert q['tvExact']==q['votes']
 rows=[];mapids={};held=[];sc={};zero=0
 for key,r in q['rows'].items():
  oc,tc,vc=key.split(':');i=r['contestId'];id=':'.join([oc[:2],oc[2:],'00',tc,vc]);townCode=r['townCode'];town=r['town'];official=r['nameOfficial']
  assert set(r['votes'])==set(Cands[i])
  u=dict(id=id,county=city,countyOfficial=A[i]['county_name_official'],countyCode=c,town=town,townOfficial=r['townOfficial'],townCode=townCode,name=cc.convert(official),nameOfficial=official,sourceCode=None,originalReportingCode=vc,originalReportingKey=key,archiveReportingKey=r['archiveReportingKey'],districtCode='00',contestId=i,unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[[Cands[i][n]['candidacy_id'],vote] for n,vote in sorted(r['votes'].items(),key=lambda a:int(a[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if 'statisticsEvidence' in r:u['originalElectronicStats']=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['originalElectronicStats']));u['statisticsEvidence']=r['statisticsEvidence']
  if key in g['mapped']:
   gid,tcode,mayor_key=g['mapped'][key];assert tcode==townCode;mapids[id]=gid;u['referenceMayorReportingKey']=mayor_key
  else:assert key in g['held'];held.append(id)
  zero+=r['stats'][2]==0;rows.append(u);sc[id]=[official,townCode,'village',None,town,i,'00',key,mapids.get(id),u.get('referenceMayorReportingKey'),r['archiveReportingKey']]
 candidates=[]
 for i in sorted({u['contestId'] for u in rows}):
  for n,x in sorted(Cands[i].items(),key=lambda v:int(v[0])):
   candidates.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 prov=[]
 for t,de in [('tickets','official_public_direct_village_candidate_votes'),('profiles','official_public_direct_village_voting_statistics'),('tv','same_source_family_crosscheck'),('town-profiles','official_direct_town_code_scope')]:
  url,h,n=src_index[c,t];prov.append(dict(url=url,sha256=h,access='record',delivery=de,**({'sameSourceFamilyAsCEC':True} if t=='tv' else {})))
 prov.append(dict(url=arc[0]['url'],sha256=arc[0]['sha256'],access='record',delivery='official_electronic_source_mirror_hash_pinned',members=arc,sameSourceFamilyAsCEC=True));prov.append(dict(url=N['url'],sha256=N['sha256'],access='record',delivery='direct_official_county_party_corroboration',physicalPages=[1],note='53县市明确有效票及党票；非村里独立票表。'))
 if c=='10004':
  ev=next(u['statisticsEvidence'] for u in rows if 'statisticsEvidence' in u);prov.append(dict(url=ev['url'],sha256=ev['sha256'],access='record',delivery='printed_official_precinct_rows_aggregate_named_village_statistics',physicalPages=[1,3]))
 fn=f'assets/village-elections/2009-township-regional/{c}.json'
 verify=dict(cec={'status':'record','directArchiveVoteCellsExact':q['votes'],'directArchiveStatisticsRowsExact':q['units'],'printedStatisticsCorrectedRows':len(q.get('printedStatisticsCorrections',[]))},taiwanvotes={'status':'record','sameSourceFamilyAsCEC':True,'exactRawLabelsVoteCells':q['votes'],'catalogCycle':'2009/10'},nccu={'status':'county_named_party_totals_verified_not_checked_at_village'},formalChecks=q['formalChecks'],decision='当届CEC直接电子原件与固定电子原档和TaiwanVotes得票一致；正式211乡镇上级票项对账。新竹竹北里电子实投4103违反有效+无效，核原票表明确村里33、34、35、36、41所逐项复放，原印实投3971与两候选得票、有效无效及正式市级统计闭合，不由上级差额猜填。旧电子统计保留。2011-01历史参考图由同日市长经官方变更范围核验的图资复用，以相同日期的明确行政区及原村里名对应；不冒充当届法定区界、官方村里码不推定。')
 write(root/fn,dict(schemaVersion=1,year=2009,nature='regular',electionDate='2009-12-05',office='township',ballot='regional',countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=mapids),candidates=candidates,units=rows,provenance=prov,verification=verify))
 d['counties'].append(dict(code=c,name=city,file=fn,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=len(set(u['townCode'] for u in rows))));d['unitCount']+=len(rows);d['candidateVoteCells']+=q['votes'];d['parentChecks']+=q['formalChecks'];d['sourceFiles']+=prov
 scope[c]=sc;summ[c]=dict(units=len(rows),votes=q['votes'],statistics=q['statistics'],formalChecks=q['formalChecks'],maps=len(mapids),held=len(held),zeroValid=zero)
 maps[c]=dict(county=city,rows=len(rows),n=len(mapids),held=held,file=pr['countyFiles'].get(c),hash=pr['renderSHA256ByCounty'].get(c))
M['datasets'].append(d);G['versions'].append(v)
write(root/'assets/village-elections/manifest.json',M);write(root/'assets/village-geography.json',G,True);write(src/'scope-index.json',scope);write(src/'summary.json',summ,True);write(src/'registry-pins.json',{'combinedHash':pr['sha256'],'scopes':maps},True)
print({k:sum(x[k] for x in summ.values()) for k in ['units','votes','statistics','formalChecks','maps','held','zeroValid']})
