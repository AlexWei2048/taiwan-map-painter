#!/usr/bin/env python3
"""Replay five fixed 2026 council research packages against official XLS and current main.
Publish only verified station-ballot rows, never distribute shared special-ballot scopes.
The Taichung district 4 opening workbook is checked but withheld from the release layer.
"""
import argparse, csv, hashlib, io, json, re, tarfile, zipfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import Request, urlopen
import xlrd

ROOT=Path(__file__).resolve().parents[1]
DATE='2026-11-28'
BASE='595d304863c979d0d446ab2e885d4c3e0b757838'
PRIOR_REPORT_BLOB='3f873000e8f6e42ff5ad18b754d60a79622a0d6d'
PRIOR_SHA256={"2026-council-regional.json":"dc08068d1552f5d79f49f73322f04fdb91501aa88e553afdd9ccab6e2b3af9a9","2026-council-plains.json":"8b31d246d6fb6522117fdce52bf5484b32e64788dbb8378db5828e9be61fbad9","2026-council-mountain.json":"0919633a2116ccfc09e10fe95c67174cffa01163c4d3b5aa07f418028134f364"}

URL='https://vote.cec.gov.tw/home/assets/all.zip'
ZIP_SHA='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
BALLOTS=('regional','plains','mountain')
# code, PR, fixed data head, directory, districts, cells, station-ballot rows, regional units, XLS hash, package hash
CITIES=[
 ('63000',895,'629aaa2e3f56f9bd40f31857d3c046d14f84da6e','2026-taipei-indigenous-precinct-candidate-votes',8,37127,5370,456,'d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612','8bda50e148c3711a4a718a6460d221457282feb06bd73d55e7d0930b186e236c'),
 ('68000',897,'0291468627620e486db7f61a6eaa155e02e7f775','2026-taoyuan-council-precinct-votes',14,36714,4437,529,'953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54','8004c9cc49a3e7e904ee2a7a4f47fb1c49eab7e8610624eb7733fcd3bcf93ca3'),
 ('67000',898,'a188ce762eb68f92888a370581fcfefb06b0692e','2026-tainan-council-precinct-votes',13,18809,4689,650,'e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047','b301b546370593ae10e05c6a0490a3477e0f40a6c11b5918870855dc4ce81da5'),
 ('66000',899,'0a021ee7b3e19b80ed6ff6fd5791394f1cafba26','2026-taichung-council-precinct-votes',17,25198,5940,625,'d6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f','a58d230167c538b1de282874cbfecdbf24c92afecf25b103a8623e2d20dc73a7'),
]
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
def save(path,obj,check,extend=False):
    raw=(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    if check: assert path.read_bytes()==raw,path
    else:
        # Never overwrite a different prior formal archive.
        if path.exists() and path.read_bytes()!=raw:
            assert extend,path
            prior=path.read_bytes()
            if path.name=='2026-council-intake.json':
                assert hashlib.sha1(('blob '+str(len(prior))+'\0').encode()+prior).hexdigest()==PRIOR_REPORT_BLOB,path
                old=json.loads(prior)
                assert old['counties']==obj['counties'][:4]
                assert old['held']==obj['held'] and old['totals']['voteCells']==116408
            else:
                assert sha(prior)==PRIOR_SHA256[path.name],path
                old=json.loads(prior)
                assert old['stations']==[r for r in obj['stations'] if r['countyCode']!='64000'],path
                assert old['source']['counties']==obj['source']['counties'][:4],path
        path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(raw)
    return sha(raw)

def replay(city,z,cache,history,output):
    code,pr,head,folder,nd,ncells,nstations,nvillages,xhash,phash=city
    prefix=f'https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/{head}/sources/history-expansion/research/{folder}/'
    manifest_raw=fetch(prefix+'intake-manifest.json',cache/code/'manifest.json')
    m=json.loads(manifest_raw); w=m['officialWorkbook']
    assert m['countyCode']==code and m['electionDate']==DATE
    assert w['url']==URL and w['zipSha256']==ZIP_SHA and w['xlsSha256']==xhash
    member,=[n for n in z.namelist() if f'縣表3-2-{code}' in n and n.endswith('.xls')]
    raw=z.read(member);assert sha(raw)==xhash
    assert m['package']['sha256']==phash
    pack=fetch(prefix+m['package']['file'],cache/code/'candidate.tar.gz',phash)
    with tarfile.open(fileobj=io.BytesIO(pack),mode='r:gz') as t:
        payload={}
        for f in t.getmembers():
            assert f.isfile() and f.name not in payload
            payload[f.name]=t.extractfile(f).read()
    assert {k:sha(v) for k,v in payload.items()}==m['package']['members']
    def select(name):
        for filename,b in payload.items():
            if filename.split('/')[-1]==name:
                for r in csv.DictReader(io.StringIO(b.decode('utf-8-sig'))):
                    assert (r['county_code'],r['election_date'],r['office'])==(code,DATE,'council')
                    assert filename.startswith('held-d4-opening-only/')==(code=='66000' and r['district_id']=='council:66000:04')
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
        held=code=='66000' and district==4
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
                assert json.loads(q['scope_members_json'])==[u['nameOfficial']]
                us[uid].update(four)
            else: assert not uid
            cont=[];nxt=i+1
            while nxt<sh.nrows and not sh.cell_value(nxt,0) and not sh.cell_value(nxt,2) and sh.cell_value(nxt,1):
                assert not any(sh.row_values(nxt)[3:]),(sh.name,nxt+1)
                cont.append(nxt);nxt+=1
            label=row[1]+''.join(sh.cell_value(x,1) for x in cont)
            counts['continuationRows']+=len(cont)
            recorded_votes=[]
            for a in range(1,n+1):
                idx=(k,a);assert idx not in seen_v;seen_v.add(idx)
                v=cells[idx];person=roster[a];candidate=person['candidate_id']
                assert v['candidate_id']==candidate
                assert (v['town_name'],v['source_sheet'],ik(v['source_excel_row']),v['source_excel_column'])==(town,sh.name,i+1,xlrd.colname(a+2))
                if code=='63000':
                    # Taipei v1 package retains the base cell only; the original XLS supplies the continuation.
                    assert 'source_continuation_excel_row' not in v and v['original_village_label']==row[1],(code,sh.name,i+1)
                else:
                    assert v['source_continuation_excel_row']==';'.join(str(x+1) for x in cont),(code,sh.name,i+1)
                    assert v['original_village_label']==label,(code,sh.name,i+1)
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
        workbookSha256=xhash,packageSha256=phash,manifestSha256=sha(manifest_raw),
        villageShardSha256=sha(shard.read_bytes()),districts=nd,regionalVillagesChecked=nvillages,
        counts=dict(counts),ballots={b:dict(ballot_counts[b]) for b in BALLOTS},townSubtotalCells=dict(subtotals),
        primary={'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'})

