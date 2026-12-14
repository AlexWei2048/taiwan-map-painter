#!/usr/bin/env python3
"""Replay Taipei and Taichung indigenous council research against exact originals.
Only fully reconciled four-field source units enter production candidates.
Missing zero-vote denominators remain unrecorded; no scope or vote inference."""
import collections as C,hashlib,json,shutil,subprocess,sys,tarfile,tempfile,traceback,urllib.request
from pathlib import Path
from verify_four_county_mayor_village_intake import read,archive_members,original,require,check_profile,FIELDS,sha
from accept_three_county_regional_2026 import save,count
ROOT=Path(__file__).resolve().parents[1];SRC=ROOT/'sources/history-expansion/research';OUT=ROOT/'assets/village-elections'
SPECS=[(786,'5abf8d40f1c930caaddbe0190bfefe4bb7407aed','63000','臺北市','2026-taipei-special-council-village-returns','2026-taipei-mayor-village-returns',3580,893,885),(796,'55f8a66d19250ff1702062a3fe593eea37d1401c','66000','臺中市','2026-taichung-indigenous-council-village-returns','2026-taichung-mayor-village-returns',3960,1202,1155)]
DATE='2026-11-28'
SOURCE_CACHE={}
AMENDMENT_REVIEW={}
AMENDMENT_OLD='ba168a2d79cdb165ade49f8ce2dc153bd1209c110d64cf291674da26073b7f9b'
AMENDMENT_NEW='141e09dba97d87105135b589684b27665078e21af44683c049f82ad50d77e783'
def sumdict(ds):
    out=C.Counter()
    for d in ds:out.update(d)
    return dict(out)
