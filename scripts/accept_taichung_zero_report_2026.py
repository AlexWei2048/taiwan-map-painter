#!/usr/bin/env python3
"""Supplement only exact original zero-electorate reporting units, not legal precinct scope."""
import json,gzip,hashlib,shutil,subprocess,sys,tempfile,urllib.request
from pathlib import Path
from verify_four_county_mayor_village_intake import read,require,sha,FIELDS
from accept_three_county_regional_2026 import save
ROOT=Path(__file__).resolve().parents[1];SRC=ROOT/'sources/history-expansion/research';OUT=ROOT/'assets/village-elections'
F=SRC/'2026-taichung-indigenous-official-report-unit-statistics';PRIOR=SRC/'2026-taichung-indigenous-council-village-returns'
REF='315feedf0911a3f6362adf8dc799e2a17c52b5e8'
def main():
    meta=read(F/'metrics-and-sources.json')
    with tempfile.TemporaryDirectory() as tmp:
        p=Path(tmp);(p/'ref').mkdir()
        for src in F.glob('*.py'):shutil.copy2(src,p/src.name)
        shutil.copy2(ROOT/'assets/history-2026.json',p/'history-2026.json')
        for name,proof in meta['referenceSHA256'].items():
            source=PRIOR/Path(name).name.removeprefix('796-')
            require(sha(source.read_bytes())==proof,'reference fingerprint',name)
            shutil.copy2(source,p/name)
        with urllib.request.urlopen(urllib.request.Request(meta['workbook'],headers={'User-Agent':'TaiwanMapPainter/1.0'}),timeout=120) as f:
            (p/'all-home.zip').write_bytes(f.read())
        require(sha((p/'all-home.zip').read_bytes())==meta['zipSha256'],'national original workbook fingerprint')
        subprocess.run([sys.executable,'verify-county.py','66000'],cwd=p,check=True)
        subprocess.run([sys.executable,'reconcile-cities.py','66000'],cwd=p,check=True)
        for name in ('new-original-report-unit-statistics.json.gz','scope-and-reporting-differences.json.gz','metrics-and-sources.json'):
            require(read(p/'results-66000'/name)==read(F/name),'original replay differs',name)
    rows=read(F/'new-original-report-unit-statistics.json.gz')
    require(len(rows)==45,'new groups')
    st=read(PRIOR/'station-ballot-statistics.json.gz');lookup={(x['contestId'],x['station']):x for x in st}
    ref=read(OUT/'2026-mayor-regional/66000.json')
    refs={(u['townOfficial'],u['nameOfficial']):u for u in ref['units']}
    reportPath=ROOT/'reports/research-handoffs/20261213-taipei-taichung-indigenous-intake.json'
    prior=read(reportPath)
    held={(x['contestId'],x['town'],x['originalLabel']):x for x in prior['held']}
    mp=OUT/'manifest.json';m=read(mp);lp=ROOT/'sources/villages/research-ledger.json';ledger=read(lp)
    results=[];accepted=set()
    for ballot in ('plains','mountain'):
        path=OUT/f'2026-council-{ballot}/66000.json';shard=read(path)
        oldIds={u['id'] for u in shard['units']};oldStations={s for u in shard['units'] for s in u.get('stationIds',[])}
        ro={c['id']:c for c in shard['candidates']}
        added=[];used=set()
        for x in rows:
            if x['electorate']!=ballot:continue
            require(x['unit']=='village' and len(x['originalMembers'])==1 and x['previousFullyMappedStatistics'] is None and x['previousPartiallyMappedStatistics'] is None,'same grain',x)
            label=x['originalMembers'][0];key=(x['contestId'],x['town'],label);h=held[key]
            require(h['candidateVotes']==x['candidateVotes']==x['priorCandidateVotes'] and not any(x['candidateVotes'].values()) and set(x['statistics'])==set(FIELDS) and not any(x['statistics'].values()),'explicit original zeros',key)
            rr=refs[x['town'],label];require(x['priorIdentifiedMapRefs']==[rr['referenceMapId']],'reference match',key)
            require(set(x['candidateVotes'])=={k for k,c in ro.items() if c['contestId']==x['contestId']},'roster',key)
            evidence=x['originalWorksheetSources'];require(evidence,'original rows',key)
            for ev in evidence:
                sid=ev['station'];k=(x['contestId'],sid)
                require(sid not in oldStations and k not in used and not any(lookup[k]['statistics'].values()),'no double counted or positive precinct',k)
                used.add(k)
            ident='2026-11-28:'+x['contestId']+':'+x['town']+':'+label
            require(ident not in oldIds and ident not in accepted,'duplicate unit',ident);accepted.add(ident)
            u=dict(id=ident,county='台中市',countyOfficial='臺中市',countyCode='66000',town=rr['town'],townOfficial=x['town'],townCode=rr['townCode'],townCodeStatus=rr['townCodeStatus'],name=rr['name'],nameOfficial=label,sourceCode=None,sourceCodeStatus='not_in_source_pending',cecTownId=rr['cecTownId'],cecVillageId=rr['cecVillageId'],referenceMapId=rr['referenceMapId'],contestId=x['contestId'],districtCode=x['contestId'].split(':')[-1],unitType='village',statistics=x['statistics'],votes=list(x['candidateVotes'].items()),sourceId='827',sourceGrain='original_village_reporting_unit',candidateSource=x['priorCandidateSource'],originalReportingRows=evidence,verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',scopeEvidenceStatus='reporting_unit_only_not_legal_neighborhood')
            added.append(u)
        require(added,'expected nonempty ballot',ballot)
        shard['units'].extend(added)
        prov=dict(id='827:'+ballot,url=meta['workbook'],file=str((F/'new-original-report-unit-statistics.json.gz').relative_to(ROOT)),locator=meta['member']+'；原始工作表/Excel行保留于每单位；非精确辖邻',sha256=meta['memberSha256'],delivery='official_original_transcription',access='record')
        shard['provenance'].append(prov)
        shard['acceptance']['supplementalResearchPR']=827;shard['acceptance']['supplementalSourceCommit']=REF
        d=next(x for x in m['datasets'] if x['id']=='2026-council-'+ballot);entry=next(x for x in d['counties'] if x['code']=='66000')
        n=len(added);cells=sum(len(u['votes']) for u in added)
        entry['units']+=n;entry['villages']+=n;d['unitCount']+=n;d['candidateVoteCells']+=cells;d['sourceFiles'].append(prov)
        res=dict(ballot=ballot,units=n,candidateVoteCells=cells,statisticsFields=n*4,originalZeroStationRows=len(used),explicitStationMappings=0,exactBoundaryIncrement=0);results.append(res)
        save(path,shard)
    require(len(accepted)==45,'accepted unit count')
    remain=[x for x in prior['held'] if '2026-11-28:'+x['contestId']+':'+x['town']+':'+x['originalLabel'] not in accepted]
    require(len(remain)==2,'remaining unknown count')
    result=dict(pr=827,sourceCommit=REF,results=results,remainingUnknown=remain,workbook=meta['workbook'],zipSha256=meta['zipSha256'],memberSha256=meta['memberSha256'],decision='零票及四项零均原件明确；无新增精确辖区映射；既有统计不覆盖；7组口径差异保留',state='original_replay_passed_pending_release')
    ledger['tasks'].append(dict(id='village-scope:council:2026:台中市:zero-electorate-report-units',branch='chat/20261213-taipei-taichung-indigenous',owner='主 Chat',claimedAt='2026-12-13',state=result['state'],results=results,researchPR=827,remaining=['正式发布','准确边界','独立三源','两组未知四项']))
    save(mp,m);save(lp,ledger);save(ROOT/'reports/research-handoffs/20261213-taichung-zero-report-intake.json',result)
    print(json.dumps(result,ensure_ascii=False))
if __name__=='__main__':main()
