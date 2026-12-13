"""Replay three 2026 mayor research packages, then build formal shards.
Run on the isolated intake branch, with pinned original research commits.
"""
import json, gzip, hashlib, subprocess, tempfile, tarfile, shutil
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
BATCHES=[
 (784,'63000','台北市','臺北市','taipei','aca94ac0de0b189b80db31946686efbf8bd6ba13',456,1790,2736),
 (792,'66000','台中市','臺中市','taichung','56e1cf9359392aa193887f9d0a3585b37dd555ca',625,1980,1875),
 (797,'67000','台南市','臺南市','tainan','096c02d4249dfed0f24970592e467ae69fef0b3b',650,1563,2600)]
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
def read(p):
 return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def write(p,v):
 p.parent.mkdir(parents=True,exist_ok=True)
 p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def git(*args):
 return subprocess.check_output(['git',*args],cwd=ROOT)
def total(rows,key):
 c=Counter()
 for row in rows:c.update(row[key])
 return dict(c)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def replay(folder,ref):
 with tempfile.TemporaryDirectory() as d:
  work=Path(d)
  archive_members={}
  for a in sorted(folder.glob('*.tar.gz')):
   with tarfile.open(a) as tar:
    for m in tar.getmembers():
     if m.isfile():archive_members[m.name.removeprefix('./')]=a.name
    tar.extractall(work,filter='data')
  for name in ('verify.py','bulletin.py','sources.json'):
   shutil.copyfile(folder/name,work/name)
  sources=read(folder/'sources.json')
  supplemental=[]
  for name,src in sources.items():
   p=work/name
   if not p.exists():
    p.parent.mkdir(parents=True,exist_ok=True)
    if name in ('history-2026.json','map-villages-current-1.json','map-villages-current-2.json'):
     commit=src['url'].split('/')[-3]
     assert len(commit)==40
     p.write_bytes(git('show',commit+':assets/'+name))
    else:
     # The research handoff explicitly specifies additional immutable-by-hash inputs.
     matches=[q for q in work.rglob(Path(name).name) if q.is_file() and q!=p and sha(q)==src['sha256']]
     if matches:
      shutil.copyfile(matches[0],p)
     else:
      from urllib.request import urlopen,Request
      from urllib.parse import urlparse
      url=src['url']
      assert urlparse(url).scheme=='https' and urlparse(url).hostname in ('web.cec.gov.tw','info.cec.gov.tw','vote.cec.gov.tw','taiwanvotes.tw','www.taiwanvotes.tw'),url
      with urlopen(Request(url,headers={'User-Agent':'IslandPalette source replay/1.0'}),timeout=90) as response:
       p.write_bytes(response.read())
     supplemental.append(name)
   assert sha(p)==src['sha256'],('source fingerprint mismatch',name)
  if supplemental:
   archive='intake-verified-originals.tar.gz'
   with tarfile.open(folder/archive,'w:gz') as tar:
    for name in sorted(supplemental):
     tar.add(work/name,arcname=name)
     archive_members[name]=archive
  subprocess.run(['python',str(work/'verify.py')],cwd=work,check=True)
  outputs=list((work/'out').iterdir())
  assert len(outputs) in (6,7)
  for p in outputs:
   assert read(p)==read(folder/p.name),p.name
  assert {'village-returns.json.gz','station-statistics.json.gz','reconciliation.json.gz','metrics.json'} <= {p.name for p in outputs}
  return sources,archive_members
