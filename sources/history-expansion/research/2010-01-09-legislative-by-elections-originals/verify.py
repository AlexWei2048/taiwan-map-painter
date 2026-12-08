"""Rebuild 2010-01-09 official Taitung by-election returns.
python3 verify.py contemporaneous-book.pdf table8-reprint.pdf
The reprint can be omitted; prefecture/legislative/countywide labels are literal.
"""
from collections import Counter, defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import csv,hashlib,json,re,subprocess,sys,unicodedata

here=Path(__file__).resolve().parent
root=here.parents[3]
book=Path(sys.argv[1])
assert hashlib.sha256(book.read_bytes()).hexdigest()=="de0295e2869f024c82aaf9fe623efdc2aa135a1d1d52a8d767a05c49855fe385"
def page(path,p):
    s=subprocess.check_output(["pdftotext","-f",str(p),"-l",str(p),"-layout",str(path),"-"],text=True)
    return unicodedata.normalize("NFKC",s)
names='臺東市 成功鎮 關山鎮 卑南鄉 鹿野鄉 池上鄉 東河鄉 長濱鄉 太麻里鄉 大武鄉 綠島鄉 海端鄉 延平鄉 金峰鄉 達仁鄉 蘭嶼鄉'.split()
def compact(s):return ''.join(s.split()).replace('台','臺')
def numbers(a):
    return [int(x.replace(',','')) for x in a]
fields=("vote_1","vote_2","vote_3","valid","invalid","cast","issued_not_cast","issued","unused","registered")
def row(line):
    a=line.split()
    if not a or not re.fullmatch(r'\d+(?:\.\d+)?%',a[-1]) or len(a)<11:return None
    if not all(re.fullmatch(r'[\d,]+',x) for x in a[-11:-1]):return None
    a,v,p=a[:-11],numbers(a[-11:-1]),Decimal(a[-1][:-1])
    valid,invalid,cast,ab,issue,unused,reg=v[3:]
    assert sum(v[:3])==valid and valid+invalid==cast and cast+ab==issue and issue+unused==reg
    assert (Decimal(100*cast)/reg).quantize(Decimal(".01"),rounding=ROUND_HALF_UP)==p
    return a,v,p
def parse(path,start):
    towns, precincts, current={},{},None
    for pp in range(start,start+9):
        lines=page(path,pp).splitlines()
        for i,line in enumerate(lines):
            if i and re.fullmatch(r"\d+\.\d+%",lines[i-1].strip()):
                assert re.search(r"^\s*\S+\s+(122|125)\s",line)
                line+=" "+lines[i-1].strip()
            r=row(line)
            if not r:continue
            labels,v,p=r
            # In four merged-village rows the station label prints on the following line.
            split_rows={69:('成功鎮','和平里','忠仁里'),71:('成功鎮','忠仁里','忠智里'),
                        144:('長濱鄉','三間村','樟原村'),159:('大武鄉','大鳥村','大竹村')}
            next_labels=lines[i+1].split() if i+1<len(lines) else []
            if len(next_labels)==2 and next_labels[1].isdigit() and int(next_labels[1]) in split_rows:
                key=int(next_labels[1]); n,before,after=split_rows[key]
                assert current==n and next_labels[0]==after and key-1 in precincts and key not in precincts
                assert labels==[before] or (not labels and lines[i-1].strip()==before)
                precincts[key]=(current,v,str(p),pp)
                continue
            if labels and re.fullmatch(r'\d{3}',labels[-1]):
                key=int(labels[-1]); assert key not in precincts and current
                precincts[key]=(current,v,str(p),pp)
            else:
                name=compact(''.join(labels))
                assert name in ['總計',*names] and name not in towns,(name,pp)
                current=name
                towns[name]=(v,str(p),pp)
    assert list(precincts)==list(range(1,169)), (sorted(set(range(1,169))-set(precincts)),sorted(set(precincts)-set(range(1,169))),len(precincts))
    assert list(towns)==['總計',*names]
    return towns,precincts
towns,precincts=parse(book,129)

