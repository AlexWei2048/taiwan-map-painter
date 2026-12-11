"""Run: python verify.py returns.pdf electors.pdf history-2026.json OUTPUT_DIR."""
import csv, json, re, sys, subprocess
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from hashlib import sha256
pdf, electorate, main, out = sys.argv[1:]
out=Path(out)
out.mkdir(exist_ok=True, parents=True)
for f, h in [(pdf,'f63cd0c990950890141fd4f6ee542fed028212b9e841bc6975934ea91cb1becc'), (electorate,'70e951ff6d7dd1fd8cadd97ae8f8912efae0c85ac847d107b3224dd609ae8f0b')]:
    assert sha256(Path(f).read_bytes()).hexdigest()==h
def read(pdf,a,b):
    return subprocess.check_output(['pdftotext','-layout','-f',str(a),'-l',str(b),pdf,'-'],text=True).split('\f')
def ints(vals):
    return [int(x.replace(',','')) for x in vals]
def csv_out(name, records):
    with (out/name).open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(records[0]),lineterminator='\n'); w.writeheader(); w.writerows(records)
register={}
for line in '\n'.join(read(electorate,1,2)).splitlines():
    fields=line.strip().split()
    if len(fields)==31 and fields[0][-1] in '市鎮鄉':
        register[fields[0]]=fields[10:19:3]
assert len(register)==33, register
station_town={}
town=None
for line in '\n'.join(read(pdf,1,28)).splitlines():
    fields=line.strip().split()
    if not fields: continue
    if fields[0] in register: town=fields[0]
    m=re.match(r'^\s+(.+?)\s+(0\d{3})\s+(\d.*)$',line)
    if m:
        assert town and m[2] not in station_town
        station_town[m[2]]=town
assert len(station_town)==740
data=json.loads(Path(main).read_text())
contests={int(c['contest_id'][-2:]):c for c in data['contests'] if c['contest_id'].startswith('council:10013:')}
candidates=defaultdict(dict)
for c in data['candidacies']:
    if c['contest_id'].startswith('council:10013:'):
        candidates[int(c['contest_id'][-2:])][int(c['ballot_number'])]=c
pages=read(pdf,29,153)
records={}; subtotal={}; known={}
for page,p in enumerate(pages[:125],29):
    lines=p.splitlines()
    d=int(re.search(r'第(\d+)選舉區',lines[0])[1])
    numbers=[int(x) for x in re.findall(r'（(\d+)）',p)]
    stats='H=C/G' in p
    n=len(numbers)+8*stats
    keys=list(numbers)+(['valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued','unused','registered_voters'] if stats else [])
    for i,line in enumerate(lines):
        m=re.match(r'^\s+(.+?)\s+(0\d{3})\s+(\d.*)$',line)
        if m:
            label=m[1]; station=m[2]; vals=m[3].split()
            j=i
            while label.endswith('、'):
                j+=1
                tail=lines[j].strip()
                if (d,page,station)==(8,108,"0437"):
                    assert re.search(r"^ +萬和村 *$",pages[80],re.M)
                    tail="萬和村"
                assert re.fullmatch(r'[^\d\s]+(?:里|村|、)',tail), (page,station,tail)
                label+=tail
            t=station_town[station]
            target=records.setdefault((d,station),[t,label,{},[],None])
            assert target[:2]==[t,label],(page,station,target,label)
            target[3].append(page)
            if (d,page,station)==(8,108,"0437"): target[3].append(109)
        else:
            vals=line.split()
            if not (vals and vals[0] in register and len(vals)==n+1): continue
            t=vals.pop(0)
            target=subtotal.setdefault((d,t),[t,None,{},[],None])
            target[3].append(page)
        assert len(vals)==n,(page,line)
        if stats:
            assert target[4] is None
            target[4]=vals.pop()
        combined=dict(zip(keys,ints(vals),strict=True))
        assert not(set(combined)&set(target[2])),(page,line)
        target[2].update(combined)