def replay(s):
    pr,commit,code,official,folder,mayor,ns,nu,nfull=s
    f=SRC/folder;sources=read(f/'sources.json');a=archive_members(f)
    parent=read(ROOT/'assets/history-2026.json')
    mayorShard=read(OUT/'2026-mayor-regional'/f'{code}.json')
    refs={(u['townOfficial'],u['nameOfficial']):u for u in mayorShard['units'] if u['unitType']=='village'}
    county=mayorShard['county']
    with tempfile.TemporaryDirectory() as tmp:
        p=Path(tmp)
        for arc in sorted(f.glob('*.tar.gz')):
            with tarfile.open(arc,'r:gz') as t:t.extractall(p,filter='data')
        for name,proof in sources.items():
            dest=p/name
            if not dest.is_file() or sha(dest.read_bytes())!=proof['sha256']:
                if dest.is_file(): print('extracted same-name fingerprint mismatch',name,sha(dest.read_bytes()),proof['sha256'],flush=True)
                local=[ROOT/'assets/history-2026.json',SRC/mayor/'station-statistics.json.gz']
                match=next((x for x in local if x.is_file() and sha(x.read_bytes())==proof['sha256']),None)
                if match:raw=match.read_bytes()
                else:
                    raw=a.get(Path(name).name,{}).get(proof['sha256'])
                    if raw is None:raw=SOURCE_CACHE.get(proof['sha256'])
                    if raw is None:
                        for other in (SRC/'2026-taichung-indigenous-council-village-returns',SRC/mayor):
                            raw=archive_members(other).get(Path(name).name,{}).get(proof['sha256'])
                            if raw is not None:break
                    if raw is None:
                        with urllib.request.urlopen(urllib.request.Request(proof['url'],headers={'User-Agent':'TaiwanMapPainter/1.0'}),timeout=45) as response:raw=response.read()
                if name=='amendment.pdf' and sha(raw)!=proof['sha256']:
                    require(proof['sha256']==AMENDMENT_OLD and sha(raw)==AMENDMENT_NEW,'unexpected amendment version',sha(raw))
                    require(raw.startswith(b'%PDF-'),'official response not PDF',sha(raw),raw[:80])
                    AMENDMENT_REVIEW.update(url=proof['url'],originalExpectedSha256=AMENDMENT_OLD,officialRetrievedSha256=AMENDMENT_NEW,originalBinaryRecovered=False,decision='new official version, require complete derived evidence equality; do not replace original hash')
                    proof=dict(proof,sha256=AMENDMENT_NEW);sources[name]=proof
                require(sha(raw)==proof['sha256'],'fixed source fingerprint',name,'actual',sha(raw),'expected',proof['sha256'])
                dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(raw)
            require(sha(dest.read_bytes())==proof['sha256'],'fixed source fingerprint',name)
        SOURCE_CACHE.update({proof['sha256']:(p/name).read_bytes() for name,proof in sources.items()})
        # Only the isolated replay manifest may reference the freshly retrieved official PDF version.
        # Never alter the archived research sources manifest or claim equal bytes.
        (p/'sources.json').write_text(json.dumps(sources,ensure_ascii=False))
        for src in f.glob('*.py'):shutil.copy2(src,p/src.name)
        subprocess.run([sys.executable,str(p/'verify.py')],cwd=p,check=True)
        for name in ('station-ballot-statistics.json.gz','original-village-units.json.gz','reconciliation.json.gz','official-page-index.json.gz','metrics.json'):
            require(read(p/'out'/name)==read(f/name),'original replay disagrees',name)
    if AMENDMENT_REVIEW: AMENDMENT_REVIEW['derivedEvidenceExactMatch']=True
    st=read(f/'station-ballot-statistics.json.gz');uv=read(f/'original-village-units.json.gz')
    require(len(st)==ns and len(uv)==nu,'record counts')
    lookup={(x['contestId'],x['station']):(i,x) for i,x in enumerate(st,1)}
    require(len(lookup)==ns,'station uniqueness')
    records=[];results=[];held=[]
    for ballot in ('plains','mountain'):
        contests={c['contest_id']:c for c in parent['contests'] if c['election_id']=='2026-council' and c['county_name']==county and c['electorate']==ballot}
        roster={c['candidacy_id']:c for c in parent['candidacies'] if c['contest_id'] in contests}
        require(contests and roster,'formal roster',code,ballot)
        candidates=[dict(id=k,candidacyRef=k,contestId=c['contest_id'],number=str(c['ballot_number']),name=c['candidate_name'],party=c['party_name'],gender=c['gender'],incumbent=c['incumbent_at_election'],officialElected=c['elected_official']) for k,c in roster.items()]
        rows=[];seen=set();missing=[]
        for v in uv:
            if v['electorate']!=ballot:continue
            cid=v['contestId'];town=v['town'];members=v['memberVillages'];label=v['rawVillageLabel']
            require(cid in contests and set(v['candidateVotes'])=={k for k,c in roster.items() if c['contest_id']==cid},'candidate identity',cid,town,label)
            rr=[refs[town,n] for n in members];require([x['referenceMapId'] for x in rr]==v['referenceMapIds'],'reference labels',label)
            if v['fullyMappedStatistics'] is None:
                require(not v['mappedStationNumbers'] and not any(v['candidateVotes'].values()),'positive or partially mapped statistics cannot omit',cid,town,label)
                missing.append(dict(contestId=cid,town=town,originalLabel=label,candidateVotes=v['candidateVotes'],candidateSource=v['candidateSource'],reason='原表候选票为零，选举人数等四项尚未独立核实；保留研究原行，未生成统计或补零'))
                continue
            ids=v['mappedStationNumbers'];ss=[lookup[cid,k] for k in ids]
            for i,x in ss:
                key=(cid,x['station']);require(key not in seen and x['scopeStatus']=='explicit_scope_matches_original_unit' and x['originalUnitLabel']==label and x['town']==town,'scope or double allocation',key)
                seen.add(key)
            stats=sumdict(x['statistics'] for _,x in ss);votes=v['candidateVotes']
            require(stats==v['fullyMappedStatistics'],'group four fields',label);check_profile(stats,votes)
            ref=rr[0];kind='village' if len(rr)==1 else 'combined'
            u=dict(id=DATE+':'+cid+':'+town+':'+label,county=county,countyOfficial=official,countyCode=code,town=ref['town'],townOfficial=town,townCode=ref['townCode'],townCodeStatus=ref['townCodeStatus'],name='、'.join(x['name'] for x in rr),nameOfficial=label,sourceCode=None,sourceCodeStatus='not_in_source_pending',cecTownId=ref['cecTownId'],contestId=cid,districtCode=cid.split(':')[-1],unitType=kind,statistics=stats,votes=list(votes.items()),stationIds=ids,sourceRows=[i for i,x in ss],stationEvidence=[dict(id=x['station'],sourcePR=pr,archiveRecordRow=i,archiveFile=str((f/'station-ballot-statistics.json.gz').relative_to(ROOT)),source=x['source'],officialOnlineScope=x['officialOnlineScope'],ballotNoticeRows=x.get('ballotNoticeRows')) for i,x in ss],candidateSource=v['candidateSource'],sourceId=str(pr),sourceGrain='explicit_station_village_mapping',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
            if kind=='village':u.update(cecVillageId=ref['cecVillageId'],referenceMapId=ref['referenceMapId'])
            else:u.update(printedVillageLabels=members,cecVillageIds=[x['cecVillageId'] for x in rr])
            rows.append(u)
        require(seen=={(x['contestId'],x['station']) for x in st if x['electorate']==ballot and x['statistics']['registered_voters']>0},'positive precinct partition',code,ballot)
        checks=0
        for cid,c in contests.items():
            local=[u for u in rows if u['contestId']==cid];rr={k:v for k,v in roster.items() if v['contest_id']==cid}
            require(sumdict(u['statistics'] for u in local)=={k:c[k] for k in FIELDS},'district statistics',cid);checks+=4
            require(sumdict(dict(u['votes']) for u in local)=={k:x['votes'] for k,x in rr.items()},'district votes',cid);checks+=len(rr)
            parentRows=[r for r in parent['rows'] if r['level']=='town' and r['candidateId'] in rr]
            for town in {x['town'] for x in local}|{r['town'] for r in parentRows}:
                raw=[r for r in parentRows if r['town']==town]
                localTown=[u for u in local if u['town']==town]
                require(localTown and len(raw)==len(rr) and sumdict(dict(u['votes']) for u in localTown)=={r['candidateId']:r['votes'] for r in raw},'town votes',cid,town)
                checks+=len(raw)
        require(len({u['id'] for u in rows})==len(rows),'duplicate units')
        prov=[dict(id=str(pr),url=f'https://github.com/AlexWei2048/taiwan-map-painter/tree/{commit}/sources/history-expansion/research/{folder}',file=str((f/'station-ballot-statistics.json.gz').relative_to(ROOT)),locator='当届逐所四项、专用辖里与原表票行；原件指纹',delivery='official_original_transcription',access='record')]
        for name,proof in sources.items():
            if name.endswith('.csv') and ('平地' if ballot=='plains' else '山地') in name:prov.append(dict(id=str(pr)+':TaiwanVotes',url=proof['url'],file=str(f.relative_to(ROOT)),locator=name,sha256=proof['sha256'],delivery='official_data_redistribution',access='record'))
        shard=dict(schemaVersion=1,year=2026,nature='regular',electionDate=DATE,office='council',ballot=ballot,countyCode=code,county=county,candidates=candidates,units=rows,provenance=prov,verification=dict(cec=dict(status='record',researchPRs=[pr]),taiwanvotes=dict(status='record',note='原件逐格复放，同源不代表三源独立'),nccu=dict(status='unchecked'),decision='只纳入四项完整且当届票种辖里可复核的原表单元，缺四项的零候选票原行留档不补零；地图参考非准确边界。'),acceptance=dict(researchPR=pr,sourceCommit=commit,parentChecks=checks,reviewer='主 Chat',date='2026-12-13'))
        n=len(rows);v=sum(u['unitType']=='village' for u in rows);cells=sum(len(u['votes']) for u in rows)
        results.append(dict(pr=pr,sourceCommit=commit,county=county,code=code,ballot=ballot,units=n,singleVillages=v,combined=n-v,candidateVoteCells=cells,statisticsFields=4*n,explicitStationMappings=len(seen),parentChecks=checks,heldZeroCandidateUnits=len(missing),exactBoundaryIncrement=0))
        records.append((shard,results[-1]));held+=missing
    require(sum(x['units'] for x in results)==nfull and len(held)==nu-nfull,'coverage')
    return records,held
def main():
    records,held=replay(SPECS[0])
    out=ROOT/'artifacts/taipei-special-village-candidate'
    out.mkdir(parents=True,exist_ok=True)
    results=[]
    for shard,res in records:
        if AMENDMENT_REVIEW:
            shard['provenance'].append(dict(id='786:amendment-new-version',url=AMENDMENT_REVIEW['url'],sha256=AMENDMENT_NEW,locator='new official PDF parsed through fixed original extractor; all derived evidence equal',access='record'))
            shard['verification']['amendmentVersionReview']=AMENDMENT_REVIEW
        save(out/(res['ballot']+'.json'),shard)
        results.append(res)
    save(out/'verification.json',dict(status='candidate_only',baseline='595d304863c979d0d446ab2e885d4c3e0b757838',results=results,held=held,amendmentVersionReview=AMENDMENT_REVIEW,productionWrites=0))
    print(json.dumps(dict(results=results,heldCount=len(held),amendmentVersionReview=AMENDMENT_REVIEW,productionWrites=0),ensure_ascii=False))
if __name__=='__main__':main()
