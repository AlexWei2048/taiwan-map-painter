#!/usr/bin/env python3
"""Stage two previously reviewed read-only artifacts on the frozen #918 dependency.
Full raw worksheet controls are audit-only, never new precinct or legal village returns.
"""
import argparse,io,json,zipfile,subprocess
from collections import Counter,defaultdict
from pathlib import Path
import xlrd
import verify_north_chiayi_reporting_units as V
ROOT=V.ROOT
DEP='a49405b6023ac531cd533c229862ff8c9a185885'
BASE='0d95edd83047a4998d5fd401f8c6cf4339037c4e'
MAN='assets/village-precincts/2026-council-reporting-extension-919-920.json'
CONTROL='sources/villages/2026-council-reporting-control-919-920.json'
RECEIPTS='sources/villages/2026-council-reporting-acceptance-919-920.json'
ACCEPTANCE=[
 dict(pr=919,head='0083828b2aa858056cdeda4718e9eaf0b440c21f',run=49231135372,artifact=16724819141,artifactSha256='d6c022d3b931943eca25b4ce58e90aa3147d157c8afaed1b00e0b9e91b900aac',counties=['10008','10004']),
 dict(pr=920,head='923c5bd36dfbcbcf73b60640c13b520c76b94901',run=49231759089,artifact=16724189339,artifactSha256='f7f06c861d843792da9fb9000995095642efb21bc579d4737464a8e0dc61fe36',counties=['10002','10014'])
]
# District: station count (independently verified run logs); original-member fingerprint.
SPECS={
 '10008':dict(pr=824,head='eb72cd32da60cd17ef1122feca5c79a40e50cd4d',workbook='66c64f1f3f23817866563ca5498c9b271ece84710772276807a82ba5f0fad42f',counts={'plains':50,'mountain':23},districts={6:496,7:252,8:244},candidate='497e82920664d22cea0762d9d355303076a1ea305e3ca61953d3dbd08d839372',stations=95,valid=0),
 '10004':dict(pr=822,head='1f4c632da1978c1c9abca22facf13bad09da875d',workbook='c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd',counts={'plains':175,'mountain':165},districts={12:492,13:349,14:143},candidate='db02704f071da2bcad4f43044a3b3fe32149e7bc7f7a2de57fa3f3312044fccb',stations=888,valid=3496),
 '10002':dict(pr=820,head='cc5df7dbf21f576e8a5e77b1f1e7f0cfbf636a58',workbook='e0c5eb10ffea94abf4a61e4c913e2a02ffa509736f3609cdba823b9f90c67579',counts={'plains':132,'mountain':123},districts={11:436,12:242,13:194},candidate='9f332e94a1905dea6b6eae5e3ff6fbbfe04efae82a592696c367d78dae00d8a5',stations=467,valid=4681),
 '10014':dict(pr=820,head='cc5df7dbf21f576e8a5e77b1f1e7f0cfbf636a58',workbook='6c13e69e43e10e5134ffd435e9a6ca612c752c8ff1c827fd6b03d07feb23d22c',counts={'plains':139,'mountain':139},districts={7:91,8:26,9:34,10:42,11:43,12:66,13:37,14:116,15:13,16:4},candidate='91c818011e80ed738f11a24e2519b616d60fb86fcee0d4931e8a7853af6db675',stations=472,valid=39581),
}
EMPTY='37517e5f3dc66819f61f5a7bb8ace1921282415f10551d2defa5c3eb0985b570'
def save(path,obj):
    assert not (ROOT/path).exists(),path
    V.write(ROOT/path,obj);return V.sha((ROOT/path).read_bytes())
def stats(rows):
    return dict(rows=len(rows),statisticsFields=4*len(rows),stationRows=sum(len(x['stationEvidence']) for x in rows),controls=sum(len(x['candidateVotesControlOnly']) for x in rows),zero=sum(x['statisticsAfter']['registered_voters']==0 for x in rows),combined=sum(len(x['originalMembers'])>1 for x in rows),noPriorPartial=len(rows),samePriorPartial=0)
