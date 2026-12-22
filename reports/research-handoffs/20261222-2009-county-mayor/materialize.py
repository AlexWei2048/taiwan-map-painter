from pathlib import Path
from opencc import OpenCC
import json,collections as C,hashlib,os
cc=OpenCC('t2s');src=Path(__file__).parent;root=Path(os.environ['ISLAND_ROOT']);read=lambda p:json.loads(Path(p).read_text());write=lambda f,d:(Path(f).parent.mkdir(parents=True,exist_ok=True),Path(f).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n'))
P=read(src/'preflight.json');q=read(src/'geometry-proof.json');H=read(root/'assets/history-local-2009.json');M=read(root/'assets/village-elections/manifest.json');G=read(root/'assets/village-geography.json')
ca=C.defaultdict(dict)
for x in H['candidacies']:ca[x['contest_id']][str(int(x['ballot_number']))]=x
sx={(c,t):(u,h,n) for c,t,u,h,n in read(src/'sources.json')};td={c:(u,h,n) for c,u,h,n in read(src/'town-source-index.json')};arc=read(src/'archive-index.json');N=read(src/'nccu-check.json');tv=read(src/'tv-verified.json');gx=read(src/'geo-source-index.json');ty=read(src/'taoyuan-evidence-index.json')
ver='atlas-segis-201101-2009-county-mayor-corroborated';paths={};hashes={};sourcehashes={};scopes={};summ={};pins={}
d=dict(id='2009-mayor-regional',year=2009,office='mayor',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,parentChecks=0,sourceFiles=[],coverage=dict(status='partial',expectedCounties=17,includedCounties=17,scope='2009十七县市长4061原村里单元；3440历史参考地图，621保留原票表；当届官方边界和代码未认证完整。'))
for c,a in P.items():
 city=a['city'];contest=next(x for x in H['contests'] if x['election_id']=='2009-mayor' and x['county_name']==city);i=contest['contest_id'];cand=ca[i];assert tv[c]['matched']==a['votes'] and not tv[c]['differences'] and not tv[c]['extra'] and N['cities'][c]['exact']
 candidates=[dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']) for n,x in sorted(cand.items(),key=lambda v:int(v[0]))]
 refs=read(src/(c+'-render-reference.json')) if q[c]['rendered'] else [];by={r['originalReportingKey']:r for r in refs};rows=[];maps={};held=[];proof={}
 for k,u in a['rows'].items():
  dc,tc,vc=k.split(':');id=':'.join([dc[:2],dc[2:],'00',tc,vc]);official=u['nameOfficial'];town=u['town'];tcode=u['risTownCode']
  row=dict(id=id,county=city,countyOfficial=contest['county_name_official'],countyCode=c,town=town,townOfficial=u['townOfficial'],townCode=tcode,name=cc.convert(official),nameOfficial=official,sourceCode=None,originalReportingCode=vc,originalReportingKey=k,archiveReportingKey=':'.join([u['archiveCityCode'],u['archiveTownCode'],vc]),districtCode='00',contestId=i,unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[cand[n]['candidacy_id'],val] for n,val in sorted(u['votes'].items(),key=lambda x:int(x[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if k in by:
   v=by[k];assert v['townId']==tcode and v['nameOfficial']==official;v.update(county=city,name=cc.convert(official),town=town,scope=town+cc.convert(official));maps[id]=v['id']
  else:assert k in q[c]['held'];held.append(id)
  proof[id]=[official,tcode,'village',None,town,k,maps.get(id),row['archiveReportingKey']];rows.append(row)
 assert len(rows)==a['units'] and len(maps)==q[c]['rendered']
 prov=[]
 for t,de in [('tickets','official_public_direct_village_candidate_votes'),('profiles','official_public_direct_village_voting_statistics'),('tv','same_source_family_crosscheck')]:
  url,h,n=sx[c,t];assert n>0;prov.append(dict(url=url,sha256=h,access='record',delivery=de,**({'sameSourceFamilyAsCEC':True} if t=='tv' else {})))
 url,h,n=td[c];prov.append(dict(url=url,sha256=h,access='record',delivery='official_direct_town_code_scope'))
 prov.append(dict(url=arc[0]['url'],sha256=arc[0]['sha256'],access='record',delivery='official_electronic_source_mirror_hash_pinned',members=arc,sameSourceFamilyAsCEC=True))
 prov.append(dict(url=N['url'],access='record',delivery='indexed_official_pdf_county_party_corroboration',note='县市党票及有效数对账，不冒称村里独立核验。'))
 prov.append(dict(url='https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482',access='record',delivery='official_SEGIS_historical_boundary_change_log'))
 if c=='10003':prov.append(dict(url=ty[0][1],sha256=ty[0][2],access='record',delivery='official_2014_Taoyuan_pre_post_code_crosswalk'))
 fn=f'assets/village-elections/2009-mayor-regional/{c}.json'
 hscope=dict(version=ver,date='2011-01-01',unitCodes=maps)
 data=dict(schemaVersion=1,year=2009,nature='regular',electionDate='2009-12-05',office='mayor',ballot='regional',countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=hscope,candidates=candidates,units=rows,provenance=prov,verification=dict(cec={'status':'record','directArchiveVoteCellsExact':a['votes'],'directArchiveStatisticsRowsExact':a['units']},taiwanvotes={'status':'record','sameSourceFamilyAsCEC':True,'exactRawLabelsVoteCells':a['votes'],'catalogCycle':'2009/10'},nccu={'status':'county_party_total_corroborated_not_checked_at_village'},formalChecks=a['formalChecks'],decision='中选会直接村里原票与电子原档、TaiwanVotes实际2009/10目录逐项一致；正式县乡票数统计逐项闭合。旧电子省县及乡镇码以官方直接D层代码与完整行政区名对应，不以原报告码推定村里官方码。2011-01历史参考图仅对官档行政区名与原村里名精确匹配；官方SEGIS变更的乡镇及未通过几何验收的单位不着色，桃园另有2014官方改制前后码证明未受已知变更影响的对应。不声称2009-12-05法定边界。'))
 write(root/fn,data)
 d['counties'].append(dict(code=c,name=city,file=fn,units=len(rows),villages=len(rows),combined=0,unresolved=0,towns=len(set(r['townCode'] for r in rows))))
 d['unitCount']+=len(rows);d['candidateVoteCells']+=a['votes'];d['parentChecks']+=a['formalChecks'];d['sourceFiles']+=prov
 if refs:
  gf=f'assets/village-history/2011-01-01/{c}-2009-mayor-reference.json';write(root/gf,refs);paths[c]=gf;hashes[c]=hashlib.sha256((root/gf).read_bytes()).hexdigest();sourcehashes[c]=q[c]['sourceSHA256']
 pins[c]=dict(county=city,rows=len(rows),n=len(maps),held=held,file=paths.get(c),hash=hashes.get(c))
 scopes[c]=proof;summ[c]=dict(units=len(rows),votes=a['votes'],statistics=a['statistics'],formalChecks=a['formalChecks'],maps=len(maps),held=len(held))
M['datasets'].append(d);write(root/'assets/village-elections/manifest.json',M)
v=dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（2009县市长历史参考）',available=True,status='historical_reference',electionScope={'2009-12-05':{'mayor':['regional']}},countyFiles=paths,sha256=hashlib.sha256(''.join(hashes[c] for c in sorted(hashes)).encode()).hexdigest(),sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hashes,source='https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012',sourceHashes=sourcehashes,excluded=[],offmapParts=[],attribution='内政部 SEGIS 2011-01、村里界空间图层历次变更说明；Kaz9487/tw-election-atlas 简化转制；桃园另据内政部2014改制前后区里名称代码对照表；历史参考非当届法定界',license='https://data.gov.tw/license',exactElectionDayBoundary=False)
G['versions'].append(v);(root/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
write(src/'scope-index.json',scopes);write(src/'summary.json',summ);write(src/'registry-pins.json',dict(combinedHash=v['sha256'],scopes=pins))
print({k:sum(x[k] for x in summ.values()) for k in ['units','votes','statistics','formalChecks','maps','held']})
