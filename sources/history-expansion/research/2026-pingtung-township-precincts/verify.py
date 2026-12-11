"""Build 2026 Pingtung township-chief precinct returns and derived village totals.
Usage: python verify.py s.pdf e.pdf history-2026.json prep [--check]
"""
import argparse,csv,hashlib,io,json,re,subprocess
from collections import defaultdict
from decimal import Decimal
from pathlib import Path
BASE='d171abc65ddc3a3fe0cb1d971a6dc190b9a6c110'
SOURCES={
 'returns':('ac887837-c99c-4d84-be9d-7abcb362bc3b','f63cd0c990950890141fd4f6ee542fed028212b9e841bc6975934ea91cb1becc'),
 'electorate':('66714ac2-5e9c-4209-82bb-9baef274dc00','70e951ff6d7dd1fd8cadd97ae8f8912efae0c85ac847d107b3224dd609ae8f0b')}
TOWNS=dict(zip('屏東市 潮州鎮 東港鎮 恆春鎮 萬丹鄉 長治鄉 麟洛鄉 九如鄉 里港鄉 鹽埔鄉 高樹鄉 萬巒鄉 內埔鄉 竹田鄉 新埤鄉 枋寮鄉 新園鄉 崁頂鄉 林邊鄉 南州鄉 佳冬鄉 琉球鄉 車城鄉 滿州鄉 枋山鄉 三地門鄉 霧臺鄉 瑪家鄉 泰武鄉 來義鄉 春日鄉 獅子鄉 牡丹鄉'.split(),'屏东市 潮州镇 东港镇 恒春镇 万丹乡 长治乡 麟洛乡 九如乡 里港乡 盐埔乡 高树乡 万峦乡 内埔乡 竹田乡 新埤乡 枋寮乡 新园乡 崁顶乡 林边乡 南州乡 佳冬乡 琉球乡 车城乡 满州乡 枋山乡 三地门乡 雾台乡 玛家乡 泰武乡 来义乡 春日乡 狮子乡 牡丹乡'.split(),strict=True))
STATS='valid_votes invalid_votes ballots_cast issued_not_cast issued_ballots unused_ballots registered_voters'.split()
CORE='registered_voters ballots_cast valid_votes invalid_votes'.split()
ROW=re.compile(r'^\s*(\S+)\s+((?:[\d,]+\s+)+)(\d+\.\d\d)\s*$')

def pdf(f,k,opts=()):
    assert hashlib.sha256(f.read_bytes()).hexdigest()==SOURCES[k][1]
    return subprocess.check_output(['pdftotext','-layout',*opts,str(f),'-'],text=True).split('\f')
def agg(rows): return tuple(map(sum,zip(*rows,strict=True)))
def emit(fields,rows):
    b=io.StringIO();w=csv.writer(b,lineterminator='\n');w.writerow(fields);w.writerows(rows);return b.getvalue()
