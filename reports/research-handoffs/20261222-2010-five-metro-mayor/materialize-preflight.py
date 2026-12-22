from pathlib import Path
from opencc import OpenCC
from collections import defaultdict
import json,hashlib
cc=OpenCC('t2s');src=Path(__file__).parent;root=Path('/tmp/isl1271/main');out=src/'materialized';out.mkdir(exist_ok=True)
p=json.load(open(src/'preflight.json'));geo=json.load(open(src/'geometry-proof.json'));nccu=json.load(open(src/'nccu-check.json'));crosswalk=json.load(open(src/'merger-crosswalk-index.json'));sources=json.load(open(src/'sources.json'));archive=json.load(open(src/'archive-index.json'));H=json.load(open(root/'assets/history-local-2010.json'))
rosters=defaultdict(dict)
for r in H['candidacies']:rosters[r['contest_id']][r['ballot_number']]=r
version='atlas-segis-201101-five-metro-mayor-corroborated';summary={}
for c,q in p.items():
 city=q['city'];contest=next(x for x in H['contests'] if x['election_id']=='2010-mayor' and x['county_name']==city);i=contest['contest_id'];cand=rosters[i]
 cs=[dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=n,name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']) for n,x in sorted(cand.items(),key=lambda t:int(t[0]))]
 refs=json.load(open(src/(c+'-render-reference.json')));ref={x['originalReportingKey']:x for x in refs};rows=[];maps={};proof={};towns=set()
 for k,u in q['rows'].items():
  old,tc,vc=k.split(':');uid=':'.join([old[:2],old[2:],'00',tc,vc]);town=u['town'];townCode=u['risTownCode'];official=u['nameOfficial'];towns.add(town)
  if c=='64000' and townCode=='64000000' and u['townOfficial']=='那瑪夏區':
   # Explicit 2010 government crosswalk before/after the municipality reform.
   townCode='64000380'
  row=dict(id=uid,county=city,countyOfficial=contest['county_name_official'],countyCode=c,town=town,townOfficial=u['townOfficial'],townCode=townCode,name=cc.convert(official),nameOfficial=official,sourceCode=None,originalReportingCode=vc,originalReportingTownCode=u['originalTownCode'],originalReportingKey=k,districtCode='00',contestId=i,unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[cand[n]['candidacy_id'],v] for n,v in sorted(u['votes'].items(),key=lambda t:int(t[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  assert set(u['votes'])==set(cand)
  if k in ref:
   v=ref[k];assert v['townId']==townCode and v['nameOfficial']==official
   v.update(county=city,name=cc.convert(official),town=town,scope=town+cc.convert(official));maps[uid]=v['id']
  else:assert k in geo[c]['held']
  proof[uid]=[official,townCode,'village',None,town,k,maps.get(uid)]
  rows.append(row)
 assert len(maps)==geo[c]['rendered'] and len(rows)==q['units']
 prov=[dict(url=url,sha256=sha,access='record',delivery='official_public_direct_village_'+typ) for old,typ,url,sha,n in sources if old==q['oldCode'] and typ in ('tickets','profiles') and n]
 prov.append(dict(url=archive[0][1],sha256=archive[0][3],access='record',delivery='official_electronic_source_mirror_hash_pinned',sameSourceFamilyAsCEC=True,members=[dict(file=x[0],url=x[1],blob=x[2],sha256=x[3],bytes=x[4]) for x in archive]))
 prov.append(dict(url=nccu[c]['url'],access='record',delivery='NCCU_county_party_votes_corroboration',note='县市级索引对照，不冒称村里逐票独立来源'))
 if c in crosswalk:prov.append(dict(url=crosswalk[c]['url'],sha256=crosswalk[c]['sha256'],access='record',delivery='RIS_2010_municipality_reform_village_crosswalk'))
 data=dict(schemaVersion=1,year=2010,nature='regular',electionDate='2010-11-27',office='mayor',ballot='regional',countyCode=c,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=version,date='2011-01-01',unitCodes=maps),candidates=cs,units=rows,provenance=prov,verification=dict(cec={'status':'record','directArchiveVoteCellsExact':q['votes'],'directArchiveStatisticsRowsExact':q['units']},nccu={'status':'county_party_total_corroborated_not_checked_at_village'},taiwanvotes={'status':'not_available','note':'2010原票表未见于公开下载目录；两种明确类别下载均404。'},formalChecks=q['formalChecks'],decision='2010中选会直接村里原票表与固定电子原表逐项完全一致，正式县市乡镇得票与统计逐项闭合；村里原报告代码不是户政村里代码，保留原键；2011-01参考图并按2010改制对照证据确认对应，不声称当届法定边界。'))
 write=lambda name,obj:(out/name).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
 write(c+'-votes.json',data);write(c+'-scope.json',proof);write(c+'-map.json',refs)
 summary[c]=dict(city=city,units=len(rows),votes=q['votes'],statistics=q['statistics'],towns=len(towns),maps=len(maps),held=len(rows)-len(maps),parentChecks=q['formalChecks'])
 print(c,summary[c])
(out/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
