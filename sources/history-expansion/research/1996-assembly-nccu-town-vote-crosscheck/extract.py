"""Verify 1996 regional town candidate results using locally saved NCCU pages.
Input nccu-vote3.html is the regional candidate table and provides 56 district links.
Each of the 48 covered district pages is named with the project's district code,
replacing pipes with hyphens, e.g. 01-000-01.html. Already handed-off pages are
excluded. No live fetch, approximate geographical join or unprinted-zero filling.
"""
import argparse
import csv
import hashlib
import html
import json
import re
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import quote

CANDIDATE_URL='https://vote.nccu.edu.tw/cec/vote3.asp?pass1=K9AA%3EI8888888888iii%28%28'
EXCLUDED={'彰化縣':89,'臺南市':90,'臺南縣':90}
ALIASES={
 ('03|005|01','頭份市'):('頭份鎮','頭份鎮','https://www.miaoli.gov.tw/News_Content2.aspx?n=285&s=31118','2015-10-05才改制為市。'),
 ('03|010|01','阿里山鄉'):('里山鄉','阿里山鄉','https://www.forest.gov.tw/file/80436#page=189','1989-03-01已改名阿里山鄉；鏡像少「阿」。'),
 ('03|013|01','三地門鄉'):('地門鄉','三地門鄉','https://tcmb.culture.tw/zh-tw/detail?id=624926&indexCode=Culture_Object','1992年已改名三地門鄉；鏡像少「三」。'),
}

def public_links(document):
    refs={}
    for href,name in re.findall(r'href="(vote31\.asp\?pass1=[^"]*)"[^>]*>(.*?)</a>',document,re.I|re.S):
        label=html.unescape(re.sub('<[^>]*>','',name)).strip()
        if not label.endswith(('縣','市','選區')):
            continue
        key=html.unescape(href).split('=',1)[1]
        url='https://vote.nccu.edu.tw/cec/vote31.asp?pass1='+quote(key,safe='')
        if label in refs:
            assert refs[label]==url, label
        refs[label]=url
    return refs

def table(document):
    assert all(s in html.unescape(document) for s in ['第 03 屆','國大代表選舉','85年03月23日'])
    rows=[[html.unescape(re.sub('<[^>]*>','',v)).strip()
           for v in re.findall(r'<td\b[^>]*>(.*?)</td>',t,re.I|re.S)]
          for t in re.findall(r'<tr\b[^>]*>(.*?)</tr>',document,re.I|re.S)]
    assert rows and len(rows[0])==10
    assert rows[0][:5]==['地區','姓名','號次','得票數','得票率']
    rows[0]=rows[0][5:]
    assert all(len(r)==5 for r in rows)
    return rows

