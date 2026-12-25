"""Read-only specialized candidate generator. Run verify-county.py and chiayi.py first."""
import collections, gzip, hashlib, json, pathlib, sys, zipfile
P=pathlib.Path
H=lambda b:hashlib.sha256(b).hexdigest()
K=['registered_voters','ballots_cast','valid_votes','invalid_votes']
base=sys.argv[1]; out=P(sys.argv[2]); out.mkdir(exist_ok=True)
task='village:2026-council-mountain:10010'
read=lambda p:json.loads(P(p).read_bytes())
def write(n,a):
    b=(json.dumps(a,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
    (out/n).write_bytes(gzip.compress(b,mtime=0) if n.endswith('.gz') else b)
q=read('base/village-backfill-queue.json')
assert sum(t['id']==task for t in q['tasks']+q.get('discovery',[]))==1
prod=read('base/2026-council-reporting-intake.json')
assert not any('10010' in json.dumps(x,ensure_ascii=False) for x in prod['files'])
meta=read('metrics-and-source.json')
for n in ['metrics-and-source.json','held-original-and-prior-labels.json.gz','new-reporting-unit-statistics.json.gz']:
    assert P(n).read_bytes()==(P('results-chiayi')/n).read_bytes(),n
assert H(P('all-home.zip').read_bytes())==meta['zipSha256']
with zipfile.ZipFile('all-home.zip') as z:
    x=z.read(meta['member'])
assert H(x)==meta['memberSha256']
(out/'cec-chiayi-county-table-3-2.xls.gz').write_bytes(gzip.compress(x,mtime=0))
rows=json.loads(gzip.decompress(P('new-reporting-unit-statistics.json.gz').read_bytes()))
assert len(rows)==148 and len({(r['town'], tuple(r['originalReportedMemberLabels'])) for r in rows})==148
seen=set(); records=[]; checks=[]; controls=collections.Counter()
for r in rows:
    assert (r['contestId'],r['electorate'],r['countyCode'])==('council:10010:07','mountain','10010')
    s=r['statistics']; v=r['candidateVotes']; tv=r['priorTaiwanVotes']; assert v==tv['candidateVotes']
    assert all(type(i) is int and i>=0 for i in [*s.values(),*v.values()])
    assert s[K[0]]>=s[K[1]]==s[K[2]]+s[K[3]] and sum(v.values())==s[K[2]]
    evidence=[]
    for k in r['originalRows']:
        assert k['sheet']=='第7選舉區' and k['station'] not in seen and len(k['excelRows'])==len(k['rawLabels'])
        seen.add(k['station'])
        evidence.append(dict(station=k['station'],sheet=k['sheet'],rows=k['excelRows'],originalLabelLines=k['rawLabels'],scopeEvidenceStatus=k['priorScopeState']))
    labels=r['originalReportedMemberLabels']
    statkey=H(json.dumps([r['contestId'],r['town'],labels,sorted(k['station'] for k in evidence)],ensure_ascii=False).encode())[:24]
    checks.extend([dict(id=statkey,kind='turnout',**dict(zip(['electorate','cast','valid','invalid'],(s[k] for k in K)))),dict(id=statkey+'-votes',kind='sum',parts=list(v.values()),total=s[K[2]])])
    records.append(dict(electionDate=r['electionDate'],office='council',nature='regular',ballot='mountain',contestId=r['contestId'],countyCode='10010',townOfficial=r['town'],unitId=None,originalMembers=labels,scopeType='original_single_village_reporting_unit' if len(labels)==1 else 'original_combined_village_reporting_unit',scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',boundaryNotProposed=True,mappingNotProposed=True,candidateVotesControlOnly=v,statisticsAfter=s,priorPartialStatistics=None,fullyMappedStatisticsBefore=None,oldPartialDifferences={},targetFields=K,stationEvidence=evidence,taskId=task,originalWorkbook=meta['member'],workbookSha256=meta['memberSha256'],sourceArchiveSha256=meta['zipSha256'],priorCandidateSource={'file':'772-public-original-units.json.gz','csvLine':tv['csvLine'],'originalScopeLabel':tv['originalScopeLabel']},evidenceIds=['cec-d07'],reportingKey=statkey))
    controls.update(s)
st=dict(units=len(records),statisticsFields=4*len(records),sourceStationBallots=len(seen),explicitZero=sum(not x['statisticsAfter'][K[0]] for x in records),composite=sum(len(x['originalMembers'])>1 for x in records),totals=controls,notResubmittedPriorResearchUnits=155,heldComparisons=80,heldPositiveElectorate=3,overallStationBallotsReplayed=540)
assert (st['explicitZero'],st['composite'],controls['valid_votes'])==(130,10,39)
candidate='candidate-chiayi-county-mountain-reporting.json.gz'
write(candidate,dict(schemaVersion=1,date='2026-11-28',office='council',ballot='mountain',countyCode='10010',grain='original_printed_reporting_unit_not_legal_village_mapping',scopeStatus='partial_coverage_no_legal_assignment',sourceArchive={'url':meta['zipUrl'],'sha256':meta['zipSha256']},statisticsFields=K,units=records))
write('chiayi-intake-reconciliation.json',st)
files=[('cec-chiayi-county-table-3-2.xls.gz','raw'),(candidate,'candidate'),('chiayi-intake-reconciliation.json','reconciliation'),('new-reporting-unit-statistics.json.gz','structured'),('held-original-and-prior-labels.json.gz','remaining'),('metrics-and-source.json','evidence'),('reference-inputs.tsv','evidence'),('prepare-chiayi-intake.py','replay'),('chiayi.py','replay'),('verify-county.py','replay')]
write('research-package.json',dict(schemaVersion=2,batchId='2026-chiayi-county-mountain-official-report-unit-statistics',baseSha=base,owner='eggroll',tasks=[dict(queue='village-regular',taskId=task,scope='嘉义县第7选区2026-11-28山地议员原印范围四项；不认证村里映射',state='ready')],files=[dict(path=n,role=role,sha256=H(((out/n) if role in ('raw','candidate','reconciliation') else P(n)).read_bytes())) for n,role in files],evidence=[dict(id='cec-d07',rawPath='cec-chiayi-county-table-3-2.xls.gz',url=meta['zipUrl'],locator=f'{meta["member"]} / 第7選舉區；表头第3行；物理行逐组附录',memberSha256=meta['memberSha256'],primary=dict(cec='record',taiwanvotes='record',nccu='unchecked'),scopeNote='中选会四项及票格；TaiwanVotes仅候选票和原印标签，不是等范围四项独立原证。')],checks=checks,candidates=[],specializedCandidates=[candidate],remaining=['155组既有研究范围不重复交；80组保持原隔离（3组原印有选民，尚未获本包正式裁定）。','不认证法定村里映射、历史边界或候选票新增；政大同口径未核。']))
print(st)
