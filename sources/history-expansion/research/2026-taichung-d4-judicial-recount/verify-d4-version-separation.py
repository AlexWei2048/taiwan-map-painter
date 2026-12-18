"""Verify district-only court evidence already present in main without replacing opening data."""
import collections, hashlib, json, subprocess, sys
from pathlib import Path
from zipfile import ZipFile
r=Path(__file__).resolve().parent
main,live,archive,court,base=sys.argv[1:]
main,live,archive,court=map(Path,(main,live,archive,court))
sha=lambda b:hashlib.sha256(b).hexdigest()
def read(f): return json.loads(f.read_bytes())
old=read(r/'recount-candidate.json')
review_path=main/'formal-hold.json'
review=read(review_path)
assert review['status']=='verified_court_district_result_version_conflict_pending_election_authority_recertification'
assert review['mainChatReview']['researchPR']==887
for k in ('taskId','scope','versions','evidence','candidates','publishedCourtStats','derivedCourtStats','openingStats','policy'):
    assert old[k]==review[k],k
assert not any(review['policy'].values())
assert court.read_bytes()==(r/'court-115-61.pdf').read_bytes()
assert sha(court.read_bytes())==old['evidence']['court-115-61']['sha256']
assert sha(archive.read_bytes())==old['evidence']['cec-original-d4']['zipSha256']
with ZipFile(archive) as z: assert sha(z.read(old['evidence']['cec-original-d4']['workbook']))==old['evidence']['cec-original-d4']['memberSha256']
replay=subprocess.check_output([sys.executable,str(r/'build-recount-candidate.py'),str(archive),str(court),str(main/'history-2026.json'),'--baseline-commit',base])
latest=json.loads(replay)
for k in old:
    if k!='baseline': assert latest[k]==old[k],k
for n in ('history-2026.json','66000.json'):assert (main/n).read_bytes()==(live/n).read_bytes(),n
shard=read(main/'66000.json')
units=[v for v in shard['units'] if v['contestId']==review['scope']['contestId']]
stations=[x for r in units for x in r['stationIds']]
assert len(units)==54 and all(u['unitType']=='village' for u in units)
assert len(stations)==len(set(stations))==160
assert set(stations)=={str(x).zfill(4) for x in range(428,588)}
assert {k:sum(v['statistics'][k] for v in units) for k in old['openingStats']}==old['openingStats']
votes=collections.Counter()
for u in units:votes.update(dict(u['votes']))
assert dict(votes)=={x['candidateId']:x['officialOpening'] for x in old['candidates']}
results=dict(mode='evidence_only_separate_court_version_already_in_repository',main=base,
    researchPR=887,formalReview='sources/villages/2026-taichung-d4-recount-review.json',formalReviewSha256=sha(review_path.read_bytes()),
    courtOriginalSha256=sha(court.read_bytes()),replayedAgainstLatestDistrict=latest['baseline'],
    liveOpeningAssetSHA256={'assets/history-2026.json':sha((main/'history-2026.json').read_bytes()),
                             'assets/village-elections/2026-council-regional/66000.json':sha((main/'66000.json').read_bytes())},
    existing={'villageUnits':54,'stationCount':160,'villageCandidateCells':sum(len(x['votes']) for x in units),
              'courtVersionNotUsedInLiveOpeningAssets':True,'liveOpeningStats':old['openingStats'],'openingCandidateTotals':dict(votes)},
    newProductionEdits=0, hold=['不覆盖初次票和实投；择定有权选务机关更正后另评估。','法院九人票及无效票作为选区级来源分存。118639为派生合计，不是直接公布的实投。','160所 × 9候选共1440逐所票仍不得用选区差额改写；未取得当届法院逐所重计表。'])
print(json.dumps(results,ensure_ascii=False,indent=2,sort_keys=True))