def load(path):
    return json.loads(path.read_text(encoding='utf-8'))

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def run(repo,originals,out):
    raw_path=repo/'sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json'
    raw=load(raw_path)
    assert (raw['year'],raw['date'],raw['ballot'])==(1996,'1996-03-23','regional')
    top=(originals/'nccu-vote3.html').read_bytes()
    refs=public_links(top.decode('utf-8-sig'))
    assert len(refs)==len(raw['districts'])==56
    scopes=[]; rows=[]; unprinted=[]; aliases=[]
    for d in raw['districts']:
        county,code,district=d['county'],d['code'],d['district']
        if county in EXCLUDED:
            continue
        prefix=county if district==county+'選區' else district
        page=(originals/(code.replace('|','-')+'.html')).read_bytes()
        candidates={c['number']:c for c in d['candidates']}
        towns={t['town']:t for t in d['towns']}
        assert len(candidates)==len(d['candidates']) and len(towns)==len(d['towns'])
        existing={(t['town'],v['number']):v['votes'] for t in d['towns'] for v in t['votes']}
        assert len(existing)==sum(len(t['votes']) for t in d['towns'])
        observed={}; alias_rows=Counter(); town_votes=Counter(); cand_votes=Counter()
        for locality,name,number,votes,share in table(page.decode('utf-8-sig')):
            assert locality.startswith(prefix),(district,locality)
            label=locality.removeprefix(prefix)
            mirror,poll_day,_,_=ALIASES.get((code,label),(label,label,None,None))
            if mirror!=label:
                alias_rows[label]+=1
            n,v=int(number),int(votes)
            assert v>=0 and candidates[n]['name']==name,(code,label,n,name,candidates[n]['name'])
            assert (mirror,n) not in observed,(code,label,n)
            town=towns[mirror]
            observed[mirror,n]=v
            assert existing[mirror,n]==v,(code,label,n,existing[mirror,n],v)
            assert town['valid_votes']>0 and share.endswith('%')
            rounded=(Decimal(v)*100/town['valid_votes']).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
            assert Decimal(share[:-1])==rounded,(code,label,n,share,rounded)
            town_votes[mirror]+=v; cand_votes[n]+=v
            rows.append(dict(county=county,district=district,district_code=code,town_code=town['code'],
                             nccu_town_raw=label,mirror_town_raw=mirror,poll_day_town=poll_day,
                             candidate_number=n,candidate_name=name,nccu_votes=v,
                             nccu_share_raw=share,comparison='exact_votes_after_verified_join'))
        assert observed==existing,(district,'unmatched printed cell')
        assert set(town_votes)==set(towns)
        assert all(town_votes[name]==t['valid_votes'] for name,t in towns.items())
        assert all(cand_votes[n]==c['votes'] for n,c in candidates.items())
        assert sum(town_votes.values())==d['valid_votes']
        possible={(t,n) for t in towns for n in candidates}
        for t,n in sorted(possible-observed.keys()):
            unprinted.append(dict(district=district,district_code=code,town=towns[t]['town'],town_code=towns[t]['code'],
                                  number=n,name=candidates[n]['name'],value=None,status='not_printed_in_either_source'))
        for label,count in sorted(alias_rows.items()):
            mirror,poll_day,url,note=ALIASES[code,label]
            aliases.append(dict(district=district,district_code=code,nccu_town_raw=label,mirror_town_raw=mirror,
                                poll_day_town=poll_day,matched_cells=count,naming_source_url=url,note=note))
        scopes.append(dict(county=county,district=district,district_code=code,nccu_url=refs[prefix],
                           nccu_page_sha256=digest(page),towns=len(towns),candidates=len(candidates),
                           matched_vote_cells=len(observed),consistent_printed_percentages=len(observed),
                           unprinted_cells=len(possible-observed.keys()),valid_votes=d['valid_votes']))
    assert (len(scopes),len(rows),sum(d['towns'] for d in scopes),len(unprinted),len(aliases))==(48,2236,305,3,3)
    assert sum(d['candidates'] for d in scopes)==362
    for name in ['縣','市']: # Each covered county string denotes historical reporting jurisdiction.
        assert any(d['county'].endswith(name) for d in scopes)
    assert {(x['town'],x['number']) for x in unprinted}=={('霧臺鄉',2),('霧臺鄉',3),('春日鄉',6)}
    summary=dict(record_type='research_handoff_not_canonical',year=1996,poll_date=raw['date'],
                 election_type='national-assembly.regional',candidate_index_url=CANDIDATE_URL,candidate_index_sha256=digest(top),
                 existing_data_sha256=digest(raw_path.read_bytes()),excluded_prior_handoffs=EXCLUDED,
                 new_scope=dict(counties=len({d['county'] for d in scopes}),districts=len(scopes),towns=sum(d['towns'] for d in scopes),
                                candidates=sum(d['candidates'] for d in scopes),matched_printed_cells=len(rows)),
                 district_comparisons=scopes,verified_town_name_joins=aliases,unprinted_not_verified_as_zero=unprinted)
    out.mkdir(parents=True,exist_ok=True)
    (out/'verification-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    path=out/'nccu-town-vote-crosscheck.csv'
    with path.open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
        w.writeheader()
        w.writerows(rows)
    with path.open(encoding='utf-8',newline='') as f:
        assert list(csv.DictReader(f))==[{k:str(v) for k,v in row.items()} for row in rows]

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for f in ['repo','originals','out']:
        p.add_argument(f,type=Path)
    args=p.parse_args()
    run(args.repo,args.originals,args.out)
