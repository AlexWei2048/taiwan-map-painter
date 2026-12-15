"""Rebuild three 2010 regional legislative by-elections from two official PDFs.

python3 verify.py taoyuan-original.pdf taichung-table8.pdf
"""
from pathlib import Path
import csv,hashlib,json,re,subprocess,sys,unicodedata
from collections import defaultdict
from decimal import Decimal,ROUND_HALF_UP

here=Path(__file__).resolve().parent
root=here.parents[3]
ty,tc=map(Path,sys.argv[1:3])
assert hashlib.sha256(ty.read_bytes()).hexdigest()=='c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e'
assert hashlib.sha256(tc.read_bytes()).hexdigest()=='c230aad44e40869ab6197dd7b298bd9bc345a68711d266f9dbe60e7d987dc625'

dates=['by:legislative:2010-01-09:桃園县:2','by:legislative:2010-01-09:台中县:3','by:legislative:2010-02-27:桃園县:3']
base={r['id']:r for r in json.loads((root/'assets'/'history-by-elections.json').read_text())['contests']}
scopes=['大里里','新里里','國光里','樹王里','大元里','夏田里','祥興里','東興里','大明里','永隆里','日新里','西榮里','長榮里','內新里','中新里','立仁里','立德里','新仁里','東昇里','仁化里','仁德里','健民里','塗城里','金城里','瑞城里']
vnames=['大園鄉','觀音鄉','新屋鄉','楊梅鎮']
cases=[(dates[0],ty,77,82,3,177,vnames),(dates[1],tc,1,8,2,170,['大里市','太平市']),(dates[2],ty,193,197,4,158,['中壢市'])]
vote_cols=['vote_1','vote_2','vote_3','vote_4']
metrics=['valid','invalid','cast','issued_not_cast','issued','unused','registered']
all_stations=[]; all_towns=[]; all_villages=[]; totals_summary=[]
def lines(path,p):
    return unicodedata.normalize('NFKC',subprocess.check_output(['pdftotext','-layout','-f',str(p),'-l',str(p),str(path),'-'],text=True)).splitlines()
def nk(s):return ''.join(s.split()).replace('台','臺')
elect={}
for pp,cid in [(95,dates[0]),(213,dates[2])]:
    t='\n'.join(lines(ty,pp)); got={}
    if pp==95:
        for m in re.finditer(r'小計\s*([\d,]+)\s*([\u3400-\u9fff\s]+?)\s+男\s*([\d,]+)\s*女\s*([\d,]+)',t):
            n=nk(m[2]); v=[int(m[i].replace(',','')) for i in (1,3,4)]
            assert n not in got and v[1]+v[2]==v[0]
            got[n]=v
        assert set(got)=={'總計',*vnames}
        assert [sum(got[n][i] for n in vnames) for i in range(3)]==got['總計']
    else:
        m=re.search(r'男\s*([\d,]+)\s*女\s*([\d,]+)\s*合計\s*([\d,]+)',t)
        assert m
        v=[int(m[i].replace(',','')) for i in (3,1,2)]
        assert v[0]==v[1]+v[2]
        got={'總計':v,'中壢市':v}
    for n,v in got.items():elect[(cid,n)]=v

