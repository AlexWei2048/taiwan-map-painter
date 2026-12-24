#!/usr/bin/env python3
"""Revalidate the #560 scope against the #1353 candidate; not a deployment receipt.
CLI: python revalidate-1353.py <review.json> <old-runtime.js> <candidate-runtime.js>
  <candidate-council.json> <candidate-queue.json>
Once deployed, invoke verify.py with actual Pages bytes independently.
"""
import hashlib, json, sys
from pathlib import Path
proof, old_runtime, new_runtime, council, queue=map(Path,sys.argv[1:])
p=json.loads(proof.read_text())
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def blob(path):
    b=path.read_bytes()
    return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
assert blob(old_runtime)==p['publicDependencies'][1]['blob']
assert blob(council)==p['publicDependencies'][0]['blob']
old=old_runtime.read_bytes()
new=new_runtime.read_bytes()
assert new.count(b'20261224-qigu1994-v1')==2
assert old.count(b'20261218-township1994-ballots184')==2
assert new.replace(b'20261224-qigu1994-v1',b'20261218-township1994-ballots184')==old
assert blob(new_runtime)=='bde55db9fc6bb29f795212dfa6623b00d590cd6b'
assert blob(queue)=='58fd8c34fb2c6a527f32fb457bd11bd3da1966a0'
q=json.loads(queue.read_text())
ids=sorted(t['taskId'] for t in q['records'] if t.get('county')=='台东县' and t.get('year')==1994 and t.get('office')=='council')
assert ids==p['remainingCountyTaskIds']
assert len(ids)==p['remainingCountyTaskCount']==79
[t]=[t for t in q['records'] if t['taskId']==p['requiredSourceTaskRemains']]
assert t['field']=='source_verification' and t['verificationState']=='pending'
a=json.loads(council.read_text())
[s]=[v for v in a['independent_source_checks'] if v.get('researchPR')==560]
assert s['status']=='judicial_partial_initial_winner_confirmation'
assert s['initial_announcement_date']==p['formal']['initialNoticeDate']
assert s['taskId']==t['taskId']
for r in p['formal']['originalRowsMatched']:
    [c]=[c for d in a['districts'] if d['county']=='臺東縣' and d['number']==r['district'] and d['electorate']==r['electorate'] for c in d['candidates'] if int(c[0])==r['number'] and c[1]==r['name']]
    assert c[5] is r['elected_initial'] is True
print(json.dumps({'candidateReleasePR':1353,'candidateReleaseHead':'e8560d6c9296d36a5e9af93cd01f5b79ec661bca','originalProofHead':'c9fe7673d5d58cf05a1a90271d3b2ca1208d93cc','formal':{'councilBlob':blob(council),'councilSha256':digest(council),'runtimeBlob':blob(new_runtime),'runtimeSha256':digest(new_runtime),'runtimeDeltaOnlyTwoQiguTownshipCacheReferences':True,'candidateRowsMatched':4},'queue':{'blob':blob(queue),'sha256':digest(queue),'entireRegularTaskCount':q['taskCount'],'exactRemaining79Tasks':True,'sourceVerificationStillPending':True},'oldFormalLiveCheckNotClaimedForCandidate':True,'readyForPostDeploymentReplay':True,'closureApproved':False,'freezeApproved':False},ensure_ascii=False,indent=2))
