"""Candidate-only: join legacy reporting groups to accepted precinct artifact's frozen input."""
import gzip, hashlib, json, re, sys
from collections import Counter, defaultdict
from pathlib import Path
P=Path(sys.argv[1])
OUT=Path(sys.argv[2])
MAIN=sys.argv[3]
FIELDS='registered_voters ballots_cast valid_votes invalid_votes'.split()
def data(p):
    b=p.read_bytes()
    return json.loads(gzip.decompress(b) if p.suffix=='.gz' else b)
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def inp(s): return P/s
def key(r):return r['contestId'],r['station']
def write(path,value):
    raw=(json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
    path.write_bytes(gzip.compress(raw,mtime=0) if path.suffix=='.gz' else raw)
tasks={r['id']:r for r in data(inp('base/reports/village-backfill-queue.json'))['tasks']}
for b in ('plains','mountain'):
    d,=[d for d in data(inp('base/assets/village-elections/manifest.json'))['datasets'] if d['id']=='2026-council-'+b]
    assert not any(x['code']=='10007' for x in d['counties']), 'stop: existing formal village data'
    assert 'village_statistics' in tasks[f'village:2026-council-{b}:10007']['fields']
files=['metrics-and-sources.json','new-original-report-unit-statistics.json.gz','scope-and-reporting-differences.json.gz']
for f in files: assert inp('832/'+f).read_bytes()==inp('results-10007/'+f).read_bytes(),f
meta=data(inp('832/'+files[0]))
ledger=data(inp('821/10007-reconciliation.json'))
assert meta['zipSha256']==ledger['zipSha256'] and meta['memberSha256']==ledger['memberSha256']
frozen={}
raw={}
for n in ('09','10'):
    f=f'10007-{n}-precinct.json.gz'
    a=data(inp('821/'+f)); b=data(inp('out-council/'+f))
    assert len(a)==len(b)==1087
    ar={key(r):r for r in a}
    br={key(r):r for r in b}
    assert len(ar)==1087 and ar.keys()==br.keys()
    for k,r in br.items():
        for q in ('candidateVotes','statistics','townOriginal','originalSheet','originalExcelRows','villageOriginalLines','electorate'):
            assert r[q]==ar[k][q],(k,q)
    frozen.update(ar);raw.update(br)
assert len(raw)==2174 and sum(len(r['candidateVotes']) for r in raw.values())==10870
groups=defaultdict(set)
for k,r in raw.items():
    m=tuple(sorted(re.split('[、，,]',''.join(r['villageOriginalLines']).strip('、'))))
    groups[r['contestId'],r['townOriginal'],m].add(k)
out=[]; seen=set(); counts=defaultdict(Counter)
for u in data(inp('832/'+files[1])):
    k=(u['contestId'],u['town'],tuple(u['originalMembers']))
    assert u['previousFullyMappedStatistics'] is None
    assert not u['verifiedExactElectionDayLegalNeighborhoodOrBoundary']
    votes=Counter();stats=Counter(); keys=set(); sources=[]
    for e in u['originalWorksheetSources']:
        sk=(k[0],e['station'])
        assert sk not in seen and sk!=('council:10007:10','0875')
        seen.add(sk);keys.add(sk);r=raw[sk]
        assert r['originalExcelRows']==e['excelRows'] and r['villageOriginalLines']==e['originalLabelLines']
        assert r['originalSheet']==e['worksheet'] and r['electorate']==u['electorate']
        votes.update(r['candidateVotes']);stats.update({f:r['statistics'][f] for f in FIELDS})
        sources.append(e)
    assert keys==groups[k] and dict(stats)==u['statistics'] and dict(votes)==u['candidateVotes']==u['priorCandidateVotes']
    a,b,c,d=(stats[f] for f in FIELDS)
    assert 0<=b<=a and b==c+d and sum(votes.values())==c
    ballot=u['electorate']
    counts[ballot].update(units=1,fields=4,composites=int(len(k[2])>1),explicitZero=int(a==0),valid=c)
    out.append(dict(electionDate='2026-11-28',office='council',nature='regular',ballot=ballot,countyCode='10007',
                    contestId=k[0],townOfficial=k[1],originalMembers=k[2],unitId=None,
                    taskId=f'village:2026-council-{ballot}:10007',statisticsAfter=dict(stats),
                    fullyMappedStatisticsBefore=None,originalScope=u['unit'],
                    priorPartialStatistics=u['previousPartiallyMappedStatistics'],candidateVotesControlOnly=dict(votes),
                    priorCandidateSource=u['priorCandidateSource'],stationEvidence=sources,legalMappingNotProposed=True))
assert len(out)==408
OUT.mkdir()
f=OUT/'candidate-changhua-reporting-units.json.gz'
write(f,out)
write(OUT/'changhua-reporting-candidate.json',dict(status='candidate_only',baseline=MAIN,groups=counts,coveredCandidateUnits=len(out),statisticsFields=len(out)*4,
    candidateSHA256=sha(f),confirmedOldNotResubmitted=549,oldConflictsNotOverwritten=33,otherHeld=294,
    source=dict(cec='record',taiwanvotes='record_same_system_not_independently_verified',nccu='unchecked',
    officialZipSHA256=meta['zipSha256'],workbookSHA256=meta['memberSha256'],origin=meta['workbook']),
    stageControl=dict(prs=[821,908,910],status='precinct_stage_control_not_formal_village_data',stationRows=len(raw),candidateCells=10870,
    frozenInputs={n:sha(inp('821/'+n)) for n in ('10007-09-precinct.json.gz','10007-10-precinct.json.gz')}),
    retainedScopeCase=dict(station='0875',ballot='mountain',validVotes=2,status='held_no_count_no_mapping'),
    additionalPrecinctRows=0,newCandidateVoteCells=0,newLegalMappings=0,newExactBoundaries=0))
print(dict(counts))
