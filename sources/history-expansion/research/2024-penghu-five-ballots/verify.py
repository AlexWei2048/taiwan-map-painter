"""Verify county and township returns from five 2024 Penghu originals (pdftotext)."""
import argparse
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
from subprocess import check_output

SOURCES={
 'pres':('8d861ffb-f626-4971-b12c-ed44d2d0e352','39d533c025c2fa14177ea7d8f2f721b4ffe0ef1c73237c538973f2e0fe312dad',3,59575),
 'reg':('101ce19b-19c0-448b-aff5-4b643772ba08','ee815e64322ad4052144c8be1a65f105822e3918d049093ee1841b1c82c4ee08',3,59574),
 'party':('e7d908bc-97cf-4fd3-9dcd-f3f28d047f09','72bea2f9628ff1785d520de3e106892326d9ca7a41c55d3a7a0591d4596783a1',16,59574),
 'pla':('66f9d4ff-faa4-4714-b140-d787f6fb2d05','a209abaee4d60151832cb63e643e48378f8aeebb6e4048b04300c141dc24b26e',9,59574),
 'mou':('566a6ba9-e0d1-40e0-a75c-b9384f8cee30','5aec24b2345d89454c855f3b0b93562da8ec3f18360067e7ed222c2e0555b376',10,59574)
}
TOWNS=dict(zip(['總計','馬公市','湖西鄉','白沙鄉','西嶼鄉','望安鄉','七美鄉'],
               ['','马公市','湖西乡','白沙乡','西屿乡','望安乡','七美乡']))
PARTIES=['小民参政欧巴桑联盟','台湾绿党','台湾双语无法党','台湾基进','中华统一促进党','民主进步党',
         '制度救世岛','时代力量','中国国民党','司法改革党','新党','台湾民众党','台湾维新',
         '亲民党','人民最大党','台湾团结联盟']
BALLOT={'pres':'president','reg':'regional','pla':'plains','mou':'mountain','party':'party'}
FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes']


def read(file):
    return json.loads(file.read_text())


def parse(file,kind):
    id, expected_sha, n, article=SOURCES[kind]
    assert sha256(file.read_bytes()).hexdigest()==expected_sha
    pdf=check_output(['pdftotext','-layout',str(file),'-'],text=True)
    data, pages=defaultdict(list), []
    headings=[]
    pattern=r'^\s*(總\s*計|'+'|'.join(list(TOWNS)[1:])+r')\s+([\d,].+?)\s*$'
    for i,page in enumerate(pdf.split('\f'),1):
        if not page.strip():
            continue
        assert re.search(r'113年01月13日',page)
        pages.append(i)
        headings+=re.findall(r'（\s*(\d+)\s*）',page)
        for line in page.splitlines():
            if m:=re.match(pattern,line):
                key=re.sub(r'\s','',m[1])
                vals=m[2].split()
                if re.fullmatch(r'\d+\.\d{2}',vals[-1]):
                    vals.pop()
                data[key]+= [int(i.replace(',','')) for i in vals]
    if kind!='pres':
        assert [int(i) for i in headings]==list(range(1,n+1)), (kind,headings)
    else:
        assert '柯文哲' in pdf and '賴清德' in pdf and '侯友宜' in pdf
    assert set(data)==set(TOWNS)
    assert [sum(x) for x in zip(*(data[k] for k in list(TOWNS)[1:]),strict=True)]==data['總計']
    rows=[]
    for town,values in data.items():
        assert len(values)==n+7,(kind,town,values)
        raw_votes=values[:n]
        valid,invalid,cast,not_voted,issued,unused,registered=values[-7:]
        assert sum(raw_votes)==valid and cast==valid+invalid and issued==cast+not_voted and registered==issued+unused
        rows.append({'town':TOWNS[town],'town_original':town,'votes_in_ballot_order':raw_votes,
                    'statistics':dict(zip(FIELDS,[registered,cast,valid,invalid])),
                    'received_not_cast_original':not_voted})
    return {'article':f'https://web.cec.gov.tw/phec/article/{article}','url':f'https://web.cec.gov.tw/api/file/{id}.pdf',
            'sha256':expected_sha,'pages':pages,'rows':rows}


def verify(doc,repo,kind):
    is_pres=kind=='pres'
    asset=read(repo/('assets/history-president-2024.json' if is_pres else 'assets/history-legislative-2024.json'))
    if not is_pres:
        stats=read(repo/'assets/history-legislative-turnout-2024.json')['ballots'][BALLOT[kind]]
    comparison=[]
    for row in doc['rows']:
        town=row['town']
        level='town' if town else 'county'
        votes={ (x['party'] if kind=='party' else x['number']):x['votes'] for x in asset['rows']
                if x['county']=='澎湖县' and x['town']==town and x['level']==level and
                  x['electorate']==('regional' if is_pres else BALLOT[kind])}
        expected=row['votes_in_ballot_order']
        keys=PARTIES if kind=='party' else [str(i) for i in range(1,len(expected)+1)]
        assert set(votes)==set(keys),(kind,town,votes)
        assert [votes[k] for k in keys]==expected,(kind,town,votes,expected)
        if is_pres:
            ref=next(x for x in asset['townProfiles'] if x['county']=='澎湖县' and x['town']==town) if town else next(
                x for x in asset['contests'] if x['county_name']=='澎湖县')
            baseline=[ref[k] for k in FIELDS]
        else:
            baseline=stats['town']['澎湖县'][town] if town else stats['county']['澎湖县']
        assert baseline==list(row['statistics'].values()), (kind,town,baseline,row)
    return sum(len(r['votes_in_ballot_order']) for r in doc['rows'])


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('originals',type=Path)
    p.add_argument('repo',type=Path)
    p.add_argument('--output',type=Path)
    a=p.parse_args()
    doc={'schemaVersion':1,'county':'澎湖县','electionDate':'2024-01-13','party_order':PARTIES,'ballots':{}}
    for k in SOURCES:
        data=parse(a.originals/(k+'.pdf'),k)
        data['matched_vote_cells']=verify(data,a.repo,k)
        doc['ballots'][BALLOT[k]]=data
    tasks=read(a.repo/'reports/backfill-task-library.json')['records']
    doc['taskIds']=[r['taskId'] for r in tasks if r['year']==2024 and r['county']=='澎湖县' and
                    r['office'] in ('president','legislative') and r['field'] in ('geography_verification','source_verification')]
    assert len(doc['taskIds'])==4
    if a.output:
        a.output.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n')
    else:
        assert doc==read(Path(__file__).with_name('evidence.json'))
    print('Verified',sum(b['matched_vote_cells'] for b in doc['ballots'].values()),
          'county/town vote cells and 35 groups of four turnout fields.')


if __name__=='__main__':
    main()
