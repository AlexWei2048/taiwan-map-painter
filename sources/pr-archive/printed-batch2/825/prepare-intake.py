"""Read-only candidate preparation. First replay verify-county.py and reconcile-north.py."""
import collections, gzip, hashlib, json, pathlib, sys, zipfile
P=pathlib.Path
H=lambda b:hashlib.sha256(b).hexdigest()
K=['registered_voters','ballots_cast','valid_votes','invalid_votes']
base, baseline, output=sys.argv[1:]
b=P(baseline); out=P(output); out.mkdir(exist_ok=True)
read=lambda p:json.loads(P(p).read_bytes())
def write(n,a):
    blob=(json.dumps(a,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
    (out/n).write_bytes(gzip.compress(blob,mtime=0) if n.endswith('.gz') else blob)

def task(ballot): return f'village:2026-council-{ballot}:10017'
queue=read(b/'village-backfill-queue.json')
for ballot in ('plains','mountain'):
    assert sum(x['id']==task(ballot) for x in queue['tasks']+queue.get('discovery',[]))==1
assert not any('10017' in json.dumps(x,ensure_ascii=False) for x in read(b/'2026-council-reporting-intake.json')['files'])

meta=read('metrics-and-source.json')
for n in ('metrics-and-source.json','held-scope-and-group-differences.json.gz','new-report-unit-statistics.json.gz','partial-unit-replacements.json.gz'):
    assert P(n).read_bytes()==(P('results-10017')/n).read_bytes(),n
for path,sha in meta['referenceSha256'].items(): assert H(P(path).read_bytes())==sha,path
assert H(P('all-home.zip').read_bytes())==meta['zipSha256']
with zipfile.ZipFile('all-home.zip') as z: x=z.read(meta['member'])
assert H(x)==meta['memberSha256']
raw='cec-keelung-table-3-2.xls.gz'
(out/raw).write_bytes(gzip.compress(x,mtime=0))

rows=json.loads(gzip.decompress(P('new-report-unit-statistics.json.gz').read_bytes()))
batch='2026-keelung-indigenous-official-report-unit-statistics'
seen=set(); checks=[]; groups=collections.defaultdict(list)
for r in rows:
    contest=r['contestId']; d=int(contest.split(':')[-1]); assert d in (8,9)
    ballot=('plains','mountain')[d-8]
    assert (r['electionDate'],r['office'],r['countyCode'])==('2026-11-28','council','10017')
    labels=r['originalMemberLabels']; assert len(labels)>=1 and r['priorUnit'] is None
    s=r['statistics']; v=r['candidateVotes']; tv=r['taiwanVotesPrior']
    assert set(s)==set(K) and all(type(x) is int and x>=0 for x in [*s.values(),*v.values()])
    assert v==tv['candidateVotes'] and s[K[0]]>=s[K[1]]==s[K[2]]+s[K[3]] and sum(v.values())==s[K[2]]
    evidence=[]
    for a in r['worksheetRows']:
        key=(d,a['station'])
        assert a['sheet']==f'第{d}選舉區' and key not in seen
        assert len(a['excelRows'])==len(a['rawLabelLines'])
        seen.add(key)
        evidence.append(dict(station=a['station'],sheet=a['sheet'],rows=a['excelRows'],originalLabelLines=a['rawLabelLines'],scopeEvidenceStatus=a['priorScopeState']))
    statkey=H(json.dumps([contest,r['town'],labels,sorted(k['station'] for k in evidence)],ensure_ascii=False).encode())[:24]
    checks.extend([dict(id=statkey,kind='turnout',electorate=s[K[0]],cast=s[K[1]],valid=s[K[2]],invalid=s[K[3]]),
                   dict(id=statkey+'-votes',kind='sum',parts=list(v.values()),total=s[K[2]])])
    groups[ballot].append(dict(electionDate=r['electionDate'],office='council',nature='regular',ballot=ballot,contestId=contest,countyCode='10017',townOfficial=r['town'],unitId=None,originalMembers=labels,scopeType=('original_single_village_reporting_unit' if len(labels)==1 else 'original_combined_village_reporting_unit'),scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',boundaryNotProposed=True,mappingNotProposed=True,candidateVotesControlOnly=v,statisticsAfter=s,priorPartialStatistics=None,fullyMappedStatisticsBefore=None,oldPartialDifferences={},targetFields=K,stationEvidence=evidence,taskId=task(ballot),originalWorkbook=meta['member'],workbookSha256=meta['memberSha256'],sourceArchiveSha256=meta['zipSha256'],priorCandidateSource=tv,evidenceIds=[f'cec-d{d:02}'],reportingKey=statkey))

assert {k:len(v) for k,v in groups.items()}=={'plains':53,'mountain':68} and sum(len(x) for x in groups.values())==121
candidates=[]; reviews=[]
for ballot, units in sorted(groups.items()):
    n=f'candidate-keelung-{ballot}-reporting.json.gz'
    candidates.append(n)
    write(n,dict(schemaVersion=1,date='2026-11-28',office='council',ballot=ballot,countyCode='10017',grain='original_printed_reporting_unit_not_legal_village_mapping',scopeStatus='partial_coverage_no_legal_assignment',sourceArchive={'url':meta['workbook'],'sha256':meta['zipSha256']},statisticsFields=K,units=units))
    reviews.append(dict(ballot=ballot,units=len(units),statisticsFields=len(units)*4,candidateVoteIncrement=0))
assert sum(sum(x['statisticsAfter']['valid_votes'] for x in v) for v in groups.values())==638
assert len({x['reportingKey'] for v in groups.values() for x in v})==121
recon='keelung-intake-reconciliation.json'
write(recon,dict(ballots=reviews,allStationBallotsReplayed=576,priorReportingUnitsCheckedNotResubmitted=161,held=32,heldElectoratePositive=4,partialReplacementsNotProposed=9,explicitZero=33,composite=9,validVotesControlOnly=638,stationBallotsInCandidates=len(seen)))
files=[(raw,'raw'),*( (n,'candidate') for n in candidates),(recon,'reconciliation'),('new-report-unit-statistics.json.gz','structured'),('held-scope-and-group-differences.json.gz','remaining'),('partial-unit-replacements.json.gz','remaining'),('metrics-and-source.json','evidence'),('reference-inputs.tsv','evidence'),('fetch-inputs.sh','replay'),('prepare-intake.py','replay'),('reconcile-north.py','replay'),('verify-county.py','replay')]
write('research-package.json',dict(schemaVersion=2,batchId=batch,baseSha=base,owner='eggroll',
 tasks=[dict(queue='village-regular',taskId=task(ballot),scope='基隆市2026-11-28原住民议员原印四项，按票种，不作法定映射',state='ready') for ballot in sorted(groups)],
 files=[dict(path=n,role=role,sha256=H(((out/n) if role in ('raw','candidate','reconciliation') else P(n)).read_bytes())) for n,role in files],
 evidence=[dict(id=f'cec-d{d:02}',rawPath=raw,url=meta['workbook'],locator=f'{meta["member"]} / 第{d}選舉區，第3行候选人表头；候选附逐组物理行',memberSha256=meta['memberSha256'],primary=dict(cec='record',taiwanvotes='record',nccu='unchecked'),scopeNote='TaiwanVotes只有同口径候选票及标签，不能独立证实四项统计；政大同口径未核。') for d in (8,9)],
 checks=checks,candidates=[],specializedCandidates=candidates,remaining=['161组重核不重提；32组范围未对应继续隔离（4组有选民）；9组旧部分统计替换暂不纳入本候选，砂子里两票种原值不覆盖。','不新增候选票、法定村里映射和历史边界；专用原印统计层待验。']))
