from pathlib import Path
import os
import json,hashlib,csv,collections as C
root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent
def load(p):return json.loads(Path(p).read_text())
def write(p,x,pretty=False):
 p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n')
H=load(root/'assets/history-local-2014.json');P=load(src/'preflight.json');N=load(src/'nccu-county-proof.json');M=load(root/'assets/village-elections/manifest.json');G=load(root/'assets/village-geography.json')
ver='atlas-10309-township-corroborated';assert not any(x['id']=='2014-township-regional' for x in M['datasets'])
priorv=next(x for x in G['versions'] if x['version']=='atlas-10309-fifteen-county-mayor-corroborated');hv=next(x for x in G['versions'] if x['version']=='atlas-10309-local-2014')
v=dict(priorv,version=ver,displayDate='2014-07（普通乡镇市长历史参考）',electionScope={'2014-11-29':{'township':['regional']}},countyFiles={},renderSHA256ByCounty={},sourceHashes={})
indices={};summary={};maps={};geoProof={};source={(c,t):(u,h,n) for c,t,u,h,n in load(src/'sources.json')};archives=[dict(file=f,url=u,blob=sha,sha256=h,bytes=n) for f,u,sha,h,n in load(src/'archive-index.json')];A={x['contest_id']:x for x in H['contests'] if x['election_id']=='2014-township' and x['electorate']=='regional'};Cands=C.defaultdict(dict)
for x in H['candidacies']:
 if x['contest_id'] in A:Cands[x['contest_id']][str(int(x['ballot_number']))]=x
