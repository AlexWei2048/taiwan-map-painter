"""Transcribe the Hsinchu city 1994 provincial minority returns in city chronicle
table 3-10, and verify ballot identities in the CEC election bulletin. No turnout
values or legal seats are inferred. Input filenames 871..875 are download aliases;
the printed page numbers are independently recorded in CHRONICLE.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
from urllib.parse import quote

CHRONICLE='https://tcmb.culture.tw/zh-tw/detail?id=167270&indexCode=Culture_Object'
IMAGE='https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/'
BULLETIN='https://bulletin.cec.gov.tw/'+quote('01選舉公報/08省議員/083年/22原住民省議員.pdf',safe='/')
HINTS={
 'plains-north':[('黃金文','男','民主進步黨',None),('楊仁福','男','中國國民黨','PDF p.1 職業明列現任省議員')],
 'plains-south':[('林昌榮','男',None,None),('胡德夫','男',None,None),('林正二','男','中國國民黨',None)],
 'mountain':[('林福喜','男',None,None),('黃金英','男',None,None),('古春玉','女','民主進步黨',None),
             ('林春德','男','中國國民黨','PDF p.2 經歷明列現任第九屆省議員'),
             ('曾華德','男','中國國民黨','PDF p.1 及 p.2 職業明列省議員')],
}
TOWN_DATA={
 '東區':([44531,28673],[10,20],[4,3,13,27,12]),
 '北區':([32906,23643],[10,40],[3,1,10,16,12]),
 '香山區':([13839,9815],[4,89],[5,0,7,16,2]),
}
CITY_PRINT={'plains-north':[24,149],'mountain':[12,4,30,59,26]}

def dload(p):
    return json.loads(p.read_text(encoding='utf-8'))

def source(url,path,**fields):
    return dict(url=url,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),**fields)

def run(repo,orig,out):
    base=repo/'sources/history-expansion'
    minority=dload(base/'provincial-council-1994-minority-raw-reconciled.json')
    regional=dload(base/'provincial-council-1994-regional-raw-reconciled.json')
    mirror={x['code']:x for x in minority['districts']}
    city=next(d for d in regional['districts'] if d['county']=='新竹市')
    sources={'cec':source(BULLETIN,orig/'minority.pdf',type='official_election_bulletins',pages={'plains-north':[1],'plains-south':[2],'mountain':[1,2]}),
             'city_chronicle_index':dict(url=CHRONICLE,type='hsinchu_city_government_chronicle')}
    pages={871:875,872:871,873:874,874:872,875:873}
    for line in (orig/'chronicle-scan-index.txt').read_text().splitlines():
        local,uri=line.split()
        data=orig/(local+'.jpg')
        assert data.read_bytes().endswith(bytes([255, 217])), 'partial JPEG: '+str(data)
        page=pages[int(local)]
        sources[f'city_chronicle_{page}']=source(IMAGE+uri,data,printed_page=page)
    roster=[]
    for tag,people in HINTS.items():
        assert len(people)==len(mirror[tag]['candidates'])
        for num,(name,gender,party,incumbency) in enumerate(people,1):
            c=mirror[tag]['candidates'][num-1]
            assert (c['number'],c['name'],c['gender'],c['party'])==(num,name,gender,party or '無')
            assert not incumbency or c['incumbent'] is True
            roster.append(dict(ballot_code=tag,number=num,name=name,bulletin_gender=gender,
                               bulletin_party_raw=party,bulletin_party_status='printed_party' if party else 'cell_blank',
                               bulletin_explicit_current_evidence=incumbency,mirror_current_raw=c['incumbent'],
                               source_key='cec',pdf_pages=sources['cec']['pages'][tag]))
    rows=[]; groups=[]
    for tag,index in [('plains-north',1),('mountain',2)]:
        members=mirror[tag]['candidates']
        city_sums=[sum(sets[index][i] for sets in TOWN_DATA.values()) for i in range(len(members))]
        assert city_sums==CITY_PRINT[tag]
        totals=[]
        for county_town in city['towns']:
            town=county_town['town']; regional_existing=[x['votes'] for x in county_town['votes']]
            assert TOWN_DATA[town][0]==regional_existing # same table, independent comparison only
            vs=TOWN_DATA[town][index]
            assert len(vs)==len(members) and all(x>=0 for x in vs)
            totals.append(dict(town=town,reference_regional_town_code=county_town['code'],
                               valid_votes_derived=sum(vs),registered_voters=None,ballots_cast=None,invalid_votes=None))
            rows.extend(dict(county='新竹市',town=town,reference_regional_town_code=county_town['code'],ballot_code=tag,
                             number=i,name=c['name'],votes=v,source_key='city_chronicle_874',
                             printed_page=874,locator='表3-10',zero_status='printed_zero' if v==0 else 'nonzero')
                        for i,(c,v) in enumerate(zip(members,vs),1))
        assert all(v<=c['votes'] for c,v in zip(members,city_sums))
        assert sum(g['valid_votes_derived'] for g in totals)==sum(city_sums)<=mirror[tag]['valid_votes']
        groups.append(dict(ballot_code=tag,reporting_geography='新竹市',geography_role='local_reporting_not_legal_district',
                           votes_city_printed=city_sums,valid_votes_derived_from_candidates=sum(city_sums),
                           registered_voters=None,ballots_cast=None,invalid_votes=None,reporting_towns=totals,
                           source_key='city_chronicle_874',county_summary_corroboration='city_chronicle_875'))
    city_stats=dict(registered_voters=220070,ballots_cast=158699,valid_votes=153407,invalid_votes=5292)
    assert all(city[k]==v for k,v in city_stats.items())
    assert [c['votes'] for c in city['candidates']]==[91276,62131]
    assert len(rows)==21 and len(roster)==10
    assert sum(x['bulletin_explicit_current_evidence'] is not None for x in roster)==3
    assert [g['valid_votes_derived_from_candidates'] for g in groups]==[173,131]
    assert [(x['town'],x['ballot_code'],x['number']) for x in rows if x['votes']==0]==[('香山區','mountain',2)]
    out.mkdir(parents=True,exist_ok=True)
    obj=dict(record_type='research_handoff_not_canonical',year=1994,polling_date='1994-12-03',
             office='provincial-council',county='新竹市',sources=sources,minority_roster_bulletin=roster,
             new_local_minority_returns=groups,existing_regional_reconciliation=dict(source_key='city_chronicle_873',
                 town_vote_source_key='city_chronicle_874',vote_cells=6,city_candidate_totals=[91276,62131],statistics=city_stats),
             notes=['表3-10標題明列第十屆，章節、候選人、區域票與當屆現有資料相符；表下注記民國79年且題及第九屆，與正文不一致，保留誤引待復核。',
                    '印頁872正文將黃金文、楊仁福的政黨敘述次序對調；公報、原表3-7欄及印頁875相符，不採敘述倒序。',
                    '少數民族地方有效票僅由表列完整候選票相加，不以區域票統計替代。地方一律不給席次或當選標記。'])
    (out/'verification-evidence.json').write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    p=out/'hsinchu-minority-town-returns.csv'
    with p.open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
    with p.open(encoding='utf-8',newline='') as f:
        assert list(csv.DictReader(f))==[{k:str(v) for k,v in x.items()} for x in rows]

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for k in ['repo','originals','out']:p.add_argument(k,type=Path)
    a=p.parse_args();run(a.repo,a.originals,a.out)
