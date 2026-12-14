#!/usr/bin/env python3
"""Independent read-only replay of #819 Kaohsiung; no production writes."""
import argparse, csv, hashlib, io, json, re, tarfile, zipfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import Request, urlopen
import xlrd

ROOT=Path(__file__).resolve().parents[1]
DATE='2026-11-28'
BASE='a272adc0594e7a04aa2a9e892cea19c73dcd5ebc'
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
    manifest_raw=fetch(prefix+'kaohsiung-intake-manifest.json',cache/code/'manifest.json')
    m=json.loads(manifest_raw); w=m['sourceWorkbook']
    assert w['workbook']==URL and w['zipSha256']==ZIP_SHA and w['memberSha256']==xhash
    member,=[n for n in z.namelist() if '縣表3-2-64000' in n and n.endswith('.xls')]
    assert member==w['member'];raw=z.read(member);assert sha(raw)==xhash
    payload={}
    fixed={'regional':'a5ae0ea5f6d214992a9e0315f1282187b2dd195bbf22a6f65e1786c0942acee7',
      'plains':'f3162e89a014e7c7c1b5fcba5a91f590be4f3aef16ed777e135c213fc4fb1665',
      'mountain':'b60b3f39826a4bcf88aeddb037439f0626f7855aa88c4a53fe27b57e32d357de'}
    for ballot,h in fixed.items():
        name=f'kaohsiung-{ballot}-intake.tar.gz';assert m['candidateArchivesSha256'][name]==h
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
    p.add_argument('--cache',type=Path,default=ROOT/'artifacts/kaohsiung-replay-cache')
    p.add_argument('--out',type=Path,default=ROOT/'artifacts/kaohsiung-precinct-candidate')
    p.add_argument('--check',action='store_true')
    a=p.parse_args()
    history=j(ROOT/'assets/history-2026.json')
    output={b:[] for b in BALLOTS}
    with zipfile.ZipFile(io.BytesIO(fetch(URL,a.cache/'all.zip',ZIP_SHA))) as z:
        report=replay(('64000',819,'d787a3aa8aeea8b19962045ebba09b26c3248937',
            '2026-five-municipal-council-official-precinct-workbooks',15,29653,6267,893,
            '8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350'),z,a.cache,history,output)
    assert report['counts']['voteCells']==29653 and report['counts']['stationRows']==6267
    assert report['counts']['continuationRows']==158
    assert [len(output[b]) for b in BALLOTS]==[2089,2089,2089]
    assert [sum(len(r['votes']) for r in output[b]) for b in BALLOTS]==[18794,6267,4592]
    assert len({(r['countyCode'],r['contestId'],r['station']) for rows in output.values() for r in rows})==6267
    for b in BALLOTS:
        save(a.out/(b+'.json'),dict(status='candidate_not_production',date=DATE,countyCode='64000',
            office='council',ballot=b,sourcePR=819,sourceHead=report['sourceHead'],
            sourceWorkbook=report['member'],workbookSha256=report['workbookSha256'],
            stations=output[b]),a.check)
    save(a.out/'verification.json',dict(status='official_replay_passed_candidate_only',
        baseline=BASE,sourceArchive={'url':URL,'sha256':ZIP_SHA},report=report,productionWrites=0,
        independentOtherSources='unchecked',remaining=['formal release integration','special ballot village scopes','exact historical boundaries']),a.check)
    print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
