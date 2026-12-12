"""python verify.py official-chronicle.pdf prior-town-evidence.json president-main.json legislative-main.json output-dir"""
import csv, re, subprocess, json, hashlib, sys
from pathlib import Path
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
PDF, PRIOR, PRESIDENT, LEGISLATIVE, OUTPUT = sys.argv[1:]
assert hashlib.sha256(Path(PDF).read_bytes()).hexdigest()=='3d8262937b287cd47b266842ae8c9cba2be491824df7f7139bedaad0f5021f4f'
prior=json.loads(Path(PRIOR).read_text())
president=json.loads(Path(PRESIDENT).read_text())
legislative=json.loads(Path(LEGISLATIVE).read_text())
assert prior['electionDate']=='2024-01-13' and prior['county']=='澎湖县'
towns={r['town_original'] for r in prior['ballots']['president']['rows'] if r['town']}
T=['valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued','unused','registered_voters']
out=Path(OUTPUT);out.mkdir(parents=True,exist_ok=True)
pars={'president':(223,227,3),'regional':(240,244,3),'plains':(249,262,9),'mountain':(263,276,10),'party':(279,288,16)}
text=subprocess.check_output(['pdftotext','-layout','-f','219','-l','288',PDF,'-'],text=True)
pages=dict(enumerate(text.split('\f'),219))
def integer(s): return int(s.replace(',',''))
def check(v, n, r):
    a,b,c,d,e,f,g=v[n:]
    assert sum(v[:n])==a and a+b==c and c+d==e and e+f==g and min(v)>=0
    assert (Decimal(c*100)/g if g else Decimal(0)).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(r),(v,r)
def add(ds,k,arr):
    for i,x in enumerate(arr): ds[k][i]+=x
def save(name, rows):
    with (out/name).open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
