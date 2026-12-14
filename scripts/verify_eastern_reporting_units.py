#!/usr/bin/env python3
"""Main Chat read-only replay: Yilan and Taitung original reporting scopes.
No research scripts are executed. Candidate artifact only; do not publish or allocate villages.
"""
import gzip, hashlib, io, json, re, subprocess, sys, tempfile, zipfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import Request, urlopen
import xlrd

ROOT=Path(__file__).resolve().parents[1]
BASE='0d95edd83047a4998d5fd401f8c6cf4339037c4e'
RAW='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/'
ZIP_URL='https://vote.cec.gov.tw/home/assets/all.zip'
ZIP_SHA='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
GRAIN='original_printed_reporting_unit_not_legal_village_mapping'
def sha(x): return hashlib.sha256(x).hexdigest()
def get(url):
    with urlopen(Request(url,headers={'User-Agent':'island-palette-acceptance'}),timeout=180) as res: return res.read()
def read(p): return json.loads((ROOT/p).read_bytes())
def write(p,obj): p.write_text(json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n',encoding='utf-8')
def integer(x):
    if isinstance(x,(int,float)):
        assert int(x)==x and x>=0,x
        return int(x)
    assert re.fullmatch(r'\d[\d,]*',str(x)),x
    return int(str(x).replace(',',''))
def members(lines):
    names=re.split('[、，,]',''.join(lines).strip('、'))
    assert all(names) and len(names)==len(set(names)),lines
    return tuple(sorted(names))
def unique(rows,key):
    out={}
    for row in rows:
        k=key(row);assert k not in out,k;out[k]=row
    return out
def check(four,votes):
    a,b,c,d=[four[k] for k in FIELDS]
    assert all(type(x) is int and x>=0 for x in [a,b,c,d,*votes.values()])
    assert sum(votes.values())==c and c+d==b and b<=a
def replay_contest(book,contest,candidacies,raw,groups,ballot,code,nstations):
    cid=contest['contest_id'];district=int(cid.rsplit(':',1)[1])
    sh=book.sheet_by_name(f'第{district}選舉區')
    roster=unique((c for c in candidacies if c['contest_id']==cid),lambda c:integer(c['ballot_number']))
    n=len(roster)
    assert [int(sh.cell_value(2,h).split('\n')[0]) for h in range(3,3+n)]==list(range(1,n+1))
    town=None;actual=defaultdict(Counter);printed={};totals=Counter();vote_totals=Counter();count=0
    for i in range(5,sh.nrows):
        row=sh.row_values(i)
        if row[0]:
            town=row[0];assert not row[2] and town not in printed
            printed[town]=[integer(x) for x in row[3:n+10]]
        if not str(row[2]).isdigit(): continue
        sid=str(row[2]).zfill(4);key=(cid,sid);assert key not in raw and town
        values=[integer(x) for x in row[3:n+10]]
        valid,invalid,cast,uncast,issued,unused,registered=values[n:]
        assert cast+uncast==issued and issued+unused==registered
        stats=dict(zip(FIELDS,(registered,cast,valid,invalid)))
        votes={roster[a]['candidate_id']:values[a-1] for a in range(1,n+1)}
        check(stats,votes);totals.update(stats);vote_totals.update(votes)
        actual[town].update(dict(enumerate(values)))
        j=i+1
        while j<sh.nrows and not sh.cell_value(j,0) and not sh.cell_value(j,2) and sh.cell_value(j,1):
            assert not any(sh.row_values(j)[3:]),(sh.name,j+1)
            j+=1
        lines=[sh.cell_value(k,1) for k in range(i,j)]
        loc=list(range(i+1,j+1))
        raw[key]=dict(town=town,sheet=sh.name,rows=loc,lines=lines,statistics=stats,votes=votes,ballot=ballot)
        if ''.join(lines).strip('、'): groups[(cid,town,members(lines))].add(key)
        count+=1
    assert actual.keys()==printed.keys()
    for t,vs in printed.items(): assert [actual[t][i] for i in range(n+7)]==vs,(code,ballot,t)
    assert count==nstations,(code,ballot,count)
    assert dict(totals)=={k:contest[k] for k in FIELDS},(cid,dict(totals))
    assert dict(vote_totals)=={c['candidate_id']:c['votes'] for c in roster.values()},cid
    return dict(stations=count,towns=len(printed),statistics=dict(totals),candidateVotes=dict(vote_totals))


HEAD='cc5df7dbf21f576e8a5e77b1f1e7f0cfbf636a58'
FOLDER='2026-taitung-yilan-indigenous-council-official-reported-village-statistics'
SPECS={
 '10002':dict(counts={'plains':132,'mountain':123},stations=872,selected=467,valid=4681,old=193,diff=3,only=32,contests={'plains':1,'mountain':2},priorPR=807,priorHead='7f5df6a0cc62024431deef97d450a46dfbc3d7c8',priorFolder='2026-yilan-indigenous-council-village-reconciliation',priorStationSha='129b30c2b2c5ba0a461dc2ce5334320e0a3bfbf22026dda68c167f7cb01ace9b',priorVillageSha='28d512f1fde9916e1e4bf70646556ac2a08a6157ffd69bc30127633013c60e41'),
 '10014':dict(counts={'plains':139,'mountain':139},stations=472,selected=472,valid=39581,old=0,diff=0,only=0,contests={'plains':5,'mountain':5},priorPR=806,priorHead='65c5692c3902049fa936c4e6ec173a6e0a34f4b8',priorFolder='2026-taitung-indigenous-council-village-reconciliation',priorStationSha='6bfbed87c772cf1355c518bbcfe0586fe2f25b38d3f2b0d3b8180522f750b472',priorVillageSha='d184797c6a23a551ee57cea7e7e8f55f36c66a1310ccee4b8f848bef4d6f39ea')
}
def check_county(z,history,vm,queue,prior,manifest,local,code,spec,out):
    evidence=[e for e in manifest['evidence'] if e['id'].startswith('cec-'+code+'-')]
    member,=[n for n in z.namelist() if f'縣表3-2-{code}' in n and n.endswith('.xls')]
    wb=z.read(member);wh=sha(wb)
    assert evidence
    for e in evidence: assert e['memberSha256']==wh and gzip.decompress((local/e['rawPath']).read_bytes())==wb
    book=xlrd.open_workbook(file_contents=wb);raw={};groups=defaultdict(set);parents={};contest_ballots={}
    for ballot in spec['counts']:
        assert (code,ballot) not in prior
        contests=[c for c in history['contests'] if c['contest_id'].startswith(f'council:{code}:') and c['election_id']=='2026-council' and c['electorate']==ballot]
        assert len(contests)==spec['contests'][ballot]
        ds,=[d for d in vm['datasets'] if d['id']=='2026-council-'+ballot];assert not any(c['code']==code for c in ds['counties'])
        for contest in contests:
            cid=contest['contest_id'];contest_ballots[cid]=ballot
            sh=book.sheet_by_name(f"第{int(cid.rsplit(':',1)[1])}選舉區")
            n=sum(str(sh.cell_value(i,2)).isdigit() for i in range(5,sh.nrows))
            parents[cid]=replay_contest(book,contest,history['candidacies'],raw,groups,ballot,code,n)
    assert len(raw)==spec['stations']
    ref=RAW+spec['priorHead']+'/sources/history-expansion/research/'+spec['priorFolder']+'/'
    st=get(ref+'station-scope-evidence.json.gz');vl=get(ref+'village-original-votes-and-evidence.json.gz')
    assert sha(st)==spec['priorStationSha'] and sha(vl)==spec['priorVillageSha']
    oldstations=unique(json.loads(gzip.decompress(st)),lambda x:(x['contestId'],x['station']))
    assert oldstations.keys()==raw.keys()
    for k,r in raw.items():
        o=oldstations[k];assert o['town']==r['town'] and o['candidateVotes']==r['votes'] and o['statistics']==r['statistics'],k
    oldgroups=unique(json.loads(gzip.decompress(vl)),lambda x:(x['contestId'],x['town'],tuple(sorted(x['memberVillages']))))
    totals={}
    for key,stations in groups.items():
        sv=Counter();ss=Counter()
        for k in stations: sv.update(raw[k]['votes']);ss.update(raw[k]['statistics'])
        totals[key]=(dict(ss),dict(sv))
    eligible=set();old=diff=0
    for key,o in oldgroups.items():
        a=totals.get(key)
        if a is None or a[1]!=o['candidateVotes']: diff+=1
        elif o['statistics'] is None: eligible.add(key)
        elif a[0]==o['statistics']: old+=1
        else: diff+=1
    assert (old,diff,len(set(groups)-set(oldgroups)))==(spec['old'],spec['diff'],spec['only'])
    tasks={t['taskId'] for t in manifest['tasks'] if t['taskId'].endswith(':'+code)}
    assert tasks and all(t in queue and queue[t]['state']=='pending' for t in tasks)
    seen=set();stations=set();found=Counter();count=Counter();ready=[]
    for ballot in spec['counts']:
        pack=json.loads(gzip.decompress((local/f'candidate-{code}-{ballot}-reporting.json.gz').read_bytes()))
        assert pack['countyCode']==code and pack['ballot']==ballot and pack['date']=='2026-11-28' and pack['grain']==GRAIN
        for u in pack['units']:
            cid=u['contestId'];town=u['townOfficial'];g=(cid,town,tuple(sorted(u['originalMembers'])))
            assert contest_ballots[cid]==ballot and u['countyCode']==code and u['ballot']==ballot and u['electionDate']=='2026-11-28'
            assert u['office']=='council' and u['nature']=='regular' and u['scopeStatus']==GRAIN
            assert u['taskId'] in tasks and u['unitId'] is None and u['fullyMappedStatisticsBefore'] is None and u['priorPartialStatistics'] is None and u['oldPartialDifferences']=={}
            assert u['mappingNotProposed'] and u['boundaryNotProposed'] and u['originalWorkbook']==member and u['workbookSha256']==wh and u['sourceArchiveSha256']==ZIP_SHA
            assert g in eligible and g not in seen;seen.add(g)
            keys=set()
            for e in u['stationEvidence']:
                k=(cid,e['station']);assert k not in stations;stations.add(k);keys.add(k)
                r=raw[k];assert r['town']==town and r['ballot']==ballot and r['sheet']==e['sheet'] and r['rows']==e['rows'] and r['lines']==e['originalLabelLines']
                assert members(r['lines'])==g[2]
            assert keys==groups[g]
            ss,sv=totals[g];assert ss==u['statisticsAfter'] and sv==u['candidateVotesControlOnly'];check(ss,sv)
            ready.append({**u,'researchHead':HEAD,'researchPR':820})
            found[ballot]+=1;count.update(groups=1,fields=4,stations=len(keys),zero=int(ss[FIELDS[0]]==0),combined=int(len(g[2])>1),valid=ss['valid_votes'])
    assert dict(found)==spec['counts'] and seen==eligible and len(stations)==spec['selected'] and count['valid']==spec['valid']
    write(out/f'{code}-verified.json',ready)
    result=dict(county=code,counts=dict(count),verifiedGroups=len(ready),heldGroups=0,priorConfirmedNotResubmitted=old,priorDifferencesHeld=diff,workbookOnlyHeld=spec['only'],parentChecks=parents,rawStationRows=len(raw),candidateSha256=sha((out/f'{code}-verified.json').read_bytes()),productionWrites=0,newVillageVoteCells=0,newLegalMappings=0,newExactBoundaries=0)
    write(out/f'{code}-verification.json',result);print(json.dumps(result,ensure_ascii=False,indent=2));return result
def main():
    history=read('assets/history-2026.json');vm=read('assets/village-elections/manifest.json');queue=unique(read('reports/village-backfill-queue.json')['tasks'],lambda x:x['id'])
    intake=read('assets/village-precincts/2026-council-reporting-intake.json');assert intake['sourceArchive']['sha256']==ZIP_SHA
    prior={(x['countyCode'],x['ballot']) for x in intake['files']}
    for p in (ROOT/'assets/village-precincts').glob('2026-council-reporting-extension-*.json'):prior.update((x['countyCode'],x['ballot']) for x in json.loads(p.read_bytes())['files'])
    archive=get(ZIP_URL);assert sha(archive)==ZIP_SHA
    out=ROOT/'artifacts/eastern-reporting-replay';assert not out.exists();out.mkdir(parents=True)
    summary={};errors={}
    with zipfile.ZipFile(io.BytesIO(archive)) as z,tempfile.TemporaryDirectory() as temp:
        local=Path(temp);url=RAW+HEAD+'/sources/history-expansion/research/'+FOLDER+'/'
        mf=get(url+'research-package.json');(local/'research-package.json').write_bytes(mf);manifest=json.loads(mf)
        assert manifest['schemaVersion']==2 and manifest['batchId']==FOLDER
        for f in manifest['files']:
            name=f['path'];assert Path(name).name==name and name not in ('.','..')
            data=get(url+name);assert sha(data)==f['sha256'];(local/name).write_bytes(data)
        subprocess.run([sys.executable,str(ROOT/'scripts/collaboration_v2.py'),'validate',str(local)],check=True)
        for code,spec in SPECS.items():
            try:summary[code]=check_county(z,history,vm,queue,prior,manifest,local,code,spec,out)
            except Exception as e:
                import traceback;traceback.print_exc();errors[code]=repr(e)
    report=dict(status='independent_candidate_replay',baselineMain=BASE,head=HEAD,manifestSha256=sha(mf),officialArchiveSha256=ZIP_SHA,packages=summary,errors=errors,productionWrites=0)
    write(out/'summary.json',report);print(json.dumps(report,ensure_ascii=False,indent=2));assert not errors,errors
if __name__=='__main__':main()
