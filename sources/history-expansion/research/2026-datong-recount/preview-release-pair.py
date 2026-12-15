"""Research-only isolated candidate. Never writes the supplied snapshots or a worktree."""
import argparse, copy, hashlib, json, subprocess, sys, tempfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
KEY='datongCourtRecount20261207'
HISTORY='history-2026.json'
AVAIL='history-2026-availability.json'
BASE_MAIN='472d60f9f0ee0511d0cc67e45836276f3a650d93'
BASE_SHA='e674ec410d4998676ae6c9d205e22f7574f49e3a5b8f0dfca38377bff5e5be92'
REVIEW='court-tally-plus-winner-only-commission-amendment'
def sha(raw):
    return hashlib.sha256(raw).hexdigest()
def payload(data):
    return (json.dumps(data,ensure_ascii=False,indent=2)+'\n').encode()
def one(items):
    x,=items
    return x
def digest(data,cast):
    rows=[(c['candidate_id'],cast(c['ballot_number']),c['votes'],c['elected_official'])
          for c in sorted(data['candidacies'],key=lambda x:x['candidate_id'])]
    return sha(json.dumps(rows,ensure_ascii=False).encode())
def build(history,availability):
    previous, mraw = history.read_bytes(), availability.read_bytes()
    old=json.loads(previous); m=json.loads(mraw)
    e=json.loads((HERE/'amendment-evidence.json').read_bytes())
    v=json.loads((HERE/'two-version-preview.json').read_bytes())
    assert sha(previous)==m['sha256']==BASE_SHA
    assert old['publicationStatus']==m['resultStatus']=='provisional'
    assert (len(old['candidacies']),len(old['contests']))==(m['candidateCount'],m['districtCount'])
    assert m['file']=='assets/'+HISTORY
    assert KEY not in old['provenance'], 'already present: do not overwrite evidence'
    assert v['contestId']==e['contestId']=='township:10002:10002110'
    subprocess.run([sys.executable,str(HERE/'replay-amendment.py'),str(history)],check=True,capture_output=True)
    before_digest=old['provenance']['recordDigest']
    cast=next((t for t in (str,int) if digest(old,t)==before_digest),None)
    assert cast is not None
    out=copy.deepcopy(old)
    contest=one(x for x in out['contests'] if x['contest_id']==v['contestId'])
    assert all(contest[k]==t for k,t in v['turnoutInitial'].items())
    old_source=copy.deepcopy(contest['turnout_source'])
    assert old_source['pendingOfficialTable'] is False
    changes=[]
    for row in v['candidateRows']:
        cid=row['candidateId']
        c=one(x for x in out['candidacies'] if x['candidacy_id']==cid)
        d=one(x for x in out['rows'] if x.get('candidateId')==cid)
        assert c['candidate_id']==cid and c['contest_id']==v['contestId']
        assert d['county']=='宜兰县' and (d['type'],d['level'],d['town'])==('township','town','大同乡')
        assert str(c['ballot_number'])==str(d['number'])==str(row['ballotNumber'])
        assert c['votes']==d['votes']==row['initialVotes']
        assert c['elected_official']==d['elected']==row['electedUnchanged']
        assert type(c['vote_share']) in (int,float)
        changes.append(dict(id=cid, ballotNumber=row['ballotNumber'],
            before=c['votes'],after=row['courtRecountVotes'],
            beforeVoteShare=c['vote_share'],afterVoteShare=row['courtRecountVoteShare'],
            electionCommissionAmendedVotes=row['countyAmendedVotes'],elected=c['elected_official']))
        c['votes']=d['votes']=row['courtRecountVotes']
        c['vote_share']=row['courtRecountVoteShare']
    assert sum(x['after'] for x in changes)==v['turnoutCourtRecount']['valid_votes']
    assert changes[1]['after']-changes[0]['after']==2
    assert [x['electionCommissionAmendedVotes'] for x in changes]==[None,1934]
    amendment=e['countyAmendment']
    assert amendment['onlyCorrectsWinnerVotes'] is True
    court, = [s for s in e['sources'] if s['id']=='court-recount']
    signed, = [s for s in e['sources'] if s['id']=='county-amendment']
    proof=dict(scope=v['contestId'],researchPR=377,oldPRNotToApply=392,
               versionKind=REVIEW,priorTurnout=v['turnoutInitial'],recountTurnout=v['turnoutCourtRecount'],
               countyAmendment=amendment, signedSource=signed,courtSource=court,
               changes=changes,previousSnapshotSha256=sha(previous),previousRecordDigest=before_digest,
               limitations=['Only the winner vote number is amended in the commission notice.',
                  'Other candidate votes and invalid ballots are court values; valid and cast totals are reconciled.',
                  'No ward, village, station or other contest changes.'])
    contest.update(v['turnoutCourtRecount'])
    contest['turnout_source']=dict(kind='court_recount_with_prior_cec_overview',
      url=court['url'],sourceDate='2026-12-07',pendingOfficialTable=False,
      commissionRevisionStatus='winner-votes-corrected-only',
      countyAmendment=amendment,countyAmendmentUrl=signed['url'],
      priorOfficialOverview=old_source,priorValues=v['turnoutInitial'],
      verifiedAgainst=['court_candidate_votes','court_invalid_votes','prior_registered_voters','valid_plus_invalid'])
    # No boolean pending flag here: neither "no amendment" nor "full return certified."
    expected={'contests':1,'candidacies':2,'rows':2}
    for k,n in expected.items():
        assert len(old[k])==len(out[k])
        assert sum(a!=b for a,b in zip(old[k],out[k],strict=True))==n
    assert all(old[k]==out[k] for k in old if k not in (*expected,'provenance'))
    out['provenance'][KEY]=proof
    out['provenance']['recordDigest']=digest(out,cast)
    for url,day in [(court['url'],'2026-12-07'),(signed['url'],amendment['date'])]:
        if not any(x.get('url')==url for x in out['provenance']['sourceLinks']):
            out['provenance']['sourceLinks'].append(dict(url=url,sourceDate=day))
    body=payload(out)
    m['sha256']=sha(body)
    report=dict(schemaVersion=1,mode='detached-preview-main-chat-must-review-and-release',
      baseMain=BASE_MAIN,baseAvailabilitySha256=sha(mraw),newAvailabilitySha256=sha(payload(m)),
      changesByCollection=expected,newHistorySha256=m['sha256'],
      newRecordDigest=out['provenance']['recordDigest'],proof=proof)
    return body,payload(m),report

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('history',type=Path); p.add_argument('availability',type=Path)
    p.add_argument('--stage-in-temp',action='store_true',help='write isolated candidate pair to a new OS temp directory, never project files')
    a=p.parse_args()
    h,m,r=build(a.history,a.availability)
    assert payload(r)==(HERE/'release-pair-preview.json').read_bytes()
    assert (h,m,r)==build(a.history,a.availability)
    if a.stage_in_temp:
        stage=Path(tempfile.mkdtemp(prefix='datong-preview-'))
        for name,data in [(HISTORY,h),(AVAIL,m),('preview-receipt.json',payload(r))]:
            with (stage/name).open('xb') as stream:stream.write(data)
        print(stage)
    else:
        print('Read-only, deterministic: 1 contest, 2 candidates, 2 town mirrors; no unchanged-key overwrites.')
if __name__=='__main__': main()
