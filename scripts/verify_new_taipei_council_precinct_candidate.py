#!/usr/bin/env python3
"""Independent official workbook replay; #677/#678 plus #675 Wulai, no production writes."""
import argparse,csv,hashlib,io,json,re,zipfile
from collections import Counter,defaultdict
from pathlib import Path
from urllib.request import Request,urlopen
import xlrd

ROOT=Path(__file__).resolve().parents[1]
BASE='24d692016fd23dcbdc8fb61d6ed9e1ff080b778d'
DATE='2026-11-28'
CODE='65000'
URL='https://vote.cec.gov.tw/home/assets/all.zip'
ZIP_SHA='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
BALLOTS=('regional','plains','mountain')
FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
SEVEN=('valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued_ballots','unused_ballots','registered_voters')
EXPECTED={'regional':28217,'plains':19096,'mountain':16368}
RESEARCH_EXPECTED={'regional':28154,'plains':19047,'mountain':16326}
WULAI='sources/research/2026-new-taipei-wulai-precincts/wulai-2026-precinct-returns.json'
SHARD='assets/village-elections/2026-council-regional/65000.json'
INTAKE='assets/village-precincts/2026-council-intake.json'
BLOBS={
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/evidence.json": "f330ff3efcc0e493391e06949f7dbb9731ac4379",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-01.csv": "af90b0f49ed58075822192f7714de082d277770e",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-02.csv": "5e74cc6cd95daddf6f0db43f96bad1ee204c298e",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-03.csv": "cbf5aa25805dfc85eec7c324ad867d45a42141a5",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-04.csv": "07d99de2e5a01663f28a7c396e7419d2350523de",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-05.csv": "669376d75602c0c69518e7259af75ebb56d6f498",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-06.csv": "555cee4d40b26373ee507087e0a2c472fe215d09",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-07.csv": "fc007507077123ee0228dbd35a930a4121e3b567",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-08.csv": "a2e3c81ebe3e13d8dce7c3ad946c50285695cdef",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-09.csv": "3e5e7ba0f5c8c73aa75f92c57251f8c9ef99378c",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-10.csv": "d12f965e1f8a852efd7c96127f7ed8affa998b4d",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-11.csv": "c782c6dca597b5275e25cf6f897782e21043ebbf",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-12.csv": "8e0dd5e65827abcaa9802159159e0220e342ba2d",
    "sources/history-expansion/research/2026-new-taipei-council-regional-precincts/precincts-13.csv": "17d04830efb06642dd1a514feda29857ffabb1f0",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/evidence.json": "365e7b1d33f37928604bd84cd0255ea82d6273f4",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-01.csv": "facdb6495a7631ceda5e984e38f0469c0374f1f8",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-02.csv": "2d6c59a7fcfa61f890eb5103dcb4a36eab463234",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-03.csv": "ef934d59c9dc40e45c1855239c2b61aea863efd3",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-04.csv": "c576f07cbdad7d920000311e658a93ad420932d9",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-05.csv": "b50c3577bb9b844e867194370e09974af438f5bc",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-06.csv": "08ed44ffa77f7e2fdd041be408392295cb11ca56",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-07.csv": "1f4b651cd6844907b71bbe8f87dbe0c9a8faabad",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-08.csv": "8502972bc71d5006a15823920a267040989f4658",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-09.csv": "b92858f4542d09b7ed6d99b29edf21bf53e7a94b",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-10.csv": "928c88dadfa36e6b2e06566412def4b7df517413",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-11.csv": "ce9c12eb866ee23c7cb16ee7316f7105f8834f36",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-12.csv": "71821aa5a2b513de7d81c9be971238a8e1c00e87",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-13.csv": "992a4d0d70da2d4d021bca22fb5e64d656234461",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-14.csv": "80dfb7b5885c77e1e5bd40b0b1b2336788c95309",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-15.csv": "24dd4bf84f9d65e0470bfa503f2fbaca6f38e98b",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-16.csv": "eb49c94143fe781704705bacbbc1c57e492cd603",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-17.csv": "9e8960b291530efa40fe350965ce6194af7e19f5",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-18.csv": "e6a4588f86040775b358000fba405f82cc8bfda7",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-19.csv": "4a91ca751cec6c089fc4fe504e754ce21b0b76f1",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-20.csv": "217587bbcd487bf5668ab82caa2034e109cefb69",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-21.csv": "66cdbd819b4f07794267695d2f30ac443a23823d",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-22.csv": "599b25c9f2d3e6754e23db29e33bbe22f1b0ac01",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-23.csv": "e9ec1462a9789e6c9561b0a35f87780330af69ca",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-24.csv": "feafb2041a69853afbfa470eb59c68baa7c58d35",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-25.csv": "622d1fed01cdff95da6fb266c0f860fe966db0c9",
    "sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/precincts-26.csv": "d49c54f9978beb6c0ff49e3e533b95487bc76f90",
    "sources/research/2026-new-taipei-wulai-precincts/wulai-2026-precinct-returns.json": "c14d09b8a8c44508d026e702a328b1318edf1a63",
    "assets/history-2026.json": "c344b7d6bafaf01405bccb5013e8aaacf993b6f4",
    "assets/village-elections/2026-council-regional/65000.json": "01b5afb63b289fc7c61764a3d4dcd8b5850c76f6",
    "assets/village-precincts/2026-council-intake.json": "08c8c418120c9eb7222749a8701c3498d39c1551"
}
GLYPHS=str.maketrans({'\ue02d':'廍','\ue007':'売','\ue006':'塭','\ue000':'𦰡','\ue012':'檨','\ue001':'𥕢','\ue008':'磘'})
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()
def read(path):
    b=(ROOT/path).read_bytes();assert blob(b)==BLOBS[path],('changed source',path)
    return b
