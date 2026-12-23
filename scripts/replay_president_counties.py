"""Replay three published series. Only the county vote and town scopes are covered."""
import csv, gzip, hashlib, html, io, json, re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'sources/history-expansion/research/president-2016-2024-replay'
META = json.loads((SRC/'sources.json').read_text())
DATES = {2016:'105年01月16日',2020:'109年01月11日',2024:'113年01月13日'}
def norm(s):
    return s.replace('臺','台')
def content(p, sha):
    data = gzip.decompress(p.read_bytes())
    assert hashlib.sha256(data).hexdigest() == sha, p
    return data.decode('utf-8-sig')
def nccu(key,year):
    txt = content(SRC/(key+'.html.gz'),META[key][1])
    page = norm(html.unescape(re.sub(r'\s+',' ',re.sub('<[^>]*>',' ',txt))))
    assert DATES[year] in page and '總統(副總統)' in page
    return page
def unique(pairs):
    rows = list(pairs)
    d = dict(rows)
    assert len(d)==len(rows)
    return d
def totals(rows):
    return [sum(col) for col in zip(*rows,strict=True)]
def replay(y):
    def shard(cc):
        return json.loads((ROOT/f'assets/village-elections/{y}-president-regional/{cc}.json').read_text())
    refs=shard('10002')['provenance']
    def read(name):
        p, = [r for r in refs if r['file'].endswith('/'+name+'.csv.gz')]
        return csv.reader(io.StringIO(content(ROOT/p['file'],p['sha256'])))
    def code(r):
        return r[0]+r[1]+('' if r[3]=='000' else r[3])
    def subtotal(r):
        return r[4]=='0000' and not r[5].strip('0') and r[:2]!=['00','000']
    areas=unique((code(r),norm(r[5])) for r in read('elbase') if r[4]=='0000' and r[:2]!=['00','000'])
    prof=unique((code(r),[int(r[i]) for i in [9,8,6,7]]) for r in read('elprof') if subtotal(r))
    ticks=unique(((code(r),r[6]),int(r[7])) for r in read('elctks') if subtotal(r))
    names=unique((r[5],r[6]) for r in read('elcand') if r[-1]!='Y')
    for k,label in [('10000','台灣省'),('09000','福建省')]:
        if k in areas: assert areas.pop(k)==label
    assert len(areas)==390 and areas.keys()==prof.keys() and len(ticks)==1170 and set(names)=={'1','2','3'}
    nc=unique(((c,str(int(n))),(name,int(v))) for c,name,n,v in re.findall(r'(\S+) (\S+) (0[123]) (\d+) [\d.]+%',nccu('countyvote3'+str(y),y)))
    pages=['countyvote421'+str(y)]+[f'town{y}-{i}' for i in range(22)]
    np=unique((key,(a,b,c,d)) for page in pages for key,a,b,c,d in re.findall(r'(\S+) (\d+) (\d+) (\d+) (\d+|--) [\d.]+%',nccu(page,y)))
    assert len(nc)==66 and len(np)==390,(y,len(nc),len(np))
    result={}
    for cc,county in areas.items():
        if len(cc)!=5: continue
        s=shard(cc)
        tv=s['verification']['taiwanvotes']
        rows=csv.DictReader(io.StringIO(content(ROOT/f'sources/villages/taiwanvotes/{y}/{cc}.csv.gz',tv['sha256'])))
        votes=Counter()
        seen=set()
        parties={}
        for r in rows:
            n=r['號次']
            assert norm(r['縣市'])==county and r['候選人']==names[n] and int(r['屆期'])==y
            key=(norm(r['鄉鎮市區']),r['村里'],n)
            assert key not in seen
            seen.add(key)
            votes[key[0],n]+=int(r['得票數'].replace(',',''))
            assert parties.setdefault(n,r['政黨'])==r['政黨']
        assert len(seen)==tv['expectedCells']==tv['observedCells']
        towns={}
        for k,t in areas.items():
            if not k.startswith(cc):continue
            a,b,c,d=prof[k]
            values=[ticks[k,n] for n in '123']
            assert sum(values)==c and c+d==b<=a and min(*values,d)>=0
            place=county if k==cc else county+t
            printed=np[place]
            if printed[-1]=='--':
                assert (y,place,prof[k])==(2024,'金門縣烏坵鄉',[569,116,116,0])
                assert list(map(int,printed[:3]))==prof[k][:3]
            else:
                assert list(map(int,printed))==prof[k],(y,k,place,printed,prof[k])
            if k==cc:
                assert all(nc[county,n]==(names[n],ticks[k,n]) for n in '123')
            else:
                assert all((t,n) in votes and votes[t,n]==ticks[k,n] for n in '123'),(y,t)
                towns[t]=prof[k]+values
        assert len(votes)==len(towns)*3 and totals(towns.values())==prof[cc]+[ticks[cc,n] for n in '123']
        result[s['county']]=dict(code=cc,official=county,county=totals(towns.values()),towns=towns,
            tickets=[[names[n],parties[n]] for n in '123'],tvSHA256=tv['sha256'])
    assert len(result)==22 and sum(len(c['towns']) for c in result.values())==368
    return result
if __name__=='__main__':
    if not __debug__: raise RuntimeError('Assertions required')
    for year in DATES:
        proof=replay(year)
        (ROOT/f'reports/research-handoffs/president-{year}-county-replay.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
        print(year,len(proof))
