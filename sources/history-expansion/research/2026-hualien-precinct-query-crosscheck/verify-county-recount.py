"""Read-only extraction of the separate countywide court-count version."""
import argparse, csv, hashlib, json, re, subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
PDF_URL='https://www.judicial.gov.tw/tw/dl-280376-468691bb5de447a885ec000a67ac4b61.html'
CEC_URL='https://vote.cec.gov.tw/2026-local/zh-TW/SC/10015000000000000.html'
PDF_SHA='bc9e8902afaa22607045e1c1cccf1b3c82eda7617a94da99cfa63def7f4d6bd5'
CEC_SHA='7dc4569470439c31c1711835dda47782a7eae138238f6320f79040f0b2dba31d'
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('snapshot',type=Path)
p.add_argument('--out',type=Path)
a=p.parse_args()
pdf=HERE/'court-115-039.pdf'
cec=HERE/'cec-turnout.txt'
for raw, sha in [(pdf,PDF_SHA),(cec,CEC_SHA)]:
    assert hashlib.sha256(raw.read_bytes()).hexdigest()==sha
doc=re.sub(r'\s+','',subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(pdf),'-'],text=True))
for clause in ['115年12月14日','115-039','115年度選聲字第1號','全部344個','於115年12月11日下午']:
    assert clause in doc,clause
read_number=lambda pattern: int(re.search(pattern,doc)[1])
recount={i:read_number(f'{i}號有效票：(\\d+)票') for i in range(1,5)}
invalid=read_number(r'無效票數：(\d+)票')
unclaimed=read_number(r'未領票數：(\d+)票')
scope=list(csv.DictReader((HERE/'county-scope.tsv').open(),delimiter='\t'))
assert sorted(x['station'] for x in scope)==[f'{i:04d}' for i in range(1,345)]
assert len({x['town'] for x in scope})==13
data=json.loads(a.snapshot.read_text())
contest,=[c for c in data['contests'] if c['contest_id']=='mayor:10015']
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
prior={k:contest[k] for k in fields}
original_html=re.sub(r'<[^>]+>',' ',cec.read_text())
assert all(f'{v:,}' in original_html for v in prior.values())
assert prior==dict(zip(fields,[264472,169944,167302,2642],strict=True))
candidates=[]
local_rows=0
for c in sorted((x for x in data['candidacies'] if x['contest_id']=='mayor:10015'),key=lambda x:int(x['ballot_number'])):
    i=int(c['ballot_number'])
    identifier=c['candidacy_id']
    county,=[x for x in data['rows'] if x.get('candidateId')==identifier and x['level']=='county']
    town=[x for x in data['rows'] if x.get('candidateId')==identifier and x['level']=='town']
    assert county['votes']==c['votes']==sum(x['votes'] for x in town)
    assert len({x['town'] for x in town})==len(town)==13
    assert c['elected_official']==(i==3)
    local_rows+=len(town)
    candidates.append(dict(ballotNumber=i,candidacyId=identifier,name=c['candidate_name_official'],
                           initialVotes=c['votes'],courtVotes=recount[i],delta=recount[i]-c['votes']))
assert [c['ballotNumber'] for c in candidates]==[1,2,3,4]
assert sum(c['initialVotes'] for c in candidates)==prior['valid_votes']
assert prior['valid_votes']+prior['invalid_votes']==prior['ballots_cast']
valid=sum(recount.values())
counted=valid+invalid
result=dict(schemaVersion=1,kind='court-county-aggregate-evidence-only',contestId='mayor:10015',pollDate='2026-11-28',
  researchKey='court-recount:2026-12-14:mayor:10015',
  sources=[dict(url=PDF_URL,sha256=PDF_SHA,locator='物理第1頁，第1–2段；第2頁僅續載通知'),
           dict(url=CEC_URL,sha256=CEC_SHA,locator='初次開票，縣級投開票概況')],
  original=prior,candidates=candidates,
  courtPublished=dict(stationsReviewed=len(scope),unclaimedBallots=unclaimed,invalidVotes=invalid,
      precinctReturns=None,actualTurnoutField=None,issuedNotCast=None),
  arithmetic=dict(courtValidSum=valid,courtCountedSum=counted,countedDelta=counted-prior['ballots_cast'],
      registeredMinusCountedAndUnclaimed=prior['registered_voters']-counted-unclaimed,
      initialTopTwoMargin=candidates[2]['initialVotes']-candidates[1]['initialVotes'],
      courtTopTwoMargin=recount[3]-recount[2],priorTownRowsChecked=local_rows),
  reviewedOriginalPrecinctScope='0001–0344; original jurisdiction references only, not a recount extraction',
  status='no separate election-commission amendment located; no production targets nominated',
  remaining=['No station, village or township recount numbers published in the court release.',
      'Do not label either arithmetic total or the unclassified 20-ballot residual as a separately reported count.',
      'Preserve official initial version and original station/village ties until separately adjudicated.'])
out=json.dumps(result,ensure_ascii=False,indent=2)+'\n'
if a.out:
    assert not a.out.exists()
    a.out.write_text(out)
else:
    assert (HERE/'county-recount-versions.json').read_text()==out
    print('Verified 4 nominees, both accounting bases, 52 original township vote rows and scope of 344 stations.')
