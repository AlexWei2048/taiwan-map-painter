#!/usr/bin/env python3
"""Read-only independent XLS replay of the existing #681 Pingtung PDF transcription.
No village allocation for special ballots, no production writes or research-code execution.
"""
import argparse, csv, hashlib, io, json, re, zipfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import Request, urlopen
import xlrd

ROOT = Path(__file__).resolve().parents[1]
BASE = 'a6a8f572886e1294e40d779b4f78cccc66f4b680'
SOURCE_HEAD = 'bcb19fe664cbdad8468af4c14a695e6aae1710f0'
CODE, DATE = '10013', '2026-11-28'
URL = 'https://vote.cec.gov.tw/home/assets/all.zip'
ZIP_SHA = '29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
PDF_SHA = 'f63cd0c990950890141fd4f6ee542fed028212b9e841bc6975934ea91cb1becc'
PDF_URL = 'https://web.cec.gov.tw/api/file/ac887837-c99c-4d84-be9d-7abcb362bc3b.pdf'
BALLOTS = ('regional', 'plains', 'mountain')
FIELDS = ('valid_votes', 'invalid_votes', 'ballots_cast', 'registered_voters')
SEVEN = ('valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued','unused','registered_voters')
RDIR = 'sources/history-expansion/research/2026-pingtung-council-precincts/'
BLOBS = {
    'assets/history-2026.json': 'c344b7d6bafaf01405bccb5013e8aaacf993b6f4',
    'assets/village-elections/2026-council-regional/10013.json': 'a1aa3dba6b4cc781a7b145ef6961a2c6e4125553',
    'assets/village-precincts/2026-council-intake.json': '08c8c418120c9eb7222749a8701c3498d39c1551',
    RDIR+'regional.csv': '4a384e345852af2fcc6ff54a3e49bb65b28019b4',
    RDIR+'plains.csv': 'e32f947e94cc07e0a201350fc3bffd4edb64fcfe',
    RDIR+'mountain.csv': '1e95a38fe3f042de85d0136f5f71812c9d26367b'
}
EXPECTED = {'regional':8988,'plains':740,'mountain':1734}

def sha(b): return hashlib.sha256(b).hexdigest()
def blob(b): return hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()
def read(path):
    b=(ROOT/path).read_bytes()
    assert blob(b)==BLOBS[path], ('baseline moved',path,blob(b))
    return b
def ik(x):
    if isinstance(x,float):
        assert x.is_integer() and x>=0,x
        return int(x)
    assert re.fullmatch(r'\d[\d,]*',str(x)),x
    return int(str(x).replace(',',''))
def unique(rows,fn):
    out={}
    for r in rows:
        k=fn(r); assert k not in out,k
        out[k]=r
    return out
def fetch(cache):
    if not cache.exists():
        with urlopen(Request(URL,headers={'User-Agent':'island-palette-acceptance'}),timeout=180) as res:
            raw=res.read()
        assert sha(raw)==ZIP_SHA,'official archive changed'
        cache.parent.mkdir(parents=True,exist_ok=True);cache.write_bytes(raw)
    raw=cache.read_bytes();assert sha(raw)==ZIP_SHA
    return raw
