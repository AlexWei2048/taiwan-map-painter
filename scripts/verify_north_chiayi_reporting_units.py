#!/usr/bin/env python3
"""Main Chat read-only replay: four fixed research packages, independently fetched CEC XLS.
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
SPECS=[
 (823,'10010','cc7b47b86b4a3f87818df37e38064ca3b9d4b950','2026-chiayi-county-mountain-official-report-unit-statistics',{'mountain':148},540),
 (833,'10005','5e86dcff9758c7c81b2f3499c3416b0a8aec8ea2','2026-miaoli-indigenous-original-village-statistics',{'plains':42,'mountain':46},508),
 (826,'10018','bebabcaafeefd4b86f9ee2035fa03e76c598e9b7','2026-hsinchu-city-indigenous-explicit-zero-reporting-units',{'plains':8,'mountain':6},359),
 (825,'10017','8431e88a68bab8533ae165f8d32f0522a1a6231f','2026-keelung-indigenous-official-report-unit-statistics',{'plains':53,'mountain':68},288),
]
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
def main():
    # The checkout is a candidate PR with BASE as its sole production ancestor.
    assert subprocess.check_output(['git','rev-parse','HEAD:assets/history-2026.json'],text=True).strip()==subprocess.check_output(['git','rev-parse',BASE+':assets/history-2026.json'],text=True).strip()
    history=read('assets/history-2026.json')
    vm=read('assets/village-elections/manifest.json')
    queue=unique(read('reports/village-backfill-queue.json')['tasks'],lambda x:x['id'])
    intake=read('assets/village-precincts/2026-council-reporting-intake.json')
    assert intake['sourceArchive']['sha256']==ZIP_SHA
    prior={(x['countyCode'],x['ballot']) for x in intake['files']}
    archive=get(ZIP_URL);assert sha(archive)==ZIP_SHA,'official archive changed; hold for version review'
    out=ROOT/'artifacts/north-chiayi-reporting-replay';assert not out.exists()
    ready=[];held=[];summary={};all_groups=set();all_stations=set()
    with zipfile.ZipFile(io.BytesIO(archive)) as z, tempfile.TemporaryDirectory() as temp:
        for pr,code,head,folder,counts,nstations in SPECS:
            url=RAW+head+'/sources/history-expansion/research/'+folder+'/'
            local=Path(temp)/folder;local.mkdir()
            mf=get(url+'research-package.json');(local/'research-package.json').write_bytes(mf)
            manifest=json.loads(mf);assert manifest['schemaVersion']==2 and manifest['batchId']==folder
            files=unique(manifest['files'],lambda x:x['path'])
            for name,f in files.items():
                assert Path(name).name==name and name not in ('.','..')
                data=get(url+name);assert sha(data)==f['sha256'],(pr,name)
                (local/name).write_bytes(data)
            # Trusted main validator only; never execute the package's replay code.
            subprocess.run([sys.executable,str(ROOT/'scripts/collaboration_v2.py'),'validate',str(local)],check=True)
            tasks={x['taskId'] for x in manifest['tasks']}
            assert tasks and all(t in queue and queue[t]['state']=='pending' for t in tasks),(pr,tasks-queue.keys())
            member,=[n for n in z.namelist() if f'縣表3-2-{code}' in n and n.endswith('.xls')]
            workbook=z.read(member);wh=sha(workbook)
            for evidence in manifest['evidence']:
                assert evidence['memberSha256']==wh
                assert gzip.decompress((local/evidence['rawPath']).read_bytes())==workbook
            book=xlrd.open_workbook(file_contents=workbook)
            raw={};groups=defaultdict(set);parents={};formal={}
            for ballot,expected in counts.items():
                assert (code,ballot) not in prior,'already has formal original reporting layer'
                contests=[c for c in history['contests'] if c['contest_id'].startswith(f'council:{code}:') and c['election_id']=='2026-council' and c['electorate']==ballot]
                contest,=contests
                parents[ballot]=replay_contest(book,contest,history['candidacies'],raw,groups,ballot,code,nstations)
                ds,=[d for d in vm['datasets'] if d['id']=='2026-council-'+ballot]
                county=[c for c in ds['counties'] if c['code']==code]
                assert len(county)==int(code=='10005'),(code,ballot)
                formal[ballot]=read(county[0]['file'])['units'] if county else []
            found=Counter();s=Counter();dispositions=Counter()
            assert set(manifest['specializedCandidates'])=={p for p,f in files.items() if f['role']=='candidate'}
            for file in manifest['specializedCandidates']:
                pack=json.loads(gzip.decompress((local/file).read_bytes()))
                ballot=pack['ballot'];assert ballot in counts and pack['countyCode']==code and pack['date']=='2026-11-28' and pack['grain']==GRAIN
                for u in pack['units']:
                    cid=u['contestId'];town=u['townOfficial'];g=(cid,town,tuple(sorted(u['originalMembers'])))
                    assert u['countyCode']==code and u['ballot']==ballot and u['electionDate']=='2026-11-28'
                    assert u['office']=='council' and u['nature']=='regular' and u['scopeStatus']==GRAIN
                    assert u['taskId'] in tasks and u['unitId'] is None and u['fullyMappedStatisticsBefore'] is None
                    assert u['priorPartialStatistics'] is None and u['oldPartialDifferences']=={}
                    assert u['mappingNotProposed'] and u['boundaryNotProposed']
                    assert u['originalWorkbook']==member and u['workbookSha256']==wh and u['sourceArchiveSha256']==ZIP_SHA
                    assert g not in all_groups;all_groups.add(g)
                    keys=set();sv=Counter();ss=Counter()
                    for e in u['stationEvidence']:
                        k=(cid,e['station']);assert k not in all_stations;all_stations.add(k);keys.add(k)
                        f=raw[k];assert f['ballot']==ballot and f['town']==town
                        assert f['sheet']==e.get('sheet',e.get('worksheet')) and f['rows']==e.get('rows',e.get('excelRows')) and f['lines']==e['originalLabelLines']
                        assert members(f['lines'])==g[2];sv.update(f['votes']);ss.update(f['statistics'])
                    assert keys==groups[g],('incomplete printed group',g)
                    assert dict(ss)==u['statisticsAfter'] and dict(sv)==u['candidateVotesControlOnly'];check(dict(ss),dict(sv))
                    if code in ('10005','10018'): assert not any(ss.values()),g
                    found[ballot]+=1;s.update(groups=1,fields=4,stations=len(keys),zero=int(ss[FIELDS[0]]==0),combined=int(len(g[2])>1),valid=ss['valid_votes'])
                    # If an existing production mapped unit has even a partial station
                    # overlap or the same original label, hold, rather than double count.
                    ids={k[1] for k in keys}
                    overlaps=[v['id'] for v in formal[ballot] if v['contestId']==cid and (ids.intersection(v.get('stationIds',[])) or (v['townOfficial']==town and (v.get('nameOfficial') in g[2] or set(v.get('printedVillageLabels',[])).intersection(g[2]))))]
                    record={**u,'researchHead':head,'researchPR':pr}
                    if overlaps:
                        held.append({'unit':record,'existingMappedIds':overlaps,'reason':'mapped_station_or_label_overlap'});dispositions['held']+=1
                    else:
                        ready.append(record);dispositions['ready']+=1
            assert dict(found)==counts,(code,found,counts)
            summary[str(pr)]={'head':head,'manifestSha256':sha(mf),'county':code,'counts':dict(s),'dispositions':dict(dispositions),'parentChecks':parents}
    assert len(ready)+len(held)==371
    out.mkdir(parents=True)
    write(out/'verified-candidates.json',ready);write(out/'held-overlaps.json',held)
    result={'status':'independent_official_replay_candidate_only','baselineMain':BASE,'officialArchive':{'url':ZIP_URL,'sha256':ZIP_SHA},'packages':summary,'verifiedGroups':len(ready),'heldGroups':len(held),'candidateSha256':sha((out/'verified-candidates.json').read_bytes()),'heldSha256':sha((out/'held-overlaps.json').read_bytes()),'productionWrites':0,'newVillageVoteCells':0,'newLegalMappings':0,'newExactBoundaries':0,'limitations':['partial original reporting layer only; no full village coverage','all three sources not independently verified','separate formal importer and full release required']}
    write(out/'verification.json',result);print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=='__main__': main()
