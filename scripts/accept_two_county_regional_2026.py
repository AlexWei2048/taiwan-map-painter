#!/usr/bin/env python3
"""Replay fixed 2026 regional council research against archived CEC HTML, dated
ordinary-elector scope and current formal contest records. No geometry-based
vote allocation; current map IDs are reference only."""
from collections import Counter, defaultdict
from pathlib import Path
import hashlib, json, re, traceback, csv, io
from lxml import html
from verify_four_county_mayor_village_intake import read, archive_members, original, scope_json, scope_ods, require, check_profile, FIELDS

ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'sources/history-expansion/research'
OUT=ROOT/'assets/village-elections'
SPECS=[[799,"21cfcc484fd6b060365515627b8158376d9c42b7",797,"67000","臺南市","2026-tainan-regional-council-village-returns","2026-tainan-mayor-village-returns",650,1563],[781,"a768e05c9cdd4d54a7bc40108e5e1fc3987d32c1",779,"10007","彰化縣","2026-changhua-regional-council-village-returns","2026-changhua-county-magistrate-village-returns",591,1087]]
def save(p,x):
 p.parent.mkdir(parents=True,exist_ok=True)
 p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
def manifest(folder):
 return read(next(p for p in (folder/'source-manifest.json.gz',folder/'source-manifest.json') if p.exists()))
def norm(s): return re.sub(r'\s+','',s)
def count(rows,key):
 a=Counter()
 for x in rows:a.update(x[key])
 return dict(a)
