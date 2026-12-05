"""Verify Changhua's 1996 national assembly bulletin and NCCU results against main.
Inputs: NCCU candidate HTML nccu-vote3.html, NCCU district HTML nccu-d{1..4}.raw,
and election bulletin 1.pdf through 4.pdf. The bulletin fields below are visually transcribed.
"""
import argparse
import csv
import hashlib
import html
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import quote

FOLDER = '01選舉公報/09國大代表/085年/01區域/15彰化縣'
CEC = 'https://bulletin.cec.gov.tw/'
NCCU = 'https://vote.nccu.edu.tw/cec/'
ARCHIVE = 'https://catalog.digitalarchives.tw/item/00/60/99/20.html'
YUANLIN = 'https://www.chcg.gov.tw/TSO/yuanlin/07other/main.aspx?main_id=30945'
TRANSCRIPTS = [
 '張世良 男 J|吳綺美 女 K|陳明益 男 G|趙淑媛 女 K|溫錫金 男 K|王國章 男 B|邱志成 男 K|楊文彬 男 D|丁詠蓀 女 D',
 '陳重熙 男 K|陳進丁 男 K|陳美子 女 K|粘永和 男 D',
 '劉永福 男 K|劉楚傑 男 X|張良銘 男 J|游國相 男 P|陳麗伶 女 K|賴宗炘 男 K|賴儀松 男 D',
 '賴國安 男 B|謝東松 男 K|張勝華 男 K|陳繁雄 男 K|林勝利 男 D',
]
PARTY = dict(K='中國國民黨',D='民主進步黨',J='新黨',G='綠色本土清新黨',P='先進黨',X='無',B=None)
TERM = {
 (1,2): ('confirmed_current', '公報職業欄列國民大會代表，經歷同列第二屆代表。'),
 (1,7): ('term_role_corroborates_nccu', '經歷列第二屆國大代表，與政大逐人 Y 相符，公報未明寫現任。'),
 (1,8): ('prior_election_only', '經歷列1991年當選區域國大代表，不以當選推定投票日仍任職。'),
 (2,1): ('term_role_corroborates_nccu', '經歷列第二屆國大代表、第四次臨時會主席團主席，與政大逐人 Y 相符，未明寫現任。'),
 (2,3): ('dated_second_term_nccu_conflict', '公報經歷列二屆國大代表；國史館原件目錄1995-07-28 00:32:59列以該身份發言。政大逐人 N；待核1996-03-23前在任或離任記錄。'),
 (3,5): ('confirmed_current', '公報職業欄列國民大會代表，學經歷亦明列現任。'),
 (4,4): ('term_role_corroborates_nccu', '經歷列第二屆國民大會代表，與政大逐人 Y 相符，公報未明寫現任。'),
}