d=dict(id='2014-township-regional',year=2014,nature='regular',office='township',ballot='regional',unitCount=0,candidateVoteCells=0,parentChecks=0,coverage={'status':'partial','expectedCounties':13,'includedCounties':13,'scope':'13县普通乡镇市长、198当届选区原始村里票及四统计；原合报整组保留。历史参考图非投票日法定界，未核图形不着色。'},boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',counties=[],sourceFiles=[])
for c,q in P.items():
 assert q['issues']==q['archiveVoteDiff']==q['archiveStatsDiff']==q['archiveNameDiff']==[] and q['archiveMissingVotes']==q['archiveExtraVotes']==q['archiveMissingStats']==q['archiveExtraStats']==0 and N['countyProof'][c]['differences']=={}
 city=q['city'];pv=hv if c=='10015' else priorv
 file=pv['countyFiles'][c];v['countyFiles'][c]=file;v['renderSHA256ByCounty'][c]=pv['renderSHA256ByCounty'][c];v['sourceHashes'][c]=pv['sourceHashes'][c];assert hashlib.sha256((root/file).read_bytes()).hexdigest()==v['renderSHA256ByCounty'][c]
 features=load(root/file);bygeo={x['id']:x for x in features};assert len(features)==len(bygeo)
 mayor=load(root/f'assets/village-elections/2014-mayor-regional/{c}.json');prior={(u['townOfficial'],u['nameOfficial']):u for u in mayor['units']};priorMap=mayor.get('historicalReferenceScope',{}).get('unitCodes',{})
 tv={(r['鄉鎮市區'],r['村里'],r['號次']):(int(r['得票數']),r['候選人'].strip()) for r in csv.DictReader(open(src/f'{c}-tv.csv',encoding='utf-8-sig'))};tvActual={};mapids={};rows=[];scope={};combinedProof={};held=[];displayAliases=0;trim=0
 for k,r in q['rows'].items():
  _,tc,vc=k.split(':');id=':'.join([c[:2],c[2:],'00',tc,vc]);p=prior[r['townOfficial'],r['nameOfficial']];so=r['sourceCode'];gc=so[:8]+so[-3:];combined='、' in r['nameOfficial'];i=r['contestId'];officialName=r['nameOfficial'];display=p.get('nameDisplayEvidence',{}).get('displayLabel',officialName);assert set(r['votes'])==set(Cands[i])
  for n,vote in r['votes'].items():
   tvkey=(r['townOfficial'],display,n);actual=(vote,r['rosterNames'][n].strip());assert tvkey not in tvActual and tv[tvkey]==actual
   tvActual[tvkey]=actual;displayAliases+=display!=officialName;trim+=r['rosterNames'][n]!=r['rosterNames'][n].strip()
  u=dict(id=id,county=city,countyOfficial=A[i]['county_name_official'],countyCode=c,town=r['town'],townOfficial=r['townOfficial'],townCode=r['townCode'],name=p['name'],nameOfficial=officialName,sourceCode=None if combined else so,originalReportingCode=vc,districtCode='00',contestId=i,unitType='combined' if combined else 'village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[[Cands[i][n]['candidacy_id'],x] for n,x in r['votes'].items()],sourceGrain='combined_reporting_unit' if combined else 'official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if display!=officialName:u['nameDisplayEvidence']=dict(p['nameDisplayEvidence'],retainedFrom='2014-mayor-regional',scope='same official code and original label; display only')
  if combined:combinedProof[id]=[officialName,u['townCode']];held.append(id)
  else:
   z=bygeo.get(gc)
   if gc!='10015020012' and z and z['nameOfficial']==officialName and z['townId']==r['townCode'] and z.get('d') and (c=='10015' or (p['sourceCode']==so and priorMap.get(p['id'])==gc)):mapids[id]=gc
   else:held.append(id)
  scope[id]=[u['nameOfficial'],u['townCode'],u['unitType'],u['sourceCode'],u['town'],u['contestId']];rows.append(u)
 assert len(tvActual)==len(tv)==q['votes'];candidates=[]
 for i in sorted({x['contestId'] for x in rows}):
  for n,x in sorted(Cands[i].items(),key=lambda kv:int(kv[0])):
   candidates.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=str(int(n)),name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
 prov=[]
 for t,delivery in [('tickets','official_public_direct_village_candidate_votes'),('profiles','official_public_direct_village_voting_statistics')]:
  url,h,n=source[c,t];prov.append(dict(url=url,sha256=h,access='record',delivery=delivery))
 prov.append(dict(url=archives[0]['url'],sha256=archives[0]['sha256'],access='record',delivery='official_electronic_source_mirror_hash_pinned',members=archives,sameSourceFamilyAsCEC=True))
 url,h,n=source[c,'tv'];prov.append(dict(url=url,sha256=h,access='record',delivery='same_source_family_crosscheck',sameSourceFamilyAsCEC=True))
 prov.append(dict(url=N['source'],access='record',delivery='indexed_official_pdf_county_party_corroboration',physicalPages=[1],note=N['indexedRead']))
 fn=f'assets/village-elections/2014-township-regional/{c}.json';combined=len(combinedProof)
 write(root/fn,dict(schemaVersion=1,year=2014,nature='regular',electionDate='2014-11-29',office='township',ballot='regional',countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2014-07-01',unitCodes=mapids),candidates=candidates,units=rows,provenance=prov,verification={'cec':{'status':'record','directArchiveVoteCellsExact':q['votes'],'directArchiveStatisticsRowsExact':q['units']},'nccu':{'status':'not_checked_at_village','namedCountyFieldsExact':N['countyProof'][c]['matched']},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True,'exactRawLabelAndNameVoteCells':q['tvExact'],'displayOnlyAliasVoteCells':displayAliases,'candidateTrailingWhitespaceVoteCells':trim},'formalChecks':q['formalChecks'],'decision':'CEC直接原始村里及分组选票和四统计与固定电子原表逐格相同；198上级正式场次范围、候选票及统计闭合；政大县级原印字段与正式值一致，TaiwanVotes同源显示异文及尾空格单列。原合报不拆，历史参考几何非选举日法定界。'}))
 d['counties'].append(dict(code=c,name=city,file=fn,units=len(rows),villages=len(rows)-combined,combined=combined,unresolved=0,towns=q['towns']));d['unitCount']+=len(rows);d['candidateVoteCells']+=q['votes'];d['parentChecks']+=q['formalChecks'];d['sourceFiles']+=prov
 indices[c]=scope;summary[c]=dict(units=len(rows),votes=q['votes'],statistics=q['statistics'],formalChecks=q['formalChecks'],towns=q['towns'],maps=len(mapids),combined=combined,held=len(held),displayAliasVotes=displayAliases,trimmedCandidateNameVotes=trim);maps[c]=dict(county=city,rows=len(rows),n=len(mapids),held=held,combined=combinedProof,file=file,hash=v['renderSHA256ByCounty'][c]);geoProof[c]=dict(sourceVersion=pv['version'],sourceAsset=file,hash=v['renderSHA256ByCounty'][c],matches=mapids,held=held,decision='exact source code, original town and village name; same election vintage mayor reference reused, Hualien exact original code/name direct witness; combined table-only')
 print(c,summary[c])
v['sha256']=hashlib.sha256(''.join(v['renderSHA256ByCounty'][k] for k in sorted(v['countyFiles'])).encode()).hexdigest()
G['versions'].append(v);M['datasets'].append(d);write(root/'assets/village-geography.json',G,True);write(root/'assets/village-elections/manifest.json',M)
write(src/'scope-index.json',indices);write(src/'summary.json',summary,True);write(src/'map-screen.json',maps,True);write(src/'geometry-proof.json',geoProof,True);write(src/'registry-pins.json',{'combinedHash':v['sha256'],'counties':maps},True);print('totals', {k:sum(x[k] for x in summary.values()) for k in ['units','votes','statistics','formalChecks','towns','maps','combined','held','displayAliasVotes','trimmedCandidateNameVotes']})
