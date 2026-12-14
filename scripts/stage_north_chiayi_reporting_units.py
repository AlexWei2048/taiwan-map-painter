#!/usr/bin/env python3
"""Stage the previously independently accepted #917 artifact, with full raw audit controls.
No candidate re-research, no village assignments, no changes to existing formal village or station shards.
"""
import argparse, io, json, zipfile, hashlib, subprocess
from collections import Counter
from pathlib import Path
import xlrd
import verify_north_chiayi_reporting_units as V

ROOT=V.ROOT
MAN='assets/village-precincts/2026-council-reporting-extension-917.json'
CONTROL='sources/villages/2026-council-reporting-control-917.json'
HELD='sources/villages/2026-council-reporting-held-917.json'
CAND='d739b3076c1b1b6ca32d33b4d95888ac334d567fffda35102b7c1d207dd7889b'
HOLD='97a9cb886948e3fdbff50b2ca3e1096db859418fd13790626d41f71191894462'
ACCEPTANCE=dict(pr=917,head='bc3d375c24ad3c70697c8ee62ecb5bb51fb0d7a2',run=49228971863,artifact=16724178295,artifactSha256='4e8bc96019dba4b12b4807f2963b5ae8cb76e193fba516c1afac56b7d348da54',candidateSha256=CAND,heldSha256=HOLD,baselineMain=V.BASE)
def save(p,obj):
    assert not (ROOT/p).exists(),p
    V.write(ROOT/p,obj)
    return V.sha((ROOT/p).read_bytes())
def stats(rows):
    return dict(rows=len(rows),statisticsFields=4*len(rows),stationRows=sum(len(x['stationEvidence']) for x in rows),controls=sum(len(x['candidateVotesControlOnly']) for x in rows),zero=sum(x['statisticsAfter']['registered_voters']==0 for x in rows),combined=sum(len(x['originalMembers'])>1 for x in rows),noPriorPartial=len(rows),samePriorPartial=0)
def main():
    p=argparse.ArgumentParser();p.add_argument('artifact',type=Path);a=p.parse_args()
    raw=(a.artifact/'verified-candidates.json').read_bytes();hold=(a.artifact/'held-overlaps.json').read_bytes()
    assert V.sha(raw)==CAND and V.sha(hold)==HOLD
    ready=json.loads(raw);held=json.loads(hold);v=json.loads((a.artifact/'verification.json').read_bytes())
    assert len(ready)==370 and len(held)==1 and v['verifiedGroups']==370 and v['heldGroups']==1
    assert v['candidateSha256']==CAND and v['heldSha256']==HOLD and v['baselineMain']==V.BASE and v['productionWrites']==0
    assert v['officialArchive']==dict(url=V.ZIP_URL,sha256=V.ZIP_SHA)
    for path in ('assets/history-2026.json','assets/village-elections/manifest.json','assets/village-precincts/2026-council-reporting-intake.json','assets/village-precincts/2026-council-intake.json'):
        assert (ROOT/path).read_bytes()==subprocess.check_output(['git','show',V.BASE+':'+path]),path
    history=V.read('assets/history-2026.json');vm=V.read('assets/village-elections/manifest.json')
    old=V.read('assets/village-precincts/2026-council-reporting-intake.json')
    for f in old['files']: assert V.sha((ROOT/f['file']).read_bytes())==f['sha256']
    assert V.sha((ROOT/old['held']['file']).read_bytes())==old['held']['sha256']
    prior={(f['countyCode'],f['ballot']) for f in old['files']}
    archive=V.get(V.ZIP_URL);assert V.sha(archive)==V.ZIP_SHA
    control=[];entries=[];totals=Counter()
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        for pr,code,head,folder,counts,nstations in V.SPECS:
            member,=[n for n in z.namelist() if f'縣表3-2-{code}' in n and n.endswith('.xls')]
            workbook=z.read(member);wh=V.sha(workbook);book=xlrd.open_workbook(file_contents=workbook)
            assert v['packages'][str(pr)]['head']==head
            for ballot in counts:
                assert (code,ballot) not in prior
                contest,=[c for c in history['contests'] if c['contest_id'].startswith(f'council:{code}:') and c['election_id']=='2026-council' and c['electorate']==ballot]
                rawrows={};groups={}
                from collections import defaultdict
                parent=V.replay_contest(book,contest,history['candidacies'],rawrows,defaultdict(set),ballot,code,nstations)
                rows=[dict(contestId=k[0],station=k[1],**r) for k,r in sorted(rawrows.items())]
                control.append(dict(countyCode=code,ballot=ballot,contestId=contest['contest_id'],workbookSha256=wh,originalWorkbook=member,parent=parent,rows=rows))
                selected=[u for u in ready if u['countyCode']==code and u['ballot']==ballot]
                assert selected and all(u['researchHead']==head and u['researchPR']==pr and u['workbookSha256']==wh for u in selected)
                file=f'assets/village-precincts/2026-council-reporting-{code}-{ballot}.json'
                digest=save(file,dict(schemaVersion=1,date='2026-11-28',office='council',countyCode=code,ballot=ballot,grain=V.GRAIN,sourceArchive=v['officialArchive'],statisticsFields=V.FIELDS,scopeStatus='partial_coverage_no_legal_assignment',units=selected))
                sc=stats(selected);totals.update(sc)
                entries.append(dict(countyCode=code,ballot=ballot,file=file,sha256=digest,counts=sc))
    assert totals['rows']==370 and totals['statisticsFields']==1480
    assert len(control)==7 and sum(len(c['rows']) for c in control)==2850
    controlhash=save(CONTROL,dict(schemaVersion=1,grain='raw_source_audit_control_not_new_precinct_returns',sourceArchive=v['officialArchive'],contests=control))
    assert not (ROOT/HELD).exists()
    (ROOT/HELD).write_bytes(hold)
    save(MAN,dict(schemaVersion=1,date='2026-11-28',office='council',grain=V.GRAIN,sourceArchive=v['officialArchive'],acceptance=ACCEPTANCE,control=dict(file=CONTROL,sha256=controlhash,stationRows=2850),held=dict(file=HELD,sha256=HOLD,rows=1),files=entries,totals=dict(totals),newVillageVoteCells=0,newLegalMappings=0,newExactBoundaries=0,newPrecinctVoteCells=0))
    ledgerpath=ROOT/'sources/villages/research-ledger.json';ledger=json.loads(ledgerpath.read_bytes())
    id='village-printed-reporting:2026-council:north-chiayi-917'
    assert not any(t.get('id')==id for t in ledger['tasks'])
    ledger['tasks'].append(dict(id=id,owner='主 Chat',branch='chat/20261214-north-chiayi-reporting-stage',state='original_replay_passed_staged_pending_release_ci',baselineMain=V.BASE,researchPRs=[823,833,826,825],candidatePR=917,candidateArtifact=16724178295,replayRun=49228971863,evidence=MAN,results=dict(printedReportingUnits=370,printedStatisticsFields=1480,heldGroups=1,rawControlStationRows=2850,newVillageVoteCells=0,newVillageMappings=0,exactBoundaryIncrement=0,newPrecinctVoteCells=0),remaining=['正式发布与线上复验','苗栗1组重叠及其他研究隔离事项','法定映射、准确边界、独立其他来源']))
    ledgerpath.write_text(json.dumps(ledger,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(dict(candidateGroups=370,fields=1480,held=1,controlRows=2850,files=entries),ensure_ascii=False))
if __name__=='__main__': main()
