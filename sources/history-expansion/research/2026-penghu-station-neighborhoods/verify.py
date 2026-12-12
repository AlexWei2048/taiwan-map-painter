"""python verify.py notice.pdf results.pdf 2024-notice.csv output-dir"""
import csv,re,sys,subprocess,hashlib,unicodedata
from pathlib import Path
from collections import defaultdict,Counter
notice,results,previous,out=sys.argv[1:];out=Path(out);out.mkdir(exist_ok=True)
for p,sha in [(notice,'bea39983a2ba20101f92568bad8e5139fc6f61fab8d34aad14c9c79189dfa631'),(results,'66736ed4f2b6d1242829547df55783e89bae602459734f0c2e6a9f45d9b9b2b1')]:
    assert hashlib.sha256(Path(p).read_bytes()).hexdigest()==sha
def doc(p): return subprocess.check_output(['pdftotext','-layout',p,'-'],text=True).split('\f')
def norm(s): return ''.join(unicodedata.normalize('NFKC',s).split())
def expand(s):
    values=[]
    for q in re.split('[、,，及]',norm(s)):
        v=[int(n) for n in q.replace('鄰','').split('-')]
        assert 1<=len(v)<=2 and v[0]<=v[-1]
        values+=list(range(v[0],v[-1]+1))
    assert len(values)==len(set(values))
    return tuple(sorted(values))
def save(fname,rr):
    with (out/fname).open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rr[0]),lineterminator='\n');w.writeheader();w.writerows(rr)
names=('馬公市','湖西鄉','白沙鄉','西嶼鄉','望安鄉','七美鄉')
name=re.compile(r'(?<!\S)('+'|'.join(names)+r')\s+(\d{1,3})\s+(\S+[村里])')
rows={};by_village=defaultdict(list)
for page,t in enumerate(doc(notice),1):
    lines=t.splitlines()
    for i,line in enumerate(lines):
        ms=list(name.finditer(line))
        for k,m in enumerate(ms):
            town,id,village=m.groups(); s=id.zfill(4)
            tail=line[m.end():ms[k+1].start() if k+1<len(ms) else None].strip()
            if s=='0012':
                assert re.search(r'9鄰及20鄰-23鄰及25-\s*$',lines[i-1]) and re.match(r'\s+30鄰及34鄰',lines[i+1])
                neigh='9鄰及20鄰-23鄰及25-30鄰及34鄰'
            else:
                neigh=tail.split()[0]
            nn=expand(neigh)
            assert s not in rows
            rows[s]=dict(election_date='2026-11-28',county_code='10016',station=s,historical_town=town,
                village_original=village,neighborhoods_original=neigh,
                neighborhoods_expanded=';'.join(map(str,nn)),notice_pdf_page=page,
                notice_remark='變更' if tail.endswith('變更') else '',
                scope_kind='nominal_published_precinct')
            by_village[town,village].append((s,nn))
assert sorted(rows)==[f'{s:04}' for s in range(1,122)]
assert len(by_village)==96
for k,arr in by_village.items():
    ns=[n for s,x in arr for n in x]
    assert sorted(ns)==list(range(1,max(ns)+1)),(k,arr)
actual=defaultdict(set);diff=[]
for p,t in enumerate(doc(results),1):
    m=re.search(r'115年澎湖縣(?:縣市|議會)議員選舉第([1-6])選舉區',t)
    if not m:continue
    j=int(m[1]);town=names[j-1]
    for line in t.splitlines():
        x=re.match(r'^\s*(\S+)\s+(\d{4})\s+[\d,]+',line)
        if not x:continue
        lab,s=x.groups()
        actual[s].add((town,norm(lab),j,p))
assert set(actual)==set(rows)
for s,xs in sorted(actual.items()):
    a=rows[s]
    assert {n[0] for n in xs}=={a['historical_town']}
    labels=sorted({n[1] for n in xs})
    a['council_table3_pages']=';'.join(map(str,sorted({n[3] for n in xs})))
    a['council_reported_village']=';'.join(labels)
    if labels!=[norm(a['village_original'])]:diff.append((s,a['village_original'],labels))
print('council village differences:',diff)
prev=defaultdict(list)
with open(previous,encoding='utf-8') as f:
    for r in csv.DictReader(f):
        prev[r['historical_town'],r['nominal_village_original']].append(
            (r['station'],tuple(sorted(map(int,r['neighborhoods_expanded'].split(';'))))))
assert len(prev)==len(by_village)==96 and set(prev)==set(by_village), (prev.keys()-by_village.keys(),by_village.keys()-prev.keys())
def desc(arr): return '|'.join(s+':'+','.join(map(str,ns)) for s,ns in sorted(arr))
def groups(arr): return sorted(ns for s,ns in arr)
delta=[]
for k,arr in sorted(by_village.items()):
    o=prev[k]
    if sorted(o)==sorted(arr): continue
    delta.append(dict(historical_town=k[0],village=k[1],stations_2024=desc(o),stations_2026=desc(arr),
         change='partition_changed' if groups(o)!=groups(arr) else 'station_number_changed_only',
         old_election_date='2024-01-13',new_election_date='2026-11-28'))
assert not diff
assert [sum(r['historical_town']==t for r in rows.values()) for t in names]==[54,23,16,12,10,6]
save('station-neighborhoods.csv',[rows[s] for s in sorted(rows)])
save('cross-year-scope-deltas.csv',delta)
print('PASS',len(rows),len(by_village),'neighborhoods',sum(len(ns) for a in by_village.values() for _,ns in a),
      'change counts',Counter(d['change'] for d in delta))
print('changed partition',[(d['historical_town'],d['village']) for d in delta if d['change']=='partition_changed'])
print('marked change',sum(r['notice_remark']=='變更' for r in rows.values()))
assert Counter(d['change'] for d in delta)=={'partition_changed':2,'station_number_changed_only':83}
assert {d['village'] for d in delta if d['change']=='partition_changed'}=={'西衛里','重光里'}
assert sum(len(ns) for a in by_village.values() for _,ns in a)==1405