for cid,pdf,lo,hi,n,expected,townlist in cases:
    subtotals={}; stations={}; current=None
    lens=n+7
    for p in range(lo,hi+1):
        block=lines(pdf,p)
        for ii,l in enumerate(block):
            row=l.split()
            if len(row)<lens+1 or not re.fullmatch(r'\d+(?:\.\d+)?%',row[-1]):continue
            tail=row[-(lens+1):-1]
            if not all(re.fullmatch(r'[\d,]+',t) for t in tail):continue
            prefix=row[:-(lens+1)]
            v=[int(x.replace(',','')) for x in tail]; rate=Decimal(row[-1][:-1])
            valid,inv,cast,ab,iss,unused,reg=v[n:]
            assert sum(v[:n])==valid and valid+inv==cast and cast+ab==iss and iss+unused==reg,(cid,p,l)
            assert (Decimal(100*cast)/reg).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==rate,(cid,p,l)
            if prefix and re.fullmatch(r'\d{3}',prefix[-1]):
                k=int(prefix[-1]); assert k not in stations and current,(cid,p,l)
                if len(prefix)>2 and prefix[0] in townlist:
                    assert prefix[0]==current
                    prefix=prefix[1:]
                village=nk(''.join(prefix[:-1])); assert village
                stations[k]=(current,village,v,rate,p)
                continue
            place=nk(''.join(prefix))
            if cid==dates[0]:
                look=[nk(block[j]) for j in [ii-1,ii+1]]
                place=look[0]+place+look[1]
            elif cid==dates[2]:
                assert p==lo and not place
                place='總計' if not subtotals else '中壢市'
            assert place in ['總計',*townlist] and place not in subtotals,(cid,p,place)
            current=place
            subtotals[place]=(v,rate,p)
    assert list(stations)==list(range(1,expected+1)),(cid,list(set(range(1,expected+1))-set(stations)))
    assert list(subtotals)==['總計',*townlist],(cid,list(subtotals))
    ts=defaultdict(list)
    vs=defaultdict(list)
    for k,(place,village,v,rate,p) in stations.items():
        ts[place].append((v,p)); vs[(place,village)].append((v,p))
        all_stations.append([cid,f'{k:03}',place,village,*v[:n],*['']*(4-n),*v[n:],str(rate),p])
    def sumrows(ds):
        return [sum(r[i] for r in ds) for i in range(lens)]
    assert sumrows([subtotals[t][0] for t in townlist])==subtotals['總計'][0]
    site=base[cid]
    b={nk(q['name']):q for q in site['town_results']}
    assert set(b)==set(townlist)
    for place,(v,rate,p) in subtotals.items():
        exp=site if place=='總計' else b[place]
        assert [c['votes'] for c in sorted(exp['candidates'],key=lambda c:c['number'])]==v[:n]
        assert [exp['turnout'][c] for c in ['valid','invalid','ballots','electorate']]==[v[n],v[n+1],v[n+2],v[-1]]
        if place!='總計':assert sumrows([x[0] for x in ts[place]])==v,(cid,place)
        ec=elect.get((cid,place))
        if ec:assert ec[0]==v[-1]
        all_towns.append([cid,place,expected if place=='總計' else len(ts[place]),*v[:n],*['']*(4-n),*v[n:],
                          *(ec[1:] if ec else ['', '']),str(rate),p])
    for (t,vill),ys in vs.items():
        v=sumrows([y[0] for y in ys])
        all_villages.append([cid,t,vill,len(ys),*v[:n],*['']*(4-n),*v[n:],','.join(str(x) for x in sorted({p for _,p in ys}))])
    if cid==dates[1]:
        observed={v for t,v in vs if t=='大里市'}
        assert observed==set(scopes),(observed-set(scopes),set(scopes)-observed)
    if cid==dates[2]:
        notice=json.loads((here/'zhongli-legal-scope.json').read_text())
        old=notice['included_before_split']
        splits=notice['new_villages_by_parent']
        assert len(set(old))==69 and set(splits)<=set(old) and not (set(splits.values())&set(old))
        observed={v for t,v in vs if t=='中壢市'}
        expected_names=set(old)|set(splits.values())
        assert observed==expected_names,(observed-expected_names,expected_names-observed)
    totals_summary.append((cid,len(stations),{t:len(ts[t]) for t in townlist},{t:sum(1 for place,vill in vs if place==t) for t in townlist}))
for filename,header,data in [
    ('precinct-returns.csv',['contest_id','station','town','village',*vote_cols,*metrics,'turnout_pct','pdf_page'],all_stations),
    ('town-returns.csv',['contest_id','town','station_count',*vote_cols,*metrics,'registered_male','registered_female','turnout_pct','pdf_page'],all_towns),
    ('village-aggregates.csv',['contest_id','town','village','station_count',*vote_cols,*metrics,'pdf_pages'],all_villages),
]:
    with (here/filename).open('w',encoding='utf-8',newline='') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow(header)
        w.writerows(data)
print(json.dumps(totals_summary,ensure_ascii=False))
