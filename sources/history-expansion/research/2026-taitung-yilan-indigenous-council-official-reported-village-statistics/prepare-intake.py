"""Package #820 already researched original reporting units. No production writes."""
from pathlib import Path as P
import collections, gzip, hashlib, json, sys, zipfile
base, bd, od=sys.argv[1:]
b,out=P(bd),P(od)
out.mkdir(exist_ok=True)
H=lambda x:hashlib.sha256(x).hexdigest()
def read(p): return json.loads(P(p).read_bytes())
def gzread(p): return json.loads(gzip.decompress(P(p).read_bytes()))
def write(n,a):
    buf=(json.dumps(a,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
    (out/n).write_bytes(gzip.compress(buf,mtime=0) if n.endswith('.gz') else buf)

K=['registered_voters','ballots_cast','valid_votes','invalid_votes']
BATCH='2026-taitung-yilan-indigenous-council-official-reported-village-statistics'
task=lambda c,bl:f'village:2026-council-{bl}:{c}'
q=read(b/'village-backfill-queue.json')
keys={a['id'] for k in ('tasks','discovery') for a in q.get(k,[])}
prod=read(b/'2026-council-reporting-intake.json')['files']
zpath=P('all-home.zip')
archive_sha=H(zpath.read_bytes())
files=[('fetch-inputs.sh','replay'),('reference-inputs.tsv','evidence'),('verify-county-scratch.py','replay'),('eastern-reconcile.py','replay'),('prepare-intake.py','replay')]
outputs=set()
checks=[]; tasks=[]; evidence=[]; candidates=[]; recap=[]
for c, gates, ref_pr in [('10002',(255,872,4681),807),('10014',(278,472,39581),806)]:
    assert not any(c in json.dumps(x,ensure_ascii=False) for x in prod)
    for n,role in [('metrics-and-sources.json','evidence'),('new-report-unit-statistics.json.gz','structured'),('retain-coverage-differences.json.gz','remaining')]:
        p=f'{c}-{n}'
        assert P(p).read_bytes()==(P('out-eastern')/p).read_bytes(),p
        files.append((p,role))
    m=read(f'{c}-metrics-and-sources.json')
    assert (m['newReportingUnits'],m['stationsByBallotCompared'],m['newEffective'])==gates
    for p,s in m['referenceHashes'].items():assert H(P(p).read_bytes())==s
    assert archive_sha==m['zipSha256']
    with zipfile.ZipFile(zpath) as z: wb=z.read(m['member'])
    assert H(wb)==m['memberSha256']
    raw=f'cec-{c}-table-3-2.xls.gz'
    (out/raw).write_bytes(gzip.compress(wb,mtime=0))
    files.append((raw,'raw'));outputs.add(raw)
    groups=collections.defaultdict(list); seen=set(); ds=set()
    for x in gzread(f'{c}-new-report-unit-statistics.json.gz'):
        bl=x['electorate']; cid=x['contestId']; d=int(cid.split(':')[-1]); ds.add(d)
        assert x['countyCode']==c and cid.startswith(f'council:{c}:') and x['electionDate']=='2026-11-28'
        assert bl in ('plains','mountain') and task(c,bl) in keys and x['priorStatistics'] is None and x['priorResearchPR']==ref_pr
        s=x['statistics']; votes=x['candidateVotes']; labels=x['originalReportedMemberLabels']
        assert set(s)==set(K) and all(type(i) is int and i>=0 for i in [*s.values(),*votes.values()])
        assert s[K[0]]>=s[K[1]]==s[K[2]]+s[K[3]] and sum(votes.values())==s[K[2]] and votes==x['villageCandidatePrior']
        ss=[]
        for a in x['originalStationRows']:
            key=(d,a['station'])
            assert a['originalSheet']==f'第{d}選舉區' and key not in seen and len(a['originalExcelRows'])==len(a['villageOriginalLines'])
            seen.add(key)
            ss.append(dict(station=a['station'],sheet=a['originalSheet'],rows=a['originalExcelRows'],originalLabelLines=a['villageOriginalLines']))
        assert ss and labels
        ident=H(json.dumps([cid,x['town'],labels,sorted(a['station'] for a in ss)],ensure_ascii=False).encode())[:24]
        checks.extend([dict(id=ident,kind='turnout',**dict(zip(('electorate','cast','valid','invalid'),(s[k] for k in K)))),
                       dict(id=ident+'-votes',kind='sum',parts=list(votes.values()),total=s[K[2]])])
        groups[bl].append(dict(electionDate=x['electionDate'],office='council',nature='regular',ballot=bl,contestId=cid,countyCode=c,townOfficial=x['town'],unitId=None,
            originalMembers=labels,scopeType='original_single_village_reporting_unit' if len(labels)==1 else 'original_combined_village_reporting_unit',
            scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',boundaryNotProposed=True,mappingNotProposed=True,
            candidateVotesControlOnly=votes,statisticsAfter=s,priorPartialStatistics=None,fullyMappedStatisticsBefore=None,oldPartialDifferences={},targetFields=K,
            stationEvidence=ss,taskId=task(c,bl),originalWorkbook=m['member'],workbookSha256=m['memberSha256'],sourceArchiveSha256=archive_sha,
            priorCandidateSource={'file':f'{ref_pr}-village-original-votes-and-evidence.json.gz','exactMembers':labels,'town':x['town'],'contestId':cid},
            evidenceIds=[f'cec-{c}-d{d:02}'],reportingKey=ident))
    assert sum(map(len,groups.values()))==gates[0]
    for bl,units in sorted(groups.items()):
        tasks.append(dict(queue='village-regular',taskId=task(c,bl),scope='2026-11-28原住民议员原印四项；不认证法定辖里',state='ready'))
        n=f'candidate-{c}-{bl}-reporting.json.gz'; candidates.append(n);outputs.add(n);files.append((n,'candidate'))
        write(n,dict(schemaVersion=1,date='2026-11-28',office='council',ballot=bl,countyCode=c,grain='original_printed_reporting_unit_not_legal_village_mapping',
              scopeStatus='partial_coverage_no_legal_assignment',sourceArchive={'url':m['workbook'],'sha256':archive_sha},statisticsFields=K,units=units))
        recap.append(dict(countyCode=c,ballot=bl,units=len(units),fourFields=4*len(units),explicitZero=sum(not v['statisticsAfter'][K[0]] for v in units),
                         composite=sum(len(v['originalMembers'])>1 for v in units),stations=sum(len(v['stationEvidence']) for v in units),validControl=sum(v['statisticsAfter'][K[2]] for v in units)))
    for d in sorted(ds):
        evidence.append(dict(id=f'cec-{c}-d{d:02}',rawPath=raw,url=m['workbook'],memberSha256=m['memberSha256'],
            locator=f'{m["member"]} / 第{d}選舉區；按候选逐组物理行',
            primary=dict(cec='record',taiwanvotes='record',nccu='unchecked'),
            scopeNote='TaiwanVotes经固定旧研究转录只对比标签及候选票，与中选会可能同源，不独立支持四项或法定辖里。'))
n='eastern-intake-reconciliation.json'; outputs.add(n); files.append((n,'reconciliation'))
write(n,dict(groups=recap,allStationBallotsReplayed=1344,oldYilanConfirmedNotResubmitted=193,yilanDifferent=3,yilanOnlyInWorkbook=32))
assert len({x['id'] for x in checks})==2*533
write('research-package.json',dict(schemaVersion=2,batchId=BATCH,owner='eggroll',baseSha=base,tasks=tasks,
    files=[dict(path=n,role=r,sha256=H(((out/n) if n in outputs else P(n)).read_bytes())) for n,r in files],
    evidence=evidence,checks=checks,candidates=[],specializedCandidates=candidates,
    remaining=['宜兰193组既有研究核实但不重提；3组差异及32组原表单边不导入。','不确认当届法定辖里、准确边界，不新增逐所或村里票格；正式入库前重新检查本县对应分片。']))