# Direct summary (Table 2) is a separately formatted opening-day printout.
summary={compact(''.join(x[0])):x[1] for a in page(book,128).splitlines() if (x:=row(a))}
assert summary=={name:values[0] for name,values in towns.items()}
# Compare later independent transcription route, not a second independent official count.
if len(sys.argv)>2:
    q=Path(sys.argv[2])
    assert hashlib.sha256(q.read_bytes()).hexdigest()=="e76a6670cbc4b8cc57b6a3f0c1888db4158592ecc6c2fc7c689e09c177f86711"
    tt,pp=parse(q,1)
    assert {k:v[:2] for k,v in tt.items()}=={k:v[:2] for k,v in towns.items()}
    assert {k:v[:3] for k,v in pp.items()}=={k:v[:3] for k,v in precincts.items()}

# Pre-election finalized electorate by sex: total/name can span visual lines.
elect={}
p=page(book,109)+page(book,110)
pat=r'小計\s*([\d,]+)\s*([\u3400-\u9fff\s]+?)\s+男\s*([\d,]+)\s*女\s*([\d,]+)'
for m in re.finditer(pat,p):
    n=compact(m[2]);total,male,female=map(lambda x:int(x.replace(',','')),(m[1],m[3],m[4]))
    assert n in towns and n not in elect and male+female==total==towns[n][0][-1],n
    elect[n]=(male,female)
assert set(elect)==set(towns)
assert tuple(sum(elect[t][i] for t in names) for i in range(2))==elect['總計']

d=json.loads((root/'assets'/'history-by-elections.json').read_text())['contests']
from_site={r['id']:r for r in d}
site=from_site['by:legislative:2010-01-09:台东县:all']
townby={compact(r['name']):r for r in site['town_results']}
assert set(townby)==set(names)
grouped=defaultdict(list)
for r in precincts.values():grouped[r[0]].append(r[1])
def sumrows(rows):return [sum(r[i] for r in rows) for i in range(len(fields))]
assert sumrows([towns[n][0] for n in names])==towns['總計'][0]
with (here/'town-returns.csv').open('w',encoding='utf-8',newline='') as f:
    w=csv.writer(f,lineterminator='\n');w.writerow(['town','precinct_count',*fields,'registered_male','registered_female','turnout_pct','book_pdf_page','book_electorate_pdf_pages'])
    for n,(v,p,pp) in towns.items():
        main=site if n=='總計' else townby[n]
        if n!='總計':assert sumrows(grouped[n])==v,(n,grouped[n])
        assert [main['turnout'][x] for x in ['electorate','ballots','valid','invalid']]==[v[9],v[5],v[3],v[4]]
        assert [c['votes'] for c in sorted(main['candidates'],key=lambda a:a['number'])]==v[:3]
        w.writerow([n,len(precincts) if n=='總計' else len(grouped[n]),*v,*elect[n],p,pp,'109-110'])
with (here/'precinct-returns.csv').open('w',encoding='utf-8',newline='') as f:
    w=csv.writer(f,lineterminator='\n');w.writerow(['precinct_number','town',*fields,'turnout_pct','book_pdf_page'])
    for k,(n,v,p,pp) in precincts.items():w.writerow([k,n,*v,p,pp])

with (here/'notices.json').open(encoding='utf-8') as f:notices=json.load(f)
for record in notices['contests']:
    r=from_site[record['contest_id']]
    expected=[(p['number'],p['name']) for p in r['candidates']]
    assert expected==[(i,c) for i,c in enumerate(record['candidate_ballot_order'],1)]
    assert r['seats']==record['seats']==1
    w=next(p for p in r['candidates'] if p['elected'])
    assert [w[x] for x in ['name','gender','party','votes']]==record['official_winner']
for p,r in zip(notices['taitung_result_book_page_112'],site['candidates']):
    n,name,g,rec,v,e=p
    assert [r[x] for x in ['number','name','gender','votes','elected']]==[n,name,g,v,e]
    assert (r['party']==rec) if rec else r['party']=="無黨籍及未經政黨推薦"

print(f'{len(precincts)} precincts; {len(names)} townships; 3 formal notices match; electorate {elect["總計"]}')
