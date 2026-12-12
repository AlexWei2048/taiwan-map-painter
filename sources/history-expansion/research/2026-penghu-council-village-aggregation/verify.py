"""python verify.py original-tables-3.pdf scope.csv prior-evidence.json main-2026.json output.csv"""
import csv, sys, subprocess, hashlib, re, json
from collections import defaultdict
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
pdf, scope, old, main, out = sys.argv[1:]
assert hashlib.sha256(Path(pdf).read_bytes()).hexdigest()=='66736ed4f2b6d1242829547df55783e89bae602459734f0c2e6a9f45d9b9b2b1'
with open(scope,encoding='utf-8') as h: scopes={r['station']:r for r in csv.DictReader(h)}
assert len(scopes)==121
prior=json.loads(Path(old).read_text())
asset=json.loads(Path(main).read_text())
towns={i:r['town_source_name'] for i,r in enumerate(prior['townAndDistricts'],1)}
assert len(towns)==6
core=('registered_voters','ballots_cast','valid_votes','invalid_votes')
stat=('valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued_ballots','unused_ballots','registered_voters')
districts={c['contest_id']:c for c in asset['contests'] if c['contest_id'].startswith('council:10016:')}
cand=defaultdict(dict)
for c in asset['candidacies']:
    if c['contest_id'] in districts:
        cand[c['contest_id']][c['ballot_number']]=c
p=subprocess.check_output(['pdftotext','-layout','-f','11','-l','21',pdf,'-'],text=True).split('\f')
orig={}; refs=defaultdict(list); rowscope={}
for pg,t in enumerate(p,11):
    if not t.strip(): continue
    m=re.search(r'115年澎湖縣議會議員選舉第([1-6])選舉區',t); assert m and '115年11月28日' in t
    d=int(m[1])
    nums=re.findall(r'（(\d+)）',t)
    is_stat='H=C/G' in t
    fields=nums+(list(stat)+['turnout_percent'] if is_stat else [])
    for l in t.splitlines():
        m=re.match(r'^\s*(\S+)\s+(0\d{3})\s+([\d,].+)$',l)
        if not m: continue
        label,code,raw=m.groups()
        assert label==scopes[code]['village_original'] and towns[d]==scopes[code]['historical_town']
        assert rowscope.setdefault(code,(d,label))==(d,label)
        val=raw.split()
        assert len(fields)==len(val),(pg,code)
        o=orig.setdefault(code,{})
        assert not(set(o)&set(fields)), (pg,code)
        o.update({f:(v if f=='turnout_percent' else int(v.replace(',',''))) for f,v in zip(fields,val,strict=True)})
        refs[code].append(pg)
assert set(orig)==set(scopes)
sums=defaultdict(lambda:defaultdict(int)); villages=defaultdict(lambda:defaultdict(int)); village_stations=defaultdict(list)
for code,v in sorted(orig.items()):
    d,lab=rowscope[code]; cid=f'council:10016:{d:02}'
    num=sorted(cand[cid],key=int)
    assert set(v)==set(num+list(stat)+['turnout_percent'])
    a,b,c,w,e,f,g=[v[k] for k in stat]
    assert a==sum(v[k] for k in num) and c==a+b and e==c+w and g==e+f and min(v[k] for k in num+list(stat))>=0
    assert (Decimal(c*100)/g).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(v['turnout_percent'])
    k=(d,lab)
    for q in num+list(stat):
        sums[d][q]+=v[q]
        villages[k][q]+=v[q]
    village_stations[k].append(code)
assert len(villages)==96
for d,old in enumerate(prior['townAndDistricts'],1):
    cid=old['contest_id']; v=sums[d]
    assert {k:v[k] for k in core}==old['statistics']=={k:districts[cid][k] for k in core}
    assert {k:v[k] for k in cand[cid]}==old['candidate_votes_by_ballot']=={k:x['votes'] for k,x in cand[cid].items()}
    assert sorted(code for code,(j,_) in rowscope.items() if j==d)==old['precinctIds']
vr=[]
for (d,lab),v in sorted(villages.items()):
    cid=f'council:10016:{d:02}'
    nums=sorted(cand[cid],key=int)
    st=village_stations[d,lab]
    vr.append(dict(election_date='2026-11-28',county_code='10016',contest_id=cid,ballot='regional',
        historical_town=towns[d],reported_village=lab,scope_type='derived_from_verified_original_station_labels',
        station_codes=';'.join(st),votes_by_ballot_number=';'.join(f'{n}:{v[n]}' for n in nums),
        **{k:v[k] for k in stat},source_pdf_physical_pages=';'.join(map(str,sorted({p for s in st for p in refs[s]})))))
with open(out,'w',encoding='utf-8',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(vr[0]),lineterminator='\n');w.writeheader();w.writerows(vr)
mp=[]
for cid,cc in sorted(cand.items()):
    for n,c in sorted(cc.items(),key=lambda kv:int(kv[0])):
        mp.append(dict(contest_id=cid,ballot_number=n,candidacy_id=c['candidacy_id'],candidate_name_official=c['candidate_name_official']))
with Path(out).with_name('candidate-column-map.csv').open('w',encoding='utf-8',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(mp[0]),lineterminator='\n');w.writeheader();w.writerows(mp)
print('PASS',len(vr),'village aggregates;',sum(len(r['votes_by_ballot_number'].split(';')) for r in vr),'votes;',len(vr)*4,'core fields;',
      len(orig),'stations,',len(mp),'official candidates,',sum(x['issued_not_cast'] for x in vr),'issued not cast')
print('overall:',{k:sum(v[k] for v in sums.values()) for k in stat})
print('issued-not-cast rows:',[(r['historical_town'],r['reported_village'],r['station_codes'],r['issued_not_cast']) for r in vr if r['issued_not_cast']])
