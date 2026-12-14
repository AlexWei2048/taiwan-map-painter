#!/usr/bin/env python3
"""Independent read-only replay of #821 Changhua; no production writes."""
import argparse, csv, hashlib, io, json, re, tarfile, zipfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import Request, urlopen
import xlrd

ROOT=Path(__file__).resolve().parents[1]
DATE='2026-11-28'
BASE='45cc1b825c298e40649c4dead1d0473e5d9d07f0'
URL='https://vote.cec.gov.tw/home/assets/all.zip'
ZIP_SHA='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
BALLOTS=('regional','plains','mountain')
KEY=('county_code','election_date','office','ballot','district_id','station')
def sha(b): return hashlib.sha256(b).hexdigest()
def j(p): return json.loads(p.read_bytes())
def ik(x):
    assert re.fullmatch(r'\d[\d,]*',str(x)), x
    return int(str(x).replace(',',''))
def unique(rows,fn):
    m={}
    for r in rows:
        k=fn(r); assert k not in m,k
        m[k]=r
    return m
def key(r): return tuple(r[k] for k in KEY)
def fetch(url,p,expected=None):
    if not p.exists():
        with urlopen(Request(url,headers={'User-Agent':'island-palette-acceptance'}),timeout=180) as res:
            b=res.read()
        if expected: assert sha(b)==expected,url
        p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    b=p.read_bytes()
    if expected: assert sha(b)==expected,p
    return b
