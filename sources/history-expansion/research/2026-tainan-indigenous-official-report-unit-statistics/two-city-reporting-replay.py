"""Verify existing #828 or #830 reporting units against original replay and #905 precincts."""
import gzip
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

BASE, REPLAY, LEGACY, OUT = map(Path,sys.argv[1:5])
MAIN = sys.argv[5]
FIELDS = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
COUNTY = sys.argv[6]
SOURCE, PRIOR, STATIONS, DISTRICTS, EXPECTED = {
    '67000':(828,798,1563,(12,13),(227,11,220,11)),
    '68000':(830,790,1479,(13,14),(269,0,1,0)),
}[COUNTY]
DATE = '2026-11-28'

def read(path):
    b=path.read_bytes()
    return json.loads(gzip.decompress(b) if path.suffix=='.gz' else b)

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def key(r):
    return r['contestId'],r['station']

def members(label):
    a=re.split('[、，,]',label.strip('、'))
    assert all(a) and len(a)==len(set(a)),label
    return tuple(sorted(a))

def only(rows,key):
    out={key(r):r for r in rows}
    assert len(rows)==len(out)
    return out

manifest=BASE/'assets/village-elections/manifest.json'
queue=BASE/'reports/village-backfill-queue.json'
official=BASE/'assets/village-precincts/2026-council-intake.json'
intake=read(official)
fmeta={r['ballot']:r for r in intake['files']}
meta=read(REPLAY/f'results-{COUNTY}/metrics-and-sources.json')
county,=[r for r in intake['counties'] if r['code']==COUNTY]
assert county['member']==meta['member'] and county['workbookSha256']==meta['memberSha256']
assert intake['sourceArchive']['sha256']==meta['zipSha256']
ballots=('plains','mountain')
tasks={}
formal={}
for ballot in ballots:
    dataset,=[s for s in read(manifest)['datasets'] if s['id']=='2026-council-'+ballot]
    assert not any(z['code']==COUNTY for z in dataset['counties']), 'review newly adopted village data'
    task,=[t for t in read(queue)['tasks'] if t['id']==f'village:2026-council-{ballot}:{COUNTY}']
    assert 'village_statistics' in task['fields']
    tasks[ballot]=task['id']
    fm=fmeta[ballot]
    p=BASE/fm['file']
    assert sha(p)==fm['sha256']
    d=read(p);assert (d['date'],d['office'],d['ballot'])==(DATE,'council',ballot)
    rows=[r for r in d['stations'] if r['countyCode']==COUNTY]
    assert len(rows)==STATIONS
    formal[ballot]=only(rows,key)

old=only(read(REPLAY/f'ref/{PRIOR}-station-ballot-statistics.json.gz'),key)
xls={}
for district in DISTRICTS:
    p=REPLAY/f'out-council/{COUNTY}-{district:02}-precinct.json.gz'
    for r in read(p):
        k=key(r)
        assert k not in xls
        xls[k]=r
assert xls.keys()==old.keys() and sum(len(d) for d in formal.values())==len(xls)==2*STATIONS
printed=defaultdict(set)
for k,r in xls.items():
    f=formal[r['electorate']][k]
    stats={x:r['statistics'][x] for x in FIELDS}
    assert f['unitId'] is None and f['scopeStatus']=='raw_scope_only_no_village_allocation'
    assert f['townOfficial']==r['townOriginal']==old[k]['town']
    assert f['statistics']==stats==old[k]['statistics']
    assert {a[0]:a[2] for a in f['votes']}==r['candidateVotes']
    assert f['sourceSheet']==r['originalSheet'] and f['sourceRow']==r['originalExcelRows'][0]
    assert f['continuationRows']==r['originalExcelRows'][1:]
    assert f['originalVillageLabel']==''.join(r['villageOriginalLines'])
    printed[k[0],r['townOriginal'],members(f['originalVillageLabel'])].add(k)

for f in ['new-original-report-unit-statistics.json.gz','scope-and-reporting-differences.json.gz','metrics-and-sources.json']:
    assert (LEGACY/f).read_bytes()==(REPLAY/f'results-{COUNTY}'/f).read_bytes(),f
units=read(REPLAY/f'results-{COUNTY}/new-original-report-unit-statistics.json.gz')
holds=read(REPLAY/f'results-{COUNTY}/scope-and-reporting-differences.json.gz')
assert (len(units),len(holds['prevConflict']),len(holds['held']),
        sum((u['statistics'] or {}).get('registered_voters',0)>0 for u in
            holds['held']+holds['prevConflict'])) == EXPECTED
