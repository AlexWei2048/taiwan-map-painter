"""Read-only: python replay-candidate.py REPO BUNDLE ORIGINAL_PDF; prints candidate JSON."""
import hashlib, json, sys
from pathlib import Path
base,bundle,pdf=map(Path,sys.argv[1:])
def load(p): return json.loads(p.read_text())
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
e=load(bundle/'returns.json')
assert sha(pdf)==e['source']['sha256']=='f89b332b4a4944d1aef64264a5ee0b2e285c1ce5785d177fb39bf9a9709e9890'
path='sources/history-expansion/research/1991-lienchiang-assembly-local-returns/evidence.json'
a=load(base/path)
s=load(base/'sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json')
s=next(z for z in s['districts'] if z['county']=='連江縣')
assert s['townReturns'] is None and len(a['towns'])==4 and len(a['stations'])==13
expected=[1727,670,316,449]
order=[2,3,1]
assert [z['number'] for z in e['candidates']]==[1,2,3]
assert [[z['number'],z['votes'],z['elected']] for z in e['candidates']]==[[z['number'],z['votes'],z['elected']] for z in s['candidates']]
assert sum(expected)==s['statistics']['registered_voters']==3162
assert sum(t['publishedBallotsPending'] for t in e['towns'])==2475
assert s['statistics']['ballots_cast']==2445
out=[]
for i,(old,printed,n) in enumerate(zip(a['towns'],e['towns'],expected,strict=True)):
    assert old['town']==printed['town']
    assert old['registeredVoters'] is old['ballotsCast'] is old['invalidVotes'] is None
    assert old['candidateVotes']==[printed['votesByNumber'][c-1] for c in order]
    assert old['validVotes']==sum(old['candidateVotes'])==printed['valid_votes_derived']
    assert printed['registered_voters']==n
    out.append(dict(town=old['town'],file=path,pointer=f'/towns/{i}/registeredVoters',expected=None,value=n,evidenceId='matsu-1991-12-23-p2'))
obj=dict(schemaVersion=1,status='review-candidate-not-imported',reviewPr=121,overlapPr=456,contest=a['contest'],taskId='159c53f3721271d143cb2155',scope='registered-voter counts only; review current runtime archive guard before adoption',source=dict(id='matsu-1991-12-23-p2',url=e['source']['url']+'#page=45',sha256=sha(pdf),printedPage=2,pdfPage=45,position='各鄉村實際投票人數知多少？',tier='contemporary secondary report; not signed election return',primary={k:'unchecked' for k in ['NCCU','TaiwanVotes','CEC']}),changes=out,control=dict(existingTownVoteCells=12,existingDerivedValidTotals=4,countyRegistered=3162,countyValid=2415,countyCast=2445,reportedTownCastSum=2475,hold=['ballotsCast','invalidVotes']),loader='history-coverage.js: appendAssembly1991Lienchiang (requires coordinated archive validator and test update; do not apply raw pointers automatically)')
print(json.dumps(obj,ensure_ascii=False,indent=2))
