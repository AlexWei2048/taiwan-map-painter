"""Verify the independent chronicle transcription and regenerate the staged JSON."""
import csv
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1]/'hsinchu-city-1990-council-review.json'
DISTRICTS = [
    (1,'東區',31,8,1,68053,46833,45838,995),
    (2,'南區',14,4,0,28170,18641,18215,426),
    (3,'西區',13,3,0,25769,16189,15794,395),
    (4,'北區',22,6,1,47827,33335,32591,744),
    (5,'香山區',23,4,0,29452,23805,23348,457),
]
PARTIES = {
  'KR':('中國國民黨推薦','中國國民黨'),
  'DR':('民主進步黨推薦','民主進步黨'),
  'K':('中國國民黨',None), 'N':('無',None), 'B':(None,None),
}
def build():
    previous = json.loads(SOURCE.read_text())
    names = set(previous['roster']['names_as_printed'])
    assert len(names)==previous['winner_count']==25
    with (HERE/'raw-candidate-rows.tsv').open(encoding='utf-8') as f:
        raw = list(csv.DictReader(f,delimiter='\t'))
    candidates=[]
    for r in raw:
        district, number, votes, page = (int(r[k]) for k in ('district','number','votes','page'))
        ballot_result = bool(int(r['elected']))
        name = '張淇淋彡' if (district,number)==(1,4) else r['name_printed']
        elected_variant = (district,number)==(4,11)
        party, recommendation = PARTIES[r['party_code']]
        candidates.append(dict(district=district,number=number,name=name,name_as_read=r['name_printed'],gender=r['gender'],
                               party_as_printed=party,recommended_party=recommendation, votes=votes,incumbent=None,
                               elected_table_5_4=ballot_result,elected=ballot_result and not elected_variant,
                               elected_basis='dedicated_25_person_winner_table_and_seats' if elected_variant else 'results_and_dedicated_winner_roster',
                               women_reserved_elected_marker=(district,number)==(4,4),printed_page=page))
    assert len(candidates)==49 and len([c for c in candidates if c['gender']=='女'])==4
    assert sum(bool(c['recommended_party']) for c in candidates)==23
    assert sum(c['elected_table_5_4'] for c in candidates)==26
    winners = {c['name'] for c in candidates if c['elected']}
    assert winners==names and len(winners)==25
    assert len([c for c in candidates if c['elected'] and c['gender']=='女'])==2
    assert sum(c['name'] not in names for c in candidates)==24
    districts=[]
    for n,scope,li_count,seats,quota,reg,cast,valid,invalid in DISTRICTS:
        c=[x for x in candidates if x['district']==n]
        assert [x['number'] for x in c]==list(range(1,len(c)+1))
        assert sum(x['votes'] for x in c)==valid and reg>=cast==valid+invalid
        assert sum(x['elected'] for x in c)==seats
        districts.append(dict(district=n,reporting_scope_as_printed=scope,documented_li_count=li_count,seats=seats,women_reserved_seats=quota,
                              legal_scope_page=884,tallies_page=891, registered_voters_proposed=reg,ballots_cast=cast,valid_votes=valid,invalid_votes=invalid))
    total=dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),[sum(d[i] for d in DISTRICTS) for i in range(5,9)]))
    assert total=={'registered_voters':199271,'ballots_cast':138803,'valid_votes':135786,'invalid_votes':3017}
    assert all(total[k]==previous[k] for k in ('registered_voters','ballots_cast'))
    assert sum(d['women_reserved_seats'] for d in districts)==2
    return dict(year=1990,date='1990-01-20',office='council',county='新竹市',totals=total,districts=districts,candidates=candidates)
if __name__=='__main__':
    data=build()
    dest=HERE/'returns-staging.json'
    if '--write' in sys.argv:
        dest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    else:
        assert json.loads(dest.read_text())==data
    if len(sys.argv)>1 and sys.argv[-1]!='--write':
        for r in json.loads((HERE/'source-evidence.json').read_text())['scans']:
            b=(Path(sys.argv[-1])/r['filename_for_reproduction']).read_bytes()
            assert b[:2]==b'\xff\xd8' and b[-2:]==b'\xff\xd9'
            assert hashlib.sha256(b).hexdigest()==r['sha256']
    print('49 candidates; 25 winners; 23 explicit recommendations; every district reconciles against its printed valid votes')
