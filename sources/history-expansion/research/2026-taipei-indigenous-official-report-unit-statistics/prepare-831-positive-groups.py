"""Generate a read-only #831 intake candidate, never modify main or old shards.
Usage: python prepare-831-positive-groups.py MAIN_CHECKOUT > candidate.json
Run verify-831-scope.py first for original paper/XLS replay.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

main = Path(sys.argv[1])
here = Path(__file__).resolve().parent
def sha(b): return hashlib.sha256(b).hexdigest()
proof = here / 'verified-scope-addendum.json'
proof_sha = sha(proof.read_bytes())
assert proof_sha == '6b3da5abe8f7bd82d211ad049a3cf62c241e38bc7618fecc69a4d040dd2320ed'
x = json.loads(proof.read_bytes())
data = main / 'assets/village-precincts'
fields = ('registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes')
def labels(s): return tuple(sorted(re.split(r'[、，,\n]+', s.replace('糖\ue02d里','糖廍里'))))
def plain(s): return s.splitlines()
def key(parts): return sha(json.dumps(parts,ensure_ascii=False,separators=(',',':')).encode())[:24]
units = []
dependencies = []
for ballot, zone, size, span in [('plains','07',9,12),('mountain','08',12,15)]:
    raw = data / f'2026-council-{ballot}.json'
    existing = data / f'2026-council-reporting-63000-{ballot}.json'
    rp, ep = raw.read_bytes(), existing.read_bytes()
    pins = {
        'plains': ('6c06de84723b2dfdbe0f5cf96d6bb34008d7877783da71102759ce5091961617','95f8a62f3d5dcad7ffd0b62800b9ae7da61dbfa180b9e5dc4a31f9be245203e1'),
        'mountain': ('5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7','2ea13d49be57494105772173119751dc00979cbbc7a9e61f9ac38cae04bef23e'),
    }
    assert (sha(rp),sha(ep))==pins[ballot], 'Input changed: repeat proof before integrating.'
    dependencies.extend([dict(file=str(raw.relative_to(main)),sha256=sha(rp)),dict(file=str(existing.relative_to(main)),sha256=sha(ep))])
    contest = 'council:63000:'+zone
    stations = [r for r in json.loads(rp)['stations'] if r['contestId']==contest and r['countyCode']=='63000']
    old = json.loads(ep)['units']
    assert len(stations)==len({r['station'] for r in stations})==1790
    assert len(old)==4 and all(not any(z['statisticsAfter'].values()) for z in old)
    reservations={(u['townOfficial'], m) for u in old for m in u['originalMembers']}
    used=set()
    batch=[q for name in ('verifiedCombinedStations','verifiedSingleVillageScope') for q in x[name] if q['ballot']==ballot]
    assert len(batch)==size
    for q in batch:
        town=q['town']
        members=tuple(sorted(q.get('confirmedPaperMembers') or [q['officialVillage']]))
        area=[r for r in stations if r['townOfficial']==town]
        candidates=[r for r in area if labels(r['originalVillageLabel'])==members]
        ids={r['station'] for r in candidates}
        assert ids and not ids & used and all(r['unitId'] is None for r in candidates)
        used.update(ids)
        assert not reservations.intersection((town,m) for m in members), 'Group overlaps existing or batched village labels.'
        reservations.update((town,m) for m in members)
        positive=[r for r in area if r['statistics']['registered_voters'] and set(members).intersection(labels(r['originalVillageLabel']))]
        assert [r['station'] for r in positive]==[q['station']], 'Positive source scope is ambiguous.'
        stats={k:sum(r['statistics'][k] for r in candidates) for k in fields}
        votes={k:sum(v[2] for r in candidates for v in r['votes'] if v[0]==k) for k in q['candidateVotes']}
        assert all({v[0] for v in r['votes']}==set(votes) for r in candidates)
        assert stats==q['statistics'] and votes==q['candidateVotes']
        assert sum(votes.values())==stats['valid_votes'] and stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast']<=stats['registered_voters']
        scope='single_original_village_label' if len(members)==1 else 'combined_original_village_labels'
        units.append(dict(reportingKey=key(['2026-11-28',contest,town,list(members)]),researchPR=831,researchHead='05dd0a2c04db9dd5059a30a180359148abe745fc',electionDate='2026-11-28',office='council',nature='regular',countyCode='63000',
            taskId='village:2026-council-'+ballot+':63000',ballot=ballot,contestId=contest,townOfficial=town,
            unitId=None,mappingNotProposed=True,boundaryNotProposed=True,scopeType=scope,
            scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',
            originalMembers=list(members),originalPositiveStationLabel=q['printedCountLabel'],
            stationEvidence=[dict(station=r['station'],sheet=r['sourceSheet'],rows=[r['sourceRow'],*r['continuationRows']],originalLabelLines=plain(r['originalVillageLabel'])) for r in candidates],
            scopeEvidence=dict(page=q.get('pages') or [q['attachmentPage']],originalCountStation=q['station']),
            statisticsAfter=stats,candidateVotesControlOnly=votes,oldReportingUnit=None))
    assert len(used)==span
assert len(units)==len({r['reportingKey'] for r in units})==21
assert sum(len(u['originalMembers'])>1 for u in units)==19
assert sum(sum(u['candidateVotesControlOnly'].values()) for u in units)==145
print(json.dumps(dict(schemaVersion=1,status='candidate_only',baselineMain='be027a82e13564e24e824f3537cfe2604a34b5c4',sourceProof=dict(file=proof.name,sha256=proof_sha),
    sourceArchive=x['sources']['officialCountArchive'],sourceScope=x['sources']['scopeAttachment'],dependencies=dependencies,
    reportingGroups=21,reportingStatistics=84,stationControlRows=27,candidateVoteControls=54,existingValidVotes=145,netNewPrecinctVotes=0,
    retainedOldZeroGroups=8,villageGeometryAdded=0,legalGeometryNotProposed=True,closureApproved=False,
    notes=['19 combined groups remain whole; no splits or imputation. The other two groups use the same-ballot original label with a paper-confirmed municipality alias.',
           'The 145 votes are already published in precinct files. Proposed additional coverage is original reporting units only; this candidate does not modify public data, map, or audit.'],
    units=sorted(units,key=lambda v:(v['ballot'],v['townOfficial'],v['originalMembers']))),ensure_ascii=False,indent=2))
