#!/usr/bin/env python3
"""Replay fixed 2026 township executive research against archived CEC HTML, dated
ordinary-elector scope and current formal contest records. No geometry-based
vote allocation; current map IDs are reference only."""
from collections import Counter, defaultdict
from pathlib import Path
import hashlib, json, re, traceback
from lxml import html
from verify_four_county_mayor_village_intake import read, archive_members, original, scope_json, scope_ods, require, check_profile, FIELDS

ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'sources/history-expansion/research'
OUT=ROOT/'assets/village-elections'
SPECS=[[774,"1d8e8b2105b7b5d70cfb2d23adcce3314e7b4980",773,"10004","新竹縣","2026-hsinchu-county-township-village-returns","2026-hsinchu-county-magistrate-village-returns",193,492],[770,"962367df3d29f6729176e533f4faf2aecb974325",769,"10010","嘉義縣","2026-chiayi-county-township-village-returns","2026-chiayi-county-magistrate-village-returns",358,540],[766,"cb55dc23f610d7a24d9dc5b4e4cd1ede4ddfdbc9",765,"10008","南投縣","2026-nantou-township-village-returns","2026-nantou-magistrate-village-returns",263,496],[780,"4d6913777ea5d84e364403b74bdc7f19024ce192",779,"10007","彰化縣","2026-changhua-township-executive-village-returns","2026-changhua-county-magistrate-village-returns",591,1087]]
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
 f=SRC/folder; m=manifest(f); a=archive_members(f)
 prior=SRC/mayor
 if co=='10007':
  scope=scope_ods(archive_members(prior),manifest(prior)); scope_name='notice.ods'
 else:
  scope,scope_name=scope_json(archive_members(prior),manifest(prior),co)
 source_rows=read(f/('precinct-returns.json.gz' if co=='10007' else 'station-returns.json.gz')); village_rows=read(f/'village-returns.json.gz')
 mayor_shard=read(OUT/'2026-mayor-regional'/f'{co}.json')
 county=mayor_shard['county']
 refs={(x['townOfficial'],x['nameOfficial']):x for x in mayor_shard['units'] if x['unitType']=='village'}
 require(len(refs)==units_n,'reference roster size',co)
 contests={x['contest_id']:x for x in parent['contests'] if x['election_id']=='2026-township' and x['county_name']==county and x['electorate']=='regional'}
 roster={cid:{str(x['ballot_number']):x for x in parent['candidacies'] if x['contest_id']==cid} for cid in contests}
 cache={}
 def table(kind,cid,t='000',sid='0000'):
  stem=f'{co}00{t}000{sid}.html'; name=f'{kind}_{stem}'
  if name not in cache:
   raw,proof=original(a,m,name)
   require(proof['url']=='https://vote.cec.gov.tw/2026-local/zh-TW/'+kind+'/'+stem,'source URL',name)
   h=html.fromstring(raw.decode('utf-8-sig')); title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
   require(official in title and '鄉鎮市長選舉' in title and ('候選人得票數' if kind=='TD' else '選舉概況') in title,'title',name,title)
   cache[name]=[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
  return cache[name]
 def votes(cid,rows,official_total=False):
  by=roster[cid]; out={}
  require(len(rows)==len(by),'roster length',cid)
  for row in rows:
   require(len(row)==7 and row[1] in by,'original ballot number',cid,row)
   c=by[row[1]]; ident=c['candidacy_id']
   require(ident not in out and norm(c['candidate_name_official']).translate(str.maketrans('黄凃豊','黃涂豐'))==norm(row[2]).translate(str.maketrans('黄凃豊','黃涂豐')) and c['gender']==row[3],'candidate identity',cid,row[1],row[2])
   out[ident]=num(row[4])
   if official_total:require(out[ident]==c['votes'] and bool(row[0])==c['elected_official'],'district result',ident)
  return out
 require(len(scope)==len(source_rows)==stations_n,'station count',co)
 groups=defaultdict(list); seen=set()
 for i,x in enumerate(source_rows,1):
  sid=x['station']; cid=x['contestId']; t=x['townCecId']
  require(sid in scope and sid not in seen and cid in contests and x['countyCode']==co and x['electionDate']=='2026-11-28' and x['electorate']=='regional','station identity',co,sid)
  seen.add(sid)
  if co=='10007':
   x['village']=x['rawVillage']; x['neighborRaw']=x['rawNeighbors']; x['source']=x['sources']
   require(scope[sid]==(x['town'],x['village'],x['neighborRaw'],x['source']['scopeSheet'],x['source']['scopeRow']),'ODS scope mismatch',sid)
  else:
   require(scope[sid][0][:3]==(t,x['villageCecId'],x['village']),'scope mismatch',sid)
   require([r[3] for r in scope[sid]]==x['neighborRaw'],'neighbor scope mismatch',sid)
  v=votes(cid,table('TD',cid,t,sid)); sr=[r for r in table('SD',cid,t) if r[0]==sid]
  require(len(sr)==1,'unique station statistics',cid,sid)
  st=dict(zip(FIELDS,map(num,sr[0][1:5])))
  require(v==x['candidateVotes'] and st==x['statistics'],'raw vs transcription mismatch',cid,sid)
  check_profile(st,v)
  groups[(cid,x['town'],x['village'])].append((i,x))
 require(seen==set(scope) and len(groups)==len(village_rows)==units_n,'complete scope',co)
 rows=[]; votes_n=0
 for v in village_rows:
  key=(v['contestId'],v['town'],v['village']); grp=groups.pop(key)
  st=count([x for _,x in grp],'statistics'); vv=count([x for _,x in grp],'candidateVotes')
  ids=[x['station'] for _,x in grp]; require(st==v['statistics'] and vv==v['candidateVotes'] and ids==v['stationNumbers'],'village subtotal',key)
  check_profile(st,vv); ref=refs[(v['town'],v['village'])]
  require(ref.get('referenceMapId')==v['referenceMapId'],'reference mapping disagreement',key)
  cid=v['contestId']; votes_n+=len(vv)
  rows.append(dict(id='2026-11-28:'+cid+':'+v['town']+':'+v['village'],county=county,countyOfficial=official,countyCode=co,town=ref['town'],townOfficial=v['town'],townCode=cid.split(':')[-1],townCodeStatus='same_election_township_contest_key',name=ref['name'],nameOfficial=v['village'],sourceCode=None,sourceCodeStatus='not_in_source_pending',cecTownId=v['townCecId'],cecVillageId=v['villageCecId'],referenceMapId=v['referenceMapId'],districtCode='00',contestId=cid,unitType='village',statistics=st,votes=list(vv.items()),stationIds=ids,sourceRows=[i for i,_ in grp],stationEvidence=[dict(id=x['station'],sourcePR=pr,archiveRecordRow=i,archiveFile=str((f/('precinct-returns.json.gz' if co=='10007' else 'station-returns.json.gz')).relative_to(ROOT)),source=x['source'],scopeResearchPR=scopepr,scopeFile=scope_name,neighborhoodsOfficial=x['neighborRaw']) for i,x in grp],sourceGrain='explicit_station_village_mapping',sourceId=str(pr),verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 require(not groups,'unused original village groups')
 checks=0
 for cid,c in contests.items():
  local=[x for x in rows if x['contestId']==cid]
  require(local,'missing contest',cid)
  totals=count(local,'statistics'); v=count([{'votes':dict(x['votes'])} for x in local],'votes')
  require(totals=={k:c[k] for k in FIELDS} and v==votes(cid,table('TD',cid,local[0]['cecTownId']),True),'contest parent reconciliation',cid);checks+=len(FIELDS)+len(v)
  towns={x['town'] for x in local}; require(len(towns)==1,'township contest scope',cid)
  t=local[0]['cecTownId']; raw=table('SD',cid,t)[0]
  require(raw[0]=='總計' and totals==dict(zip(FIELDS,map(num,raw[1:5]))),'town original statistics',cid)
 candidates=[dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=cid,number=x['ballot_number'],name=x['candidate_name'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for cid,rr in roster.items() for x in rr.values()]
 prov=[dict(id=str(pr),url=f'https://github.com/AlexWei2048/taiwan-map-painter/tree/{sha}/sources/history-expansion/research/{folder}',file=str((f/('precinct-returns.json.gz' if co=='10007' else 'station-returns.json.gz')).relative_to(ROOT)),locator='逐所票及四项统计，原件及指纹同目录',delivery='official_original_transcription',access='record'),dict(id=str(scopepr),url=('https://web.cec.gov.tw/api/file/91dd5ae1-e7c1-4d12-9745-8e8682b110fe.ods' if co=='10007' else 'https://info.cec.gov.tw/vote2026/static/json/tbox/'+co+'/01'+co+'.json'),file=str(prior.relative_to(ROOT)),locator=scope_name,delivery='official_original',access='record')]
 shard=dict(schemaVersion=1,year=2026,nature='regular',electionDate='2026-11-28',office='township',ballot='regional',countyCode=co,county=county,candidates=candidates,units=rows,provenance=prov,verification=dict(cec=dict(status='record',researchPRs=[pr,scopepr]),taiwanvotes=dict(status='unchecked'),nccu=dict(status='unchecked'),decision='独立复放原始逐所票与四项、明确一般选举人辖里及上级；当前地图仅参考。'),acceptance=dict(researchPR=pr,parentChecks=checks,reviewer='主 Chat',date='2026-12-13'))
 return shard,dict(pr=pr,sourceCommit=sha,scopePR=scopepr,county=county,code=co,units=units_n,candidateVoteCells=votes_n,statisticsFields=4*units_n,explicitStationMappings=stations_n,parentChecks=checks,originalTables=len(cache),exactBoundaryIncrement=0)
def main():
 parent=read(ROOT/'assets/history-2026.json'); mp=OUT/'manifest.json'; m=read(mp)
 d=next(x for x in m['datasets'] if x['id']=='2026-township-regional')
 ledger_path=ROOT/'sources/villages/research-ledger.json'; ledger=read(ledger_path)
 result=[]; blocked=[]
 for spec in SPECS:
  if any(x['code']==spec[3] for x in d['counties']):
   blocked.append(dict(pr=spec[0],reason='already present: no overwrite'));continue
  try: shard,r=replay(spec,parent)
  except Exception as e:
   traceback.print_exc();blocked.append(dict(pr=spec[0],reason=str(e)));continue
  code=r['code']; p=OUT/d['id']/(code+'.json')
  require(not p.exists(),'refuse overwrite',p)
  save(p,shard);d['counties'].append(dict(code=code,name=r['county'],file=str(p.relative_to(ROOT)),units=r['units'],villages=r['units'],combined=0,unresolved=0,towns=len({u['town'] for u in shard['units']}),sourceDeclaredVillageCount=r['units'],expectedVillageCount=None))
  for k,v in [('unitCount',r['units']),('candidateVoteCells',r['candidateVoteCells']),('parentChecks',r['parentChecks'])]:d[k]+=v
  d['sourceFiles'].extend(shard['provenance'])
  ledger['tasks'].append(dict(id='village-scope:township:2026:'+r['county']+':regional',branch='chat/20261213-four-county-township-replay',owner='主 Chat',claimedAt='2026-12-13',state='original_replay_passed_pending_audit_and_release_ci',scope='2026乡镇市长村里票',researchPR=r['pr'],sourceCommit=r['sourceCommit'],scopePR=r['scopePR'],sourceUnits=r['units'],candidateVoteCells=r['candidateVoteCells'],statisticsFields=r['statisticsFields'],explicitStationMappings=r['explicitStationMappings'],parentChecks=r['parentChecks'],exactBoundaryIncrement=0,remaining=['统一发布验收','独立三源','当届准确边界','跨年可比性','官方村里代码']))
  result.append(r)
 d['coverage']['includedCounties']=len(d['counties'])
 save(mp,m);save(ledger_path,ledger)
 save(ROOT/'reports/research-handoffs/20261213-four-county-township-replay.json',dict(results=result,blocked=blocked))
 print(json.dumps(dict(results=result,blocked=blocked),ensure_ascii=False))
 require(result,'no accepted county')
if __name__=='__main__':main()
