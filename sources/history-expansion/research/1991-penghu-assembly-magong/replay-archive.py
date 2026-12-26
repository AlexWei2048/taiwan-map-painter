"""Usage: python replay-archive.py FORMAL_DIR PR195_DIR PR194_CSV PR193_CSV ORIGINAL_DIR.
Outputs a review receipt, not production candidates. Run in isolation."""
import csv,hashlib,json,subprocess,sys
from pathlib import Path
repo,own,prior194,prior193,scans=map(Path,sys.argv[1:])
load=lambda p:json.loads(p.read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
e=load(own/'reconciliation.json')
for src in e['sources']:
 p=scans/src['url'].rsplit('/',1)[-1]
 assert sha(p)==src['sha256']
for p,ref in zip((prior194,prior193),e['priorTranscriptions'],strict=True):
 assert sha(p)==ref['sha256']
subprocess.run([sys.executable,str(own/'check.py'),str(prior194),str(prior193)],check=True,stdout=subprocess.PIPE)
f=repo/e['baselineFile']
d=next(x for x in load(f)['districts'] if x['county']==e['county'])
assert len(d['candidates'])==5
assert [(x['number'],x['name']) for x in d['candidates']]==[(x['number'],x['name']) for x in e['candidateKeys']]
assert [x['votes'] for x in d['candidates']]==e['baselineCandidateVotes']
assert sum(e['baselineCandidateVotes'])==d['statistics']['valid_votes']==40202
assert d['townReturns'] is None
assert e['deltaWithRereads']==[-22,0,0,-190,10]
def rows(p):
 with p.open(newline='') as f: return list(csv.DictReader(f))
observations=[]
for ref,p in [(195,own/'transcription.csv'),(194,prior194),(193,prior193)]:
 for r in rows(p):
  no=int(r['precinct_printed'])
  observations.append(dict(printedStation=no,printedArea=r['area_printed'],sourcePr=ref,printedVotesByNumber=[int(r[f'ballot_{n}']) for n in range(1,6)]))
assert [r['printedStation'] for r in observations]==list(range(1,108))
doc=dict(schemaVersion=1,taskId='6cd448046608555c98fea593',status='blocked-archive-only',electionDate=e['electionDate'],officialScope='澎湖縣 regional',productionPath=e['baselineFile'],productionSha256=sha(f),currentTownReturns=None,voteCells=len(observations)*5,observations=observations,countyVoteControl=e['baselineCandidateVotes'],columnDeltasAfterReread=e['deltaWithRereads'],rereads=e['priorGlyphRereads'],townProvisionalSums=e['sixTownSubtotalsWithRereads'],candidatePatches=[],primary={'nccu':'unchecked','taiwanvotes':'unchecked','cec':'unchecked'},reason='Contemporary same-layout print sources do not reconcile to current reference county votes. A matching candidate column alone cannot verify any town or station; do not distribute residuals or infer four statistics.')
print(json.dumps(doc,ensure_ascii=False,separators=(',',':'),sort_keys=True))
