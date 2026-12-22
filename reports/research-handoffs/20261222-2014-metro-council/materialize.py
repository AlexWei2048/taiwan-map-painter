from pathlib import Path
import os
import json,hashlib,csv,re,collections as C
root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent
def load(p):return json.loads(Path(p).read_text())
def write(p,x,pretty=False):
 p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n')
H=load(root/'assets/history-local-2014.json');P=load(src/'preflight.json');N=load(src/'nccu-proof.json');M=load(root/'assets/village-elections/manifest.json');G=load(root/'assets/village-geography.json')
version='atlas-10309-metro-council-corroborated';pr=next(x for x in G['versions'] if x['version']=='atlas-10309-six-metro-mayor-corroborated');v=dict(pr,version=version,displayDate='2014-07（六直辖市议员历史参考）',electionScope={'2014-11-29':{'council':['regional','plains','mountain']}})
A={x['contest_id']:x for x in H['contests'] if x['election_id']=='2014-council'};Cands=C.defaultdict(dict)
for x in H['candidacies']:
 if x['contest_id'] in A:Cands[x['contest_id']][str(int(x['ballot_number']))]=x
source={(c,k,t):(u,h,n) for c,k,t,u,h,n in load(src/'sources.json')};archives=C.defaultdict(list)
for k,f,u,t,h,sha,n in load(src/'archive-index.json'):
 assert n;archives[k].append(dict(file=f,url=u,tree=t,blob=h,sha256=sha,bytes=n))