def num(v):
    if isinstance(v,float):
        assert v.is_integer() and v>=0,v
        return int(v)
    assert re.fullmatch(r'\d[\d,]*',str(v)),v
    return int(str(v).replace(',',''))
def unique(rows,key):
    out={}
    for r in rows:
        k=key(r);assert k not in out,k
        out[k]=r
    return out
def norm(s):return re.sub(r'\s+','',s)
def fetch(p):
    if not p.exists():
        with urlopen(Request(URL,headers={'User-Agent':'island-palette-acceptance'}),timeout=180) as response:b=response.read()
        assert sha(b)==ZIP_SHA
        p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    b=p.read_bytes();assert sha(b)==ZIP_SHA
    return b
def save(p,d,check):
    b=(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    if check:assert p.read_bytes()==b,p
    else:
        assert not p.exists() or p.read_bytes()==b,p
        p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    return sha(b)
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--cache',type=Path,default=ROOT/'artifacts/ntp-replay-cache/all.zip')
    p.add_argument('--out',type=Path,default=ROOT/'artifacts/ntp-council-precinct-candidate')
    p.add_argument('--check',action='store_true')
    a=p.parse_args()
    assert ROOT/'artifacts' in a.out.resolve().parents and ROOT/'artifacts' in a.cache.resolve().parents
    history=json.loads(read('assets/history-2026.json'));shard=json.loads(read(SHARD));prior=json.loads(read(INTAKE))
    assert (shard['electionDate'],shard['countyCode'],shard['ballot'])==(DATE,CODE,'regional')
    units=unique(shard['units'],lambda u:u['id']);assert len(units)==1039
    station_unit=unique(((s,u) for u in units.values() for s in u['stationIds']),lambda q:q[0]);assert len(station_unit)==2728
    assert CODE not in {c['code'] for c in prior['counties']}
    assert prior['totals']['stationRows']==29804 and prior['totals']['voteCells']==168289
    oldkeys=set()
    for f in prior['files']:
        b=(ROOT/f['file']).read_bytes();assert sha(b)==f['sha256']
        d=json.loads(b);assert len(d['stations'])==f['stationRows'] and sum(len(r['votes']) for r in d['stations'])==f['voteCells']
        for r in d['stations']:
            k=(f['ballot'],r['countyCode'],r['contestId'],r['station']);assert k not in oldkeys
            oldkeys.add(k)
    assert len(oldkeys)==29804
    contests=unique((c for c in history['contests'] if c['contest_id'].startswith('council:'+CODE+':')),lambda c:c['contest_id'])
    assert len(contests)==13
    research={};base_counts=defaultdict(Counter)
    for path in sorted(BLOBS):
        if not path.endswith('.csv'):continue
        for r in csv.DictReader(io.StringIO(read(path).decode('utf-8-sig'))):
            cid=r['contest_id'];b=contests[cid]['electorate']
            k=(cid,r['station_code']);assert k not in research,k
            vs=[num(v) for v in r['votes_in_ballot_order'].split(';')]
            research[k]={'town':r['town_raw'],'label':r.get('village_raw') or r['reporting_scope_raw'],
                'votes':vs,'stats':[num(r[f]) for f in SEVEN],'pages':r['return_pdf_pages'],'pr':677 if b=='regional' else 678}
            base_counts[b].update(rows=1,votes=len(vs))
    for b in BALLOTS:assert base_counts[b]=={'rows':2721,'votes':RESEARCH_EXPECTED[b]},(b,base_counts[b])
    w=json.loads(read(WULAI));assert w['election_date']==DATE and w['county_official']=='新北市'
    for c in w['contests']:
        if c['office']!='council':continue
        cid=f"council:{CODE}:{int(c['council_district_number']):02}"
        assert contests[cid]['electorate']==c['ballot']
        assert {r['station_code'] for r in c['precincts']}=={str(s) for s in range(2460,2467)}
        for r in c['precincts']:
            k=(cid,r['station_code']);assert k not in research,k
            vs=r['candidate_votes'];assert set(vs)=={str(i) for i in range(1,len(vs)+1)}
            research[k]={'town':'烏來區','label':r['source_reporting_label'],
                'votes':[num(vs[str(i)]) for i in range(1,len(vs)+1)],'stats':[num(r[f]) for f in SEVEN],
                'pages':c['station_pdf_pages'],'pr':675}
    assert len(research)==8184
    with zipfile.ZipFile(io.BytesIO(fetch(a.cache))) as z:
        member,=[n for n in z.namelist() if '縣表3-2-'+CODE in n and n.endswith('.xls')]
        xls=z.read(member)
    book=xlrd.open_workbook(file_contents=xls)
    output={b:[] for b in BALLOTS};seen=set();diffs=[];unresolved=[];uv,us=defaultdict(Counter),defaultdict(Counter)
    counts=defaultdict(Counter);ncand=0
    for district in range(1,14):
        cid=f'council:{CODE}:{district:02}';c=contests[cid];b=c['electorate']
        assert c['election_id']=='2026-council' and b==('regional' if district<=11 else 'plains' if district==12 else 'mountain')
        roster=unique((r for r in history['candidacies'] if r['contest_id']==cid),lambda r:num(r['ballot_number']))
        n=len(roster);ncand+=n;assert set(roster)==set(range(1,n+1))
        sh=book.sheet_by_name(f'第{district}選舉區')
        assert [num(str(sh.cell_value(2,j)).split('\n')[0]) for j in range(3,n+3)]==list(range(1,n+1)),cid
        total=Counter();actual=defaultdict(Counter);printed={};town=None
        for i in range(5,sh.nrows):
            row=sh.row_values(i)
            if row[0]:
                town=row[0];assert not row[2] and town not in printed,(cid,i+1)
                printed[town]=[num(v) for v in row[3:n+10]]
            st=row[2]
            if not (str(st).isdigit() or (isinstance(st,float) and st.is_integer() and st>0)):continue
            s=str(num(st)).zfill(4);k=(cid,s);assert k not in seen,k;seen.add(k)
            r=research[k];assert r['town']==town,(k,town,r['town'])
            vec=[num(v) for v in row[3:n+10]]
            valid,invalid,cast,uncast,issued,unused,registered=vec[n:]
            assert sum(vec[:n])==valid and valid+invalid==cast<=registered and cast+uncast==issued and issued+unused==registered,k
            assert vec[n:]==r['stats'],(k,'statistics mismatch',vec[n:],r['stats'])
            assert vec[:n]==r['votes'],(k,'vote mismatch',vec[:n],r['votes'])
            total.update(dict(enumerate(vec)));actual[town].update(dict(enumerate(vec)))
            cont=[];j=i+1
            while j<sh.nrows and not sh.cell_value(j,0) and not sh.cell_value(j,2) and sh.cell_value(j,1):
                assert not any(sh.row_values(j)[3:]),(cid,j+1)
                cont.append(j);j+=1
            label=str(row[1])+''.join(str(sh.cell_value(j,1)) for j in cont)
            if norm(label)!=norm(r['label']):
                equivalent=norm(label.translate(GLYPHS))==norm(r['label'])
                d=dict(ballot=b,contestId=cid,station=s,xls=label,pdf=r['label'],xlsRow=i+1,pdfPages=r['pages'],representationOnly=equivalent)
                diffs.append(d)
                if b=='regional' and not equivalent:unresolved.append(d)
            stats=dict(zip(FIELDS,(valid,invalid,cast,registered)));uid=None
            if b=='regional':
                _,u=station_unit[s]
                assert (u['contestId'],u['townOfficial'],u['nameOfficial'])==(cid,town,r['label']),(k,u['nameOfficial'],r['label'])
                uid=u['id'];us[uid].update(stats)
            votes=[]
            for no in range(1,n+1):
                candidate=roster[no]['candidate_id'];v=vec[no-1]
                if uid:uv[uid][candidate]+=v
                votes.append([candidate,no,v,xlrd.colname(no+2)])
            output[b].append(dict(countyCode=CODE,contestId=cid,station=s,townOfficial=town,unitId=uid,
                scopeStatus='existing_regional_mapping' if uid else 'raw_scope_only_no_village_allocation',
                originalVillageLabel=label,sourceSheet=sh.name,sourceRow=i+1,continuationRows=[j+1 for j in cont],statistics=stats,votes=votes))
            counts[b].update(stationRows=1,voteCells=n,continuationRows=len(cont))
        assert actual.keys()==printed.keys(),cid
        for t,v in printed.items():assert [actual[t][i] for i in range(n+7)]==v,(cid,t,'town subtotal')
        counts[b]['townSubtotals']+=len(printed)
        assert [total[i] for i in range(n)]==[roster[j]['votes'] for j in range(1,n+1)],cid
        assert [total[i] for i in (n,n+1,n+2,n+6)]==[c[f] for f in FIELDS],cid
    assert not unresolved,('regional labels need explicit review',unresolved)
    assert ncand==111 and seen==research.keys()
    assert uv.keys()==us.keys()==units.keys()
    for uid,u in units.items():assert uv[uid]==dict(u['votes']) and us[uid]==u['statistics'],uid
    keys=set();out_sha={}
    for b in BALLOTS:
        assert len(output[b])==2728 and len({r['station'] for r in output[b]})==2728
        assert counts[b]['voteCells']==EXPECTED[b] and counts[b]['townSubtotals']==29
        for r in output[b]:
            k=(b,CODE,r['contestId'],r['station']);assert k not in oldkeys and k not in keys
            keys.add(k)
            if b!='regional':assert r['unitId'] is None
        out_sha[b]=save(a.out/(b+'.json'),dict(status='candidate_not_production',date=DATE,countyCode=CODE,office='council',
            ballot=b,sourcePRs=[675,677,678],sourceWorkbook=member,workbookSha256=sha(xls),stations=output[b]),a.check)
    assert len(keys)==8184
    report=dict(status='official_replay_passed_candidate_only',baseline=BASE,sourcePRs=[675,677,678],
        sourceArchive={'url':URL,'sha256':ZIP_SHA},workbook={'member':member,'sha256':sha(xls)},
        originalPDFTranscriptions={'sha256AtResearch':'81a8d94c3a263ecd4c726cfd01deac0a910b7d40cad6918b6ffb916b0d104313','independentlyReDownloaded':False,'fixedGitBlobs':BLOBS},
        counts={b:dict(counts[b]) for b in BALLOTS},totalStationRows=8184,totalVoteCells=sum(EXPECTED.values()),
        statisticsFields=8184*4,districts=13,candidates=111,regionalVillagesChecked=1039,
        existingStationBallotKeys=len(oldkeys),overlapStationBallotKeys=0,workbookPdfScopeDifferences=diffs,
        outputSha256=out_sha,productionWrites=0,newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,
        independentOtherSources='unchecked',remaining=['formal integration with latest main','special ballot legal mapping','exact historical geometry'])
    save(a.out/'verification.json',report,a.check);print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
