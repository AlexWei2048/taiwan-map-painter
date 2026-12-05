"""Transcribe Hsinchu city 1989 provincial council municipal results (chs. pp. 868–871).
The scope is one reporting city, not a new minority legal contest. The city book
is reprinted evidence and must not be represented as the signed original returns.
"""
import argparse
import csv
import hashlib
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

CHRONICLE='https://tcmb.culture.tw/zh-tw/detail?id=167269&indexCode=Culture_Object'
PAGES={1:870,2:867,3:871,4:869,5:868}
DATA={
 'regional': ('新竹市',[198671,139193,134696,4497],[
  ('張蔡美','女','中國國民黨','中國國民黨',85391,'63.40%',True),
  ('吳漢奇','男',None,'無',3364,'2.50%',False),
  ('魏秀珍','女','民主進步黨推薦','民主進步黨推薦',45941,'34.11%',False)]),
 'plains-north': ('平地山胞（北區）',[120,57,54,3],[
  ('楊仁福','男','中國國民黨','中國國民黨',46,None,None),
  ('鄭皓銘','男','無','無',8,None,None)]),
 'mountain': ('山地山胞',[165,93,85,8],[
  ('翁文德','男','中國國民黨','中國國民黨',26,None,None),
  ('黃修榮','男',None,None,20,None,None),
  ('林春德','男','中國國民黨','中國國民黨',19,None,None),
  ('林振忠','男','無','無',13,None,None),
  ('曾華德','男','中國國民黨','中國國民黨',7,None,None)]),
}
FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes']

def read(p):
    return json.loads(p.read_text(encoding='utf-8'))

def run(repo,originals,out):
    base=repo/'sources/history-expansion'
    project=read(base/'provincial-council-1989-secondary-staging.json')
    prior=read(base/'provincial-council-1989-1994-incumbency-review.json')
    prior89=next(d for d in prior['elections'] if d['year']==1989)
    incumbent_ref={(x['district'],x['number']):x for x in prior89['rosterMatches']}
    sources={'index':dict(url=CHRONICLE,type='hsinchu_city_government_chronicle')}
    for line in (originals/'urls.txt').read_text().splitlines():
        f,url=line.split()
        data=(originals/(f+'.jpg')).read_bytes()
        assert data.endswith(bytes([255,217])), 'incomplete scan '+f
        n=PAGES[int(f)]
        sources[f'chronicle_{n}']=dict(url=url,printed_page=n,sha256=hashlib.sha256(data).hexdigest())
    groups=[]; votes=[];
    for ballot,(district,raw_stats,cands) in DATA.items():
        region=ballot=='regional'
        canonical=next(x for x in project['contests'] if x['district']==district)
        stats=dict(zip(FIELDS,raw_stats))
        assert stats['registered_voters']>=stats['ballots_cast']==stats['valid_votes']+stats['invalid_votes']
        assert stats['valid_votes']==sum(x[4] for x in cands)
        assert len(cands)==len(canonical['candidates'])
        if region:
            assert stats==canonical['statistics']
        else:
            assert all(0<=v<=canonical['statistics'][k] for k,v in stats.items())
        ids=[]
        for n,(name,sex,roster_party,result_party,votes_raw,share,winner) in enumerate(cands,1):
            ref=canonical['candidates'][n-1]
            assert (n,name)==(ref['number'],ref['name'])
            label=(result_party or '無').removesuffix('推薦')
            assert label==('無' if ref['party_as_listed']=='無黨籍' else ref['party_as_listed'])
            assert ref['gender'] is None
            if region:
                assert (votes_raw,winner)==(ref['votes'],ref['elected'])
                assert Decimal(share[:-1])==(100*Decimal(votes_raw)/stats['valid_votes']).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
            else:
                assert 0<=votes_raw<=ref['votes'] and winner is None
            source='chronicle_870' if region else 'chronicle_871'
            # This occupational evidence corroborates a prior-term roster;
            # not an independently inspected 1989 polling-day incumbent register.
            observed='省議員' if name=='楊仁福' else None
            if observed:
                assert incumbent_ref[district,n]['incumbencyReference'] is True
            ids.append(dict(number=n,name=name,gender=sex,previous_staging_gender=ref['gender'],roster_party_as_printed=roster_party,
                            results_recommendation_as_printed=result_party,
                            results_recommendation_state='blank' if result_party is None else ('printed_none' if result_party=='無' else 'printed_party'),
                            roster_source_key='chronicle_868' if region else 'chronicle_869',
                            gender_recommendation_source_key=source,occupation_evidence=observed,
                            official_polling_day_incumbent_verified=False))
            votes.append(dict(year=1989,county='新竹市',reporting_level='county',ballot=ballot,legal_district=district,
                              candidate_number=n,name=name,gender=sex,votes=votes_raw,printed_vote_share=share,
                              official_elected_as_printed=winner,source_key=source,printed_page=870 if region else 871,
                              disposition='existing_votes_verified' if region else 'new_reporting_vote'))
        g=dict(ballot=ballot,legal_district=district,reporting_city='新竹市',
               geographic_role='legal_regional_contest' if region else 'county_reporting_only',
               reported_table_ballot={'regional':'新竹市','plains-north':'平地原住民（北區）','mountain':'山地原住民（北區）'}[ballot],
               stats=stats,stats_source_key='chronicle_869',stats_locator='表3-3',roster=ids)
        if region:g['scope_source_key']='chronicle_868'
        groups.append(g)
    assert [g['stats']['valid_votes'] for g in groups]==[134696,54,85]
    assert len(votes)==10 and sum(x['disposition']=='new_reporting_vote' for x in votes)==7
    assert all((x['official_elected_as_printed'] is None)==(x['ballot']!='regional') for x in votes)
    out.mkdir(parents=True,exist_ok=True)
    pack=dict(record_type='research_handoff_not_canonical',year=1989,polling_date=project['date'],office='provincial-council',
              sources=sources,groups=groups,scope_evidence=dict(source_key='chronicle_868',printed_page=868,
                 city_plains_ballot='plains-north',mountain_legal_scope='province_wide',
                 note='印頁871表3-5的山地（北區）不應建立第二個山地選區；印頁868正文明列山地全省。'),
              remaining=['沒有各行政區的同屆候選票與四項投票統計。','縣市級原件實錄尚未取得；市志引新竹市選委會民79年選務實錄。'])
    (out/'verification-evidence.json').write_text(json.dumps(pack,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    p=out/'hsinchu-city-votes.csv'
    with p.open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(votes[0]),lineterminator='\n');w.writeheader();w.writerows(votes)
    with p.open(encoding='utf-8',newline='') as f:
        assert list(csv.DictReader(f))==[{k:'' if v is None else str(v) for k,v in x.items()} for x in votes]

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for k in ['repo','originals','out']:p.add_argument(k,type=Path)
    a=p.parse_args();run(a.repo,a.originals,a.out)
