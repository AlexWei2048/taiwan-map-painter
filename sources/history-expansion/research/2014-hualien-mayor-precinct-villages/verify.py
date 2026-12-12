"""Rebuild from CEC PDF with Poppler. Usage: python verify.py history-local-2014.json [--write]."""
import csv, hashlib, io, json, re, subprocess, sys
from collections import defaultdict, Counter
from decimal import Decimal
from pathlib import Path

D=Path(__file__).resolve().parent
URL='https://web.cec.gov.tw/api/file/75b10f79-c5f4-4105-96fa-540dcce792d8.pdf'
pdf=D/'cec-precinct-votes.pdf'
assert hashlib.sha256(pdf.read_bytes()).hexdigest()=='4e93cc6572d9b6a03ab9d6d51b2325049b1e0016fad0f3223eb267f7a663c7e5'
pages=subprocess.check_output(['pdftotext','-layout',str(pdf),'-']).decode().split('\f')[:-1]
assert len(pages)==18
towns=dict(zip('花蓮市 新城鄉 秀林鄉 吉安鄉 壽豐鄉 鳳林鎮 光復鄉 豐濱鄉 萬榮鄉 瑞穗鄉 玉里鎮 富里鄉 卓溪鄉'.split(),'花莲市 新城乡 秀林乡 吉安乡 寿丰乡 凤林镇 光复乡 丰滨乡 万荣乡 瑞穗乡 玉里镇 富里乡 卓溪乡'.split()))
names='傅崐萁 徐榛蔚 黃師鵬 柯賜海 朱國華 蔡啟塔'.split()  # verified visually on panels 1 and 2
display_names='傅崐萁 徐榛蔚 黄师鹏 柯赐海 朱国华 蔡启塔'.split()
fields=('vote_1','vote_2','vote_3','vote_4','vote_5','vote_6','valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued_ballots','unused_ballots','registered_voters')
core=('registered_voters','ballots_cast','valid_votes','invalid_votes')
integer=r'[0-9]+(?:,[0-9]{3})*'
def ints(l):
    assert all(re.fullmatch(integer,x) for x in l),l
    return [int(x.replace(',','')) for x in l]
def numeric(page,n,last_decimal=False):
    pat=rf'{integer}(?:\s+{integer}){{{n-1-int(last_decimal)}}}'
    if last_decimal: pat+=r'\s+[0-9]+\.[0-9]{2}'
    return [x.split() for x in page.splitlines() if re.fullmatch(pat,x.strip())]
rows=[]; printed={}; summary_order=[]; seen=set(); town=''
for k in range(6):
    left=[]
    for l in pages[k].splitlines():
        v=l.split()
        if len(v)==4 and v[0] in towns:
            town=v[0]
            left.append((town,None,None,ints(v[1:])))
        elif len(v)==5 and re.fullmatch(r'[\u3400-\u9fff]+[村里]',v[0]) and v[1].isdigit() and all(re.fullmatch(integer,x) for x in v[2:]):
            left.append((town,v[0],int(v[1]),ints(v[2:])))
    mid=numeric(pages[k+6],7)
    right=numeric(pages[k+12],4,True)
    assert len(left)==len(mid)==len(right),(k,len(left),len(mid),len(right))
    for j,((t,v,no,a),b,c) in enumerate(zip(left,mid,right),1):
        data=dict(zip(fields,a+ints(b)+ints(c[:-1])))
        e,cast,val,inv,d,issued,unused=[data[f] for f in (*core,'issued_not_cast','issued_ballots','unused_ballots')]
        assert sum(data[f] for f in fields[:6])==val and val+inv==cast and cast+d==issued and issued+unused==e
        assert abs(Decimal(c[-1])-Decimal(100)*cast/e)<Decimal('0.006')
        if no is None:
            assert t not in printed
            printed[t]=Counter(data)
            summary_order.append(t)
        else:
            assert no not in seen and t in printed
            seen.add(no)
            rows.append(dict(election_date='2014-11-29',office='mayor',ballot='regional',county_code='10015',county_name='花蓮縣',town_original=t,village_original=v,station_original=no,page_geography=k+1,page_votes_and_turnout=k+7,page_electorate=k+13,table_data_row=j,turnout_percent_printed=c[-1],**data))
assert summary_order==list(towns) and [r['station_original'] for r in rows]==list(range(1,301))
bytown=defaultdict(Counter); byvillage=defaultdict(Counter); village_stations=defaultdict(list)
for r in rows:
    values={k:r[k] for k in fields}; t=r['town_original']; v=r['village_original']
    bytown[t].update(values)
    byvillage[t,v].update(values)
    village_stations[t,v].append(r['station_original'])
assert dict(bytown)==printed
assert {t:sum(x['registered_voters'] for x in rows if x['town_original']==t) for t in towns}=={t:printed[t]['registered_voters'] for t in towns}
main=json.loads(Path(sys.argv[1]).read_bytes())
formal=[i for i in main['rows'] if i['county']=='花莲县' and i['type']=='mayor']
county=sum(printed.values(),Counter())
for key,t in [('',county)]+[(towns[t],x) for t,x in printed.items()]:
    reft={r['number']:r for r in formal if r['town']==key}
    assert list(sorted(reft))==list('123456')
    for i in range(1,7):
        assert reft[str(i)]['votes']==t[f'vote_{i}'] and reft[str(i)]['name']==display_names[i-1],(key,i)
profiles={r['town']:r for r in main['townProfiles'] if r['county']=='花莲县' and r['office']=='mayor'}
assert set(profiles)==set(towns.values())
for t,x in printed.items():
    p=profiles[towns[t]]
    assert all(p[k]==x[k] for k in core),(t,p,x)
villages=[dict(election_date='2014-11-29',office='mayor',ballot='regional',county_code='10015',county_name='花蓮縣',town_original=t,village_original=v,official_village_code='',source_unit='sum_of_originally_labelled_precincts',station_ids=';'.join(map(str,village_stations[t,v])),**x) for (t,v),x in byvillage.items()]
again=defaultdict(Counter)
for v in villages: again[v['town_original']].update({f:v[f] for f in fields})
assert again==bytown
proof=dict(source_url=URL,table='103年花蓮縣縣長選舉候選人在各投開票所得票數一覽表',pdf_sha256=hashlib.sha256(pdf.read_bytes()).hexdigest(),physical_pages=18,election_date='2014-11-29',station_rows=len(rows),village_original_labels=len(villages),township_count=len(towns),candidate_vote_cells=len(rows)*6,explicit_zero_vote_cells=sum(r[f]==0 for r in rows for f in fields[:6]),official_upper_candidate_checks=84,official_main_town_core_checks=52,county_derived=dict(county),candidate_display_pairs={str(n):{'printed':p,'main':m} for n,(p,m) in enumerate(zip(names,display_names),1)},town_totals={t:dict(x) for t,x in printed.items()})
def table(a):
    s=io.StringIO(newline='')
    w=csv.DictWriter(s,list(a[0]),lineterminator='\n')
    w.writeheader(); w.writerows(a)
    return s.getvalue().encode()
for name,b in [('station-returns.csv',table(rows)),('village-aggregates.csv',table(villages)),('crosscheck.json',(json.dumps(proof,ensure_ascii=False,indent=2)+'\n').encode())]:
    if '--write' in sys.argv: (D/name).write_bytes(b)
    else: assert (D/name).read_bytes()==b
print('PASS', {k:v for k,v in proof.items() if k not in ('town_totals','candidate_display_pairs')})
