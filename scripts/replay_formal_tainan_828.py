import collections as C,gzip,hashlib,json,re,sys
from pathlib import Path
import xlrd
BASE='54a2dade0cbeb2f3631a298f851386fdd28e0cd7'
HEAD='b04e4ac39d6ba6cde0f0351c3a7eb3477977ebbb'
P='assets/village-precincts/2026-council-reporting-'
F='registered_voters ballots_cast valid_votes invalid_votes'.split()
CID='council:67000:13'
read=lambda name:json.loads(Path(name).read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
shaf=lambda p:sha(Path(p).read_bytes())
fields=lambda r:{x:r[x] for x in F}
def emit(p,o):Path(p).write_text(json.dumps(o,ensure_ascii=False,indent=2)+'\n')
def names(ls):return sorted(s.strip() for s in re.split('[、，,]',''.join(ls)) if s.strip())
def number(s):
 i=int(str(s).replace(',',''));assert i>=0
 return i
x=read('fixed-candidate.json')
assert shaf('fixed-candidate.json')=='b7577d81dea9bb32f17f4b51fb3620dbedeb0f74c0d00e8c81083febf71b3c7c'
assert x['fixedMain']==BASE and x['contestId']==CID
book=gzip.decompress(Path('official.xls.gz').read_bytes())
assert sha(book)==x['workbookSha256']
sheet=xlrd.open_workbook(file_contents=book).sheet_by_name('第13選舉區')
history=read('history.json')
district=next(c for c in history['contests'] if c['contest_id']==CID)
roster={int(c['ballot_number']):c for c in history['candidacies'] if c['contest_id']==CID}
header={int(m[1]):j for j,s in enumerate(sheet.row_values(2)) if isinstance(s,str) and (m:=re.match(r'^(\d+)\n',s))}
assert set(roster)==set(header)=={1,2}
official={}
town=None
current=None
for i in range(4,sheet.nrows):
 r=sheet.row_values(i)
 if r[0]:town=r[0];current=None
 if town and re.fullmatch(r'\d{1,4}',str(r[2])):
  no=str(r[2]).zfill(4)
  assert no not in official
  votes={roster[n]['candidacy_id']:number(r[j]) for n,j in header.items()}
  st=dict(zip(F,map(number,[r[11],r[7],r[5],r[6]])))
  assert sum(votes.values())==st['valid_votes']
  assert st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
  current=dict(town=town,rows=[i+1],labels=[r[1]],votes=votes,statistics=st)
  official[no]=current
 elif r[2]:current=None
 elif r[1] and current is not None:current['rows'].append(i+1);current['labels'].append(r[1])
formal={o['station']:o for o in read('mountain.json')['stations'] if o['contestId']==CID}
assert set(formal)==set(official) and len(formal)==1563
assert shaf('mountain.json')==shaf('live-mountain.json')==x['fingerprints']['mountain.json']
assert shaf('expanded.json')==shaf('live-expanded.json')==x['fingerprints']['expanded.json']
assert shaf('cecmountain.json')==x['fingerprints']['cecmountain.json']
allst=C.Counter();allvotes=C.Counter()
for no,o in official.items():
 f=formal[no]
 assert f['unitId'] is None
 assert (o['town'],''.join(o['labels']),o['rows'],o['statistics'],o['votes'])==(f['townOfficial'],f['originalVillageLabel'],[f['sourceRow'],*f['continuationRows']],f['statistics'],{v[0]:v[2] for v in f['votes']}),no
 allst.update(o['statistics']);allvotes.update(o['votes'])
assert dict(allst)==fields(district) and dict(allvotes)=={c['candidacy_id']:c['votes'] for c in roster.values()}
def group(u):return u['contestId'],u['townOfficial'],tuple(sorted(u['originalMembers']))
def ids(u):return {(u['contestId'],s['station']) for s in u['stationEvidence']}
old=read('expanded.json');assert len(old['units'])==120
accepted=next(p for p in read('glyph.json')['files'] if p['countyCode']=='67000' and p['ballot']=='mountain')
assert accepted['sha256']==shaf('expanded.json')
assert not any(group(o)==group(x) or ids(o)&ids(x) for o in old['units'])
v=next(d for d in read('villages.json')['datasets'] if d['id']=='2026-council-mountain')
assert not any(c['code']=='67000' for c in v['counties'])
matching={no for no,r in official.items() if r['town']==x['townOfficial'] and tuple(names(r['labels']))==group(x)[2]}
assert matching=={'0359'}
y=official['0359']
assert y['statistics']==x['statisticsAfter'] and y['votes']==x['candidateVotesControlOnly']
assert y['rows']==[405,406] and y['labels']==x['stationEvidence'][0]['originalLabelLines']
area=next(d for d in read('cecmountain.json')['depts'] if d['deptCode']=='140')
raw={l['liCode']:l for l in area['lis']}
assert any(s['tboxNo']=='0359' and '異動至本所' in s['ScopeLiName'] for s in raw['005']['tboxs'])
assert any(s['tboxNo']=='0361' and '不含山地原住民議員' in s['ScopeLiName'] for s in raw['005']['tboxs'])
assert any(s['tboxNo']=='0359' and s['ScopeLiName']=='@2F8EB@林里' for s in raw['004']['tboxs'])
assert all(not q for no in ('0360','0361') for q in official[no]['statistics'].values())
# Add a separately keyed printed metric only; do not modify the station or formal village layer.
u={k:x[k] for k in ('taskId','countyCode','electionDate','nature','office','contestId','ballot','townOfficial','originalWorkbook','workbookSha256','sourceArchiveSha256','originalMembers','stationEvidence','scopeType','scopeStatus','unitId','statisticsAfter','targetFields','candidateVotesControlOnly','oldPartialDifferences','priorPartialStatistics','fullyMappedStatisticsBefore','mappingNotProposed','boundaryNotProposed')}
u.update(researchPR=828,researchHead=HEAD)
u['reportingKey']=sha(json.dumps([CID,u['townOfficial'],u['originalMembers'],['0359']],ensure_ascii=False).encode())[:24]
receipt=dict(schemaVersion=1,baselineMain=BASE,researchPR=828,researchHead=HEAD,reportingKey=u['reportingKey'],originalRowsReplayed=1563,districtStatistics=dict(allst),districtVotes=dict(allvotes),candidateFileSha256=shaf('fixed-candidate.json'),workbookSha256=x['workbookSha256'],stationSha256=shaf('mountain.json'),priorPrintedSha256=shaf('expanded.json'),rosterSha256=shaf('cecmountain.json'),sourceRoster='https://info.cec.gov.tw/vote2026/static/json/tbox/67000/0267000.json',matchedMinisterialStation='0359',noDuplicateReportingKey=True,noDuplicateReportingStation=True,existingVillageShard=False,newPrintedGroups=1,newPrintedStatisticsFields=4,newVotes=0,newVillageMappings=0,newBoundaries=0,addition=u)
assert set(u['targetFields'])==set(F) and set(u['statisticsAfter'])==set(F)
basefile=P+'67000-mountain-expanded.json';newfile=P+'67000-mountain-xigang-extension.json'
evidence='sources/villages/2026-tainan-xigang-828-replay.json'
if '--stage' in sys.argv:
 Path('stage-asset.json').write_text(json.dumps({**old,'units':old['units']+[u]},ensure_ascii=False,separators=(',',':'))+'\n')
 emit('stage-evidence.json',receipt)
 emit('stage-manifest.json',dict(schemaVersion=1,date='2026-11-28',office='council',grain=u['scopeStatus'],baselineMain=BASE,researchPR=828,researchHead=HEAD,baseFile=basefile,baseSha256=shaf('expanded.json'),file=newfile,sha256=shaf('stage-asset.json'),oldRows=120,addedRows=1,newRows=121,evidence=evidence,evidenceSha256=shaf('stage-evidence.json'),newVotes=0,newVillageMappings=0,newBoundaries=0))
print(json.dumps({k:v for k,v in receipt.items() if k!='addition'},ensure_ascii=False))
