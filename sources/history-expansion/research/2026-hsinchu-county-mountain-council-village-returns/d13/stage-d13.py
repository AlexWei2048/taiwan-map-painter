"""Read-only intake: CEC workbook and frozen #777 archived web evidence."""
import collections as c, gzip, hashlib, json, re, sys, zipfile
from pathlib import Path
import xlrd
archive, repo, research, metrics = map(Path,sys.argv[1:5])
sha=lambda b: hashlib.sha256(b).hexdigest()
read=lambda p: json.loads(p.read_bytes())
ah='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
assert sha(archive.read_bytes())==ah
assert sha(metrics.read_bytes())=='36caa40858f8f297e9fc29735beddd1efa35a768e1e1b266f2c6564141871628'
meta=read(metrics)
with zipfile.ZipFile(archive) as z: original=z.read(meta['member'])
assert sha(original)==meta['memberSha256']
cid='council:10004:13'
s=xlrd.open_workbook(file_contents=original).sheet_by_name('第13選舉區')
hist=read(repo/'assets/history-2026.json')
official=next(x for x in hist['contests'] if x['contest_id']==cid)
assert official['electorate']=='mountain'
ids={int(r['ballot_number']):r for r in hist['candidacies'] if r['contest_id']==cid}
head=[(int(m[1]),j) for j,v in enumerate(s.row_values(2)) if isinstance(v,str) and (m:=re.match(r'^(\d+)\n',v))]
assert head==[(i,i+2) for i in range(1,6)] and sorted(ids)==list(range(1,6))
live=read(repo/'assets/village-precincts/2026-council-mountain.json')
assert not any(x['contestId']==cid for x in live['stations']), 'station scope already present'
report=read(repo/'assets/village-precincts/2026-council-reporting-10004-mountain.json')
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
cell=lambda x:int(str(x).replace(',',''))
def parse(row):
 stats=[cell(row[j]) for j in [14,10,8,9]]
 votes=[cell(row[j]) for i,j in head]
 assert sum(votes)==stats[2] and stats[2]+stats[3]==stats[1]<=stats[0] and min(stats+votes)>=0
 return stats+votes
town=None;last=None;out={};towns={};sums=c.defaultdict(c.Counter)
for i in range(4,s.nrows):
 row=s.row_values(i)
 if row[0]:
  town=str(row[0]);assert town not in towns and not row[1] and not row[2]
  towns[town]=parse(row);last=None
 if town is None: continue
 if re.fullmatch(r'\d{1,4}',str(row[2])):
  sid=str(row[2]).zfill(4);assert sid not in out
  vals=parse(row);sums[town].update(dict(enumerate(vals)))
  last=dict(countyCode='10004',contestId=cid,station=sid,townOfficial=town,unitId=None,originalLabels=[row[1]],sourceRows=[i+1],statistics=dict(zip(fields,vals[:4])),votes=[[ids[n]['candidacy_id'],n,vals[j+1],xlrd.colname(j)] for n,j in head])
  out[sid]=last
 elif row[2]: last=None
 elif row[1] and last is not None:
  last['originalLabels'].append(row[1]);last['sourceRows'].append(i+1)
assert {k:[v[i] for i in range(9)] for k,v in sums.items()}==towns
tot=[sum(v[i] for v in towns.values()) for i in range(9)]
assert tot==[official[k] for k in fields]+[ids[i]['votes'] for i,j in head]
archpath=research/'d13/station-evidence.json.gz'
html=json.loads(gzip.decompress(archpath.read_bytes()))
assert set(out)=={x['station'] for x in html['stations']} and len(out)==len(html['stations'])==349
assert {x['town']:x['statistics']+x['candidateVotes'] for x in html['towns']}==towns
html_vote=0;zero=0
for x in html['stations']:
 y=out[x['station']]
 assert y['townOfficial']==x['town'] and list(y['statistics'].values())==x['statistics']
 vv=[v[2] for v in y['votes']]
 if x['candidateVotes'] is None:
  assert x['statistics'][0]==0 and sum(vv)==0
  zero+=1
 else:
  assert [cell(v[1]) for v in x['candidateVotes']]==list(range(1,6))
  assert vv==[cell(v[4]) for v in x['candidateVotes']]
  html_vote+=5
tvpath=research/'d13/taiwanvotes-original-village-units.json.gz'
tv=json.loads(gzip.decompress(tvpath.read_bytes()))
tvsum=c.defaultdict(c.Counter)
for row in tv:
 assert row['contestId']==cid
 tvsum[row['town']].update({int(v['number']):v['votes'] for v in row['votes']})
assert {t:[v[i] for i in range(1,6)] for t,v in tvsum.items()}=={t:v[4:] for t,v in towns.items()}
composites=0
for y in out.values():
 tag=re.search(r'[、，,]', ''.join(y['originalLabels'])) is not None
 y['scopeStatus']='source_multi_village_unsplit' if tag else 'source_scope_only_no_village_assignment'
 composites+=tag
print(json.dumps(dict(schemaVersion=1,status='candidate_not_production',scope='council:10004:13',pollingDate='2026-11-28',taskId='village:2026-council-mountain:10004',source=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',sha256=ah,member=meta['member'],memberSha256=meta['memberSha256'],sheet=s.name,archivedWebSha256=sha(archpath.read_bytes()),archivedTaiwanVotesSha256=sha(tvpath.read_bytes())),counts=dict(stations=len(out),candidateCells=len(out)*5,statisticsFields=len(out)*4,zeroElectorateInWorkbook=zero,compositeRowsPreserved=composites,townControls=len(towns),archivedHtmlVoteCells=html_vote,taiwanVotesReportingUnits=len(tv)),countyControls=tot,townControls=towns,existingReportingAssetSha256=sha((repo/'assets/village-precincts/2026-council-reporting-10004-mountain.json').read_bytes()),checks=dict(CEC='XLS and web same authority',TaiwanVotes='archived reporting units tied at township only; do not treat as independent raw station source',NCCU='not verified',formalVillageMappingsAdded=0),stations=list(out.values())),ensure_ascii=False,separators=(',',':')))