def num(s):return int(s.replace(',',''))
def replay(s,parent):
 pr,sha,scopepr,co,official,folder,mayor,units_n,stations_n=s
 f=SRC/folder; m=read(f/('official-page-index.json.gz' if co=='67000' else 'page-index.json.gz')); a=archive_members(f)
 prior=SRC/mayor
 source_meta=read(f/('sources.json' if co=='67000' else 'sources-ch.json'))
 csv_raw,csv_proof=original(a,source_meta,'tv.csv')
 tv=list(csv.DictReader(io.StringIO(csv_raw.decode('utf-8-sig'))))
 scope_name='previous verified general elector scope'
 source_rows=read(f/'station-statistics.json.gz'); village_rows=read(f/'village-returns.json.gz')
 mayor_shard=read(OUT/'2026-mayor-regional'/f'{co}.json')
 county=mayor_shard['county']
 refs={(x['townOfficial'],x['nameOfficial']):x for x in mayor_shard['units'] if x['unitType']=='village'}
 require(len(refs)==units_n,'reference roster size',co)
 scope={}
 for u in refs.values():
  for sid in u['stationIds']:
   require(sid not in scope,'duplicate previous scope station',sid)
   scope[sid]=u
 if co=='10007':
  ods=scope_ods(archive_members(prior),manifest(prior))
  require(set(ods)==set(scope),'ODS scope set')
  for sid,u in scope.items():require(ods[sid][:2]==(u['townOfficial'],u['nameOfficial']),'ODS scope',sid)
 else:
  prior_path=prior/'station-statistics.json.gz'
  require(hashlib.sha256(prior_path.read_bytes()).hexdigest()==source_meta['raw/scope.json.gz']['sha256'],'scope source fingerprint')
  prev=read(prior_path)
  require(len(prev)==len(scope) and {x['station'] for x in prev}==set(scope),'scope station set')
  for x in prev:
   u=scope[x['station']]
   require((u['townOfficial'],u['nameOfficial'],u['referenceMapId'])==(x['town'],x['village'],x['referenceMapId']),'verified scope',x['station'])
 contests={x['contest_id']:x for x in parent['contests'] if x['election_id']=='2026-council' and x['county_name']==county and x['electorate']=='regional'}
 roster={cid:{str(x['ballot_number']):x for x in parent['candidacies'] if x['contest_id']==cid} for cid in contests}
 cache={}
 def table(kind,cid,t='000',sid='0000'):
  d=cid.split(':')[-1]
  stem=f'{co}{d}{t}000{sid}.html'; name=f'{kind}_{stem}'
  if name not in cache:
   raw,proof=original(a,m,name)
   require(proof['url']=='https://vote.cec.gov.tw/2026-local/zh-TW/'+kind+'/'+stem,'source URL',name)
   h=html.fromstring(raw.decode('utf-8-sig')); title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
   require(official in title and ('直轄市議員選舉' if co=='67000' else '縣議員選舉') in title and f'第{int(d)}選舉區' in title and ('候選人得票數' if kind=='T1' else '選舉概況') in title,'title',name,title)
   cache[name]=[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
  return cache[name]
 def votes(cid,rows,official_total=False):
  by=roster[cid]; out={}
  require(len(rows)==len(by),'roster length',cid)
  for row in rows:
   require(len(row)==7 and row[1] in by,'original ballot number',cid,row)
   c=by[row[1]]; ident=c['candidacy_id']
   require(ident not in out and (norm(c['candidate_name_official']).translate(str.maketrans('温台姬','溫臺姫'))==norm(row[2]).translate(str.maketrans('温台姬','溫臺姫')) or (cid=='council:67000:07' and row[1]=='9' and c['candidacy_id']=='council:67000:07:005' and c['candidate_name_official']=='黃肇輝' and row[2]=='黄肇輝')) and c['gender']==row[3],'candidate identity',cid,row[1],row[2])
   out[ident]=num(row[4])
   if official_total:require(out[ident]==c['votes'] and bool(row[0])==c['elected_official'],'district result',ident)
  return out
 require(len(scope)==len(source_rows)==stations_n,'station count',co)
 groups=defaultdict(list); seen=set()
 for i,x in enumerate(source_rows,1):
  sid=x['station']; cid=x['contestId']; t=x['townCecId']
  require(sid in scope and sid not in seen and cid in contests and x['countyCode']==co and x['electionDate']=='2026-11-28' and x['electorate']=='regional','station identity',co,sid)
  seen.add(sid)
  u=scope[sid]
  require((u['townOfficial'],u['nameOfficial'],u['referenceMapId'],u['cecTownId'],u['cecVillageId'])==(x['town'],x['village'],x['referenceMapId'],t,x['villageCecId']),'scope mismatch',sid)
  require('candidateVotes' not in x,'unexpected station vote grain',sid)
  sr=[r for r in table('ST',cid,t) if r[0]==sid];require(len(sr)==1,'unique station statistics',cid,sid)
  st=dict(zip(FIELDS,map(num,sr[0][1:5])))
  require(st==x['statistics'],'raw vs transcription mismatch',cid,sid)
  require(st['registered_voters']>=st['ballots_cast']==st['valid_votes']+st['invalid_votes'] and all(n>=0 for n in st.values()),'station statistics',sid)
  x['source']=x.get('source',dict(statisticsPage=x.get('statisticsPage'),statisticsRow=sid))
  x['neighborRaw']=x.get('neighborRaw',x.get('scopeGeneralNeighborsRaw'))
  groups[(cid,x['town'],x['village'])].append((i,x))
 require(seen==set(scope) and len(groups)==len(village_rows)==units_n,'complete scope',co)
 rows=[]; votes_n=0; used_csv=set()
 for v in village_rows:
  key=(v['contestId'],v['town'],v['village']); grp=groups.pop(key)
  st=count([x for _,x in grp],'statistics')
  cid=v['contestId']; by=roster[cid]; source=v.get('candidateSource',v.get('source'))
  pointers=source.get('rows',source.get('candidateRows'))
  require(set(pointers)=={x['candidacy_id'] for x in by.values()},'CSV candidate coverage',key)
  vv={}
  official_rows={row[1]:row for row in table('T1',cid)}
  for no,c in by.items():
   ident=c['candidacy_id']; line=pointers[ident]; raw=tv[line-2]; orig=official_rows[no]
   require(line not in used_csv,'duplicate CSV line',line);used_csv.add(line)
   require(raw['屆期']=='2026' and raw['縣市']==official and int(re.search(r'第(\d+)選舉區',raw['選區'])[1])==int(cid.split(':')[-1]) and raw['號次']==no,'CSV identity',line)
   clean=lambda x:x.translate(str.maketrans('臺温姬','台溫姫'))
   require(clean(raw['鄉鎮市區'])==clean(v['town']) and clean(raw['村里'])==clean(v['village']),'CSV village',line)
   require((clean(norm(raw['候選人']))==clean(norm(orig[2])) or (cid=='council:67000:07' and no=='9' and ident=='council:67000:07:005' and {raw['候選人'],orig[2]}=={'黃肇輝','黄肇輝'})) and clean(raw['政黨'])==clean(orig[6]),'CSV candidate identity',line)
   vv[ident]=num(raw['得票數'])
  ids=[x['station'] for _,x in grp]; require(st==v['statistics'] and vv==v['candidateVotes'] and ids==v['stationNumbers'],'village subtotal',key)
  check_profile(st,vv); ref=refs[(v['town'],v['village'])]
  require(ref.get('referenceMapId')==v['referenceMapId'],'reference mapping disagreement',key)
  cid=v['contestId']; votes_n+=len(vv)
  rows.append(dict(id='2026-11-28:'+cid+':'+v['town']+':'+v['village'],county=county,countyOfficial=official,countyCode=co,town=ref['town'],townOfficial=v['town'],townCode=ref['townCode'],townCodeStatus=ref['townCodeStatus'],name=ref['name'],nameOfficial=v['village'],sourceCode=None,sourceCodeStatus='not_in_source_pending',cecTownId=v['townCecId'],cecVillageId=v['villageCecId'],referenceMapId=v['referenceMapId'],districtCode=cid.split(':')[-1],contestId=cid,unitType='village',statistics=st,votes=list(vv.items()),stationIds=ids,sourceRows=[i for i,_ in grp],stationEvidence=[dict(id=x['station'],sourcePR=pr,archiveRecordRow=i,archiveFile=str((f/'station-statistics.json.gz').relative_to(ROOT)),source=x['source'],scopeResearchPR=scopepr,scopeFile=scope_name,neighborhoodsOfficial=x['neighborRaw']) for i,x in grp],candidateCsvRows=pointers,sourceGrain='explicit_station_village_mapping',sourceId=str(pr),verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 require(not groups and len(used_csv)==len(tv),'unused original village groups or CSV rows',len(used_csv),len(tv))
 checks=0
 for cid,c in contests.items():
  local=[x for x in rows if x['contestId']==cid]
  require(local,'missing contest',cid)
  totals=count(local,'statistics'); v=count([{'votes':dict(x['votes'])} for x in local],'votes')
  require(totals=={k:c[k] for k in FIELDS} and v==votes(cid,table('T1',cid),True),'contest parent reconciliation',cid);checks+=len(FIELDS)+len(v)
  towns={x['town'] for x in local}
  split=[x for x in parent['rows'] if x['level']=='town' and x['candidateId'] in v]
  require({x['town'] for x in split}==towns,'parent town set',cid)
  for town in towns:
   u=[x for x in local if x['town']==town]; t=u[0]['cecTownId']
   tv=count([{'votes':dict(x['votes'])} for x in u],'votes'); ts=count(u,'statistics')
   prr=[x for x in split if x['town']==town]
   require(len(prr)==len(tv) and tv=={x['candidateId']:x['votes'] for x in prr} and tv==votes(cid,table('T1',cid,t)),'town parent candidate reconciliation',cid,town)
   raw=table('ST',cid,t)[0]; require(raw[0]=='總計' and ts==dict(zip(FIELDS,map(num,raw[1:5]))),'town original statistics',cid,town)
   checks+=len(tv)
 candidates=[dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=cid,number=x['ballot_number'],name=x['candidate_name'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for cid,rr in roster.items() for x in rr.values()]
 prov=[dict(id=str(pr),url=f'https://github.com/AlexWei2048/taiwan-map-painter/tree/{sha}/sources/history-expansion/research/{folder}',file=str((f/'station-statistics.json.gz').relative_to(ROOT)),locator='逐所四项统计；不含逐所候选人票，村里票由原始TaiwanVotes CSV逐格核对',delivery='official_original_transcription',access='record'),dict(id=str(scopepr),url='https://info.cec.gov.tw/vote2026/static/json/tbox/'+co+'/01'+co+'.json',file=str(prior.relative_to(ROOT)),locator=scope_name,delivery='official_original',access='record')]
 shard=dict(schemaVersion=1,year=2026,nature='regular',electionDate='2026-11-28',office='council',ballot='regional',countyCode=co,county=county,candidates=candidates,units=rows,provenance=prov,verification=dict(cec=dict(status='record',researchPRs=[pr,scopepr]),taiwanvotes=dict(status='record',matchingCells=votes_n,independence='CEC distribution not independent tally'),nccu=dict(status='unchecked'),decision='逐格复放TaiwanVotes村里票、CEC逐所统计及上级候选票；明确辖里证据。未获得逐所候选人票，不分摊；当前地图仅参考。'),acceptance=dict(researchPR=pr,parentChecks=checks,reviewer='主 Chat',date='2026-12-13'))
 return shard,dict(pr=pr,sourceCommit=sha,scopePR=scopepr,county=county,code=co,units=units_n,candidateVoteCells=votes_n,statisticsFields=4*units_n,explicitStationMappings=stations_n,parentChecks=checks,originalTables=len(cache),stationCandidateVoteCells=0,exactBoundaryIncrement=0)
def main():
 parent=read(ROOT/'assets/history-2026.json'); mp=OUT/'manifest.json'; m=read(mp)
 d=next(x for x in m['datasets'] if x['id']=='2026-council-regional')
 ledger_path=ROOT/'sources/villages/research-ledger.json'; ledger=read(ledger_path)
 report_path=ROOT/'reports/research-handoffs/20261213-two-county-regional-replay.json'
 result=read(report_path)['results'] if report_path.exists() else []
 blocked=[]
 for spec in SPECS:
  if any(x['code']==spec[3] for x in d['counties']):
   require(any(x['pr']==spec[0] for x in result),'existing data not from this replay',spec[0]);continue
  try: shard,r=replay(spec,parent)
  except Exception as e:
   traceback.print_exc();blocked.append(dict(pr=spec[0],reason=str(e)));continue
  code=r['code']; p=OUT/d['id']/(code+'.json')
  require(not p.exists(),'refuse overwrite',p)
  save(p,shard);d['counties'].append(dict(code=code,name=r['county'],file=str(p.relative_to(ROOT)),units=r['units'],villages=r['units'],combined=0,unresolved=0,towns=len({u['town'] for u in shard['units']}),sourceDeclaredVillageCount=r['units'],expectedVillageCount=None))
  for k,v in [('unitCount',r['units']),('candidateVoteCells',r['candidateVoteCells']),('parentChecks',r['parentChecks'])]:d[k]+=v
  d['sourceFiles'].extend(shard['provenance'])
  ledger['tasks'].append(dict(id='village-scope:council:2026:'+r['county']+':regional',branch='chat/20261213-two-county-regional-replay',owner='主 Chat',claimedAt='2026-12-13',state='original_replay_passed_pending_audit_and_release_ci',scope='2026区域议员村里票',researchPR=r['pr'],sourceCommit=r['sourceCommit'],scopePR=r['scopePR'],sourceUnits=r['units'],candidateVoteCells=r['candidateVoteCells'],statisticsFields=r['statisticsFields'],explicitStationMappings=r['explicitStationMappings'],parentChecks=r['parentChecks'],exactBoundaryIncrement=0,remaining=['统一发布验收','独立三源','当届准确边界','跨年可比性','官方村里代码']))
  result.append(r)
 d['coverage']['includedCounties']=len(d['counties'])
 save(mp,m);save(ledger_path,ledger)
 save(ROOT/'reports/research-handoffs/20261213-two-county-regional-replay.json',dict(results=result,blocked=blocked))
 print(json.dumps(dict(results=result,blocked=blocked),ensure_ascii=False))
 require(result,'no accepted county')
if __name__=='__main__':main()
