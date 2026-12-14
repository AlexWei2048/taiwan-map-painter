#!/usr/bin/env python3
"""Main Chat read-only replay: Nantou and Hsinchu County original reporting scopes.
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

SPECS=[
 (824,'10008','eb72cd32da60cd17ef1122feca5c79a40e50cd4d','2026-nantou-indigenous-official-report-unit-statistics',{'plains':50,'mountain':23},992,95),
 (822,'10004','1f4c632da1978c1c9abca22facf13bad09da875d','2026-hsinchu-county-indigenous-official-report-unit-statistics',{'plains':175,'mountain':165},984,888),
]
PRIOR811='df17d8b9053a49668a64769126f5ed028f2b51d9'
PRIOR811_SHA='464537f212dfd8ed1834cd70452520901ef0b9ddc50d6b766b7b79603990332a'
def check_county(z,history,vm,queue,prior,spec,temp,out):
    pr,code,head,folder,counts,expected_stations,expected_selected=spec
    url=RAW+head+'/sources/history-expansion/research/'+folder+'/'
    local=Path(temp)/folder;local.mkdir()
    mf=get(url+'research-package.json');(local/'research-package.json').write_bytes(mf)
    manifest=json.loads(mf);assert manifest['schemaVersion']==2 and manifest['batchId']==folder
    files=unique(manifest['files'],lambda f:f['path'])
    for name,f in files.items():
        assert Path(name).name==name and name not in ('.','..')
        data=get(url+name);assert sha(data)==f['sha256'],(pr,name)
        (local/name).write_bytes(data)
    subprocess.run([sys.executable,str(ROOT/'scripts/collaboration_v2.py'),'validate',str(local)],check=True)
    tasks={t['taskId'] for t in manifest['tasks']}
    assert tasks and all(t in queue and queue[t]['state']=='pending' for t in tasks),(pr,tasks-queue.keys())
    member,=[n for n in z.namelist() if f'縣表3-2-{code}' in n and n.endswith('.xls')]
    workbook=z.read(member);wh=sha(workbook)
    for e in manifest['evidence']:
        assert e['memberSha256']==wh and gzip.decompress((local/e['rawPath']).read_bytes())==workbook
    book=xlrd.open_workbook(file_contents=workbook)
    raw={};groups=defaultdict(set);parents={};formal={};contest_ballots={}
    for ballot in counts:
        assert (code,ballot) not in prior
        contests=[c for c in history['contests'] if c['contest_id'].startswith(f'council:{code}:') and c['election_id']=='2026-council' and c['electorate']==ballot]
        assert len(contests)==(1 if ballot=='plains' else 2)
        for contest in contests:
            cid=contest['contest_id'];contest_ballots[cid]=ballot
            sheet=book.sheet_by_name(f"第{int(cid.rsplit(':',1)[1])}選舉區")
            nstations=sum(str(sheet.cell_value(i,2)).isdigit() for i in range(5,sheet.nrows))
            parents[cid]=replay_contest(book,contest,history['candidacies'],raw,groups,ballot,code,nstations)
        ds,=[d for d in vm['datasets'] if d['id']=='2026-council-'+ballot]
        county=[c for c in ds['counties'] if c['code']==code]
        assert len(county)==int(code=='10008'),(code,ballot)
        formal[ballot]=read(county[0]['file'])['units'] if county else []
    assert len(raw)==expected_stations
    prior811=[]
    if code=='10004':
        blob=get(RAW+PRIOR811+'/sources/history-expansion/research/2026-hsinchu-county-indigenous-four-statistics-closure/reviewable-village-statistics.json.gz')
        assert sha(blob)==PRIOR811_SHA
        prior811=json.loads(gzip.decompress(blob));assert len(prior811)==23
    found=Counter();seen_groups=set();seen_stations=set();ready=[];held=[];s=Counter()
    assert set(manifest['specializedCandidates'])=={p for p,f in files.items() if f['role']=='candidate'}
    for file in manifest['specializedCandidates']:
        pack=json.loads(gzip.decompress((local/file).read_bytes()));ballot=pack['ballot']
        assert ballot in counts and pack['countyCode']==code and pack['date']=='2026-11-28' and pack['grain']==GRAIN
        for u in pack['units']:
            cid=u['contestId'];town=u['townOfficial'];g=(cid,town,tuple(sorted(u['originalMembers'])))
            assert contest_ballots[cid]==ballot and u['countyCode']==code and u['ballot']==ballot
            assert u['electionDate']=='2026-11-28' and u['office']=='council' and u['nature']=='regular' and u['scopeStatus']==GRAIN
            assert u['taskId'] in tasks and u['unitId'] is None and u['fullyMappedStatisticsBefore'] is None
            assert u['priorPartialStatistics'] is None and u['oldPartialDifferences']=={} and u['mappingNotProposed'] and u['boundaryNotProposed']
            assert u['originalWorkbook']==member and u['workbookSha256']==wh and u['sourceArchiveSha256']==ZIP_SHA
            assert g not in seen_groups;seen_groups.add(g)
            keys=set();sv=Counter();ss=Counter()
            for e in u['stationEvidence']:
                k=(cid,e['station']);assert k not in seen_stations;seen_stations.add(k);keys.add(k)
                f=raw[k];assert f['ballot']==ballot and f['town']==town
                assert f['sheet']==e.get('sheet',e.get('worksheet')) and f['rows']==e.get('rows',e.get('excelRows')) and f['lines']==e['originalLabelLines']
                assert members(f['lines'])==g[2];sv.update(f['votes']);ss.update(f['statistics'])
            assert keys==groups[g],('incomplete printed group',g)
            assert dict(ss)==u['statisticsAfter'] and dict(sv)==u['candidateVotesControlOnly'];check(dict(ss),dict(sv))
            if code=='10008': assert not any(ss.values())
            found[ballot]+=1;s.update(groups=1,fields=4,stations=len(keys),zero=int(ss[FIELDS[0]]==0),combined=int(len(g[2])>1),valid=ss['valid_votes'])
            ids={k[1] for k in keys};overlaps=[]
            for v in formal[ballot]:
                if v['contestId']!=cid: continue
                oldids={str(x).zfill(4) for x in v.get('stationIds',[]) or []}
                oldids.update(str(x['id']).zfill(4) for x in v.get('stationEvidence',[]) if x.get('id') is not None)
                labels={v.get('nameOfficial')}|set(v.get('printedVillageLabels',[]) or [])
                if ids.intersection(oldids) or (v['townOfficial']==town and labels.intersection(g[2])):
                    overlaps.append({'kind':'formal','id':v['id']})
            for old in prior811:
                if old['contestId']==cid and (ids.intersection(x['station'] for x in old['stations']) or (old['town']==town and set(g[2]).intersection(old['members']))):
                    overlaps.append({'kind':'prior_811_research_not_production','town':old['town'],'members':old['members']})
            record={**u,'researchHead':head,'researchPR':pr}
            if overlaps: held.append({'unit':record,'overlaps':overlaps})
            else: ready.append(record)
    assert dict(found)==counts and len(seen_stations)==expected_selected
    assert len(ready)+len(held)==sum(counts.values())
    write(out/f'{code}-verified.json',ready);write(out/f'{code}-held.json',held)
    result={'pr':pr,'head':head,'manifestSha256':sha(mf),'county':code,'counts':dict(s),'parentChecks':parents,'verifiedGroups':len(ready),'heldGroups':len(held),'candidateSha256':sha((out/f'{code}-verified.json').read_bytes()),'heldSha256':sha((out/f'{code}-held.json').read_bytes()),'prior811Compared':len(prior811),'productionWrites':0,'newVillageVoteCells':0,'newLegalMappings':0,'newExactBoundaries':0}
    write(out/f'{code}-verification.json',result);print(json.dumps(result,ensure_ascii=False,indent=2))
    return result
def main():
    history=read('assets/history-2026.json');vm=read('assets/village-elections/manifest.json')
    queue=unique(read('reports/village-backfill-queue.json')['tasks'],lambda x:x['id'])
    intake=read('assets/village-precincts/2026-council-reporting-intake.json');assert intake['sourceArchive']['sha256']==ZIP_SHA
    prior={(x['countyCode'],x['ballot']) for x in intake['files']}
    optional=ROOT/'assets/village-precincts/2026-council-reporting-extension-917.json'
    if optional.exists(): prior.update((x['countyCode'],x['ballot']) for x in json.loads(optional.read_bytes())['files'])
    archive=get(ZIP_URL);assert sha(archive)==ZIP_SHA
    out=ROOT/'artifacts/nantou-hsinchu-replay';assert not out.exists();out.mkdir(parents=True)
    summary={};errors={}
    with zipfile.ZipFile(io.BytesIO(archive)) as z,tempfile.TemporaryDirectory() as temp:
        for spec in SPECS:
            try: summary[spec[1]]=check_county(z,history,vm,queue,prior,spec,temp,out)
            except Exception as e:
                import traceback;traceback.print_exc();errors[spec[1]]=repr(e)
    report={'status':'independent_candidate_replay','baselineMain':BASE,'officialArchiveSha256':ZIP_SHA,'packages':summary,'errors':errors,'productionWrites':0}
    write(out/'summary.json',report);print(json.dumps(report,ensure_ascii=False,indent=2))
    assert not errors,errors
if __name__=='__main__': main()
