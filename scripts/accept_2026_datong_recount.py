"""Apply the 7 December Datong judicial recount without discarding the CEC return."""
from pathlib import Path
import copy, hashlib, json
ROOT=Path(__file__).resolve().parents[1]
A=ROOT/'assets/history-2026.json'
M=ROOT/'assets/history-2026-availability.json'
E=ROOT/'sources/history-expansion/research/2026-datong-recount/evidence.json'
R=ROOT/'reports/2026-datong-court-recount-20261207.json'
KEY='datongCourtRecount20261207'
def sha(b): return hashlib.sha256(b).hexdigest()
def payload(x): return (json.dumps(x,ensure_ascii=False,indent=2)+'\n').encode()
def one(xs):
    assert len(xs)==1, 'non-unique target'
    return xs[0]
def digest(d,typ):
    return sha(json.dumps([(c['candidate_id'],typ(c['ballot_number']),c['votes'],c['elected_official']) for c in sorted(d['candidacies'],key=lambda x:x['candidate_id'])],ensure_ascii=False).encode())
def main():
    raw=A.read_bytes(); old=json.loads(raw); m=json.loads(M.read_bytes()); e=json.loads(E.read_bytes())
    assert sha(raw)==m['sha256']
    assert old['publicationStatus']==m['resultStatus']=='provisional'
    assert len(old['contests'])==447 and len(old['candidacies'])==2049
    assert e['contestId']=='township:10002:10002110' and e['source']['precinctCount']==10
    assert e['source']['url']=='https://www.judicial.gov.tw/tw/cp-1888-1662615-e4bea-1.html'
    prior=e['turnout']['prior']; recount=e['turnout']['recount']
    assert prior==dict(registered_voters=4796,ballots_cast=3936,valid_votes=3870,invalid_votes=66)
    assert recount==dict(registered_voters=4796,ballots_cast=3936,valid_votes=3866,invalid_votes=70)
    assert recount['registered_voters']>=recount['ballots_cast']==recount['valid_votes']+recount['invalid_votes']
    data=copy.deepcopy(old); existing=old['provenance'].get(KEY)
    c=one([x for x in data['contests'] if x['contest_id']==e['contestId']])
    assert {k:c[k] for k in prior}==(recount if existing else prior)
    changes=[]
    for v in e['candidates']:
        x=one([x for x in data['candidacies'] if x['contest_id']==e['contestId'] and x['ballot_number']==v['ballotNumber']])
        y=one([y for y in data['rows'] if y['candidateId']==x['candidate_id']])
        assert x['candidate_name_official'].split()[0]==v['courtName']
        assert x['votes']==y['votes']==v['recountVotes' if existing else 'priorVotes']
        assert x['elected_official']==y['elected']==v['electedUnchangedValue']
        assert (y['level'],y['town'])==('town',e['town'])
        x['votes']=y['votes']=v['recountVotes']
        x['vote_share']=round(100*x['votes']/recount['valid_votes'],6)
        changes.append(dict(id=x['candidate_id'],before=v['priorVotes'],after=v['recountVotes'],voteShare=x['vote_share'],elected=x['elected_official']))
    assert sum(x['after'] for x in changes)==recount['valid_votes'] and changes[1]['after']-changes[0]['after']==2
    before_digest=old['provenance']['recordDigest']
    typ=next((t for t in (str,int) if digest(old,t)==before_digest),None)
    assert typ is not None
    if existing:
        assert old==data and c['turnout_source']['commissionRevisionPending'] is True
        assert json.loads(R.read_bytes())['newSnapshotSha256']==m['sha256']
        print('Already applied; verified without writes');return
    source=copy.deepcopy(c['turnout_source'])
    assert source['pendingOfficialTable'] is False
    c.update(recount)
    c['turnout_source']=dict(kind='court_recount_with_prior_cec_overview',url=e['source']['url'],sourceDate=e['source']['date'],retrievedOn='2026-12-07',priorOfficialOverview=source,priorValues=prior,commissionRevisionPending=True,pendingOfficialTable=False,verifiedAgainst=['court_candidate_votes','court_invalid_votes','prior_registered_voters','valid_plus_invalid'])
    assert sum(a!=b for a,b in zip(old['contests'],data['contests']))==1
    assert sum(a!=b for a,b in zip(old['candidacies'],data['candidacies']))==2
    assert sum(a!=b for a,b in zip(old['rows'],data['rows']))==2
    assert all(old[k]==data[k] for k in old if k not in ('contests','candidacies','rows','provenance'))
    proof=dict(researchPR=377,source=e['source'],priorSource=e['priorSource'],priorTurnout=prior,recountTurnout=recount,changes=changes,previousRecordDigest=before_digest,previousSnapshotSha256=m['sha256'],commissionRevisionPending=True,notes='法院2026-12-07重新计票结果；尚未取得选委会修订公告。保留初次计票，不修改正式当选人标记。')
    data['provenance'][KEY]=proof
    data['provenance']['recordDigest']=digest(data,typ)
    if not any(x.get('url')==e['source']['url'] for x in data['provenance']['sourceLinks']):
        data['provenance']['sourceLinks'].append(dict(url=e['source']['url'],sourceDate=e['source']['date']))
    new=payload(data);m['sha256']=sha(new)
    report=dict(proof,validation=dict(contestChanges=1,candidateChanges=2,townRowsChanges=2,unchangedOtherData=True,unchangedWinners=True,oldManifestVerified=True),newSnapshotSha256=m['sha256'],newRecordDigest=data['provenance']['recordDigest'])
    A.write_bytes(new);M.write_bytes(payload(m));R.write_bytes(payload(report))
    print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__': main()