def reconcile(d,key,values,rate):
    nums=candidates[d]
    assert set(k for k in values if isinstance(k,int))==set(nums),(d,key)
    a,b,c,w,e,f,g=(values[k] for k in ('valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued','unused','registered_voters'))
    assert all(v>=0 for v in values.values())
    assert sum(values[n] for n in nums)==a and a+b==c and c+w==e and e+f==g,(d,key,values)
    assert (Decimal(c*100)/g if g else Decimal(0)).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(rate),(d,key,rate)
groups=defaultdict(lambda:defaultdict(int))
districts=defaultdict(lambda:defaultdict(int))
csvs=defaultdict(list); summary=[]; ids=[]
villages=defaultdict(lambda:defaultdict(int)); village_stations=defaultdict(list)
for d, c in sorted(contests.items()):
    for n,e in sorted(candidates[d].items()):
        ids.append({'contest_id':c['contest_id'],'ballot_number':n,'candidacy_id':e['candidacy_id'],'candidate_name_official':e['candidate_name_official'],'current_main_votes':e['votes']})
for (d,s),(t,label,v,pp,rate) in sorted(records.items()):
    reconcile(d,s,v,rate)
    for k,x in v.items(): groups[d,t][k]+=x;districts[d][k]+=x
    if d<=7:
        assert "、" not in label
        for k,x in v.items(): villages[d,t,label][k]+=x
        village_stations[d,t,label].append(s)
    csvs[d].append(dict(election_date='2026-11-28',contest_id=contests[d]['contest_id'],historical_town=t,station=s,
       reported_scope=label,scope_type='combined_preserve' if '、' in label else 'single_label_not_full_village',
       candidate_votes_by_ballot_number=';'.join(f'{k}:{v[k]}' for k in sorted(candidates[d])),
       **{k:x for k,x in v.items() if isinstance(k,str)},source_pdf_pages=';'.join(map(str,pp))))
assert set(groups)==set(subtotal),(set(groups)-set(subtotal),set(subtotal)-set(groups))
for (d,t),v in sorted(groups.items()):
    _,_,sv,pp,rate=subtotal[d,t]
    reconcile(d,t,sv,rate)
    assert dict(v)==sv,(d,t,v,sv)
    idx=0 if d<=7 else 1 if d==8 else 2
    assert v['registered_voters']==int(register[t][idx].replace(',','')),(d,t,v['registered_voters'],register[t])
    summary.append(dict(contest_id=contests[d]['contest_id'],historical_town=t,**{k:x for k,x in sv.items() if isinstance(k,str)},source_pdf_pages=';'.join(map(str,pp))))
for d,v in districts.items():
    for n,e in candidates[d].items(): assert e['votes']==v[n],(d,n,e['votes'],v[n])
    for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']: assert v[k]==contests[d][k],(d,k)
for a,b,name in [(1,7,'regional'),(8,8,'plains'),(9,16,'mountain')]:
    rows=[r for d in range(a,b+1) for r in csvs[d]]
    assert set(r['station'] for r in rows)==set(station_town) and len(rows)==740
    print(name,len(rows),sum(len(candidates[d])*len(csvs[d]) for d in range(a,b+1)),len(rows)*4,sum(r['scope_type']=='combined_preserve' for r in rows),len([1 for d,t in groups if a<=d<=b]))
    csv_out(name+'.csv',rows)
vrows=[]
for (d,t,name),v in sorted(villages.items()):
    vrows.append(dict(election_date='2026-11-28',contest_id=contests[d]['contest_id'],historical_town=t,
        reported_village=name,aggregation='sum_of_named_regional_precincts_not_independent_village_return',
        stations=';'.join(village_stations[d,t,name]),
        candidate_votes_by_ballot_number=';'.join(f'{k}:{v[k]}' for k in sorted(candidates[d])),
        **{k:x for k,x in v.items() if isinstance(k,str)}))
assert sum(len(x) for x in village_stations.values())==740
csv_out('regional-village-derived.csv',vrows)
print(len(vrows),'derived regional villages')
csv_out('town-crosscheck.csv',summary)
csv_out('candidate-column-map.csv',ids)
print('PASS',len(records),len(ids),len(groups),'town subtotals/electorates; all existing main district candidates and stats match')