def table(path, width):
    doc=path.read_text(encoding='utf-8-sig')
    rows=[[html.unescape(re.sub('<[^>]*>', '', v)).strip()
           for v in re.findall(r'<td\b[^>]*>(.*?)</td>', tr, re.I|re.S)]
          for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>', doc, re.I|re.S)]
    assert len(rows[0]) == 2*width
    rows[0]=rows[0][width:]
    assert all(len(row)==width for row in rows)
    return rows

def source(url, path, locator):
    return dict(url=url, sha256=hashlib.sha256(path.read_bytes()).hexdigest(), locator=locator)

def index(entries):
    out=dict(entries)
    assert len(out)==len(entries), 'duplicate row'
    return out

def run(repo, originals, out):
    base=repo/'sources/history-expansion'
    raw=json.loads((base/'national-assembly-1996-regional-raw-reconciled.json').read_text())
    prof=json.loads((base/'national-assembly-1996-nccu-elected-profile-review.json').read_text())
    county='彰化縣'
    districts=[x for x in raw['districts'] if x['county']==county]
    agg=next(x for x in prof['counties'] if x['county']==county)
    assert [d['district'] for d in districts]==[f'{county}第{x}選區' for x in '一二三四']
    cand=originals/'nccu-vote3.html'
    nccu_rows=index([((v[0], int(v[2])), v) for v in table(cand,10)])
    assert len(nccu_rows)==420
    sources=dict(nccu_candidate=source(NCCU+'vote3.asp?pass1=K9AA%3EI8888888888iii%28%28',cand,'彰化縣第一至第四選區'),
                 term_archive=dict(url=ARCHIVE,locator='007-040101-00173-004；1995-07-28 00:32:59',evidence_type='original_record_catalog_metadata'),
                 yuanlin_rename=dict(url=YUANLIN,locator='歷史沿革；府民行字第1040247615號公告'))
    rows=[]; votes=[]; scope=[]
    for i,d in enumerate(districts,1):
        key=f'cec_{i}'
        sources[key]=source(CEC+quote(FOLDER+f'/{i:02d}彰化縣第{i}選區選舉國大代表.pdf',safe='/'),
                            originals/f'{i}.pdf','PDF p.1 上半版區域候選人')
        entries=TRANSCRIPTS[i-1].split('|')
        assert len(entries)==len(d['candidates'])
        names={}
        for number,entry in enumerate(entries,1):
            name,sex,party_code=entry.split()
            party=PARTY[party_code]
            c=next(x for x in d['candidates'] if x['number']==number)
            n=nccu_rows[d['district'],number]
            assert (name,sex,party or '無')==(c['name'],c['gender'],c['party'])
            assert (name,{'男':'M','女':'F'}[sex],'無黨籍及未經政黨推薦' if party in [None,'無'] else party,c['votes'],c['elected'])==(n[1],n[3],n[5],int(n[6]),n[8]=='Y')
            status,evidence=TERM.get((i,number),('not_independently_adjudicated',None))
            rows.append(dict(district=d['district'],district_code=d['code'],number=number,name=name,gender=sex,
                             bulletin_party_raw=party,bulletin_party_status={'X':'printed_none','B':'cell_blank'}.get(party_code,'printed_party'),
                             nccu_party_raw=n[5],existing_elected=c['elected'],existing_incumbent=c['incumbent'],
                             nccu_incumbent_raw=n[9],incumbency_evidence_status=status,incumbency_evidence=evidence,
                             proposed_incumbent=True if status=='confirmed_current' else None,
                             bulletin_source_key=key,bulletin_pdf_page=1,
                             additional_term_source_key='term_archive' if (i,number)==(2,3) else None))
            names[number]=name
        key=f'nccu_town_d{i}'
        f=originals/f'nccu-d{i}.raw'
        sources[key]=source(NCCU+'vote31.asp?pass1='+quote('K9AA>I>:8?8'+'9:;<'[i-1]+'888888',safe=''),f,'分鄉鎮候選人票表')
        observed={}
        for location,name,k,v,share in table(f,5):
            assert location.startswith(d['district'])
            displayed=location[len(d['district']):]; number=int(k)
            geo='員林鎮' if (i,displayed)==(3,'員林市') else displayed
            assert (geo,number) not in observed and name==names[number]
            observed[geo,number]=int(v)
            votes.append(dict(district=d['district'],town_source_raw=displayed,town_poll_day=geo,number=number,name=name,
                              nccu_votes=int(v),nccu_vote_share_raw=share,source_key=key,comparison='matches_existing'))
        existing=index([((t['town'],v['number']),v['votes']) for t in d['towns'] for v in t['votes']])
        assert observed==existing, f'{d["district"]} mismatch'
        assert all(sum(v for (_,k),v in observed.items() if k==c['number'])==c['votes'] for c in d['candidates'])
        assert all(sum(v for (j,_),v in observed.items() if j==t['town'])==t['valid_votes'] for t in d['towns'])
        scope.append(dict(district=d['district'],candidate_count=len(entries),town_count=len(d['towns']),
                          town_vote_cells_matched=len(existing),district_valid_votes=d['valid_votes'],
                          source_key=key,note='投票統計地區比對；不是法定選區公告。'))
    assert len(rows)==25 and Counter(r['gender'] for r in rows)=={'男':20,'女':5}
    assert sum(r['existing_elected'] for r in rows)==13
    assert Counter(r['bulletin_party_status'] for r in rows)=={'printed_party':22,'printed_none':1,'cell_blank':2}
    assert Counter(r['incumbency_evidence_status'] for r in rows)=={'confirmed_current':2,'term_role_corroborates_nccu':3,'dated_second_term_nccu_conflict':1,'prior_election_only':1,'not_independently_adjudicated':18}
    assert sum(r['nccu_incumbent_raw']=='Y' for r in rows)==5
    assert [len(votes),sum(x['town_count'] for x in scope),sum(x['district_valid_votes'] for x in scope)]==[160,26,617662]
    assert (agg['mirror']['incumbent'],sum(r['nccu_incumbent_raw']=='Y' and r['existing_elected'] for r in rows),
            agg['nccu']['incumbent'],sum(bool(r['proposed_incumbent'] and r['existing_elected']) for r in rows))==(0,1,2,1)
    m=dict(record_type='research_handoff_not_canonical',year=1996,polling_date='1996-03-23',election_type='national-assembly.regional',
           county=county,bulletin_index=CEC+'?dir='+quote(FOLDER,safe='/'),sources=sources,
           incumbent_elected_compare=dict(existing_mirror=0,nccu_candidate_table=1,nccu_county_aggregate=2,directly_confirmed=1),
           candidates=rows,town_comparison_summary=scope)
    out.mkdir(parents=True,exist_ok=True)
    (out/'candidate-evidence.json').write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    for file, data in [('candidate-evidence.csv',rows),('nccu-town-vote-crosscheck.csv',votes)]:
        path=out/file
        with path.open('w',encoding='utf-8',newline='') as f:
            w=csv.DictWriter(f,fieldnames=list(data[0]),lineterminator='\n')
            w.writeheader(); w.writerows(data)
        with path.open(encoding='utf-8',newline='') as f:
            assert list(csv.DictReader(f))==[{k:'' if v is None else str(v) for k,v in x.items()} for x in data]

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for arg in ['repo','originals','out']:
        p.add_argument(arg,type=Path)
    a=p.parse_args()
    run(a.repo,a.originals,a.out)
