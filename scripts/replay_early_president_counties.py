"""Replay historical county/town totals from pinned NCCU and CEC records."""
import csv
import gzip
import hashlib
import html
import io
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT/'sources/history-expansion/research/president-early-county-replay'
OUT = ROOT/'reports/research-handoffs'
META = json.loads((SRC/'sources.json').read_text())
# ROC poll date, number of counties, towns and tickets
SPECS = {1996:('85年03月23日',25,369,4),2000:('89年03月18日',25,369,5),
         2008:('97年03月22日',25,368,2),2012:('101年01月14日',22,368,3)}

def norm(s):
    return s.replace('臺','台')

def raw(key):
    data = gzip.decompress((SRC/(key+'.gz')).read_bytes())
    assert hashlib.sha256(data).hexdigest()==META[key][1],key
    return data.decode('utf-8-sig')

def unique(pairs):
    rows=list(pairs)
    assert len(rows)==len(dict(rows)), 'duplicate reporting key'
    return dict(rows)

def replay(y):
    date,count,nt,n=SPECS[y]
    nums=[str(i+1) for i in range(n)]
    def page(key):
        s=norm(html.unescape(re.sub(r'\s+',' ',re.sub('<[^>]*>',' ',raw(key)))))
        assert date in s and '總統(副總統)' in s,key
        return s
    def ballots(key):
        return unique(((place,str(int(num))),(name,int(v))) for place,name,num,v in
                      re.findall(r'(\S+) (\S+) (0[1-5]) (\d+) [\d.]+%',page(key)))
    def archive(i):
        for row in csv.reader(io.StringIO(raw(f'pc{y}-all-{i}'))):
            yield [v.strip().lstrip("'") for v in row]
    def code(r):
        return r[0]+r[1]+('' if r[3]=='000' else r[3])
    def subtotal(r):
        return r[4]=='0000' and r[5]=='0' and code(r)!='00000'
    areas=unique((code(r),norm(r[5])) for r in archive(4) if r[4]=='0000' and code(r)!='00000')
    stats=unique((code(r),[int(r[i]) for i in (9,8,6,7)]) for r in archive(7) if subtotal(r))
    names=unique((r[5],r[6]) for r in archive(5) if r[-1]!='Y')
    tickets=unique(((code(r),r[6]),int(r[7])) for r in archive(6) if subtotal(r))
    assert len(areas)==count+nt and areas.keys()==stats.keys() and set(nums)==names.keys()
    assert len(tickets)==n*(count+nt)
    nv=ballots(f'countyvote3{y}')
    pages=[f'countyvote421{y}']+[f'town{y}-{i}' for i in range(count)]
    profiles=unique((place,[a,b,c,d]) for k in pages for place,a,b,c,d in
                    re.findall(r'(\S+) (\d+) (\d+) (\d+) (\d+|--) [\d.]+%',page(k)))
    assert len(nv)==count*n and len(profiles)==count+nt
    aliases={'苗栗縣頭份鎮':'苗栗縣頭份市','彰化縣員林鎮':'彰化縣員林市'}
    if y==2012:
        aliases['桃園縣楊梅市']='桃園縣楊梅鎮'
    # The two 2000 town subtotal lines fail their printed valid-vote totals.
    exceptions={'03007001':'10007','02000011':'64000'} if y==2000 else {}
    village=Counter()
    if exceptions:
        for r in archive(6):
            if code(r) in exceptions and r[4]!='0000' and r[5]=='0':
                village[code(r),r[6]]+=int(r[7])
    data=json.loads((ROOT/f'assets/history-president-{y}.json').read_text())
    assert 'taiwanvotes.tw' in data['provenance']['derivative']
    rows=unique(((norm(r['county_official']+r['town_official']),r['number']),r) for r in data['rows'])
    assert len(rows)==len(tickets)
    result={}
    differences=[]
    for cc,county in areas.items():
        if len(cc)!=5:
            continue
        towns={}
        parent=None
        roster=[[names[i],rows[county,i]['party_official']] for i in nums]
        for k,t in areas.items():
            if not k.startswith(cc):
                continue
            place=county if k==cc else county+t
            a,b,c,d=stats[k]
            printed=profiles.pop(aliases.get(place,place))
            if printed[-1]=='--':
                assert place=='金門縣烏坵鄉' and y in (1996,2000) and b==c and d==0
                assert list(map(int,printed[:3]))==stats[k][:3]
            else:
                assert list(map(int,printed))==stats[k],(y,k,place,printed,stats[k])
            values=[tickets[k,i] for i in nums]
            if k in exceptions:
                assert sum(values)!=c
                for j,i in enumerate(nums):
                    key=f'extra2000-{exceptions[k]}-{i}'
                    name,v=ballots(key)[place,i]
                    assert name==names[i] and v==village[k,i]==rows[place,i]['votes']
                    if v!=values[j]:
                        differences.append([place,k,i,name,values[j],v,key])
                        values[j]=v
            assert min(*values,d)>=0 and sum(values)==c and c+d==b<=a,(y,k,values,stats[k])
            for i,v in zip(nums,values,strict=True):
                r=rows[place,i]
                assert r['name_official']==names[i] and r['votes']==v and r['party_official']==roster[int(i)-1][1]
            if k==cc:
                assert all(nv[county,i]==(names[i],tickets[k,i]) for i in nums)
                parent=stats[k]+values
            else:
                towns[t]=stats[k]+values
        assert parent==[sum(col) for col in zip(*towns.values(),strict=True)],(y,county)
        result[rows[county,'1']['county']]=dict(archiveCode=cc,official=county,county=parent,towns=towns,tickets=roster)
    assert len(result)==count and not profiles and len(differences)==(9 if y==2000 else 0)
    if y==2008:
        adjudication=json.loads((OUT/'20261222-2008-national/hsinchu-president-nccu-adjudication.json').read_text())
        assert adjudication['nccuPrinted']['謝長廷']==73718 and result['新竹县']['county'][4:]==[73178,208445]
    return result,differences

if __name__=='__main__':
    if not __debug__:
        raise RuntimeError('Assertions required')
    for year in SPECS:
        proof,diffs=replay(year)
        (OUT/f'president-{year}-county-replay.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
        if diffs:
            (OUT/'president-2000-subtotal-differences.json').write_text(json.dumps(diffs,ensure_ascii=False,indent=2)+'\n')
        print(year,len(proof),len(diffs))
