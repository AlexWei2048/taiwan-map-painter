"""Read-only candidate preparation. First replay verify-county.py and reconcile-nantou.py."""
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

def task(ballot,town): return f'village:2026-council-{ballot}:10008:source:2026-mayor:10008:{town}'
queue=read(b/'village-backfill-queue.json')
taskids={x['id'] for x in queue['tasks']+queue.get('discovery',[])}
formal={}
for ballot in ('plains','mountain'):
    f=read(b/(ballot+'.json'))
    assert (f['countyCode'],f['electionDate'],f['ballot'])==('10008','2026-11-28',ballot)
    formal[ballot]=f['units']
assert not any('10008' in json.dumps(x,ensure_ascii=False) for x in read(b/'2026-council-reporting-intake.json')['files'])

meta=read('metrics-and-source.json')
for n in ('metrics-and-source.json','held-scope-and-group-differences.json.gz','new-report-unit-statistics.json.gz','partial-unit-replacements.json.gz'):
    assert P(n).read_bytes()==(P('results')/n).read_bytes(),n
for path,sha in meta['referenceSha256'].items(): assert H(P(path).read_bytes())==sha,path
assert H(P('all-home.zip').read_bytes())==meta['zipSha256']
with zipfile.ZipFile('all-home.zip') as z: x=z.read(meta['member'])
assert H(x)==meta['memberSha256']
raw='cec-nantou-table-3-2.xls.gz'
(out/raw).write_bytes(gzip.compress(x,mtime=0))

