#!/usr/bin/env python3
"""Read-only after replaying 365/extract-village-scope.py: python build-candidates.py <snapshot directory>."""
import hashlib, json, re, sys, subprocess
from pathlib import Path
from collections import Counter
d=Path(sys.argv[1])
def read(p):return json.loads((d/p).read_bytes())
def sha(p):return hashlib.sha256((d/p).read_bytes()).hexdigest()
assert sha('assets/history-by-elections.json')==sha('live/history-by-elections.json')
m=read('sources/history-by-election-gazette-returns.json')
c={x['id']:x for x in read('assets/history-by-elections.json')['contests']}
h='by:council:2019-10-26:花莲县:8'
q='by:township:2007-10-20:台中县:清水鎮'
v=read('365/polling-jurisdiction.json')
assert v==read('fresh.json')
assert v['contestId']==h and v['electorate']=='mountain' and c[h]['electorate']=='mountain'
assert [r['station'] for r in v['rows']]==[str(k).zfill(4) for k in range(1,29)]
assert Counter(r['scopeType'] for r in v['rows'])=={'multi-village':10,'single-village':18}
assert sum(len(r['villagesPrinted']) for r in v['rows'])==103
assert len({(r['townPrinted'],name) for r in v['rows'] for name in r['villagesPrinted']})==94
assert c[h]['winnerAnnouncement']==m[h]['winnerAnnouncement']
assert sha('winner-signed.pdf')==c[h]['winnerAnnouncement']['sourceSha256']
assert c[h]['winnerAnnouncement']['date']=='2019-10-30'
assert c[h]['winnerAnnouncement']['winnerAsPrinted']['votes']==3308
assert sha('bulletin.pdf')==read('365/evidence.json')['source']['sha256']
s=subprocess.check_output(['pdftotext','-layout',str(d/'results.pdf'),'-'],text=True)
assert '108 年 10 月 26 日' in s
vote=[]
for name,expected in [('胡孝民',2730),('田韻馨',3308)]:
 line=next(l for l in s.splitlines() if name in l)
 z=int(re.findall(r'\d,\d{3}',line)[0].replace(',',''));assert z==expected;vote.append(z)
line=next(l for l in s.splitlines() if '22,212' in l)
a=[int(i.replace(',','')) for i in re.findall(r'\d[\d,]*',line)]
assert a[:3]==[8,22212,15693] and a[9:12]==[6098,6038,60]
assert c[h]['turnout']=={'electorate':a[2],'ballots':a[9],'valid':a[10],'invalid':a[11]}
assert [x['votes'] for x in c[h]['candidates']]==vote
assert c[h]['candidates']==m[h]['candidates'] and c[h]['turnout']==m[h]['turnout']
assert all('precinctJurisdictionEvidence' not in r for r in (c[h],m[h]))
task=next(t for t in read('reports/village-by-election-queue.json')['tasks'] if t['id']=='village:'+h)
assert task['state']=='missing'
todo={x['taskId'] for x in read('reports/by-election-backfill-queue.json')['records']}
assert h+'#town' in todo and q+'#party' in todo
raw=read('337/evidence.json')['resultReview']
assert raw['contestId']==q and sha('qingshui.pdf')==raw['sha256']
current=sorted(c[q]['candidates'],key=lambda r:r['number'])
assert current==m[q]['candidates'] and c[q]['turnout']==m[q]['turnout']
verified=[]
for r,row in zip(current,raw['rows'],strict=True):
 assert [r[k] for k in ('number','name','gender','votes','elected')]==row[:5]
 if row[5] is not None:assert r['party']==row[5]
 verified.append({"ballotNumber":r['number'],"nameAsPrinted":row[1],"genderAsPrinted":row[2],"votesAsPrinted":row[3],
   "electedAsPrinted":row[4],"partyRecommendationAsPrinted":row[5],"partyReview":"matched" if row[5] else "printedBlankNotNoParty"})
assert sum(row[3] for row in raw['rows'])==c[q]['turnout']['valid']
assert c[q]['turnout']['valid']+c[q]['turnout']['invalid']==c[q]['turnout']['ballots']
assert c[q]['result_source_status']==m[q]['result_source_status']=='secondary-primary-pending'
common={"baselineFormalAndPagesSha256":sha('assets/history-by-elections.json'),"status":"research-preview-not-production","newVotes":0}
def save(name,o):(d/name).write_text(json.dumps(o,ensure_ascii=False,indent=2)+"\n")
save('jurisdiction-intake-candidate.json',{**common,"contestId":h,"office":"council","electorate":"mountain","actualVoteDate":"2019-10-26",
 "tasks":[h+'#town','village:'+h],"retainedTaskStatus":"missingVoteReturns",
 "proposal":{"scopeOnly":True,"proposedEvidenceKey":"precinctJurisdictionEvidence","expected":"absent-in-both-mirrors",
   "candidateRowsFile":"polling-jurisdiction.json","candidateRowsSha256":sha('365/polling-jurisdiction.json'),"rows":v['scopeCounts'],
   "source":{"url":read('365/evidence.json')['source']['url'],"sha256":sha('bulletin.pdf'),"pdfPage":2}},
 "winnerAlreadyAccepted":{"researchPR":539,"sealedNoticeExact":True,"sourceSha256":sha('winner-signed.pdf')},
 "resultSheetDistrictControl":{"sha256":sha('results.pdf'),"pages":[1],"votes":vote,"turnout":c[h]['turnout']},
 "prohibitedInterpretations":["precinct vote returns","known individual neighborhood voter mapping for all neighborhoods","production village codes","historic polygon geometry","allocated cross-village votes"]})
save('qingshui-source-review-candidate.json',{**common,"contestId":q,"office":"township","actualVoteDate":"2007-10-20",
 "source":{"url":raw['source'],"sha256":sha('qingshui.pdf'),"pdfPage":1,"method":"visual inspection of original scan plus structured comparison; no OCR inference"},
 "expectedExistingContestStatus":c[q]['result_source_status'],"recommendation":"Attach field-scoped evidence only, not blanket status promotion.",
 "verifiedOfficialFields":verified,"turnoutControlOnly":{"candidateVotesSum":sum(r['votes'] for r in current),"validAlreadyPublished":c[q]['turnout']['valid']},
 "unchanged":["all candidate values","all turnout values","party recommendation evidence for ballot numbers 2 and 3"],
 "remainingTasks":[k for k in raw['taskIds'] if k in todo]})