def save(path,d,check):
    raw=(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    if check: assert path.read_bytes()==raw,path
    else:
        assert not path.exists() or path.read_bytes()==raw,path
        path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(raw)
    return sha(raw)
def normalize(s): return re.sub(r'\s+','',s)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--cache',type=Path,default=ROOT/'artifacts/pingtung-replay-cache/all.zip')
    p.add_argument('--out',type=Path,default=ROOT/'artifacts/pingtung-precinct-candidate')
    p.add_argument('--check',action='store_true')
    a=p.parse_args()
    assert ROOT/'artifacts' in a.out.resolve().parents,'candidate outputs must stay under artifacts'
    assert ROOT/'artifacts' in a.cache.resolve().parents,'cache must stay under artifacts'
    history=json.loads(read('assets/history-2026.json'))
    shard=json.loads(read('assets/village-elections/2026-council-regional/10013.json'))
    prior=json.loads(read('assets/village-precincts/2026-council-intake.json'))
    assert (shard['electionDate'],shard['office'],shard['ballot'],shard['countyCode'])==(DATE,'council','regional',CODE)
    assert len(shard['units'])==443
    units=unique(shard['units'],lambda u:u['id'])
    station_units=unique(((s,u) for u in units.values() for s in u['stationIds']),lambda x:x[0])
    assert len(station_units)==740
    assert prior['totals']['stationRows']==29804 and prior['totals']['voteCells']==168289
    assert CODE not in {c['code'] for c in prior['counties']}
    oldkeys=set()
    for f in prior['files']:
        raw=(ROOT/f['file']).read_bytes();assert sha(raw)==f['sha256'],f['file']
        d=json.loads(raw);assert d['ballot']==f['ballot']
        assert len(d['stations'])==f['stationRows']
        assert sum(len(r['votes']) for r in d['stations'])==f['voteCells']
        for r in d['stations']:
            key=(f['ballot'],r['countyCode'],r['contestId'],r['station'])
            assert key not in oldkeys,key
            oldkeys.add(key)
    assert len(oldkeys)==29804
    research={}
    for b in BALLOTS:
        rows=list(csv.DictReader(io.StringIO(read(RDIR+b+'.csv').decode('utf-8-sig'))))
        assert len(rows)==740
        for r in rows:
            assert r['election_date']==DATE
            assert r['contest_id'].startswith('council:'+CODE+':')
            k=(b,r['contest_id'],r['station'])
            assert k not in research,k
            research[k]=r
    assert len(research)==2220
    contests=unique((c for c in history['contests'] if c['contest_id'].startswith('council:'+CODE+':')),lambda c:c['contest_id'])
    assert len(contests)==16
    with zipfile.ZipFile(io.BytesIO(fetch(a.cache))) as z:
        member,=[n for n in z.namelist() if '縣表3-2-'+CODE in n and n.endswith('.xls')]
        xls=z.read(member)
    book=xlrd.open_workbook(file_contents=xls)
    output={b:[] for b in BALLOTS}; seen=set(); differences=[]; unresolved=[]
    uv,us=defaultdict(Counter),defaultdict(Counter)
    counts=defaultdict(Counter);candidate_count=0
    for district in range(1,17):
        cid=f'council:{CODE}:{district:02}'
        c=contests[cid]; b=c['electorate']
        assert c['election_id']=='2026-council' and b==('regional' if district<=7 else 'plains' if district==8 else 'mountain')
        roster=unique((r for r in history['candidacies'] if r['contest_id']==cid),lambda r:ik(r['ballot_number']))
        n=len(roster);assert set(roster)==set(range(1,n+1))
        candidate_count+=n
        sh=book.sheet_by_name(f'第{district}選舉區')
        assert [ik(str(sh.cell_value(2,col)).split('\n')[0]) for col in range(3,n+3)]==list(range(1,n+1))
        sums=Counter();town_actual=defaultdict(Counter);town_printed={};town=None
        for i in range(5,sh.nrows):
            row=sh.row_values(i)
            if row[0]:
                town=row[0];assert not row[2] and town not in town_printed,(cid,i+1)
                town_printed[town]=[ik(x) for x in row[3:n+10]]
            st=row[2]
            if not (str(st).isdigit() or (isinstance(st,float) and st.is_integer() and st>0)):continue
            s=str(ik(st)).zfill(4)
            k=(b,cid,s);assert k not in seen,k;seen.add(k)
            r=research[k];assert r['historical_town']==town,(k,town,r['historical_town'])
            vec=[ik(x) for x in row[3:n+10]]
            valid,invalid,cast,uncast,issued,unused,registered=vec[n:]
            assert sum(vec[:n])==valid and valid+invalid==cast<=registered
            assert cast+uncast==issued and issued+unused==registered
            assert vec[n:]==[ik(r[f]) for f in SEVEN],(k,'statistic discrepancy')
            pdf_votes=unique((tuple(v.split(':')) for v in r['candidate_votes_by_ballot_number'].split(';')),lambda v:ik(v[0]))
            assert set(pdf_votes)==set(roster)
            assert vec[:n]==[ik(pdf_votes[num][1]) for num in range(1,n+1)],(k,'vote discrepancy')
            sums.update(dict(enumerate(vec)));town_actual[town].update(dict(enumerate(vec)))
            cont=[];nxt=i+1
            while nxt<sh.nrows and not sh.cell_value(nxt,0) and not sh.cell_value(nxt,2) and sh.cell_value(nxt,1):
                assert not any(sh.row_values(nxt)[3:]),(cid,nxt+1)
                cont.append(nxt);nxt+=1
            label=str(row[1])+''.join(str(sh.cell_value(j,1)) for j in cont)
            if normalize(label)!=normalize(r['reported_scope']):
                differences.append(dict(ballot=b,contestId=cid,station=s,workbook=label,pdf=r['reported_scope'],sourceRow=i+1,pdfPages=r['source_pdf_pages']))
                # #871 documents these same national-workbook private-use glyph encodings.
                # Compare only with the pinned PDF row at the exact town/district/station.
                # Preserve the raw workbook string and never allocate new village scope.
                glyphs={'\ue02d':'廍','\ue007':'売','\ue006':'塭','\ue000':'𦰡','\ue012':'檨','\ue001':'𥕢','\ue008':'磘'}
                glyph_only=normalize(label.translate(str.maketrans(glyphs)))==normalize(r['reported_scope'])
                differences[-1]['representationOnly']=glyph_only
                differences[-1]['glyphEvidencePR']=871 if glyph_only else None
                if b=='regional' and not glyph_only: unresolved.append(differences[-1])
            stats=dict(zip(FIELDS,(valid,invalid,cast,registered)))
            uid=None
            if b=='regional':
                _,u=station_units[s]
                assert (u['contestId'],u['townOfficial'],u['nameOfficial'])==(cid,town,r['reported_scope'])
                uid=u['id'];us[uid].update(stats)
            votes=[]
            for no in range(1,n+1):
                person=roster[no];v=vec[no-1];candidate=person['candidate_id']
                if uid:uv[uid][candidate]+=v
                votes.append([candidate,no,v,xlrd.colname(no+2)])
            counts[b].update(stationRows=1,voteCells=n,continuationRows=len(cont),pdfCombined=int(r['scope_type']=='combined_preserve'))
            output[b].append(dict(countyCode=CODE,contestId=cid,station=s,townOfficial=town,unitId=uid,
                scopeStatus='existing_regional_mapping' if uid else 'raw_scope_only_no_village_allocation',
                originalVillageLabel=label,sourceSheet=sh.name,sourceRow=i+1,continuationRows=[j+1 for j in cont],
                statistics=stats,votes=votes))
        assert town_actual.keys()==town_printed.keys(),cid
        for t,v in town_printed.items():
            assert [town_actual[t][i] for i in range(n+7)]==v,(cid,t,'town subtotal')
        counts[b]['townSubtotals']+=len(town_printed)
        assert [sums[i] for i in range(n)]==[roster[a]['votes'] for a in range(1,n+1)],cid
        assert [sums[i] for i in (n,n+1,n+2,n+6)]==[c[f] for f in FIELDS],cid
    assert not unresolved, ('regional scope discrepancies require review',unresolved)
    assert candidate_count==87 and seen==research.keys()
    assert uv.keys()==us.keys()==units.keys()
    for uid,u in units.items():
        assert uv[uid]==dict(u['votes']) and us[uid]==u['statistics'],uid
    candidatekeys=set()
    for b in BALLOTS:
        assert len(output[b])==740 and len({r['station'] for r in output[b]})==740
        assert counts[b]['voteCells']==EXPECTED[b] and counts[b]['townSubtotals']==33
        assert counts[b]['pdfCombined']=={'regional':0,'plains':43,'mountain':21}[b]
        for r in output[b]:
            k=(b,r['countyCode'],r['contestId'],r['station'])
            assert k not in oldkeys and k not in candidatekeys,k
            candidatekeys.add(k)
            if b!='regional': assert r['unitId'] is None
    assert len(candidatekeys)==2220
    output_shas={}
    for b in BALLOTS:
        output_shas[b]=save(a.out/(b+'.json'),dict(status='candidate_not_production',date=DATE,countyCode=CODE,office='council',
            ballot=b,sourcePR=681,sourceHead=SOURCE_HEAD,sourceWorkbook=member,workbookSha256=sha(xls),stations=output[b]),a.check)
    report=dict(status='official_replay_passed_candidate_only',baseline=BASE,sourcePR=681,sourceHead=SOURCE_HEAD,
        sourceArchive={'url':URL,'sha256':ZIP_SHA},workbook={'member':member,'sha256':sha(xls)},
        priorPDFTranscription={'url':PDF_URL,'sha256AtResearch':PDF_SHA,'independentlyReDownloadedInThisReplay':False,'fixedGitBlobs':{k:v for k,v in BLOBS.items() if k.startswith(RDIR)}},
        counts={b:dict(counts[b]) for b in BALLOTS},totalStationRows=2220,totalVoteCells=11462,statisticFields=8880,
        districts=16,candidates=87,regionalVillagesChecked=443,existingStationBallotKeys=len(oldkeys),overlapStationBallotKeys=0,
        workbookPdfScopeDifferences=differences,outputSha256=output_shas,productionWrites=0,
        independentOtherSources='unchecked',newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,
        remaining=['formal release integration','special ballot village scopes','exact election date boundaries'])
    save(a.out/'verification.json',report,a.check)
    print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