dsets={};scope={};summary={};maps={};aliases={};namevariants={}
for key,q in P.items():
 c,b=key.split('-');city=q['city'];assert q['issues']==q['archiveVoteDiff']==q['archiveStatsDiff']==q['archiveNameDiff']==[] and q['archiveMissingVotes']==q['archiveExtraVotes']==q['archiveMissingStats']==q['archiveExtraStats']==0 and N[c]['differences']==[]
 if b not in dsets:
  assert not any(x['id']=='2014-council-'+b for x in M['datasets'])
  # Regional/plains/mountain coverage denominators from actual formal contests for all counties.
  expected=len({x['county_name'] for x in A.values() if x['electorate']==b})
  dsets[b]=dict(id='2014-council-'+b,year=2014,nature='regular',office='council',ballot=b,unitCount=0,candidateVoteCells=0,parentChecks=0,coverage={'status':'partial','expectedCounties':expected,'includedCounties':6,'scope':'六直辖市该票种原始村里票及四统计；上级正式选区/乡镇逐候选闭合。保留原合报及真正零票，不冒称独立来源和选举日法定界。'},boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',counties=[],sourceFiles=[])
 d=dsets[b];mayor=load(root/f'assets/village-elections/2014-mayor-regional/{c}.json');prior={(u['townOfficial'],u['nameOfficial']):u for u in mayor['units']};priorMap=mayor['historicalReferenceScope']['unitCodes'];file=pr['countyFiles'][c];g={x['id']:x for x in load(root/file)};assert hashlib.sha256((root/file).read_bytes()).hexdigest()==pr['renderSHA256ByCounty'][c]
 tv={(r['鄉鎮市區'],r['村里'],re.search(r'第(\d+)選區',r['選區'])[1].zfill(2),str(int(r['號次']))):(int(r['得票數']),r['候選人']) for r in csv.DictReader(open(src/f'{key}-tv.csv',encoding='utf-8-sig'))}
 rows=[];mapids={};held=[];combinedProof={};sc={};tvActual={};aliasVotes=0;nameVotes=0;zero=0
 for k,r in q['rows'].items():
  _,dc,tc,vc=k.split(':');id=':'.join([c[:2],c[2:],dc,tc,vc]);i=r['contestId'];p=prior[r['townOfficial'],r['nameOfficial']];so=r['sourceCode'];gc=so[:8]+so[-3:];combined='、' in r['nameOfficial'];official=r['nameOfficial'];display=p.get('nameDisplayEvidence',{}).get('displayLabel',official);assert set(r['votes'])==set(Cands[i]);vname=None
  for n,vote in r['votes'].items():
   nm=r['rosterNames'][n];actualName=nm
   if nm!=Cands[i][n]['candidate_name_official']:
    assert c=='64000' and b=='regional' and dc=='04' and n=='3' and nm=='周鍾\ue003' and Cands[i][n]['candidate_name_official']=='周鍾㴴'
    actualName=Cands[i][n]['candidate_name_official'];nameVotes+=1;vname={'candidateId':Cands[i][n]['candidacy_id'],'sourceName':nm,'formalDisplayName':actualName,'basis':'same ballot and number, original pinned electronic row and official direct source, TV exact display and actual votes, formal contest roster'}
    namevariants[i] = vname
   tkey=(r['townOfficial'],display,dc,n);assert tv.get(tkey)==(vote,actualName) and tkey not in tvActual;tvActual[tkey]=(vote,actualName);aliasVotes+=display!=official
  u=dict(id=id,county=city,countyOfficial=A[i]['county_name_official'],countyCode=c,town=p['town'],townOfficial=r['townOfficial'],townCode=r['townCode'],name=p['name'],nameOfficial=official,sourceCode=None if combined else so,originalReportingCode=vc,districtCode=dc,contestId=i,unitType='combined' if combined else 'village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[[Cands[i][n]['candidacy_id'],x] for n,x in r['votes'].items()],sourceGrain='combined_reporting_unit' if combined else 'official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if display!=official:u['nameDisplayEvidence']=dict(p['nameDisplayEvidence'],retainedFrom='2014-mayor-regional',scope='same original code and printed name; display only')
  if combined:combinedProof[id]=[official,u['townCode']];held.append(id)
  else:
   f=g.get(gc)
   if f and priorMap.get(p['id'])==gc and p['sourceCode']==so and f['nameOfficial']==official and f['townId']==u['townCode'] and f.get('d'):mapids[id]=gc
   else:held.append(id)
  zero+=r['stats'][2]==0;rows.append(u);sc[id]=[u['nameOfficial'],u['townCode'],u['unitType'],u['sourceCode'],u['town'],u['contestId'],u['districtCode']]
 assert len(tvActual)==len(tv)==q['votes']
 candidates=[]
 for i in sorted({u['contestId'] for u in rows}):
  for n,x in sorted(Cands[i].items(),key=lambda kv:int(kv[0])):
   t=dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=str(int(n)),name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official'])
   if i in namevariants and namevariants[i]['candidateId']==t['id']:t['sourceNameEvidence']=namevariants[i]
   candidates.append(t)
 prov=[]
 for t,de in [('tickets','official_public_direct_village_candidate_votes'),('profiles','official_public_direct_village_voting_statistics')]:
  url,h,n=source[c,b,t];prov.append(dict(url=url,sha256=h,access='record',delivery=de))
 prov.append(dict(url=archives[b][0]['url'],sha256=archives[b][0]['sha256'],access='record',delivery='official_electronic_source_mirror_hash_pinned',members=archives[b],sameSourceFamilyAsCEC=True))
 url,h,n=source[c,b,'tv'];prov.append(dict(url=url,sha256=h,access='record',delivery='same_source_family_crosscheck',sameSourceFamilyAsCEC=True))
 prov.append(dict(url=N[c]['source'],access='record',delivery='indexed_official_pdf_city_all_ballot_party_corroboration',physicalPages=[1],note=N[c]['directPdf']))
 fn=f'assets/village-elections/2014-council-{b}/{c}.json';combined=len(combinedProof)
 write(root/fn,dict(schemaVersion=1,year=2014,nature='regular',electionDate='2014-11-29',office='council',ballot=b,countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=version,date='2014-07-01',unitCodes=mapids),candidates=candidates,units=rows,provenance=prov,verification={'cec':{'status':'record','directArchiveVoteCellsExact':q['votes'],'directArchiveStatisticsRowsExact':q['units']},'nccu':{'status':'not_checked_at_village','namedCityAllBallotFieldsExact':len(N[c]['fields'])},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True,'exactRawNameAndLabelVoteCells':q['tvExact'],'displayOnlyAliasVoteCells':aliasVotes,'candidateDisplayGlyphVoteCells':nameVotes},'formalChecks':q['formalChecks']+q['townChecks'],'decision':'中选会官网直接村里得票与固定电子原表票/统计逐格一致，正式当届选区候选票及四统计、乡镇候选票逐项闭合；TV同源显示异文严格代码/选区/号次核验，政大六市跨三票种总计明确字段相符但直接PDF503，保留原合报及真实零票。参考图非当届法定边界。'}))
 d['counties'].append(dict(code=c,name=city,file=fn,units=len(rows),villages=len(rows)-combined,combined=combined,unresolved=0,towns=len(set(x['townCode'] for x in rows))));d['unitCount']+=len(rows);d['candidateVoteCells']+=q['votes'];d['parentChecks']+=q['formalChecks']+q['townChecks'];d['sourceFiles']+=prov
 scope[key]=sc;summary[key]=dict(units=len(rows),votes=q['votes'],statistics=q['statistics'],formalChecks=q['formalChecks'],townChecks=q['townChecks'],maps=len(mapids),held=len(held),combined=combined,zeroValid=zero,displayAliasVotes=aliasVotes,candidateGlyphVotes=nameVotes);maps[key]=dict(county=city,rows=len(rows),n=len(mapids),held=held,combined=combinedProof,file=file,hash=pr['renderSHA256ByCounty'][c]);print(key,summary[key],flush=True)
M['datasets'].extend(dsets.values());G['versions'].append(v)
write(root/'assets/village-elections/manifest.json',M);write(root/'assets/village-geography.json',G,True);write(src/'scope-index.json',scope);write(src/'summary.json',summary,True);write(src/'registry-pins.json',{'combinedHash':pr['sha256'],'scopes':maps},True);write(src/'candidate-glyph-proof.json',namevariants,True)
print('total',{k:sum(x[k] for x in summary.values()) for k in ['units','votes','statistics','formalChecks','townChecks','maps','held','combined','zeroValid','displayAliasVotes','candidateGlyphVotes']})
