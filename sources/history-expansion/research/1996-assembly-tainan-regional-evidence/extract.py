"""Verify the former Tainan city and county 1996 national assembly bulletin and NCCU results against main.
Inputs: NCCU candidate HTML nccu-vote3.html, NCCU district HTML {city,county}{1,2}.html,
election bulletin {city,county}{1,2}.pdf, and the school publication bmsh.pdf. The bulletin fields below are visually transcribed.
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

CEC='https://bulletin.cec.gov.tw/'
NCCU='https://vote.nccu.edu.tw/cec/'
FOLDER='01選舉公報/09國大代表/085年/01區域/'
ARCHIVE='https://catalog.digitalarchives.tw/item/00/60/99/20.html'
ALUMNI='https://www.bmsh.tn.edu.tw/uploads/1645143981158FssORldt.pdf'
TRANSCRIPTS={
 'city1':'王明隆 男 K|陳進益 男 B|徐守志 男 K|賴清德 男 D|唐碧娥 女 D|陳進成 男 J',
 'city2':'吳映卿 女 K|林瑞成 男 K|林正國 男 B|錢橙山 男 B|李金憶 男 D|涂韶芳 女 D|高家俊 男 J|王國清 男 K|白海立 男 B',
 'county1':'翁章梁 男 D|徐志仁 男 J|顏耀星 男 K|劉輝雄 男 X|謝清文 男 D|洪秀菊 女 K|翁興旺 男 K|黃偉哲 男 D|楊榮明 男 K',
 'county2':'侯水盛 男 D|吳俊明 男 D|李榮堂 男 K|陳進發 男 D|仉桂美 女 J|王湘莉 女 B|王振廷 男 K|林岡欽 男 B|盧憶萱 女 K',
}
PARTY=dict(K='中國國民黨',D='民主進步黨',J='新黨',X='無',B=None)
ALIASES={'西區':'區西區','北區':'區北區'}
CITY_SCOPE={'city1':['東區','南區','中區','安平區'],'city2':['西區','北區','安南區']}
INCUMBENT={
 ('county1',4):('confirmed_current','公報學經歷明列現任國大代表；國史館原件目錄亦載1995-07-28以代表身分發言。'),
 ('county1',7):('corroborated_reelection','公報履歷列第二屆國民大會代表；政大逐人為Y；北門高中校史資料明載1996年連任第三屆。'),
 ('county2',7):('term_role_corroborates_nccu','公報履歷列第二屆國民大會代表，政大逐人為Y；未明寫仍在任。'),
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
    cand=originals/'nccu-vote3.html'
    nccu=index([((v[0],int(v[2])),v) for v in table(cand,10)])
    assert len(nccu)==420
    sources=dict(nccu_candidate=source(NCCU+'vote3.asp?pass1=K9AA%3EI8888888888iii%28%28',cand,'臺南市縣第一、第二選區'),
                 alumni_reelection=source(ALUMNI,originals/'bmsh.pdf','PDF p.12／印頁12，翁興旺條'),
                 term_archive=dict(url=ARCHIVE,locator='007-040101-00173-004；1995-07-28 00:12:16',evidence_type='original_record_catalog_metadata'))
    rows=[]; votes=[]; scopes=[]
    for k,transcript in TRANSCRIPTS.items():
        city=k.startswith('city')
        county='臺南市' if city else '臺南縣'
        i=int(k[-1])
        district=county+'第'+'一二'[i-1]+'選區'
        d=next(x for x in raw['districts'] if x['district']==district)
        folder=('05' if city else '21')+county
        cec_key=f'cec_{k}'
        sources[cec_key]=source(CEC+quote(FOLDER+folder+f'/{i:02d}{county}第{i}選區選舉國大代表.pdf',safe='/'),
                                originals/f'{k}.pdf','PDF p.1 區域候選人')
        entries=transcript.split('|')
        assert len(entries)==len(d['candidates'])
        names={}
        for number,entry in enumerate(entries,1):
            printed,sex,pcode=entry.split()
            party=PARTY[pcode]
            c=next(x for x in d['candidates'] if x['number']==number)
            n=nccu[district,number]
            assert (sex,party or '無')==(c['gender'],c['party'])
            assert (c['name'],{'男':'M','女':'F'}[sex],c['votes'],c['elected'])==(n[1],n[3],int(n[6]),n[8]=='Y')
            if (k,number)==('city2',5):
                assert (printed,c['name'])==('李金憶','李金億')
                name_status='ballot_bulletin_variant_keep_both'
            else:
                assert printed==c['name']
                name_status='exact'
            if (k,number)==('county1',2):
                assert (party,n[5])==('新黨','民主進步黨')
                party_status='previously_reported_pr87'
            else:
                assert ('無黨籍及未經政黨推薦' if pcode in ['X','B'] else party)==n[5]
                party_status={'X':'printed_none','B':'cell_blank'}.get(pcode,'printed_party')
            status,evidence=INCUMBENT.get((k,number),('not_independently_adjudicated',None))
            rows.append(dict(county=county,district=district,district_code=d['code'],number=number,bulletin_name_raw=printed,
                             existing_name=c['name'],nccu_name_raw=n[1],name_status=name_status,gender=sex,bulletin_party_raw=party,
                             party_evidence_status=party_status,nccu_party_raw=n[5],existing_elected=c['elected'],existing_incumbent=c['incumbent'],
                             nccu_incumbent_raw=n[9],incumbency_evidence_status=status,incumbency_evidence=evidence,
                             proposed_incumbent=True if status in {'confirmed_current','corroborated_reelection'} else None,
                             bulletin_source_key=cec_key,bulletin_pdf_page=1,
                             additional_source_key={'confirmed_current':'term_archive','corroborated_reelection':'alumni_reelection'}.get(status)))
            names[number]=c['name']
        key=f'nccu_town_{k}'
        code=':9' if city else '99'
        html_file=originals/f'{k}.html'
        sources[key]=source(NCCU+'vote31.asp?pass1='+quote('K9AA>I>:'+code+'8'+chr(56+i)+'888888',safe=''),html_file,'分鄉鎮市區候選人票表')
        observed={}
        for location,name,n,v,share in table(html_file,5):
            assert location.startswith(district)
            label=location[len(district):]; number=int(n)
            join=ALIASES.get(label,label) if k=='city2' else label
            assert (join,number) not in observed and name==names[number]
            observed[join,number]=int(v)
            votes.append(dict(county=county,district=district,town_nccu_raw=label,town_existing_raw=join,number=number,name=name,
                              nccu_votes=int(v),nccu_vote_share_raw=share,source_key=key,status='matches_existing'))
        existing=index([((t['town'],v['number']),v['votes']) for t in d['towns'] for v in t['votes']])
        assert existing==observed, district
        assert sum(observed.values())==d['valid_votes']
        assert all(sum(v for (_,n),v in observed.items() if n==c['number'])==c['votes'] for c in d['candidates'])
        assert all(sum(v for (j,_),v in observed.items() if j==t['town'])==t['valid_votes'] for t in d['towns'])
        scope=CITY_SCOPE.get(k)
        if scope:
            assert {ALIASES.get(n,n) for n in scope}=={t['town'] for t in d['towns']}
        scopes.append(dict(district=district,district_code=d['code'],candidate_count=len(entries),towns=len(d['towns']),
                           district_valid_votes=d['valid_votes'],town_vote_cells_matched=len(observed),bulletin_scope_raw=scope,
                           bulletin_scope_source_key=cec_key if scope else None,town_vote_source_key=key))
    assert len(rows)==33 and Counter(r['gender'] for r in rows)=={'男':26,'女':7}
    assert Counter(r['party_evidence_status'] for r in rows)=={'printed_party':25,'previously_reported_pr87':1,'printed_none':1,'cell_blank':6}
    assert [x['town_vote_cells_matched'] for x in scopes]==[24,27,153,126]
    assert len(votes)==330 and sum(x['towns'] for x in scopes)==38
    aggregates={}
    for county in ['臺南市','臺南縣']:
        agg=next(x for x in prof['counties'] if x['county']==county)
        elected=[r for r in rows if r['county']==county and r['existing_elected']]
        aggregates[county]=dict(mirror=sum(r['existing_incumbent'] for r in elected),
                                nccu_candidate=sum(r['nccu_incumbent_raw']=='Y' for r in elected),
                                nccu_summary=agg['nccu']['incumbent'],
                                bulletin_direct=sum(r['incumbency_evidence_status']=='confirmed_current' for r in elected),
                                corroborated_reelection=sum(r['incumbency_evidence_status']=='corroborated_reelection' for r in elected))
    assert aggregates=={'臺南市':dict(mirror=0,nccu_candidate=0,nccu_summary=1,bulletin_direct=0,corroborated_reelection=0),
                        '臺南縣':dict(mirror=0,nccu_candidate=1,nccu_summary=2,bulletin_direct=0,corroborated_reelection=1)}
    m=dict(record_type='research_handoff_not_canonical',year=1996,election_type='national-assembly.regional',polling_date='1996-03-23',
           sources=sources,incumbent_elected_aggregate=aggregates,candidates=rows,district_evidence=scopes)
    out.mkdir(parents=True,exist_ok=True)
    (out/'candidate-evidence.json').write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    for file,data in [('candidate-evidence.csv',rows),('nccu-town-vote-crosscheck.csv',votes)]:
        p=out/file
        with p.open('w',encoding='utf-8',newline='') as f:
            w=csv.DictWriter(f,fieldnames=list(data[0]),lineterminator='\n')
            w.writeheader(); w.writerows(data)
        with p.open(encoding='utf-8',newline='') as f:
            assert list(csv.DictReader(f))==[{k:'' if v is None else str(v) for k,v in r.items()} for r in data]

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['repo','originals','out']:
        p.add_argument(name,type=Path)
    args=p.parse_args()
    run(args.repo,args.originals,args.out)
