import argparse,csv,hashlib,json,re,zipfile
from collections import Counter,defaultdict
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('zip');p.add_argument('gazette_text');p.add_argument('formal');a=p.parse_args()
assert hashlib.sha256(Path(a.zip).read_bytes()).hexdigest()=="84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a"
with zipfile.ZipFile(a.zip) as z:
    n,= [n for n in z.namelist() if '2019第9屆立法委員臺中市第5選舉區缺額補選/' in n and n.endswith('/prof.csv')]
    n2=n.removesuffix('prof.csv')+'cand.csv'
    c=list(csv.reader(z.read(n2).decode('utf-8-sig').splitlines()))[1:]
    records=list(csv.reader(z.read(n).decode('utf-8-sig').splitlines()))[1:]
scopes={}
for ln in Path(a.gazette_text).read_text().splitlines():
    ln=ln.lstrip()
    start=list(re.finditer(r'(?:^|\s{3,})(0\d{3})\s{2,}(北屯區|北\s+區)\s{2,}',ln))
    for i,m in enumerate(start):
        tail=ln[m.end():start[i+1].start() if i+1<len(start) else len(ln)]
        cols=re.split(r'\s{2,}',tail.strip())
        names=[x for x in cols if re.fullmatch(r'[\u3400-\u9fff]{1,6}里',x)]
        if len(cols)>=2 and cols[-1]=='全里' and cols[-2] in names: names=[cols[-2]]
        if len(names)!=1:
            print('manual',m[1],cols,file=__import__('sys').stderr)
            continue
        sid=int(m[1]);assert sid not in scopes
        scopes[sid]=(''.join(m[2].split()),names[0])
d=next(x for x in json.loads(Path(a.formal).read_text())['contests'] if x['id']=='by:legislative:2019-01-27:台中市:5')
q=lambda v:int(v.replace(',',''))
rows=defaultdict(list); town=defaultdict(list); allv=[]; raw=[]; ss=set()
for x in records:
    if not x or len(x)<15 or not x[2].isdigit(): continue
    idx=int(x[2]); assert idx not in ss
    ss.add(idx)
    vals=[q(x[i]) for i in [3,4,5,6,13,9,7,8]]
    assert min(vals)>=0 and sum(vals[:4])==vals[6] and vals[6]+vals[7]==vals[5]<=vals[4]
    allv.append(vals);town[x[0]].append(vals)
    g=scopes.get(idx)
    if g is None or g[0]!=x[0] or g[1]!=x[1] and not(idx in range(39,44) and x[1]=='?子里' and g[1]=='廍子里'):
        print('mismatch',idx,x[:3],g,file=__import__('sys').stderr); continue
    rows[g].append((idx,vals))
    if g[1]!=x[1]:raw.append([idx,x[1],g[1]])
assert ss==set(range(1,225))
assert set(scopes)==ss and sum(len(v) for v in rows.values())==224 and Counter(t for t,v in rows)=={"北屯區":42,"北區":36}
sumv=lambda a:[sum(x) for x in zip(*a)]
cols=('electorate','ballots','valid','invalid')
formal=lambda x:[v['votes'] for v in x['candidates']]+[x['turnout'][k] for k in cols]
assert [(v[0],v[1]) for v in c]==[(str(x['number']),x['name']) for x in d['candidates']]
assert sumv(allv)==formal(d)
assert all(sumv(town[t['name']])==formal(t) for t in d['town_results'])
print(json.dumps({'contest':d['id'],'columns':['candidate_1','candidate_2','candidate_3','candidate_4',*cols],'returns_member':n,'stations':len(ss),'matched_stations':sum(len(v) for v in rows.values()),'town_control':{k:sumv(v) for k,v in town.items()},'district_control':sumv(allv),'gazette_entry_count':len(scopes),'villages_by_town':Counter(t for t,v in rows),'returned_label_corrections':raw,'villages':[{'town':t,'village':v,'stations':[s for s,_ in vv],'values':sumv([z for _,z in vv])} for (t,v),vv in sorted(rows.items())]},ensure_ascii=False,indent=2))
