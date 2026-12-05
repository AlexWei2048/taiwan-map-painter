"""Reproduce direct NCCU verification plus local chronicle cross-checks."""
from collections import Counter,defaultdict
import csv
import hashlib
import html
import json
from pathlib import Path
import re
import sys

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
BASE=json.loads((ROOT/'assets/history-governor-1994.json').read_text())
STAGED=json.loads((ROOT/'sources/history-expansion/governor-1994-full-staging.json').read_text())
EVIDENCE=json.loads((HERE/'source-evidence.json').read_text())
SCOPE=['registered_voters','ballots_cast','valid_votes','invalid_votes']
HSINCHU={
    '东区':([270,6466,45809,101,23001],[105768,76551,75647,904]),
    '北区':([201,3712,33913,79,20043],[81588,58755,57948,807]),
    '香山区':([101,945,13660,57,9381],[34868,24524,24144,380]),
    '':([572,11123,93382,237,52425],[222224,159830,157739,2091]),
}
# Exact whole-name corrections for the two modernized labels used by the webpage.
ALIASES={'苗栗縣頭份市':'苗栗县頭份镇','彰化縣員林市':'彰化县員林镇'}
ORTHOGRAPHY=str.maketrans('區園東縣義臺蓮蘭鄉鎮雲','区园东县义台莲兰乡镇云')

def read_table(raw):
    for row in re.findall(r'<tr\b[^>]*>(.*?)(?=<tr\b|</table>)',raw.decode('utf-8'),re.I|re.S):
        cols=[' '.join(html.unescape(re.sub(r'<[^>]+>',' ',c)).split())
              for c in re.split(r'<td\b[^>]*>',row,flags=re.I)[1:]]
        if cols:
            yield cols

def run(root):
    def source(file):
        obj=next(x for x in EVIDENCE['downloads'] if x['filename']==file)
        data=(root/file).read_bytes()
        assert hashlib.sha256(data).hexdigest()==obj['sha256']
        return data
    groups=defaultdict(dict)
    for place,name,number,votes,pct in list(read_table(source('nccu-county.html')))[1:]:
        k=ALIASES.get(place,place.translate(ORTHOGRAPHY))
        assert int(number) not in groups[k]
        assert name==EVIDENCE['candidate_names_traditional'][int(number)-1]
        groups[k][int(number)]=int(votes)
    towns={p['county']+p['town']:p for p in STAGED['towns']}
    assert len(groups)==len(towns)==336 and set(groups)==set(towns)
    active=Counter(); skipped=defaultdict(list)
    for k,direct in groups.items():
        g=towns[k]; expected={x['number']:x['votes'] for x in g['votes']}
        for n,x in expected.items():
            if n not in direct:
                assert x==0
                skipped[g['county']].append((g['town'],n))
            else:
                assert direct[n]==x
                active[g['county']]+=1
    assert sum(active.values())==1677
    assert dict(skipped)=={'宜兰县':[('大同乡',1)],'高雄县':[('茂林乡',1)],'屏东县':[('霧台乡',1)]}
    for (_,name,num,sex,_,party,votes,pct,elected,inc),c in zip(list(read_table(source('nccu-national.html')))[1:],BASE['candidacies'],strict=True):
        n=int(num)
        assert n==int(c['ballot_number']) and name==EVIDENCE['candidate_names_traditional'][n-1]
        assert int(votes)==c['votes'] and (elected=='Y')==c['elected_official'] and (inc=='Y')==c['incumbent_at_election']
        pmap={'無黨籍及未經政黨推薦':'无党籍','新黨':'新党','中國國民黨':'中国国民党','民主進步黨':'民主进步党'}
        assert pmap[party]==c['party_name'] and sex=='M' and c['gender']=='男'
    baisha=list(read_table(source('nccu-baisha.html')))[1:]
    assert len(baisha)==15 and sum(int(r[3]) for r in baisha)==groups['澎湖县白沙乡'][2]==68
    assert all(r[0].startswith('澎湖縣白沙鄉') and r[1:3]==['朱高正','02'] for r in baisha)
    for x in EVIDENCE['chronicle_scans']:
        b=source(x['filename'])
        assert b[:2]==b'\xff\xd8' and b[-2:]==b'\xff\xd9'
    compare=[]
    for k,(printed,stats) in HSINCHU.items():
        vote_rows=sorted((r for r in BASE['rows'] if r['county']=='新竹市' and r['town']==k),key=lambda x:int(x['number']))
        current=next(r for r in BASE['townProfiles' if k else 'countyProfiles']
                     if r['county']=='新竹市' and r.get('town','')==k)
        assert [r['votes'] for r in vote_rows]==printed
        assert [current[f] for f in SCOPE]==stats and stats[0]>=stats[1]==sum(stats[2:])
        assert sum(printed)==stats[2]
        if k:
            assert list(groups['新竹市'+k].values())!=[] and [groups['新竹市'+k][n] for n in range(1,6)]==printed
        compare.append(['新竹市',k,*printed,*stats])
    assert [sum(r[i] for r in compare[:3]) for i in range(2,11)]==compare[-1][2:]
    with (HERE/'county-verification-summary.csv').open(encoding='utf-8',newline='') as f:
        existing=list(csv.reader(f))
    rows=[['county','towns','votes_explicit_matched','omitted_zero_rows']]
    for c in sorted(active):
        rows.append([c,str(sum(t['county']==c for t in towns.values())),str(active[c]),str(len(skipped[c]))])
    assert len(rows)==22
    if '--write' in sys.argv:
        with (HERE/'county-verification-summary.csv').open('w',encoding='utf-8',newline='') as f:
            csv.writer(f,lineterminator='\n').writerows(rows)
    else:
        assert existing==rows
    print('336 town keys / 1,677 direct vote matches; 3 blanks preserved; Baisha 15 villages sum to 68; Hsinchu 36 local cells match')

if __name__=='__main__':
    run(Path(sys.argv[1]))
