import json,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
root=Path('/tmp/islnext/main');src=Path(__file__).parent;out=src/'candidate';out.mkdir(exist_ok=True)
load=lambda p:json.loads(Path(p).read_text())
def write(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
P=load(src/'preflight.json');MP=load(src/'map-preflight.json');H=load(root/'assets/history-local-2005.json');G=load(root/'assets/village-geography.json');prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2008-national-corroborated')
cp=load(src/'first-pins.json');dp=load(src/'direct-tv-pins.json');tv=load(src/'tv-pins.json');np=load(src/'nccu-pins.json');rp=load('/tmp/isl2004/ris-pins.json')
v='atlas-segis-201101-2005-county-mayor-corroborated'
d=dict(id='2005-mayor-regional',year=2005,office='mayor',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage={'status':'partial','expectedCounties':23,'includedCounties':23,'scope':'2005-12-03实际23县市长原表；2011-01历史参考图，不是投票日法定边界。台北、高雄直辖市并非本场选举。'})
pins={};sm={};scope={}
for co,z in sorted(P.items()):
 cnt=z['city'];con=next(x for x in H['contests'] if x['election_id']=='2005-mayor' and x['county_name']==cnt);coO=con['county_name_official'];ca={str(x['ballot_number']):x for x in H['candidacies'] if x['contest_id']==con['contest_id']}
 assert not z['issues'] and not z['nameIssues'] and not z['archiveVoteDiff'] and not z['archiveStatsDiff'] and not z['archiveNameDiff']
 cands=[dict(id=a['candidacy_id'],number=n,name=a['candidate_name'],nameOfficial=a['candidate_name_official'],party=a['party_name'],candidacyRef=a['candidacy_id'],officialElected=a['elected_official'],listBallot=False,contestId=con['contest_id'],gender=a['gender'],incumbent=a['incumbent_at_election']) for n,a in ca.items()]
 dup=C.Counter((r['townOfficial'],r['nameOfficial']) for r in z['rows'].values());m={};units=[]
 for k,r in z['rows'].items():
  c,dep,li=k.split(':');orig=c[:2]+':'+c[2:]+':00:'+dep+':'+li;old=r['archiveCityCode'];oldkey=old[:2]+':'+old[2:]+':00:'+r['archiveTownCode']+':'+li
  tc=r['risTownCode'];kind='combined' if '、' in r['nameOfficial'] else 'unresolved' if dup[r['townOfficial'],r['nameOfficial']]>1 else 'village';rid=MP['matched'].get(k)
  if rid:assert kind=='village' and rid.startswith(tc);m[orig]=rid
  u=dict(id=orig,county=cnt,countyOfficial=coO,countyCode=co,town=r['town'],townOfficial=r['townOfficial'],townCode=tc if not tc.endswith('000') else 'source:'+oldkey.rsplit(':',1)[0],name=norm(r['nameOfficial']),nameOfficial=r['nameOfficial'],sourceCode=None,originalReportingCode=li,originalReportingKey=orig,archiveReportingKey=oldkey,districtCode='00',contestId=con['contest_id'],unitType=kind,memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[[ca[n]['candidacy_id'],v] for n,v in sorted(r['votes'].items(),key=lambda x:int(x[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if tc.endswith('000'):u['originalCECRISTownCode']=tc;u['townScopeEvidence']='固定CEC电子原档县码+村码+准确村名唯一匹配，原乡镇父项逐项对账；直接API错误码保留，不着色'
  if rid:u.update(historicalHouseholdVillageCode=rid,historicalHouseholdVillageCodeEvidence='RIS 2005-09 through 2008-12 nine snapshots; all town roster codes and names unchanged')
  if kind=='unresolved':u['scopeNote']='原表同名分列；TV同名合计票数一致。不拆、不着色。'
  units.append(u)
 pr=[dict(url=x[1],sha256=x[2],access='record',delivery='official_direct_original_scope') for x in dp if x[0].startswith(co+'-')]
 pr += [dict(url=x[1],sha256=x[2],access='record',delivery='fixed_original_electronic_CEC') for x in cp]
 pr += [dict(url=x[1],sha256=x[2],access='record',delivery='TaiwanVotes_same_source_crosscheck') for x in tv if x[0]==co]
 pr += [dict(url=x[1],sha256=x[2],access='record',delivery='NCCU_county_party_totals_corroboration') for x in np]
 pr += [dict(url=x[1],sha256=x[3],access='record',delivery='official_historical_RIS_village_registry_'+x[0]) for x in rp if x[2] in MP['snapshots']]
 assert len(pr)==22,(co,len(pr))
 fn=f'assets/village-elections/2005-mayor-regional/{co}.json'
 s=dict(schemaVersion=1,year=2005,nature='regular',electionDate='2005-12-03',office='mayor',ballot='regional',countyCode=co,county=cnt,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=v,date='2011-01-01',unitCodes=m),candidates=cands,units=units,provenance=pr,verification={'cec':{'status':'record','directOriginalCrosschecked':True},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True},'nccu':{'status':'county_totals_corroborated'},'decision':'原CEC村里票表、四统计及上级对账全一致，TV同名分列合计全一致，NCCU 23县政党及有效票全一致；61个直接镇码000仅以原电子旧键及乡镇对账确定源分组，不推当届边界。2011历史参考须2005-09至2008-12官方名册逐版同镇完整代码一致，不声称当届法定边界。'})
 write(out/fn,s);ct=C.Counter(u['unitType'] for u in units);n=sum(len(u['votes']) for u in units)
 d['counties'].append(dict(code=co,name=cnt,file=fn,units=len(units),villages=ct['village'],combined=ct['combined'],unresolved=ct['unresolved'],towns=len({u['townCode'] for u in units})));d['unitCount']+=len(units);d['candidateVoteCells']+=n
 pins[co]={'county':cnt,'rows':len(units),'n':len(m),'file':prior['countyFiles'].get(co) if m else None,'hash':prior['renderSHA256ByCounty'].get(co) if m else None}
 scope[co]={u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['unitType'],u['contestId'],u['archiveReportingKey'],m.get(u['id'])] for u in units}
 sm[co]={'units':len(units),'votes':n,'stats':4*len(units),'maps':len(m),'combined':ct['combined'],'unresolved':ct['unresolved']}
write(out/'manifest-addition.json',d);write(out/'registry-pins.json',pins);write(out/'summary.json',sm)
(out/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
print({k:sum(x[k] for x in sm.values()) for k in ['units','votes','stats','maps','combined','unresolved']})