def run():
 parent=read(ROOT/'assets/history-2026.json')
 maps={r['id']:r for i in (1,2) for r in read(ROOT/f'assets/map-villages-current-{i}.json')}
 manifest_path=ROOT/'assets/village-elections/manifest.json'
 manifest=read(manifest_path)
 dataset=next(d for d in manifest['datasets'] if d['id']=='2026-mayor-regional')
 ledger_path=ROOT/'sources/villages/research-ledger.json'
 ledger=read(ledger_path)
 report=[]
 for pr,co,county,official,city,ref,units_n,stations_n,cells in BATCHES:
  name=f'2026-{city}-mayor-village-returns'
  rel=f'sources/history-expansion/research/{name}'
  folder=ROOT/rel
  handoff=f'reports/research-handoffs/{name}.md'
  assert not any(c['code']==co for c in dataset['counties']),('already present',co)
  # Retrieve only the reviewed research package from its exact commit.
  git('fetch','--no-tags','origin',ref)
  git('checkout',ref,'--',rel,handoff)
  sources,archive_members=replay(folder,ref)
  villages=read(folder/'village-returns.json.gz')
  stations=read(folder/'station-statistics.json.gz')
  by_station={s['station']:s for s in stations}
  assert len(villages)==units_n and len(stations)==len(by_station)==stations_n
  contest_id='mayor:'+co
  roster=[r for r in parent['candidacies'] if r['contest_id']==contest_id]
  candidates=[dict(id=r['candidacy_id'],candidacyRef=r['candidacy_id'],contestId=contest_id,number=str(r['ballot_number']),name=r['candidate_name'],party=r['party_name'],officialElected=r['elected_official'],gender=r['gender'],incumbent=r['incumbent_at_election']) for r in roster]
  ids={r['id'] for r in candidates}
  county_contest=next(r for r in parent['contests'] if r['contest_id']==contest_id)
  assert len(ids)==len(candidates) and len(candidates)*units_n==cells
  used=set();units=[]
  for v in villages:
   assert v['contestId']==contest_id and v['countyCode']==co and set(v['candidateVotes'])==ids
   assert v['referenceMapId']==co+v['townCecId']+v['villageCecId']
   m=maps[v['referenceMapId']]
   assert m['county']==county
   ss=[]
   for sid in v['stationNumbers']:
    assert sid not in used
    used.add(sid)
    s=by_station[sid]
    assert (s['townCecId'],s['villageCecId'],s['village'],s['town'])==(v['townCecId'],v['villageCecId'],v['village'],v['town'])
    assert s['scopeNoticePage']>0 and s['scopeNoticeFile'] in sources
    ss.append(s)
   stats=v['statistics']
   assert ss and total(ss,'statistics')==stats
   assert all(type(stats[k]) is int and stats[k]>=0 for k in FIELDS)
   assert stats['registered_voters']>=stats['ballots_cast']==stats['valid_votes']+stats['invalid_votes']
   assert sum(v['candidateVotes'].values())==stats['valid_votes']
   if all('candidateVotes' in s for s in ss):
    assert total(ss,'candidateVotes')==v['candidateVotes']
   evidence=[dict(id=s['station'],sourcePR=pr,pages=[s['scopeNoticePage']],sourceFile=s['scopeNoticeFile'],scopeNoticeRow=s.get('scopeNoticeRow'),neighborhoodsOfficial=s['scopeGeneralNeighborsRaw'],onlineNeighbors=s['officialOnlineNeighbors'],statisticsPage=s['statisticsPage'],statisticsRow=s['statisticsRow']) for s in ss]
   units.append(dict(id=f"2026-11-28:mayor:{co}:{v['town']}:{v['village']}",county=county,countyOfficial=official,countyCode=co,town=m['town'],townOfficial=v['town'],townCode=f"source:2026-mayor:{co}:{v['town']}",townCodeStatus='internal_source_key_not_official_code',name=m['name'],nameOfficial=v['village'],sourceCode=None,sourceCodeStatus='not_in_source_pending',cecTownId=v['townCecId'],cecVillageId=v['villageCecId'],referenceMapId=v['referenceMapId'],districtCode='00',contestId=contest_id,unitType='village',statistics=stats,votes=list(v['candidateVotes'].items()),stationIds=v['stationNumbers'],stationEvidence=evidence,sourceGrain='explicit_station_village_mapping',sourceId=f'{pr}:raw/tv.csv',candidateSource=v['candidateSource'],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
  assert used==set(by_station) and len({u['id'] for u in units})==units_n
  assert total(villages,'statistics')=={k:county_contest[k] for k in FIELDS}
  assert total(villages,'candidateVotes')=={r['candidacy_id']:r['votes'] for r in roster}
  checks=4+len(roster)
  for town in {u['town'] for u in units}:
   group=[u for u in units if u['town']==town]
   p=next(p for p in parent['townProfiles'] if p['office']=='mayor' and p['county']==county and p['town']==town)
   assert total(group,'statistics')=={k:p[k] for k in FIELDS}
   expected={r['candidateId']:r['votes'] for r in parent['rows'] if r['type']=='mayor' and r['county']==county and r['level']=='town' and r['town']==town}
   c=Counter()
   for u in group:c.update(dict(u['votes']))
   assert dict(c)==expected
   checks+=4+len(roster)
  provenance=[]
  for file,s in sources.items():
   if file not in archive_members:continue
   provenance.append(dict(id=f'{pr}:{file}',url=s['url'],sha256=s['sha256'],file=f'{rel}/{archive_members[file]}',archiveMember=file,locator=file,delivery='public_cec_data_distribution' if file=='raw/tv.csv' else 'official_original',access='record'))
  for file in ('station-statistics.json.gz','official-page-index.json.gz','reconciliation.json.gz','scope-amendments.json.gz'):
   provenance.append(dict(id=f'{pr}:{file}',file=f'{rel}/{file}',sha256=sha(folder/file),url=f'https://github.com/AlexWei2048/taiwan-map-painter/pull/{pr}',locator=file,delivery='official_original_transcription',access='record'))
  shard=dict(schemaVersion=1,year=2026,nature='regular',electionDate='2026-11-28',office='mayor',ballot='regional',countyCode=co,county=county,candidates=candidates,units=units,provenance=provenance,verification=dict(cec=dict(status='record',researchPRs=[pr]),taiwanvotes=dict(status='record',independence='same-origin not independently verified'),nccu=dict(status='unchecked'),decision='归档原件回放、逐所四项与当届一般辖里闭合；逐区与主库候选票对账；参考图仅定位，不认定准确边界。台北中山区逐所候选票裁定保留原值。'),acceptance=dict(researchPR=pr,parentChecks=checks,reviewer='主 Chat',date='2026-12-13'))
  target=f'assets/village-elections/2026-mayor-regional/{co}.json'
  write(ROOT/target,shard)
  dataset['counties'].append(dict(code=co,name=county,file=target,units=units_n,villages=units_n,combined=0,towns=len({u['town'] for u in units}),sourceDeclaredVillageCount=units_n,expectedVillageCount=None))
  dataset['unitCount']+=units_n;dataset['candidateVoteCells']+=cells;dataset['parentChecks']+=checks
  dataset['sourceFiles'].append(dict(id=str(pr),file=handoff,url=f'https://github.com/AlexWei2048/taiwan-map-painter/pull/{pr}',delivery='official_original',access='record'))
  record=dict(id=f'village-scope:mayor:2026:{county}',researchPR=pr,sourceCommit=ref,owner='主 Chat',branch='chat/village-three-metros-20261213',state='accepted_pending_ci_and_merge',scope=f'2026-11-28 {county}市长票',sourceUnits=units_n,candidateVoteCells=cells,explicitStationMappings=stations_n,statisticsFields=units_n*4,parentChecks=checks,checkedSources=shard['verification'],sourceFile=handoff,remaining=['独立三源','官方行政区划代码','当届准确边界','跨年可比性'])
  assert not any(t.get('id')==record['id'] for t in ledger['tasks']),record['id']
  ledger['tasks'].append(record)
  report.append(record)
 dataset['coverage']['includedCounties']=len(dataset['counties'])
 write(manifest_path,manifest);write(ledger_path,ledger)
 write(ROOT/'reports/research-handoffs/20261213-three-metros-mayor-intake.json',dict(batches=report,added=dict(villageUnits=sum(x['sourceUnits'] for x in report),candidateVoteCells=sum(x['candidateVoteCells'] for x in report),explicitStationMappings=sum(x['explicitStationMappings'] for x in report),statisticsFields=sum(x['statisticsFields'] for x in report),exactBoundaries=0),coverage=dataset['coverage']))
if __name__=='__main__':run()