rows=json.loads(gzip.decompress(P('new-report-unit-statistics.json.gz').read_bytes()))
batch='2026-nantou-indigenous-official-report-unit-statistics'
seen=set(); checks=[]; groups=collections.defaultdict(list); overlaps=[]
for r in rows:
    contest=r['contestId']; d=int(contest.split(':')[-1]); assert d in (6,7,8)
    ballot='plains' if d==6 else 'mountain'
    assert (r['electionDate'],r['office'],r['countyCode'])==('2026-11-28','council','10008')
    labels=r['originalMemberLabels']; assert len(labels)>=1 and r['priorUnit'] is None
    s=r['statistics']; v=r['candidateVotes']; tv=r['taiwanVotesPrior']
    assert set(s)==set(K) and all(type(x) is int and x>=0 for x in [*s.values(),*v.values()])
    assert v==tv['candidateVotes'] and s[K[0]]>=s[K[1]]==s[K[2]]+s[K[3]] and sum(v.values())==s[K[2]]
    stations={x['station'] for x in r['worksheetRows']}
    matched=[]
    for current in formal[ballot]:
        if current['contestId']!=contest: continue
        current_stations={str(x).zfill(4) for x in current.get('stationIds',[]) or []}
        current_stations.update(str(x['id']).zfill(4) for x in current.get('stationEvidence',[]) if x.get('id') is not None)
        station_match=stations & current_stations
        label_match=set(labels)&({current.get('nameOfficial')}|set(current.get('printedVillageLabels',[]) or [])) if current.get('townOfficial')==r['town'] else set()
        if station_match or label_match:
            matched.append(dict(id=current['id'],unitType=current['unitType'],mainStations=sorted(current_stations),
                               mainStatistics=current['statistics'],mainVotes=current['votes'],
                               stationIntersection=sorted(station_match),labelIntersection=sorted(label_match)))
    if matched:
        overlaps.append(dict(candidate=r,formalMatches=matched,importCandidate=False))
        continue
    assert not any(s.values()) and not any(v.values())
    assert task(ballot,r['town']) in taskids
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
    groups[ballot].append(dict(electionDate=r['electionDate'],office='council',nature='regular',ballot=ballot,contestId=contest,countyCode='10008',townOfficial=r['town'],unitId=None,originalMembers=labels,scopeType=('original_single_village_reporting_unit' if len(labels)==1 else 'original_combined_village_reporting_unit'),scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',boundaryNotProposed=True,mappingNotProposed=True,candidateVotesControlOnly=v,statisticsAfter=s,priorPartialStatistics=None,fullyMappedStatisticsBefore=None,oldPartialDifferences={},targetFields=K,stationEvidence=evidence,taskId=task(ballot,r['town']),originalWorkbook=meta['member'],workbookSha256=meta['memberSha256'],sourceArchiveSha256=meta['zipSha256'],priorCandidateSource=tv,evidenceIds=[f'cec-d{d:02}'],reportingKey=statkey))

assert {k:len(v) for k,v in groups.items()}=={'plains':50,'mountain':23} and len(overlaps)==21
candidates=[]; reviews=[]
for ballot, units in sorted(groups.items()):
    n=f'candidate-nantou-{ballot}-reporting.json.gz'
    candidates.append(n)
    write(n,dict(schemaVersion=1,date='2026-11-28',office='council',ballot=ballot,countyCode='10008',grain='original_printed_reporting_unit_not_legal_village_mapping',scopeStatus='partial_coverage_no_legal_assignment',sourceArchive={'url':meta['workbook'],'sha256':meta['zipSha256']},statisticsFields=K,units=units))
    reviews.append(dict(ballot=ballot,units=len(units),statisticsFields=len(units)*4,candidateVoteIncrement=0))
assert sum(sum(x['statisticsAfter']['valid_votes'] for x in v) for v in groups.values())==0
assert len({x['reportingKey'] for v in groups.values() for x in v})==73
recon='nantou-intake-reconciliation.json'
write('current-main-overlaps.json',dict(baseSha=base,formalPathTemplate='assets/village-elections/2026-council-{ballot}/10008.json',formalSha256={bl:H((b/(bl+'.json')).read_bytes()) for bl in formal},found=overlaps))
write(recon,dict(ballots=reviews,allStationBallotsReplayed=992,priorReportingUnitsCheckedNotResubmitted=369,oldHeld=96,oldHeldElectoratePositive=5,partialReplacementsNotProposed=2,additionalHeldMainOverlap=21,explicitZero=73,validVotesControlOnly=0,stationBallotsInCandidates=len(seen)))

files=[(raw,'raw'),*( (n,'candidate') for n in candidates),(recon,'reconciliation'),('current-main-overlaps.json','reconciliation'),('new-report-unit-statistics.json.gz','structured'),('held-scope-and-group-differences.json.gz','remaining'),('partial-unit-replacements.json.gz','remaining'),('metrics-and-source.json','evidence'),('reference-inputs.tsv','evidence'),('fetch-inputs.sh','replay'),('prepare-intake.py','replay'),('reconcile-nantou.py','replay'),('verify-county.py','replay')]
write('research-package.json',dict(schemaVersion=2,batchId=batch,baseSha=base,owner='eggroll',
 tasks=[dict(queue='village-regular',taskId=key,scope='南投县2026-11-28原住民议员原印明确零，不作法定映射',state='ready') for key in sorted({x['taskId'] for units in groups.values() for x in units})],
 files=[dict(path=n,role=role,sha256=H(((out/n) if role in ('raw','candidate','reconciliation') else P(n)).read_bytes())) for n,role in files],
 evidence=[dict(id=f'cec-d{d:02}',rawPath=raw,url=meta['workbook'],locator=f'{meta["member"]} / 第{d}選舉區，第3行候选人表头；候选附逐组物理行',memberSha256=meta['memberSha256'],primary=dict(cec='record',taiwanvotes='record',nccu='unchecked'),scopeNote='TaiwanVotes只有同口径候选票及标签，不能独立证实四项统计；政大同口径未核。') for d in (6,7,8)],
 checks=checks,candidates=[],specializedCandidates=candidates,remaining=['369组重核不重提；原96组范围未对应继续隔离（5组有选民）；现行正式层命中21组另隔离。明德、鱼池两项旧部分值替换不纳入，正式未定位所保持不变。','不新增候选票、法定村里映射和历史边界；专用原印统计层待验。']))
