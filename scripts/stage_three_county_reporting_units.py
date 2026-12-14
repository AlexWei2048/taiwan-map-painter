#!/usr/bin/env python3
"""Stage the fixed independently verified 904-unit artifact on a disposable candidate checkout."""
import argparse,collections,hashlib,json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
BASE='43d2de0f4c3e6714f76fb08f20e9268967f8c26d'
GRAIN='original_printed_reporting_unit_not_legal_village_mapping'
DATE='2026-11-28'
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
DIGESTS={
 'verified-original-reporting-units-candidate.json':'04402fbe5eec66e8c9a0e881fd6ed89370b885a081f2be485807f2a5282ab323',
 'held-old-partial-differences.json':'0d074667f12c45a98e83b955ef91e17ca135718c22159b1373d89137b0dc2394',
 'verification.json':'a015565907140a1b7aac82340bff475f76314c583424ad41e1594183e5525e15'
}
EXPECTED={('10007','plains'):238,('10007','mountain'):164,('67000','plains'):109,('67000','mountain'):118,('68000','plains'):98,('68000','mountain'):169}
INTAKE='assets/village-precincts/2026-council-reporting-intake.json'
HELD='sources/villages/2026-council-reporting-held.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):return json.loads((ROOT/p).read_bytes())
def write(p,obj,pretty=False):
    f=ROOT/p
    f.write_text(json.dumps(obj,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n',encoding='utf-8')
    return sha(f.read_bytes())
def insert(p,old,new):
    f=ROOT/p;s=f.read_text()
    assert s.count(old)==1,(p,old[:100])
    f.write_text(s.replace(old,new),encoding='utf-8')
def stats(rows):
    return dict(rows=len(rows),statisticsFields=4*len(rows),stationRows=sum(len(x['stationEvidence']) for x in rows),
        controls=sum(len(x['candidateVotesControlOnly']) for x in rows),zero=sum(x['statisticsAfter']['registered_voters']==0 for x in rows),
        combined=sum(len(x['originalMembers'])>1 for x in rows),noPriorPartial=sum(x['priorPartialStatistics'] is None for x in rows),
        samePriorPartial=sum(x['priorPartialStatistics'] is not None and not x['oldPartialDifferences'] for x in rows))
def main():
    p=argparse.ArgumentParser();p.add_argument('artifact',type=Path);a=p.parse_args()
    data={}
    for name,h in DIGESTS.items():
        raw=(a.artifact/name).read_bytes();assert sha(raw)==h,name;data[name]=json.loads(raw)
    receipt=data['verification.json'];ready=data['verified-original-reporting-units-candidate.json'];held=data['held-old-partial-differences.json']
    assert receipt['status']=='independent_official_replay_candidate_only' and receipt['productionWrites']==0
    assert receipt['candidateSha256']==DIGESTS['verified-original-reporting-units-candidate.json']
    assert receipt['heldSha256']==DIGESTS['held-old-partial-differences.json']
    assert len(ready)==896 and len(held)==8
    assert all(not x['oldPartialDifferences'] for x in ready) and all(x['oldPartialDifferences'] for x in held)
    assert all(x['unitId'] is None and x['scopeStatus']==GRAIN for x in ready+held)
    m=read('assets/village-elections/manifest.json');q=read('reports/village-backfill-queue.json')
    for code,b in EXPECTED:
        d,=[d for d in m['datasets'] if d['id']=='2026-council-'+b]
        assert not any(c['code']==code for c in d['counties'])
        t,=[t for t in q['tasks'] if t['id']=='village:2026-council-'+b+':'+code]
        assert t['state']=='pending' and 'village_statistics' in t['fields']
    old=read('assets/village-precincts/2026-council-intake.json')
    assert old['totals']['voteCells']==168289 and old['totals']['stationRows']==29804
    assert old['sourceArchive']==receipt['officialArchive']
    for b,blob in [('plains','38caba621d1056acc6e774a3e0a495db573bde1b'),('mountain','1ac5da0ed63c883e05febf19b23e7095f9e10db8')]:
        f,=[x for x in old['files'] if x['ballot']==b];raw=(ROOT/f['file']).read_bytes()
        assert sha(raw)==f['sha256']
        assert hashlib.sha1(('blob %d\0'%len(raw)).encode()+raw).hexdigest()==blob
    assert not (ROOT/INTAKE).exists() and not (ROOT/HELD).exists()
    files=[]
    for (code,b),count in EXPECTED.items():
        rows=[x for x in ready if x['countyCode']==code and x['ballot']==b];assert len(rows)==count
        file='assets/village-precincts/2026-council-reporting-'+code+'-'+b+'.json';assert not (ROOT/file).exists()
        digest=write(file,dict(schemaVersion=1,date=DATE,office='council',countyCode=code,ballot=b,grain=GRAIN,
            sourceArchive=receipt['officialArchive'],statisticsFields=list(FIELDS),scopeStatus='partial_coverage_no_legal_assignment',
            units=rows))
        files.append(dict(countyCode=code,ballot=b,file=file,sha256=digest,counts=stats(rows),
            heldRows=sum(x['countyCode']==code and x['ballot']==b for x in held)))
    hd=write(HELD,held)
    manifest=dict(schemaVersion=1,date=DATE,office='council',baselineMain=BASE,grain=GRAIN,
        sourceArchive=receipt['officialArchive'],files=files,totals=stats(ready),
        held=dict(file=HELD,sha256=hd,counts=stats(held)),excludedEarlierConflictGroups=44,
        acceptance=dict(pr=912,head='6017fa963aea38f31b8d35b396c1dea365ffbedf',run=49208911718,artifact=16716335171,
            artifactSha256='00b766d8034806ee84d1868e2971d3b0abac66d427fb739feb3c382b64c24e56',candidateSha256=receipt['candidateSha256'],
            heldSha256=receipt['heldSha256'],researchPRs=[828,830,832]),
        priorSourceStatus=dict(cec='record',nccu='unchecked',taiwanvotes='same_origin_not_independently_verified'),
        newVillageVoteCells=0,newLegalMappings=0,newExactBoundaries=0,
        limitations=['partial original printed statistics only','407 same-valued prior partial groups; no repeated research increment',
            '489 groups with no prior partial statistic','8 held old partial differences and 44 earlier conflicts preserved',
            'no complete village shard, no task closure, no geographical allocation'])
    assert manifest['totals']['statisticsFields']==3584 and manifest['totals']['noPriorPartial']==489 and manifest['totals']['samePriorPartial']==407
    write(INTAKE,manifest,True)
    insert('scripts/village-evaluation.cjs'," report.mayorPrecinctIntake=mayorIntake;",""" report.mayorPrecinctIntake=mayorIntake;
 const printed=require('./council-reporting-unit-audit.cjs').audit(read);
 for(const r of regular){
  if(r.year!==2026||r.office!=='council')continue;
  const g=printed.groups[r.countyCode+':'+r.ballot];if(!g)continue;
  if(r.file||r.state!=='missing')throw Error('复核原印统计与正式村里分片重叠 '+r.id);
  r.reportingUnitsFile=g.file;r.reportingUnitRows=g.rows;r.reportingStatisticsFields=g.statisticsFields;
  r.reportingGrain=printed.grain;r.status.statistics='partial_verified';r.state='partial';
  const task=tasks.find(t=>t.id==='village:'+r.id);if(!task||!task.fields.includes('village_statistics'))throw Error('原印统计任务键不符 '+r.id);
  task.reportingUnitsFile=g.file;task.reportingUnitRows=g.rows;task.reportingStatisticsFields=g.statisticsFields;
 }
 report.councilPrintedReportingUnits=printed;
 summary.push('','## 2026三县市少数民族议员原印统计单元','',
  '原印统计组 '+printed.rows+'，四项统计 '+printed.statisticsFields+'；其中原无部分统计 '+printed.noPriorPartial+' 组，旧部分统计同值 '+printed.samePriorPartial+' 组。保留 '+printed.heldRows+' 组旧值差异及44组此前冲突；不分配村里，不改变票数、正式映射及当届准确边界。','',
  '[原印统计验收清单](../'+printed.file+')');""")
    insert('scripts/village-evaluation.cjs',"mayor2026PrecinctStationRows:mayorIntake.stationRows}","mayor2026PrecinctStationRows:mayorIntake.stationRows,council2026PrintedReportingUnits:printed.rows,council2026PrintedStatisticsFields:printed.statisticsFields,council2026PrintedNoPriorPartialGroups:printed.noPriorPartial,council2026PrintedSamePriorPartialGroups:printed.samePriorPartial,council2026PrintedHeldGroups:printed.heldRows}")
    insert('history-coverage.js',"  if(!r.file||r.state==='error'){",r"""  if(r.reportingUnitsFile&&/^assets\/village-precincts\/2026-council-reporting-\d{5}-(plains|mountain)\.json$/.test(r.reportingUnitsFile)){
   const link=element('a','原印统计单元 · '+r.reportingUnitRows+' 组、'+r.reportingStatisticsFields+' 项投票统计（JSON）');
   link.href=r.reportingUnitsFile;link.download=r.reportingUnitsFile.split('/').pop();detail.append(link);
   detail.append(element('p','仅为已核实原表统计范围；不等于完整村里票表、法定辖里映射或历史边界。','data-help'));
  }
  if(!r.file||r.state==='error'){""")
    insert('history-loader.js'," versions['history-villages.js']='20261214-inset-caption-band1';"," versions['history-villages.js']='20261214-inset-caption-band1';\n versions['history-coverage.js']='20261214-reporting-statistics1';")
    insert('index.html','history-loader.js?v=20261214-inset-caption-band1','history-loader.js?v=20261214-reporting-statistics1')
    ledger=read('sources/villages/research-ledger.json')
    for task in ledger['tasks']:
        if task.get('candidateIntegrationPR')==910:
            assert task['state']=='original_replay_passed_staged_pending_release_ci'
            task['previousState']=task['state'];task['state']='merged_deployed_live_verified'
            task['remaining']=[x for x in task['remaining'] if x not in ('正式发布分支接入及最新main基线确认','release-ready/compare-visuals','Pages及线上核验')]
            task['publication']=dict(pr=907,head='24090fbe71cb0e0bf154d276bcef5c68f92cfbc9',merge=BASE,
                releaseReadyRun=49207501136,visualRun=49207501186,verifyLiveRun=49208949290,exactPublicFiles='24/24',liveBrowser='success')
    taskid='village-printed-reporting:2026-council:tainan-taoyuan-changhua'
    assert not any(t.get('id')==taskid for t in ledger['tasks'])
    ledger['tasks'].append(dict(id=taskid,owner='主 Chat',branch='chat/20261214-reporting-units-stage',claimedAt='2026-12-14',
        state='original_replay_passed_staged_pending_release_ci',baselineMain=BASE,researchPRs=[828,830,832],candidatePR=912,
        candidateArtifact=16716335171,replayRun=49208911718,evidence=INTAKE,
        results=dict(printedReportingUnits=896,printedStatisticsFields=3584,noPriorPartialGroups=489,
            samePriorPartialGroups=407,heldGroups=8,newVillageVoteCells=0,newVillageMappings=0,exactBoundaryIncrement=0),
        remaining=['正式发布及线上核验','独立主要来源核验','法定分票种村里映射','8组旧部分统计差异及44组既有冲突','完整村里票表及当届准确边界']))
    write('sources/villages/research-ledger.json',ledger,True)
    for f,txt in [('docs/village-elections.md','\n\n## 2026三县市少数民族议员原印统计单元\n\n依据#912独立原件复放（run49208911718，artifact16716335171），[验收清单](../'+INTAKE+')保存896个原印统计组、3584项四项统计。489组无旧部分统计，407组旧部分统计同值；8组异值保留双方原值，44组此前冲突仍隔离。所有行保留原印成员、原所号/行及票数对账控制，不赋法定村里ID，不改正式村里票表、映射、当届准确边界或六项待办任务。仅作为原印统计补充层，县市分项统计标记部分已核实；非完整村里覆盖。\n'),
        ('WORK_PROGRESS.md','\n\n## 2026-12-14 三县市少数民族议员原印统计候选\n\n#907合并43d2de0及线上49208949290精确24/24成功。#912独立复放通过，固定artifact16716335171生成896组无旧部分差异、3584四项统计，8组旧部分值差异保留，不覆盖；44组旧冲突仍隔离。489组无旧部分值、407组同值，不重复计作研究增量。独立补充层不增加村里票格、映射或准确边界，六个县市票种任务继续pending。正式发布前须运行全部门槛及线上核验。\n')]:
        file=ROOT/f;file.write_text(file.read_text()+txt,encoding='utf-8')
    print(json.dumps({'stagedPrintedGroups':896,'statisticsFields':3584,'held':8,'noPriorPartialGroups':489,'samePriorPartialGroups':407,'productionReleaseWrites':0}))
if __name__=='__main__':main()
