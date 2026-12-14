"""Read-only intake replay for existing research #897/#898/#899; requires xlrd."""
import argparse, csv, hashlib, io, json, re, tarfile, zipfile
from collections import Counter, defaultdict
from pathlib import Path
import xlrd

DATE='2026-11-28'
KEY=('county_code','election_date','office','ballot','district_id','station')
FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
CITIES={68000:(897,14,36714,4437,529),67000:(898,13,18809,4689,650),66000:(899,17,25198,5940,625)}
def sha(b): return hashlib.sha256(b).hexdigest()
def j(p): return json.loads(p.read_bytes())
def ik(x):
    assert re.fullmatch(r'\d[\d,]*',str(x)),x
    return int(str(x).replace(',',''))
def unique(rows,fn):
    m={}
    for r in rows:
        k=fn(r); assert k not in m,k
        m[k]=r
    return m
def key(r): return tuple(r[k] for k in KEY)
def replay(folder,base,z,ziphash,head):
    m=j(folder/'intake-manifest.json'); code=m['countyCode']; pr,nd,ncells,nstations,nvillages=CITIES[int(code)]
    w=m['officialWorkbook']; assert ziphash==w['zipSha256']
    member,=[n for n in z.namelist() if n.split('/')[-1].startswith(w['member'])]
    raw=z.read(member); assert sha(raw)==w['xlsSha256']
    archived,=folder.glob('cec-*-council.xls.gz')
    import gzip
    assert gzip.decompress(archived.read_bytes())==raw
    book=xlrd.open_workbook(file_contents=raw)
    pack=folder/m['package']['file']
    assert sha(pack.read_bytes())==m['package']['sha256']
    with tarfile.open(pack) as t:
        payload={x.name:t.extractfile(x).read() for x in t if x.isfile()}
    assert {k:sha(v) for k,v in payload.items()}==m['package']['members']
    def select(name):
        for f,b in payload.items():
            if f.split('/')[-1]==name:
                for r in csv.DictReader(io.StringIO(b.decode('utf-8'))):
                    assert (r['county_code'],r['election_date'],r['office'])==(code,DATE,'council')
                    assert f.startswith('held-d4-opening-only/')==(code=='66000' and r['district_id']=='council:66000:04')
                    yield r
    stations=unique(select('station-voting-statistics.csv'),key)
    votes=unique(select('station-candidate-votes.csv'),lambda r:(key(r),ik(r['ballot_number'])))
    assert len(stations)==nstations and len(votes)==ncells
    history=j(base/'assets/history-2026.json')
    shard=base/f'assets/village-elections/2026-council-regional/{code}.json'
    udata=j(shard)
    assert (udata['electionDate'],udata['office'],udata['ballot'],udata['countyCode'])==(DATE,'council','regional',code)
    units=unique(udata['units'],lambda u:u['id'])
    station_unit=unique(((s,u) for u in units.values() for s in u['stationIds']),lambda item:item[0])
    assert len(units)==nvillages
    uv,us=defaultdict(Counter),defaultdict(Counter)
    seen_s=set(); seen_v=set(); subtotals=Counter(); counts=Counter()
    for district in range(1,nd+1):
        contest=f'council:{code}:{district:02}'; c,=[c for c in history['contests'] if c['contest_id']==contest]
        ballot=c['electorate']; roster=unique((r for r in history['candidacies'] if r['contest_id']==contest),lambda r:ik(r['ballot_number']))
        sh=book.sheet_by_name(f'第{district}選舉區')
        n=len(roster); assert set(roster)==set(range(1,n+1))
        assert [int(sh.cell_value(2,h).split('\n')[0]) for h in range(3,3+n)]==list(range(1,n+1))
        sums=Counter(); town_actual=defaultdict(Counter); town_printed={}; town=None; previous=None
        for i in range(5,sh.nrows):
            row=sh.row_values(i)
            if row[0]:
                town=row[0]; assert not row[2] and town not in town_printed
                town_printed[town]=[ik(x) for x in row[3:n+10]]; previous=None
            if not str(row[2]).isdigit():
                if not row[0] and row[1]:
                    assert previous and i>0
                    k0,base_i=previous
                    for a in range(1,n+1):
                        r=votes[k0,a]
                        assert r['source_continuation_excel_row'] and str(i+1) in r['source_continuation_excel_row'].split(';'),(code,sh.name,i+1)
                    counts['continuationRows']+=1
                continue
            s=str(row[2]).zfill(4)
            k=(code,DATE,'council',ballot,contest,s); assert k not in seen_s
            seen_s.add(k); previous=(k,i)
            q=stations[k]; assert q['town_name']==town
            vec=[ik(x) for x in row[3:n+10]]; assert len(vec)==n+7
            valid,invalid,cast,uncast,issued,unused,registered=vec[n:]
            assert sum(vec[:n])==valid and valid+invalid==cast<=registered
            assert cast+uncast==issued and issued+unused==registered
            four=dict(zip(FIELDS,(valid,invalid,cast,registered)))
            assert four=={f:ik(q[f]) for f in FIELDS}
            d4=code=='66000' and district==4
            counts['heldStationRows' if d4 else 'ordinaryStationRows']+=1
            sums.update(dict(enumerate(vec))); town_actual[town].update(dict(enumerate(vec)))
            uid=q['unit_id']
            if ballot=='regional':
                _,u=station_unit[s]
                assert (u['id'],u['contestId'],u['townOfficial'])==(uid,contest,town)
                assert json.loads(q['scope_members_json'])==[u['nameOfficial']]
                us[uid].update(four)
            else: assert not uid
            for a in range(1,n+1):
                idx=(k,a); assert idx not in seen_v; seen_v.add(idx); r=votes[idx]
                person=roster[a]; assert r['candidate_id']==person['candidate_id']
                assert (r['town_name'],r['source_sheet'],ik(r['source_excel_row']),r['source_excel_column'])==(town,sh.name,i+1,xlrd.colname(a+2))
                cont=[]; nxt=i+1
                while nxt<sh.nrows and not sh.cell_value(nxt,0) and not sh.cell_value(nxt,2) and sh.cell_value(nxt,1):
                    assert not any(sh.row_values(nxt)[3:]), (sh.name,nxt+1)
                    cont.append(nxt); nxt+=1
                assert r['source_continuation_excel_row']==';'.join(str(x+1) for x in cont)
                assert r['original_village_label']==row[1]+''.join(sh.cell_value(x,1) for x in cont), (sh.name,i+1)
                assert vec[a-1]==ik(r['votes'])
                if uid: uv[uid][r['candidate_id']]+=vec[a-1]
                counts['heldVoteCells' if d4 else 'ordinaryVoteCells']+=1
        assert town_actual.keys()==town_printed.keys()
        for town,v in town_printed.items():
            assert [town_actual[town][i] for i in range(n+7)]==v,(code,sh.name,town)
            subtotals[ballot]+=len(v)
        assert [sums[i] for i in range(n)]==[roster[a]['votes'] for a in range(1,n+1)]
        assert [sums[i] for i in (n,n+1,n+2,n+6)]==[c[f] for f in FIELDS]
    assert seen_s==stations.keys() and seen_v==votes.keys()
    assert uv.keys()==us.keys()==units.keys()
    for uid,u in units.items(): assert uv[uid]==dict(u['votes']) and us[uid]==u['statistics'],uid
    return dict(pr=pr,head=head,countyCode=code,member=member,memberSha256=sha(raw),archiveSha256=ziphash,
        packageSha256=sha(pack.read_bytes()),manifestSha256=sha((folder/'intake-manifest.json').read_bytes()),
        mainVillageFileSha256=sha(shard.read_bytes()),districts=nd,regionalVillages=len(units),
        townSubtotalCells=dict(subtotals),counts=dict(counts))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('archive','base','packages','output'): p.add_argument(name,type=Path)
    p.add_argument('--main',required=True); p.add_argument('--heads',nargs=3,required=True)
    a=p.parse_args()
    original=a.archive.read_bytes()
    with zipfile.ZipFile(io.BytesIO(original)) as z:
        assert z.testzip() is None
        reports=[replay(a.packages/c,a.base,z,sha(original),h) for c,h in zip(('taoyuan','tainan','taichung'),a.heads)]
    counts=Counter()
    for r in reports: counts.update(r['counts'])
    assert counts['ordinaryVoteCells']==79281 and counts['heldVoteCells']==1440 and counts['heldStationRows']==160
    a.output.write_text(json.dumps(dict(status='research_replay_candidate_not_production',
       verifiedMain=a.main,historySha256=sha((a.base/'assets/history-2026.json').read_bytes()),reports=reports,
       counts=dict(counts),excludedOverlapPR=819,productionWrites=0),ensure_ascii=False,sort_keys=True,indent=2)+'\n')
    print(dict(counts))

if __name__=='__main__': main()