def main():
    p=argparse.ArgumentParser();p.add_argument('--cache',type=Path,default=ROOT/'artifacts/council-precinct-intake-cache');p.add_argument('--check',action='store_true');p.add_argument('--extend-kaohsiung',action='store_true');a=p.parse_args()
    hist_path=ROOT/'assets/history-2026.json';history=j(hist_path)
    output={b:[] for b in BALLOTS};raw=fetch(URL,a.cache/'all.zip',ZIP_SHA)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        reports=[replay(c,z,a.cache,history,output) for c in CITIES]
        from verify_kaohsiung_council_precinct_intake import replay as replay_kaohsiung
        reports.append(replay_kaohsiung(('64000',819,'d787a3aa8aeea8b19962045ebba09b26c3248937',
            '2026-five-municipal-council-official-precinct-workbooks',15,29653,6267,893,
            '8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350'),z,a.cache,history,output))
    totals=Counter()
    for r in reports: totals.update(r['counts'])
    assert totals['voteCells']==146061 and totals['stationRows']==26543
    assert totals['heldVoteCells']==1440 and totals['heldStationRows']==160
    assert sum(r['counts'].get('continuationRows',0) for r in reports if r['code'] not in ('63000','64000'))==183
    assert len({(r['countyCode'],r['contestId'],r['station']) for rs in output.values() for r in rs})==26543
    dest=ROOT/'assets/village-precincts';files=[]
    for ballot,rows in output.items():
        filename=f'2026-council-{ballot}.json'
        data=dict(schemaVersion=2,dataset=f'2026-council-{ballot}',year=2026,date=DATE,office='council',
            ballot=ballot,resultVersion='official_opening_workbook_excluding_held_taichung_d4',
            source={'url':URL,'sha256':ZIP_SHA,'counties':[dict(code=r['code'],researchPR=r['researchPR'],
                sourceHead=r['sourceHead'],member=r['member'],workbookSha256=r['workbookSha256'],packageSha256=r['packageSha256']) for r in reports]},
            voteFields=['candidateId','ballotNumber','votes','sourceColumn'],statisticsFields=list(FIELDS),
            coverage='five_counties_only; regional_taichung_d4_excluded; special_ballots_no_village_allocation',
            stations=rows)
        digest=save(dest/filename,data,a.check,a.extend_kaohsiung)
        files.append(dict(ballot=ballot,file=f'assets/village-precincts/{filename}',sha256=digest,
            stationRows=len(rows),voteCells=sum(len(r['votes']) for r in rows)))
    report=dict(schemaVersion=1,date=DATE,office='council',baselineMain=BASE,historySha256=sha(hist_path.read_bytes()),
        sourceArchive={'url':URL,'sha256':ZIP_SHA},sourceReview='official_workbook_independently_replayed_against_fixed_packages_and_parent',
        files=files,counties=reports,totals=dict(totals),regionalMappedUnitsChecked=sum(r['regionalVillagesChecked'] for r in reports),
        newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,
        held={'contestId':'council:66000:04','sourcePR':887,'stationRows':160,'voteCells':1440,
            'opening':{'valid_votes':116834,'invalid_votes':1790,'ballots_cast':118624},
            'court':{'valid_votes':116833,'invalid_votes':1806,'ballots_cast':118639},
            'courtCastDerived':True,'reason':'court_recount_no_station_rows; do_not_allocate_difference'},
        priorRelease={'pr':904,'merge':BASE,'voteCells':116408,'stationRows':20276,'liveRun':49191541377},
        newPrecinctVoteCells=29653,newPrecinctStationRows=6267,duplicateResearchPRExcluded={'pr':819,'scope':'four-city-overlap-only','overlapVoteCells':117848,'heldVoteCells':1440},limitations=['Existing regional mapping checked, not new mapping.',
            'Special ballots retain raw original scopes and no village allocation.',
            'Other two primary sources not independently queried at station grain.',
            'Court recount not adjudicated; district 4 opening rows not included in formal archive.'])
    save(dest/'2026-council-intake.json',report,a.check,a.extend_kaohsiung)
    print(json.dumps(totals,sort_keys=True))
if __name__=='__main__':main()
