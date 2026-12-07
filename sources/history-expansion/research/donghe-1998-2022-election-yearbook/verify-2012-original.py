"""Rebuild Taitung 2012 regional town and precinct totals from the 15-page CEC return."""
from collections import defaultdict
from pathlib import Path
from decimal import Decimal,ROUND_HALF_UP
import csv,hashlib,json,re,subprocess,sys
here=Path(__file__).resolve().parent
root=here.parents[3]
f=Path(sys.argv[1])
assert hashlib.sha256(f.read_bytes()).hexdigest()=='e7edb8d9c04197f3fc5cd98170052725f9182c7d953fb73d454422f8da567feb'
def lines(p):
    return subprocess.check_output(['pdftotext','-layout','-f',str(p),'-l',str(p),str(f),'-'],text=True).splitlines()
def nums(s):return [int(v.replace(',','')) for v in s.split()]
def numbers(p,width):
    pat=r'\s*(?:[\d,]+\s+){'+str(width-1)+r'}[\d,.]+\s*'
    return [r.split() for r in lines(p) if re.fullmatch(pat,r)]
def sum_fields(rows):return [sum(r[j] for r in rows) for j in range(12)]
data=defaultdict(list);tots={};seen=set(); town=''
for p in range(1,6):
    named=[]
    for a in lines(p):
        match=re.fullmatch(r'\s*(\D+?)\s+(\d+)\s+((?:[\d,]+\s+){2}[\d,]+)\s*',a)
        if match and match[1].strip():
            named.append((match[1].strip(),int(match[2]),nums(match[3])))
            continue
        match=re.fullmatch(r'\s*(\D+?)\s+((?:[\d,]+\s+){2}[\d,]+)\s*',a)
        if match and match[1].strip():
            named.append((re.sub(r'\s+','',match[1]),0,nums(match[2])))
    middle=numbers(p+5,7);last=numbers(p+10,3)
    assert len(named)==len(middle)==len(last),(p,len(named),len(middle),len(last))
    for (label,station,first),m,l in zip(named,middle,last):
        rem,pop=nums(' '.join(l[:2]))
        row=first+nums(' '.join(m))+[rem,pop]
        votes=row[:5]; valid,invalid,cast,not_cast,issued,unused,registered=row[5:]
        assert sum(votes)==valid and valid+invalid==cast and cast+not_cast==issued and issued+unused==registered
        assert (Decimal(100*cast)/Decimal(registered)).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(l[-1])
        if station:
            assert station not in seen
            seen.add(station)
            data[town].append(row)
        else:
            town=label
            assert town not in tots
            tots[town]=(row,p)
assert seen==set(range(1,213)) and len(data)==16 and len(tots)==17
canonical=dict(zip(['臺東市','成功鎮','關山鎮','卑南鄉','鹿野鄉','池上鄉','東河鄉','長濱鄉','太麻里鄉','大武鄉','綠島鄉','海端鄉','延平鄉','金峰鄉','達仁鄉','蘭嶼鄉'],
                   ['台东市','成功镇','关山镇','卑南乡','鹿野乡','池上乡','东河乡','长滨乡','太麻里乡','大武乡','绿岛乡','海端乡','延平乡','金峰乡','达仁乡','兰屿乡']))
def read(n):return json.loads((root/'assets'/n).read_text())
main=read('history-legislative-2012.json')
profiles=read('history-legislative-turnout-2012.json')['ballots']['regional']
assert {canonical[k] for k in data}==set(profiles['town']['台东县'])
assert sum_fields([v for k,(v,_) in tots.items() if k!='總計'])==tots['總計'][0]
writer=csv.writer(sys.stdout,lineterminator='\n')
writer.writerow(['town_printed','town','precinct_count','vote_1','vote_2','vote_3','vote_4','vote_5','valid','invalid','cast','issued_not_cast','issued','unused','registered','pdf_page_triplet'])
for k,(v,p) in tots.items():
    n=canonical.get(k,'全县')
    use=[r for r in main['rows'] if r['county']=='台东县' and r['electorate']=='regional' and ((r['level']=='town' and r['town']==n) if k!='總計' else r['level']=='county')]
    assert sorted((int(r['number']),r['votes']) for r in use)==list(enumerate(v[:5],1))
    expect=profiles['town']['台东县'][n] if k!='總計' else profiles['county']['台东县']
    assert [v[11],v[7],v[5],v[6]]==expect
    if k!='總計':assert sum_fields(data[k])==v,(k,sum_fields(data[k]),v)
    writer.writerow([k,n,len(data.get(k,seen)),*v,f'{p}/{p+5}/{p+10}'])
