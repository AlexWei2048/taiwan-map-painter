"""Reconcile Penghu county election commission's 2026 council Tables 2 and 3."""
import argparse
import hashlib
import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path

ARTICLE='https://web.cec.gov.tw/phec/article/66422'
SOURCES={
    'table2': ('cba39496-2356-4694-8163-c85aa8053805',
               'd2da2de59da386f58b7ec17a2ba5473c7539d64dd1b6af23582eb114bf68a7ba'),
    'table3': ('1262a878-b6ea-4529-b9b7-5ac58f1223f2',
               '66736ed4f2b6d1242829547df55783e89bae602459734f0c2e6a9f45d9b9b2b1')
}
NATIVE=['馬公市','湖西鄉','白沙鄉','西嶼鄉','望安鄉','七美鄉']
RUNTIME=['马公市','湖西乡','白沙乡','西屿乡','望安乡','七美乡']
COUNTS=[19,5,4,3,2,3]
FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes']


def read(path):
    return json.loads(path.read_text())


def parse(path,table):
    identifier, sha = SOURCES[table]
    assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
    pdf = subprocess.check_output(['pdftotext','-layout',str(path),'-'],text=True).split('\f')
    town, stations, pages = defaultdict(dict), defaultdict(dict), defaultdict(list)
    for i, page in enumerate(pdf,1):
        m=re.search(r'115年澎湖縣(?:縣市|議會)議員選舉第([1-6])選舉區',page)
        if not m:
            continue
        assert '115年11月28日' in page
        district=int(m[1])
        pages[district].append(i)
        numbers=re.findall(r'（(\d+)）',page)
        has_stats=bool(re.search(r'C\s*=\s*A\+B',page))
        for line in page.splitlines():
            if subtotal:=re.match(r'^\s*'+NATIVE[district-1]+r'\s+([\d,].+)$',line):
                data, row = town[district], subtotal[1]
            elif station:=re.match(r'^\s*\S+\s+(\d{4})\s+([\d,].+)$',line):
                assert table=='table3'
                data, row = stations[district,station[1]],station[2]
            else:
                continue
            cells = row.split()
            if has_stats:
                assert re.fullmatch(r'\d+\.\d{2}',cells.pop())
            vals=[int(v.replace(',','')) for v in cells]
            assert len(vals)==len(numbers)+7*has_stats,(table,i,line)
            assert not any(n in data for n in numbers)
            data.update(zip(numbers,vals))
            if has_stats:
                valid,invalid,cast,not_cast,issued,unused,reg=vals[-7:]
                assert not 'stats' in data
                assert valid+invalid==cast and cast+not_cast==issued and issued+unused==reg
                data['stats']=[reg,cast,valid,invalid]
    assert set(town)==set(range(1,7))
    return {'url':'https://web.cec.gov.tw/api/file/'+identifier+'.pdf','sha256':sha},pages,town,stations


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    for x in ['table2','table3','repo']:
        ap.add_argument(x,type=Path)
    ap.add_argument('--output',type=Path)
    a=ap.parse_args()
    s2,p2,t2,_=parse(a.table2,'table2')
    s3,p3,t3,stations=parse(a.table3,'table3')
    assert t2==t3
    assert [sum(d==i for d,_ in stations) for i in range(1,7)]==[54,23,16,12,10,6]
    assert sorted(int(k) for _,k in stations)==list(range(1,122))
    asset=read(a.repo/'assets/history-2026.json')
    existing={}
    for r in asset['rows']:
        if r['type']=='council' and r['county']=='澎湖县':
            d=int(re.search(r'第(\d)选举区',r['district'])[1])
            k=(d,r['level'],r['town'],r['number'])
            assert k not in existing
            existing[k]=r['votes']
    assert len(existing)==72
    st_dir=a.repo/'sources/election-2026/results-staging'
    st={r['contest_id']:r['towns'] for f in st_dir.glob('council-town-st*20261204.json')
        for r in read(f)['records'] if r['contest_id'].startswith('council:10016:')}
    rows=[]
    for i in range(1,7):
        cd=f'council:10016:{i:02d}'
        votes={str(n):t2[i][str(n)] for n in range(1,COUNTS[i-1]+1)}
        stats=t2[i]['stats']
        assert sum(votes.values())==stats[2]
        subset={k:record for (d,k),record in stations.items() if d==i}
        for record in subset.values():
            assert set(record)==set(votes)|{'stats'}
            assert record['stats'][2]==sum(record[n] for n in votes)
        assert [sum(record['stats'][j] for record in subset.values()) for j in range(4)]==stats
        assert {n:sum(record[n] for record in subset.values()) for n in votes}==votes
        native,runtime=NATIVE[i-1],RUNTIME[i-1]
        assert st[cd]=={native:stats}
        contest=next(x for x in asset['contests'] if x['contest_id']==cd)
        assert stats==[contest[k] for k in FIELDS]
        for n,v in votes.items():
            assert existing[i,'district','',n]==existing[i,'town',runtime,n]==v
        rows.append({'contest_id':cd,'town':runtime,'town_source_name':native,
                     'statistics':dict(zip(FIELDS,stats)),'candidate_votes_by_ballot':votes,
                     'table2Pages':p2[i],'table3Pages':p3[i],'precinctIds':sorted(subset)})
    tasks={r['field']:r['taskId'] for r in read(a.repo/'reports/backfill-task-library.json')['records']
           if r['year']==2026 and r['office']=='council' and r['county']=='澎湖县'
           and r['field'] in ('source_verification','geography_verification')}
    assert len(tasks)==2
    doc={'schemaVersion':1,'pollingDate':'2026-11-28','article':ARTICLE,'taskIds':tasks,
         'sources':{'table2':s2,'table3':s3},'precinctCount':len(stations),'matchingCandidateCells':len(existing),
         'townAndDistricts':rows}
    if a.output:
        a.output.write_text(json.dumps(doc,indent=2,ensure_ascii=False)+'\n')
    else:
        assert doc==read(Path(__file__).with_name('evidence.json'))
    print('Verified 121 stations; 6 town/district profiles and 72 candidate cells match.')


if __name__=='__main__':
    main()
