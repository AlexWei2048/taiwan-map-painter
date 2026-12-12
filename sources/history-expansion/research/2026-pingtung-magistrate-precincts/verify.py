"""Build Pingtung 2026 magistrate precinct returns and derived village totals.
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
FIELDS='votes_1 votes_2 valid_votes invalid_votes ballots_cast issued_not_cast issued_ballots unused_ballots registered_voters'.split()
CORE='registered_voters ballots_cast valid_votes invalid_votes'.split()
ROW=re.compile(r'^\s*(\S+)\s+(?:(\d{4})\s+)?((?:[\d,]+\s+){9})(\d+\.\d\d)\s*$')

def pdftxt(f,k,last=None):
    assert hashlib.sha256(f.read_bytes()).hexdigest()==SOURCES[k][1]
    return subprocess.check_output(['pdftotext','-layout',*(['-f','1','-l',str(last)] if last else []),str(f),'-'],text=True).split('\f')

def agg(rows): return tuple(map(sum,zip(*rows,strict=True)))
def emit(fields,rows):
    b=io.StringIO();w=csv.writer(b,lineterminator='\n');w.writerow(fields);w.writerows(rows);return b.getvalue()

def build(s,e,m):
    p=pdftxt(s,'returns',29)
    assert '縣表3-2' in p[28]
    current=None
    totals, precincts={},{}
    vill=defaultdict(list)
    for pn,page in enumerate(p[:28],1):
        assert '縣表3-1' in page and '115年11月28日' in page and re.search(r'頁次:\s*'+str(pn)+r'\b',page)
        assert re.search(r'（1）\s*（2）',page) and all(x in page for x in ('蘇清泉','周春米'))
        for line in page.splitlines():
            match=ROW.fullmatch(line)
            if not match:
                assert not re.search(r'\d+\.\d\d\s*$',line),(pn,line)
                continue
            label,no,values,rate=match.groups()
            q=tuple(int(x.replace(',','')) for x in values.split())
            a,b,valid,invalid,cast,notcast,issued,unused,voters=q
            assert min(q)>=0 and a+b==valid and valid+invalid==cast and cast+notcast==issued and issued+unused==voters
            assert voters and abs(Decimal(cast)*100/voters-Decimal(rate))<=Decimal('0.005')
            if not no:
                assert label in TOWNS and label not in totals
                current=label;totals[label]=q
            else:
                assert no not in precincts and current and label.endswith(('里','村')) and '、' not in label,(pn,line)
                precincts[no]=(current,label,pn,q,rate)
                vill[current,label].append((no,pn,q))
    assert set(totals)==set(TOWNS) and set(precincts)=={f'{i:04d}' for i in range(1,741)}
    wards=defaultdict(list)
    for (town,label),groups in vill.items():wards[town].append(agg(q for no,p,q in groups))
    assert {d:agg(rows) for d,rows in wards.items()}==totals
    assert all(agg(r[3] for r in precincts.values())[i]==agg(totals.values())[i] for i in range(len(FIELDS)))
    official_regs={}
    for i,page in enumerate(pdftxt(e,'electorate'),1):
        for line in page.splitlines():
            if x:=re.match(r'^\s*(\S+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+',line):
                label=x[1]
                if label not in TOWNS:continue
                assert label not in official_regs
                n,male,female=[int(x[k].replace(',','')) for k in (2,3,4)]
                assert male+female==n
                official_regs[label]=(n,i)
    assert set(official_regs)==set(totals)
    assert all(official_regs[d][0]==n[-1] for d,n in totals.items())

    doc=json.loads(m.read_text());top=agg(totals.values()); rev={v:k for k,v in TOWNS.items()}
    c,=[x for x in doc['contests'] if x['contest_id']=='mayor:10013']
    towns={r['town']:r for r in doc['townProfiles'] if r['office']=='mayor' and r['county']=='屏东县'}
    assert set(towns)==set(rev)
    assert all(q[FIELDS.index(f)]==r[f] for q,r in [(top,c),*((totals[rev[t]],r) for t,r in towns.items())] for f in CORE)
    can=[r for r in doc['rows'] if r['type']=='mayor' and r['county']=='屏东县']
    assert len(can)==68 and len({(r['level'],r['town'],r['number']) for r in can})==68
    for r in can:
        q=top if r['level']=='county' else totals[rev[r['town']]]
        assert q[int(r['number'])-1]==r['votes']
    ids={r['number']:r['candidateId'] for r in can if r['level']=='county'}
    assert top[:5]==(169953,271019,440972,10918,451890) and top[-1]==670027
    rows=[(no,d,v,pn,*q,rate) for no,(d,v,pn,q,rate) in sorted(precincts.items())]
    data={}
    for i in range(0,len(rows),200):
        data[f'precincts-{i//200+1:02d}.csv']=emit(['station_code','town_raw','village_raw','pdf_page',*FIELDS,'turnout_percent'],rows[i:i+200])
    derived=[(town,v,','.join(n for n,_,_ in rr),'+'.join(map(str,sorted({p for _,p,_ in rr}))),*agg(q for _,_,q in rr)) for (town,v),rr in vill.items()]
    data['villages-derived.csv']=emit(['town_raw','village_raw','station_codes','physical_pdf_pages',*FIELDS],derived)
    summary={'contest_id':'mayor:10013','election_date':'2026-11-28','county_raw':'屏東縣','nature':'regular','base_main':BASE,
     'publication':'https://web.cec.gov.tw/ptec/article/66430','candidate_ids_by_number':ids,
     'sources':{k:{'url':'https://web.cec.gov.tw/api/file/'+i+'.pdf','sha256':d} for k,(i,d) in SOURCES.items()},
     'return_pdf_pages':[1,28],'town_electorate_pdf_page':{k:p for k,(n,p) in official_regs.items()},
     'county_totals':dict(zip(FIELDS,top,strict=True)),'precinct_rows':len(rows),'derived_village_rows':len(derived),'towns':len(totals),
     'precinct_candidate_cells':2*len(rows),'precinct_core_stat_cells':4*len(rows),
     'matched_main_candidate_totals':68,'matched_main_turnout_statistics':136,
     'scope_note':'County-magistrate original station labels; village totals are computed sums, not a separate original village table. Not an Indigenous-ballot station map.',
     'source_review':{'cec':'record; local original and official post-poll/pre-poll consistency; station arithmetic checked','nccu':'unchecked at station level','taiwanvotes':'unchecked at station level'}}
    data['evidence.json']=json.dumps(summary,ensure_ascii=False,indent=2)+'\n'
    return data,summary

p=argparse.ArgumentParser(description=__doc__)
for name in ('returns','electorate','history','out'):p.add_argument(name,type=Path)
p.add_argument('--check',action='store_true');a=p.parse_args()
data,s=build(a.returns,a.electorate,a.history)
a.out.mkdir(exist_ok=True,parents=True)
for k,v in data.items():
    f=a.out/k
    if a.check: assert f.read_text()==v,k
    else:f.write_text(v)
print({k:s[k] for k in ('precinct_rows','derived_village_rows','towns','precinct_candidate_cells','precinct_core_stat_cells','county_totals')})