station_town={}
station_scope={}
total=[]; column_map=[]
for key,(a,b,n) in pars.items():
    rec={}; top={}; town=None
    for p in range(a,b+1):
        if key in ('plains','mountain'): ids=range(1,n+1) if (p-a)%2==0 else ()
        elif key=='party': ids=range(1,15) if (p-a)%2==0 else range(15,17)
        else: ids=range(1,n+1)
        ids=list(ids)
        ts=('H=C/G' in pages[p])
        kk=[str(i) for i in ids]+(T if ts else [])
        lines=pages[p].splitlines()
        for idx,line in enumerate(lines):
            m=re.match(r'^\s+(\S+)\s+(0\d{3})\s+(\d.*)$',line)
            h=re.match(r'^\s*('+'|'.join(towns)+r'|總\s*計)\s+([\d,].*)$',line)
            if m:
                label,s,tail=m.groups()
                off=idx
                extra_page=None
                while label.endswith('、'):
                    off+=1
                    fragment=lines[off].strip()
                    if fragment.startswith('編造單位'):
                        extra_page=p+2
                        assert (key,s) in {('plains','0054'),('plains','0066'),('mountain','0054'),('mountain','0066')}
                        nxt=[]
                        for line2 in pages[extra_page].splitlines():
                            if re.match(r'^\s+\S+\s+0\d{3}\s+\d',line2): break
                            v2=line2.strip()
                            if re.fullmatch(r'[^\d\s]+(?:里|村|、)',v2): nxt.append(v2)
                        assert nxt and not nxt[-1].endswith('、') and all(x.endswith('、') for x in nxt[:-1]),nxt
                        label+=''.join(nxt)
                        break
                    assert re.fullmatch(r'[^\d\s]+(?:里|村|、)',fragment),(key,p,s,fragment)
                    label+=fragment
                if key=='president':
                    station_town[s]=town
                    station_scope[s]=label
                t=station_town[s]
                target=rec.setdefault(s,[t,label,{},[],None])
                assert target[:2]==[t,label],(key,p,s,target)
            elif h:
                extra_page=None
                t,tail=h.groups()
                if t in towns: town=t
                else: t='總計'
                target=top.setdefault(t,[t,None,{},[],None])
            else: continue
            vals=tail.split()
            assert len(vals)==len(kk)+ts,(key,p,tail)
            if ts:
                assert target[4] is None
                target[4]=vals.pop()
            assert not(set(kk)&set(target[2])),(p,line)
            target[2].update(zip(kk,map(integer,vals),strict=True));target[3].append(p)
            if extra_page: target[3].append(extra_page)
    allk=[str(i) for i in range(1,n+1)]+T
    assert set(top)==towns|{'總計'}
    assert sorted(rec)==[f'{i:04}' for i in range(1,121)],(key,len(rec))
    groups=defaultdict(lambda:[0]*(n+7));vg=defaultdict(lambda:[0]*(n+7));rows=[]
    for s,(t,label,d,pp,rate) in sorted(rec.items()):
        v=[d[k] for k in allk]; check(v,n,rate)
        add(groups,t,v);add(groups,'總計',v)
        if key in ('president','regional','party'):
            assert '、' not in label and station_scope[s]==label
            add(vg,(t,label),v)
        rows.append(dict(election_date='2024-01-13',county_code='10016',ballot=key,historical_town=t,station=s,
            reported_scope=label,scope_type=('combined_do_not_split' if '、' in label else ('single_label_not_full_village' if key in ('plains','mountain') else 'single_village_label')),
            votes_by_ballot_number=';'.join(map(str,v[:n])),
            **{k:d[k] for k in T},pdf_physical_pages=';'.join(map(str,sorted(set(pp))))))
    for r in prior['ballots'][key]['rows']:
        t=r['town_original']; _,_,d,pp,rate=top[t]
        v=[d[k] for k in allk]
        check(v,n,rate)
        assert groups[t]==v,(key,t)
        assert v[:n]==r['votes_in_ballot_order'],(key,t,v,r)
        assert {k:d[k] for k in r['statistics']}==r['statistics'],(key,t)
        assert d['issued_not_cast']==r['received_not_cast_original']
    main_rows=[r for r in (president if key=='president' else legislative)['rows']
        if r['county']=='澎湖县' and r['level']=='county'
        and r['electorate']==('regional' if key=='president' else key)]
    assert len(main_rows)==n
    by_num={int(r['number']):r for r in main_rows} if key!='party' else {
        num:next(r for r in main_rows if r['name']==label) for num,label in enumerate(prior['party_order'],1)}
    for num,row in sorted(by_num.items()):
        assert groups['總計'][num-1]==row['votes'],(key,row)
        column_map.append(dict(ballot=key,ballot_number=num,main_record_name=row['name'],
            official_name_if_in_main=row.get('name_official',''),main_electorate=row['electorate'],
            main_district=row['district'],main_county='澎湖县',main_county_vote=row['votes']))
    if key=='president':
        towns_seen=set();vill=[]
        for p in range(219,223):
            for line in pages[p].splitlines():
                m=re.match(r'^\s+(\S+[市鄉村里])\s+(\d.*)$',line)
                if not m: continue
                lab,v=m.groups()
                if lab in towns: town=lab;towns_seen.add(town);continue
                vs=v.split()
                assert len(vs)==11,(p,line)
                vv=list(map(integer,vs[:-1])); check(vv,3,vs[-1])
                assert vg.pop((town,lab))==vv,(town,lab)
                vill.append(dict(election_date='2024-01-13',county_code='10016',ballot=key,
                    historical_town=town,reported_village=lab,votes_by_ballot_number=';'.join(map(str,vv[:3])),
                    **dict(zip(T,vv[3:],strict=True)),pdf_physical_page=p))
        assert not vg and towns_seen==towns
        save('president-villages.csv',vill);print('president official village rows',len(vill))
    if key in ('regional','party'):
        assert len(vg)==96
        save(key+'-villages-derived.csv',[dict(election_date='2024-01-13',county_code='10016',ballot=key,
            historical_town=t,reported_village=lab,aggregation='sum_of_precincts_not_original_village_return',
            votes_by_ballot_number=';'.join(map(str,v[:n])),**dict(zip(T,v[n:],strict=True)))
            for (t,lab),v in sorted(vg.items())])
    save(key+'-precincts.csv',rows)
    comb=sum(r['scope_type']=='combined_do_not_split' for r in rows)
    print(key,len(rows),len(rows)*n,len(rows)*4,comb,groups['總計'][n:])
    total.extend(rows)
save('ballot-column-map.csv',column_map)
print('PASS',len(total),'station rows & 35 county/town summaries')
