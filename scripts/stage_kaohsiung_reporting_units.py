#!/usr/bin/env python3
"""Append a fixed independent #914 replay to #913's accepted candidate; preserve prior files."""
import argparse, hashlib, json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
INTAKE='assets/village-precincts/2026-council-reporting-intake.json'
BASE='43d2de0f4c3e6714f76fb08f20e9268967f8c26d'
DEP='4ccd543fabc2ddaa7f389aca81fbaf1682d63d59'
CAND='c620f3d0e4a0f69509e4bd181b9d3971dfadfc076fc67c380f1c6ef7675aa52e'
HOLD='37517e5f3dc66819f61f5a7bb8ace1921282415f10551d2defa5c3eb0985b570'
GRAIN='original_printed_reporting_unit_not_legal_village_mapping'
FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes']
def sha(b): return hashlib.sha256(b).hexdigest()
def read(p): return json.loads((ROOT/p).read_bytes())
def write(p,v,pretty=False):
    f=ROOT/p
    f.write_text(json.dumps(v,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n',encoding='utf-8')
    return sha(f.read_bytes())
def stats(rows):
    return dict(rows=len(rows),statisticsFields=4*len(rows),stationRows=sum(len(x['stationEvidence']) for x in rows),controls=sum(len(x['candidateVotesControlOnly']) for x in rows),zero=sum(x['statisticsAfter']['registered_voters']==0 for x in rows),combined=sum(len(x['originalMembers'])>1 for x in rows),noPriorPartial=sum(x['priorPartialStatistics'] is None for x in rows),samePriorPartial=sum(x['priorPartialStatistics'] is not None and not x['oldPartialDifferences'] for x in rows))
def main():
    p=argparse.ArgumentParser();p.add_argument('artifact',type=Path);a=p.parse_args()
    raw=(a.artifact/'verified-original-reporting-units-candidate.json').read_bytes()
    held=(a.artifact/'held-old-partial-differences.json').read_bytes()
    assert sha(raw)==CAND and sha(held)==HOLD and json.loads(held)==[]
    ready=json.loads(raw);v=json.loads((a.artifact/'verification.json').read_bytes())
    assert v['status']=='independent_official_replay_candidate_only' and v['baselineMain']==BASE and v['productionWrites']==0
    assert v['candidateSha256']==CAND and v['heldSha256']==HOLD and len(ready)==589
    assert all(x['countyCode']=='64000' and x['unitId'] is None and x['scopeStatus']==GRAIN and not x['oldPartialDifferences'] for x in ready)
    old=read(INTAKE);assert old['totals']['rows']==896 and old['held']['counts']['rows']==8
    assert old['sourceArchive']==v['officialArchive'] and old['acceptance']['pr']==912
    assert not any(f['countyCode']=='64000' for f in old['files']) and 'kaohsiungAcceptance' not in old
    assert sha((ROOT/old['held']['file']).read_bytes())==old['held']['sha256']
    for f in old['files']: assert sha((ROOT/f['file']).read_bytes())==f['sha256']
    village=read('assets/village-elections/manifest.json');q=read('reports/village-backfill-queue.json')
    for b,n in [('plains',296),('mountain',293)]:
        d,=[x for x in village['datasets'] if x['id']=='2026-council-'+b]
        assert not any(c['code']=='64000' for c in d['counties'])
        t,=[x for x in q['tasks'] if x['id']=='village:2026-council-'+b+':64000']
        assert t['state']=='pending' and 'village_statistics' in t['fields']
        rows=[x for x in ready if x['ballot']==b];assert len(rows)==n
        file='assets/village-precincts/2026-council-reporting-64000-'+b+'.json'
        assert not (ROOT/file).exists()
        digest=write(file,dict(schemaVersion=1,date='2026-11-28',office='council',countyCode='64000',ballot=b,grain=GRAIN,sourceArchive=v['officialArchive'],statisticsFields=FIELDS,scopeStatus='partial_coverage_no_legal_assignment',units=rows))
        old['files'].append(dict(countyCode='64000',ballot=b,file=file,sha256=digest,counts=stats(rows),heldRows=0))
    increment=stats(ready);assert increment==dict(rows=589,statisticsFields=2356,stationRows=1363,controls=1538,zero=168,combined=25,noPriorPartial=190,samePriorPartial=399)
    old['totals']={k:old['totals'][k]+increment[k] for k in increment}
    old['kaohsiungAcceptance']=dict(pr=914,head='807e5c9914f69da25e44a20b0dd08237ba393c40',run=49210665670,artifact=16716337759,artifactSha256='ec76bb7eacb224be68391c84bd59002b67abcf8d9a611919e741495f6f8fc7ac',candidateSha256=CAND,heldSha256=HOLD,researchPRs=[829],sourceHead='366ca206e424e778fa3ecdacbd786b31b10e933c',dependencyReleaseHead=DEP)
    old['excludedKaohsiungReportingGroups']=221
    old['limitations']=['partial original printed statistics only','806 same-valued prior partial groups; no repeated research increment','679 groups with no prior partial statistic','8 held old partial differences and 44 earlier conflicts preserved; 221 Kaohsiung reporting groups separately excluded, not classified as conflicts','no complete village shard, no task closure, no geographical allocation']
    write(INTAKE,old,True)
    f=ROOT/'scripts/village-evaluation.cjs';s=f.read_text()
    assert s.count('2026三县市少数民族议员原印统计单元')==1
    s=s.replace('2026三县市少数民族议员原印统计单元','2026四县市少数民族议员原印统计单元')
    assert s.count('组旧值差异及44组此前冲突；')==1
    s=s.replace('组旧值差异及44组此前冲突；','组旧值差异及44组此前冲突；另有高雄221组原印范围尚未接入（并非均为冲突）；')
    f.write_text(s,encoding='utf-8')
    ledger=read('sources/villages/research-ledger.json')
    id='village-printed-reporting:2026-council:kaohsiung'
    assert not any(t.get('id')==id for t in ledger['tasks'])
    ledger['tasks'].append(dict(id=id,owner='主 Chat',branch='chat/20261214-kaohsiung-reporting-stage',claimedAt='2026-12-14',state='original_replay_passed_staged_pending_release_ci',baselineMain=BASE,dependencyReleasePR=913,dependencyReleaseHead=DEP,researchPRs=[829],candidatePR=914,candidateArtifact=16716337759,replayRun=49210665670,evidence=INTAKE,results=dict(printedReportingUnits=589,printedStatisticsFields=2356,noPriorPartialGroups=190,samePriorPartialGroups=399,heldGroups=0,newVillageVoteCells=0,newVillageMappings=0,exactBoundaryIncrement=0),remaining=['确认#913正式合并及上线','最新main无冲突再整合并统一发布','其他主要来源独立核验','法定分票种村里映射、准确边界','221组尚未接入原印范围含左营0635异文']))
    write('sources/villages/research-ledger.json',ledger,True)
    for p in ['WORK_PROGRESS.md','docs/village-elections.md']:
        f=ROOT/p;f.write_text(f.read_text()+'\n\n## 2026高雄少数民族议员原印统计候选\n\n#914 独立复放49210665670，固定artifact16716337759：589组/2356字段、1363所、1538候选票控制；190组无旧部分值、399组旧值相同；保留168组原印零与25组跨里。依赖#913候选版本，只追加两份统计分片，不改前六份及8组隔离记录，不增加逐所票、法定辖里或准确地图；221组未接入（含0635），两个正式村里任务仍待补。待最新main合并并统一发布。\n',encoding='utf-8')
    print(json.dumps({'added':increment,'cumulative':old['totals'],'held':8,'productionWrites':0}))
if __name__=='__main__': main()