def main():
    p=argparse.ArgumentParser();p.add_argument('artifact919',type=Path);p.add_argument('artifact920',type=Path);a=p.parse_args()
    subprocess.run(['git','merge-base','--is-ancestor',DEP,'HEAD'],check=True)
    for path in ('assets/history-2026.json','assets/village-elections/manifest.json','assets/village-precincts/2026-council-reporting-intake.json','assets/village-precincts/2026-council-reporting-extension-917.json','assets/village-precincts/2026-council-intake.json'):
        assert (ROOT/path).read_bytes()==subprocess.check_output(['git','show',DEP+':'+path]),path
    prior=set()
    for path in ['assets/village-precincts/2026-council-reporting-intake.json','assets/village-precincts/2026-council-reporting-extension-917.json']:
        m=V.read(path);assert m['sourceArchive']['sha256']==V.ZIP_SHA
        for f in m['files']:
            assert V.sha((ROOT/f['file']).read_bytes())==f['sha256'];prior.add((f['countyCode'],f['ballot']))
        assert V.sha((ROOT/m['held']['file']).read_bytes())==m['held']['sha256']
    history=V.read('assets/history-2026.json');vm=V.read('assets/village-elections/manifest.json')
    tasks=V.unique(V.read('reports/village-backfill-queue.json')['tasks'],lambda x:x['id'])
    archive=V.get(V.ZIP_URL);assert V.sha(archive)==V.ZIP_SHA
    control=[];entries=[];totals=Counter();receipts={};seen=set()
    summaries=[json.loads((p/'summary.json').read_bytes()) for p in (a.artifact919,a.artifact920)]
    assert all(s['baselineMain']==BASE and s['productionWrites']==0 and s['errors']=={} and s['officialArchiveSha256']==V.ZIP_SHA for s in summaries)
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        for acceptance,artifact,summary in zip(ACCEPTANCE,(a.artifact919,a.artifact920),summaries):
            assert set(summary['packages'])==set(acceptance['counties'])
            for code in acceptance['counties']:
                spec=SPECS[code];raw=(artifact/f'{code}-verified.json').read_bytes();assert V.sha(raw)==spec['candidate']
                ready=json.loads(raw);receipt=json.loads((artifact/f'{code}-verification.json').read_bytes())
                assert receipt==summary['packages'][code] and receipt['verifiedGroups']==len(ready)==sum(spec['counts'].values()) and receipt['heldGroups']==0
                assert receipt['candidateSha256']==spec['candidate'] and receipt['productionWrites']==0
                if acceptance['pr']==919:
                    h=(artifact/f'{code}-held.json').read_bytes();assert V.sha(h)==EMPTY and json.loads(h)==[]
                if code=='10004':assert receipt['prior811Compared']==23
                if code=='10002':assert (receipt['priorConfirmedNotResubmitted'],receipt['priorDifferencesHeld'],receipt['workbookOnlyHeld'])==(193,3,32)
                receipts[code]=receipt
                member,=[n for n in z.namelist() if f'縣表3-2-{code}' in n and n.endswith('.xls')]
                wb=z.read(member);wh=V.sha(wb);assert wh==spec['workbook'];book=xlrd.open_workbook(file_contents=wb)
                for ballot,n in spec['counts'].items():
                    assert (code,ballot) not in prior
                    ds,=[d for d in vm['datasets'] if d['id']=='2026-council-'+ballot]
                    county=[c for c in ds['counties'] if c['code']==code];assert len(county)==int(code=='10008')
                    for contest in [c for c in history['contests'] if c['contest_id'].startswith(f'council:{code}:') and c['election_id']=='2026-council' and c['electorate']==ballot]:
                        cid=contest['contest_id'];d=int(cid.rsplit(':',1)[1]);assert cid not in seen;seen.add(cid)
                        rawrows={};groups=defaultdict(set)
                        parent=V.replay_contest(book,contest,history['candidacies'],rawrows,groups,ballot,code,spec['districts'][d])
                        assert parent==receipt['parentChecks'][cid]
                        control.append(dict(countyCode=code,ballot=ballot,contestId=cid,workbookSha256=wh,originalWorkbook=member,parent=parent,rows=[dict(contestId=k[0],station=k[1],**r) for k,r in sorted(rawrows.items())]))
                    selected=[u for u in ready if u['countyCode']==code and u['ballot']==ballot]
                    assert len(selected)==n and all(u['researchHead']==spec['head'] and u['researchPR']==spec['pr'] and u['workbookSha256']==wh and tasks[u['taskId']]['state']=='pending' for u in selected)
                    file=f'assets/village-precincts/2026-council-reporting-{code}-{ballot}.json'
                    digest=save(file,dict(schemaVersion=1,date='2026-11-28',office='council',countyCode=code,ballot=ballot,grain=V.GRAIN,sourceArchive=dict(url=V.ZIP_URL,sha256=V.ZIP_SHA),statisticsFields=V.FIELDS,scopeStatus='partial_coverage_no_legal_assignment',units=selected))
                    sc=stats(selected);totals.update(sc);entries.append(dict(countyCode=code,ballot=ballot,file=file,sha256=digest,counts=sc))
                assert sum(len(u['stationEvidence']) for u in ready)==spec['stations'] and sum(u['statisticsAfter']['valid_votes'] for u in ready)==spec['valid']
    assert len(control)==19 and sum(len(c['rows']) for c in control)==3320
    assert totals['rows']==946 and totals['statisticsFields']==3784 and totals['stationRows']==1922 and totals['zero']==127 and totals['combined']==21
    src=dict(url=V.ZIP_URL,sha256=V.ZIP_SHA)
    controlhash=save(CONTROL,dict(schemaVersion=1,grain='raw_source_audit_control_not_new_precinct_returns',sourceArchive=src,contests=control))
    receipthash=save(RECEIPTS,dict(schemaVersion=1,acceptance=ACCEPTANCE,receipts=receipts,baselineMain=BASE,dependencyReleaseHead=DEP,limitations=['preserve research exclusions and prior statistics','not all three sources independently verified','no legal assignments or exact boundaries']))
    save(MAN,dict(schemaVersion=1,date='2026-11-28',office='council',grain=V.GRAIN,sourceArchive=src,acceptance=ACCEPTANCE,dependencyReleaseHead=DEP,control=dict(file=CONTROL,sha256=controlhash,stationRows=3320),receipts=dict(file=RECEIPTS,sha256=receipthash),files=entries,totals=dict(totals),heldRows=0,newVillageVoteCells=0,newLegalMappings=0,newExactBoundaries=0,newPrecinctVoteCells=0))
    ledgerpath=ROOT/'sources/villages/research-ledger.json';ledger=json.loads(ledgerpath.read_bytes())
    id='village-printed-reporting:2026-council:multi-919-920';assert not any(t.get('id')==id for t in ledger['tasks'])
    ledger['tasks'].append(dict(id=id,owner='主 Chat',branch='chat/20261214-multicontest-reporting-stage',state='original_replay_passed_staged_pending_dependency_release_ci',baselineMain=BASE,dependencyReleasePR=918,dependencyReleaseHead=DEP,researchPRs=[824,822,820],candidatePRs=[919,920],candidateArtifacts=[16724819141,16724189339],replayRuns=[49231135372,49231759089],evidence=MAN,results=dict(printedReportingUnits=946,printedStatisticsFields=3784,rawControlStationRows=3320,newVillageVoteCells=0,newVillageMappings=0,exactBoundaryIncrement=0,newPrecinctVoteCells=0),remaining=['#918正式上线后基线核对','正式发布与线上复验','南投及宜兰原研究隔离项、新竹县#811既有研究','法定映射、准确边界、其他主要来源独立核验']))
    ledgerpath.write_text(json.dumps(ledger,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(dict(candidateGroups=946,fields=3784,controlRows=3320,files=entries,totals=dict(totals)),ensure_ascii=False))
if __name__=='__main__':main()