def save(path,obj,check):
    raw=(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    if check: assert path.read_bytes()==raw,path
    else:
        # Never overwrite a different prior formal archive.
        assert not path.exists() or path.read_bytes()==raw,path
        path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(raw)
    return sha(raw)

def replay(city,z,cache,history,output):
    code,pr,head,folder,nd,ncells,nstations,nvillages,xhash=city
    prefix=f'https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/{head}/sources/history-expansion/research/{folder}/'
    manifest_raw=fetch(prefix+'changhua-intake-manifest.json',cache/code/'manifest.json')
    assert sha(manifest_raw)=='92952eb7cfbb513f9d88b47cd3ff600c3a583db4466177b3601bb391b6d46c41'
    m=json.loads(manifest_raw); w=m['sourceWorkbook']
    assert w['workbook']==URL and w['zipSha256']==ZIP_SHA and w['memberSha256']==xhash
    member,=[n for n in z.namelist() if '縣表3-2-10007' in n and n.endswith('.xls')]
    assert member==w['member'];raw=z.read(member);assert sha(raw)==xhash
    payload={}
    fixed={'regional':'366327c5afcb93731cbcf5b05f8b4d06fa56c4d351ec330de481cca580be57c9',
      'plains':'820f422e07de0946d2354c640a2abb4f177127db172638eb65d506f8decddb17',
      'mountain':'ee0c5efefd8a47d996964c2403b61e1be7745e4ca319f89f5b14d079d864eb29'}
    for ballot,h in fixed.items():
        name=f'changhua-{ballot}-intake.tar.gz';assert m['candidateArchivesSha256'][name]==h
        pack=fetch(prefix+name,cache/code/name,h)
        with tarfile.open(fileobj=io.BytesIO(pack),mode='r:gz') as t:
            entries=t.getmembers()
            assert {f.name for f in entries}==({'station-candidate-votes.csv','station-voting-statistics.csv'}|({'held-scope-evidence.json'} if ballot!='regional' else set()))
            for f in entries:
                assert f.isfile() and (ballot,f.name) not in payload
                payload[ballot,f.name]=t.extractfile(f).read()
    def select(name):
        for (ballot,filename),b in payload.items():
            if filename==name:
                for r in csv.DictReader(io.StringIO(b.decode('utf-8-sig'))):
                    assert (r['county_code'],r['election_date'],r['office'],r['ballot'])==(code,DATE,'council',ballot)
                    yield r
    stations=unique(select('station-voting-statistics.csv'),key)
    cells=unique(select('station-candidate-votes.csv'),lambda r:(key(r),ik(r['ballot_number'])))
    assert len(stations)==nstations and len(cells)==ncells
    shard=ROOT/f'assets/village-elections/2026-council-regional/{code}.json'
    udata=j(shard)
    assert (udata['electionDate'],udata['office'],udata['ballot'],udata['countyCode'])==(DATE,'council','regional',code)
    units=unique(udata['units'],lambda u:u['id'])
    assert len(units)==nvillages
    station_unit=unique(((s,u) for u in units.values() for s in u['stationIds']),lambda item:item[0])
    uv,us=defaultdict(Counter),defaultdict(Counter)
    seen_s=set();seen_v=set();seen_contests=set();subtotals=Counter();counts=Counter();ballot_counts=defaultdict(Counter)
    book=xlrd.open_workbook(file_contents=raw)
    for district in range(1,nd+1):
        cid=f'council:{code}:{district:02}'
        c,=[c for c in history['contests'] if c['contest_id']==cid]
        assert c['election_id']=='2026-council'
        ballot=c['electorate'];assert ballot in BALLOTS
        roster=unique((r for r in history['candidacies'] if r['contest_id']==cid),lambda r:ik(r['ballot_number']))
        n=len(roster);assert set(roster)==set(range(1,n+1))
        sh=book.sheet_by_name(f'第{district}選舉區')
        assert [int(sh.cell_value(2,h).split('\n')[0]) for h in range(3,3+n)]==list(range(1,n+1))
        sums=Counter();town_actual=defaultdict(Counter);town_printed={};town=None
        held=False
        for i in range(5,sh.nrows):
            row=sh.row_values(i)
            if row[0]:
                town=row[0];assert not row[2] and town not in town_printed
                town_printed[town]=[ik(x) for x in row[3:n+10]]
            if not str(row[2]).isdigit():continue
            s=str(row[2]).zfill(4);k=(code,DATE,'council',ballot,cid,s)
            assert k not in seen_s;seen_s.add(k)
            q=stations[k];assert q['town_name']==town
            vec=[ik(x) for x in row[3:n+10]]
            valid,invalid,cast,uncast,issued,unused,registered=vec[n:]
            assert sum(vec[:n])==valid and valid+invalid==cast<=registered
            assert cast+uncast==issued and issued+unused==registered
            four=dict(zip(FIELDS,(valid,invalid,cast,registered)))
            assert four=={f:ik(q[f]) for f in FIELDS}
            sums.update(dict(enumerate(vec)));town_actual[town].update(dict(enumerate(vec)))
            uid=q['unit_id']
            if ballot=='regional':
                _,u=station_unit[s]
                assert (u['id'],u['contestId'],u['townOfficial'])==(uid,cid,town)
                us[uid].update(four)
            else: assert not uid
            cont=[];nxt=i+1
            while nxt<sh.nrows and not sh.cell_value(nxt,0) and not sh.cell_value(nxt,2) and sh.cell_value(nxt,1):
                assert not any(sh.row_values(nxt)[3:]),(sh.name,nxt+1)
                cont.append(nxt);nxt+=1
            label=row[1]+''.join(sh.cell_value(x,1) for x in cont)
            assert q['source_sheet']==sh.name and json.loads(q['source_rows_json'])==[i+1]+[x+1 for x in cont]
            assert json.loads(q['original_village_lines_json'])==[row[1]]+[sh.cell_value(x,1) for x in cont]
            counts['continuationRows']+=len(cont)
            recorded_votes=[]
            for a in range(1,n+1):
                idx=(k,a);assert idx not in seen_v;seen_v.add(idx)
                v=cells[idx];person=roster[a];candidate=person['candidate_id']
                assert v['candidate_id']==candidate
                assert (v['town_name'],v['source_sheet'],ik(v['source_excel_row']),v['source_excel_column'])==(town,sh.name,i+1,xlrd.colname(a+2))
                assert json.loads(v['source_rows_json'])==[i+1]+[x+1 for x in cont],(code,sh.name,i+1)
                assert json.loads(v['original_village_lines_json'])==[row[1]]+[sh.cell_value(x,1) for x in cont],(code,sh.name,i+1)
                assert vec[a-1]==ik(v['votes'])
                if uid:uv[uid][candidate]+=vec[a-1]
                recorded_votes.append([candidate,a,vec[a-1],v['source_excel_column']])
            counts['heldStationRows' if held else 'stationRows']+=1
            counts['heldVoteCells' if held else 'voteCells']+=n
            if held: continue
            ballot_counts[ballot]['stationRows']+=1;ballot_counts[ballot]['voteCells']+=n
            output[ballot].append(dict(countyCode=code,contestId=cid,station=s,townOfficial=town,
                unitId=uid or None,scopeStatus='existing_regional_mapping' if uid else 'raw_scope_only_no_village_allocation',
                originalVillageLabel=label,sourceSheet=sh.name,sourceRow=i+1,continuationRows=[x+1 for x in cont],
                statistics=four,votes=recorded_votes))
        assert town_actual.keys()==town_printed.keys()
        for town,v in town_printed.items():
            assert [town_actual[town][i] for i in range(n+7)]==v,(code,sh.name,town)
            subtotals[ballot]+=len(v)
        assert [sums[i] for i in range(n)]==[roster[a]['votes'] for a in range(1,n+1)]
        assert [sums[i] for i in (n,n+1,n+2,n+6)]==[c[f] for f in FIELDS]
        seen_contests.add(cid)
    assert seen_s==stations.keys() and seen_v==cells.keys() and len(seen_contests)==nd
    assert uv.keys()==us.keys()==units.keys()
    for uid,u in units.items():
        assert uv[uid]==dict(u['votes']) and us[uid]==u['statistics'],uid
    assert counts['voteCells']+counts['heldVoteCells']==ncells
    assert counts['stationRows']+counts['heldStationRows']==nstations
    return dict(code=code,county=udata['county'],researchPR=pr,sourceHead=head,member=member,
        workbookSha256=xhash,packageSha256=fixed,manifestSha256=sha(manifest_raw),
        villageShardSha256=sha(shard.read_bytes()),districts=nd,regionalVillagesChecked=nvillages,
        counts=dict(counts),ballots={b:dict(ballot_counts[b]) for b in BALLOTS},townSubtotalCells=dict(subtotals),
        primary={'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'})

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--cache',type=Path,default=ROOT/'artifacts/changhua-replay-cache')
    p.add_argument('--out',type=Path,default=ROOT/'artifacts/changhua-precinct-candidate')
    p.add_argument('--check',action='store_true')
    a=p.parse_args()
    history=j(ROOT/'assets/history-2026.json')
    output={b:[] for b in BALLOTS}
    with zipfile.ZipFile(io.BytesIO(fetch(URL,a.cache/'all.zip',ZIP_SHA))) as z:
        report=replay(('10007',821,'4793dc3ee0e532d8a664dcc22901e718db3fa3bb',
            '2026-changhua-council-official-precinct-workbook',10,22228,3261,591,
            '3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10'),z,a.cache,history,output)
    assert report['counts']['voteCells']==22228 and report['counts']['stationRows']==3261
    assert report['counts']['continuationRows']==180
    assert [len(output[b]) for b in BALLOTS]==[1087,1087,1087]
    assert [sum(len(r['votes']) for r in output[b]) for b in BALLOTS]==[11358,2174,8696]
    assert len({(r['countyCode'],r['contestId'],r['station']) for rows in output.values() for r in rows})==3261
    prior=j(ROOT/'assets/village-precincts/2026-council-intake.json')
    assert prior['totals']['voteCells']==146061 and prior['totals']['stationRows']==26543
    published=set()
    for b in BALLOTS:
        entry,=[x for x in prior['files'] if x['ballot']==b]
        f=ROOT/entry['file']
        assert sha(f.read_bytes())==entry['sha256']
        data=j(f)
        for r in data['stations']:
            k=(b,r['countyCode'],r['contestId'],r['station'])
            assert k not in published
            published.add(k)
    assert len(published)==26543
    candidate={(b,r['countyCode'],r['contestId'],r['station']) for b,rows in output.items() for r in rows}
    assert len(candidate)==3261 and not candidate.intersection(published)
    assert all(r['unitId'] is None for b in ('plains','mountain') for r in output[b])
    for b in BALLOTS:
        save(a.out/(b+'.json'),dict(status='candidate_not_production',date=DATE,countyCode='10007',
            office='council',ballot=b,sourcePR=821,sourceHead=report['sourceHead'],
            sourceWorkbook=report['member'],workbookSha256=report['workbookSha256'],
            stations=output[b]),a.check)
    save(a.out/'verification.json',dict(status='official_replay_passed_candidate_only',
        baseline=BASE,sourceArchive={'url':URL,'sha256':ZIP_SHA},report=report,productionWrites=0,
        existingStationBallotKeys=len(published),overlapStationBallotKeys=0,independentOtherSources='unchecked',remaining=['formal release integration','special ballot village scopes','exact historical boundaries']),a.check)
    print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
