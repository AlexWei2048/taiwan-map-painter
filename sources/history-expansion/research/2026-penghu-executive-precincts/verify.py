"""python verify.py results.pdf towns.pdf main-history-2026.json scope.csv OUTPUT"""
import sys, csv, json, re, subprocess, hashlib
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
pdf,townpdf,asset,scopes,out=sys.argv[1:]
out=Path(out);out.mkdir(exist_ok=True)
for f,sha in [(pdf,'66736ed4f2b6d1242829547df55783e89bae602459734f0c2e6a9f45d9b9b2b1'),(townpdf,'d2da2de59da386f58b7ec17a2ba5473c7539d64dd1b6af23582eb114bf68a7ba')]:
    assert hashlib.sha256(Path(f).read_bytes()).hexdigest()==sha
def pages(f): return subprocess.check_output(['pdftotext','-layout',f,'-'],text=True).split('\f')
def save(f,rows):
    with (out/f).open('w',newline='',encoding='utf-8') as h:
        w=csv.DictWriter(h,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
with open(scopes,encoding='utf-8') as f: scope={r['station']:r for r in csv.DictReader(f)}
assert len(scope)==121
towns=['馬公市','湖西鄉','白沙鄉','西嶼鄉','望安鄉','七美鄉']
town_main=['马公市','湖西乡','白沙乡','西屿乡','望安乡','七美乡']
keys=['valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued_ballots','unused_ballots','registered_voters']
core=['valid_votes','invalid_votes','ballots_cast','registered_voters']
data=json.loads(Path(asset).read_text())
def parse(f,pp,by_station):
    d={}; cite=defaultdict(list)
    for page in pp:
        t=f[page-1]
        assert '115年11月28日' in t
        ns=re.findall(r'（(\d+)）',t)
        has='H=C/G' in t
        fields=ns+(keys+['turnout_percent'] if has else [])
        for l in t.splitlines():
            if m:=re.match(r'^\s*(\S+)\s+(0\d{3})\s+([\d,].+)$',l):
                assert by_station
                village,code,raw=m.groups()
                a=scope[code]
                assert village==a['village_original'],(page,code,village,a)
                key=code
            elif m:=re.match(r'^\s*('+'|'.join(towns)+r'|總\s*計)\s+([\d,].+)$',l):
                key,raw=m.groups();key=key.replace(' ','')
                if by_station: continue
            else: continue
            cells=raw.split()
            assert len(fields)==len(cells),(page,l)
            d.setdefault(key,{})
            assert not(set(d[key])&set(fields)),(page,key)
            d[key].update({k:(v if k=='turnout_percent' else int(v.replace(',',''))) for k,v in zip(fields,cells)})
            cite[key].append(page)
    return d,cite
s=pages(pdf);q=pages(townpdf)
columns=[]; summary=[]
for office,pp,tp in [('mayor',range(1,11),range(1,3)),('township',range(22,29),range(11,17))]:
    stations,refs=parse(s,pp,True); tops,toprefs=parse(q,tp,False)
    assert set(stations)==set(scope)
    assert set(tops)==set(towns)|({'總計'} if office=='mayor' else set())
    town_id={t:('mayor:10016' if office=='mayor' else f'township:10016:10016{(i+1)*10:03}') for i,t in enumerate(towns)}
    contests={c['contest_id']:c for c in data['contests'] if c['contest_id'] in town_id.values()}
    candidates=defaultdict(dict)
    for x in data['candidacies']:
        cid=x['contest_id']
        if cid in contests:
            candidates[cid][x['ballot_number']]=x
    for cid,cands in sorted(candidates.items()):
        for n,x in sorted(cands.items(),key=lambda x:int(x[0])):
            columns.append(dict(contest_id=cid,ballot_number=n,candidacy_id=x['candidacy_id'],candidate_name_official=x['candidate_name_official'],main_vote=x['votes']))
    grouped=defaultdict(lambda:defaultdict(int)); vg=defaultdict(lambda:defaultdict(int)); vg_refs=defaultdict(set)
    rows=[]
    def check(v,ns):
        a,b,c,d,e,f,g=[v[k] for k in keys]
        assert sum(v[n] for n in ns)==a and a+b==c and c+d==e and e+f==g and c<=g
        ratio=(Decimal(100*c)/g if g else Decimal(0)).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
        assert ratio==Decimal(v['turnout_percent'])
    for code,v in sorted(stations.items()):
        a=scope[code];t=a['historical_town'];village=a['village_original'];cid=town_id[t]
        ns=sorted(candidates[cid],key=int)
        assert set(v)==set(ns+keys+['turnout_percent'])
        check(v,ns)
        for k in ns+keys:
            grouped[t][k]+=v[k]
            if office=='mayor': grouped['總計'][k]+=v[k]
            vg[t,village][k]+=v[k]
        vg_refs[t,village].add(code)
        rows.append(dict(election_date='2026-11-28',contest_id=cid,station=code,historical_town=t,reported_village=village,
            votes_by_ballot_number=';'.join(f'{n}:{v[n]}' for n in ns),**{k:v[k] for k in keys},
            turnout_percent_original=v['turnout_percent'],source_pdf_pages=';'.join(map(str,refs[code]))))
    for t,v in tops.items():
        cid=town_id.get(t,'mayor:10016')
        ns=sorted(candidates[cid],key=int)
        check(v,ns)
        assert all(grouped[t][k]==v[k] for k in ns+keys),(office,t,v,grouped[t])
        if office=='township' or t=='總計':
            c=contests[cid]
            assert all(c[k]==v[k] for k in core)
            assert all(candidates[cid][n]['votes']==v[n] for n in ns)
        else:
            rt=town_main[towns.index(t)]
            p=next(x for x in data['townProfiles'] if x['office']=='mayor' and x['county']=='澎湖县' and x['town']==rt)
            votes={x['number']:x['votes'] for x in data['rows'] if x['type']=='mayor' and x['county']=='澎湖县' and x['town']==rt}
            assert set(ns)==set(votes) and all(v[n]==votes[n] for n in ns)
            assert all(p[k]==v[k] for k in core)
        summary.append(dict(contest_id=cid,historical_town=t,votes_by_ballot_number=';'.join(f'{n}:{v[n]}' for n in ns),
            **{k:v[k] for k in keys},source_table2_pdf_pages=';'.join(map(str,toprefs[t]))))
    vill=[]
    for (t,village),v in sorted(vg.items()):
        cid=town_id[t]; ns=sorted(candidates[cid],key=int)
        vill.append(dict(election_date='2026-11-28',contest_id=cid,historical_town=t,reported_village=village,
            source_stations=';'.join(sorted(vg_refs[t,village])),scope_status='derived_from_own_ballot_precincts_and_official_notice',
            votes_by_ballot_number=';'.join(f'{n}:{v[n]}' for n in ns),**{k:v[k] for k in keys}))
    assert len(vill)==96
    save(office+'-precincts.csv',rows);save(office+'-villages-derived.csv',vill)
    print('PASS',office,len(rows),len(vill),sum(len(r['votes_by_ballot_number'].split(';')) for r in rows),len(rows)*4,len(tops),sum(r['issued_not_cast'] for r in rows))
save('candidate-column-map.csv',columns); save('table2-crosscheck.csv',summary)