candidate=[]
seen=set()
by=defaultdict(Counter)
for u in units:
    ballot=u['electorate']
    k=(u['contestId'],u['town'],tuple(u['originalMembers']))
    assert u['previousFullyMappedStatistics'] is None
    assert not u['verifiedExactElectionDayLegalNeighborhoodOrBoundary']
    assert len(k[2])==len(set(k[2]))
    group=[];votes=Counter();stats=Counter()
    for p in u['originalWorksheetSources']:
        sk=(k[0],p['station'])
        assert sk not in seen
        seen.add(sk)
        r=xls[sk]
        assert r['electorate']==ballot
        assert p['excelRows']==r['originalExcelRows'] and p['originalLabelLines']==r['villageOriginalLines']
        votes.update(r['candidateVotes'])
        stats.update({x:r['statistics'][x] for x in FIELDS})
        group.append(dict(station=p['station'],sheet=p['worksheet'],rows=p['excelRows'],originalLabelLines=p['originalLabelLines'],scopeEvidenceStatus=p['priorScopeStatus']))
    assert {(k[0],r['station']) for r in group}==printed[k]
    assert dict(votes)==u['priorCandidateVotes']==u['candidateVotes'] and dict(stats)==u['statistics']
    a,b,c,d=(stats[x] for x in FIELDS)
    assert 0<=b<=a and b==c+d and sum(votes.values())==c
    by[ballot].update(units=1,fields=4,validVotes=c,explicitZeroElectorate=int(a==0),composites=int(len(k[2])>1),precinctRows=len(group))
    candidate.append(dict(electionDate=DATE,nature='regular',office='council',ballot=ballot,
       countyCode=COUNTY,contestId=k[0],townOfficial=k[1],originalMembers=k[2],
       scopeType='original_composite_reporting_unit' if len(k[2])>1 else 'original_single_village_reporting_unit',
       targetFields=list(FIELDS),fullyMappedStatisticsBefore=None,statisticsAfter=dict(stats),
       candidateVotesControlOnly=dict(votes),priorPartialStatistics=u['previousPartiallyMappedStatistics'],
       priorCandidateSource=u['priorCandidateSource'],stationEvidence=group,taskId=tasks[ballot],
       unitId=None,mappingNotProposed=True,boundaryNotProposed=True))
assert len(seen)==sum(x['precinctRows'] for x in by.values())
OUT.mkdir()
f=OUT/'candidate-original-reporting-units-v2.json.gz'
f.write_bytes(gzip.compress((json.dumps(candidate,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode(),mtime=0))
record=dict(status='candidate_only',baselineMain=MAIN,sourceResearchPRs=[PRIOR,SOURCE],
   publishedPrecinctPR=904,officialIntakeSha256=sha(official),villageManifestSha256=sha(manifest),
   sources={'cec':{'status':'record','url':meta['workbook'],'zipSha256':meta['zipSha256'],
                    'member':meta['member'],'memberSha256':meta['memberSha256']},
            'taiwanvotes':{'status':'record','independence':'same-origin not independently verified'},
            'nccu':{'status':'unchecked'}},
   candidateFile=dict(path=f.name,sha256=sha(f),rows=len(candidate),fields=4*len(candidate)),
   reconciliation=dict(publishedPrecinctRows=len(xls),publishedPrecinctCandidateCells=sum(len(r['candidateVotes']) for r in xls.values()),
      sameExistingReportingUnits=meta['confirmedOldUnits'],oldGroupsNotResubmitted=meta['confirmedOldUnits'],
      byBallot=by,excludedGroups=EXPECTED[1]+EXPECTED[2],
      excludedPositiveElectorateGroups=EXPECTED[3],conflictGroupsNotOverwritten=EXPECTED[1],
      additionalPrecinctRows=0,newCandidateVoteCells=0,newLegalMappings=0,newExactBoundaries=0),
   taskIds=tasks,sourceArtifactSha256={p.name:sha(p) for p in LEGACY.glob('*.json*') if p.name in (
          'new-original-report-unit-statistics.json.gz','scope-and-reporting-differences.json.gz','metrics-and-sources.json')})
(OUT/'reporting-units-v2.json').write_text(json.dumps(record,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
print(json.dumps(record['reconciliation'],ensure_ascii=False))