def joins(numbers):return ';'.join(map(str,numbers))
def build(s,e,m):
    pages=pdf(s,'returns',('-f','153','-l','198'))
    assert '縣表3-2' in pages[0] and '縣表3-4' in pages[45]
    current=None; totals={}; rows={}; vv=defaultdict(list); orders={}; pages_ref={}
    for i,p in enumerate(pages[1:45],154):
        assert '縣表3-3' in p and '115年11月28日' in p and re.search(r'頁次:\s*'+str(i-153)+r'\b',p)
        order=tuple(map(int,re.findall(r'（(\d+)）',p))); n=len(order)
        assert order==tuple(range(1,n+1)) and 1<=n<=5
        for l in p.splitlines():
            q=ROW.fullmatch(l)
            if not q:
                assert not re.search(r'\d+\.\d\d\s*$',l),(i,l)
                continue
            label,raw,rate=q.groups()
            values=raw.split()
            no=None
            if label not in TOWNS:
                no=values.pop(0)
                assert re.fullmatch(r'\d{4}',no) and label.endswith(('里','村')) and '、' not in label
            nums=tuple(int(v.replace(',','')) for v in values)
            assert len(nums)==n+7
            valid,inv,cast,notcast,issued,unused,elec=nums[n:]
            assert min(nums)>=0 and sum(nums[:n])==valid and valid+inv==cast and cast+notcast==issued and issued+unused==elec
            assert elec and abs(Decimal(cast)*100/elec-Decimal(rate))<=Decimal('0.005')
            if no is None:
                current=label
                assert label not in totals
                totals[label]=nums; orders[label]=order; pages_ref[label]=i
            else:
                assert current and orders[current]==order and no not in rows
                rows[no]=(current,label,i,nums,rate)
                vv[current,label].append((no,i,nums))
    assert set(totals)==set(TOWNS) and set(rows)=={f'{i:04d}' for i in range(1,741)}
    bytown=defaultdict(list)
    for (d,v),rs in vv.items():bytown[d].append(agg(x[2] for x in rs))
    assert {d:agg(r) for d,r in bytown.items()}==totals
    official_regs={}
    for i,p in enumerate(pdf(e,'electorate'),1):
        for l in p.splitlines():
            if x:=re.match(r'^\s*(\S+)\s+((?:[\d,]+\s+){6})',l):
                label=x[1]
                if label not in TOWNS:continue
                assert label not in official_regs
                _,_,_,n,male,female=[int(z.replace(',','')) for z in x[2].split()]
                assert male+female==n
                official_regs[label]=(n,i)
    assert set(official_regs)==set(totals) and all(official_regs[d][0]==v[-1] for d,v in totals.items())
    h=json.loads(m.read_text())
    contest={x['district_name']:x for x in h['contests'] if x['election_id']=='2026-township' and x['county_name']=='屏东县'}
    assert set(contest)==set(TOWNS.values())
    can=defaultdict(dict)
    for x in h['candidacies']:
        if x['contest_id'] in {c['contest_id'] for c in contest.values()}:
            n=int(x['ballot_number']);assert n not in can[x['contest_id']]
            can[x['contest_id']][n]={'existing_id':x['candidacy_id'],'name':x['candidate_name_official'],'votes':x['votes']}
    meta={}
    for town,nums in totals.items():
        c=contest[TOWNS[town]];cid=c['contest_id']
        order=orders[town]; candidates=can[cid]; st=nums[len(order):]
        assert set(candidates)==set(order) and tuple(candidates[n]['votes'] for n in order)==nums[:len(order)]
        assert all(c[k]==st[STATS.index(k)] for k in CORE)
        meta[town]={'existing_contest_id':cid,'ballot_order':order,'candidates_by_ballot_number':candidates,'return_town_total_pdf_page':pages_ref[town],
          'official_electorate_pdf_page':official_regs[town][1],'town_total':dict(zip(STATS,st,strict=True))}
    flat=[(no,meta[d]['existing_contest_id'],d,v,pn,joins(nums[:len(orders[d])]),*nums[-7:],rate) for no,(d,v,pn,nums,rate) in sorted(rows.items())]
    data={}
    for i in range(0,len(flat),200):
        data[f'precincts-{i//200+1:02d}.csv']=emit(['station_code','contest_id','town_raw','village_raw','pdf_page','candidate_votes_in_ballot_order',*STATS,'turnout_percent'],flat[i:i+200])
    derived=[]
    for (d,v),rr in vv.items():
        nums=agg(q for no,pn,q in rr)
        derived.append((meta[d]['existing_contest_id'],d,v,','.join(no for no,pn,q in rr),'+'.join(map(str,sorted({pn for no,pn,q in rr}))),joins(nums[:-7]),*nums[-7:]))
    data['villages-derived.csv']=emit(['contest_id','town_raw','village_raw','station_codes','pdf_pages','candidate_votes_in_ballot_order',*STATS],derived)
    summary={'election_date':'2026-11-28','county_raw':'屏東縣','office':'township','nature':'regular','base_main':BASE,
      'publication':'https://web.cec.gov.tw/ptec/article/66430','physical_return_pdf_pages':[154,197],
      'sources':{k:{'url':'https://web.cec.gov.tw/api/file/'+u+'.pdf','sha256':sha} for k,(u,sha) in SOURCES.items()},
      'precinct_rows':len(rows),'derived_village_rows':len(vv),'township_contests':len(meta),'precinct_candidate_cells':sum(len(r[5].split(';')) for r in flat),
      'precinct_core_stat_cells':4*len(flat),'matched_main_candidate_totals':sum(map(len,orders.values())),'matched_main_core_stats':4*len(meta),
      'township_ballots_sum':dict(zip(STATS,agg(q[-7:] for q in totals.values()),strict=True)),
      'scope_note':'Local chiefs are separate contests; county geography is grouping only. Village rows are derived by original precinct labels, not an independent source or another election ballot.',
      'source_review':{'cec':'record; original county returns and pre-election township electorate; arithmetic reconciled','nccu':'unchecked at precinct level','taiwanvotes':'unchecked at precinct level'},'townships':meta}
    data['evidence.json']=json.dumps(summary,ensure_ascii=False,indent=2)+'\n'
    return data,summary

p=argparse.ArgumentParser(description=__doc__)
for f in ('returns','electorate','history','out'):p.add_argument(f,type=Path)
p.add_argument('--check',action='store_true');a=p.parse_args()
data,z=build(a.returns,a.electorate,a.history)
a.out.mkdir(exist_ok=True,parents=True)
for k,v in data.items():
    path=a.out/k
    if a.check:assert path.read_text()==v,k
    else:path.write_text(v)
print({k:v for k,v in z.items() if '_rows' in k or '_cells' in k or 'matched_' in k or k in ('township_ballots_sum','township_contests')})
