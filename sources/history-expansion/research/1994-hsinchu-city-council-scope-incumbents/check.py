"""Validate Hsinchu City scope and evidence against the 1994 archive; no production writes."""
from collections import Counter,defaultdict
import csv
import hashlib
import json
from pathlib import Path
import sys

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
BASE=json.loads((ROOT/'assets/history-local-1994-council.json').read_text())
DIST={x['number']:x for x in BASE['districts'] if x['county']=='新竹市'}
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
SCOPES=[
    (1,'東區',9,1,'東門 榮光 成功 育賢 中正 親仁 文華 復中 三民 公園 東園 東山 東勢 光復 前溪 水源 千甲 綠水 埔頂 仙宮 龍山 新莊 仙水 金山 建功 光明 立功 偉功 軍功 武功 豐功 科園 關東'),
    (2,'東區',4,None,'南門 關帝 南市 福德 振興 新興 竹蓮 南大 寺前 下竹 頂竹 光鎮 高峰 柴橋'),
    (3,'北區',3,None,'客雅 育英 曲溪 西雅 南勢 大鵬 西門 仁德 潛園 中央 崇禮 石坊'),
    (4,'北區',6,1,'北門 中興 大同 中山 長和 新民 民富 水田 文雅 光田 士林 福林 古賢 湳雅 舊社 武陵 南寮 舊港 康樂 港北 中寮 海濱 磐石 新雅 光華 金華 境福'),
    (5,'香山區',4,None,'頂埔 中埔 埔前 牛埔 樹下 浸水 虎林 虎山 港南 香山 大庄 美山 朝山 東香 香村 海山 鹽水 內湖 南港 中隘 南隘 大湖 茄苳'),
]
OCCUPATIONS=[
    (2,3,'許文河',897),(2,5,'黃鴻銘',898),(4,2,'方應臣',898),
    (4,10,'李黃錦燕',899),(5,3,'何明輝',899),
]
WINNERS=[
    [(14,6354),(3,4524),(17,4448),(1,3837),(10,3614),(16,3482),(2,3477),(15,3132),(7,2655)],
    [(1,5594),(6,3878),(3,3260),(4,3117)],
    [(6,4929),(4,3066),(5,2877)],
    [(11,4723),(4,4644),(10,4380),(1,4285),(3,3932),(5,3717)],
    [(5,4377),(4,4189),(3,3419),(6,3247)],
]
CITY=[215724,146139,143247,2892]
def emit(file, data):
    p=HERE/file
    v=json.dumps(data,ensure_ascii=False,indent=2)+'\n'
    if '--write' in sys.argv:
        p.write_text(v)
    else:
        assert json.loads(p.read_text()) == data

def town_groups(scopes):
    grouped=defaultdict(list)
    for s in scopes:
        grouped[s['administrative_district']].append(s['district'])
    results=[]
    for town, seq in grouped.items():
        vals={f:sum(DIST[n][f] for n in seq) for f in FIELDS}
        assert vals['registered_voters'] >= vals['ballots_cast'] == vals['valid_votes']+vals['invalid_votes']
        results.append(dict(town=town,source_constituencies=seq,statistics=vals,
                           status='derived_sum_of_existing_district_profiles_using_1994_boundaries_not_a_printed_town_return'))
    assert [sum(g['statistics'][f] for g in results) for f in FIELDS]==CITY
    return results

assert set(DIST)==set(range(1,6))
boundary=[]
for n,town,seats,reserved_raw,li in SCOPES:
    names=[x+'里' for x in li.split()]
    existing=DIST[n]
    assert existing['seats']==seats and existing['reserved_seats']==(reserved_raw or 0)
    assert existing['scope_names']==([] if n<5 else ['香山區'])
    boundary.append(dict(district=n,administrative_district=town,legal_scope_village_names_as_printed=names,
                         seats=seats,women_reserved_seats_printed=reserved_raw,
                         women_reserved_seats_from_complete_table=reserved_raw or 0,
                         scope_page=895,table='5-6',scope_treatment='part_of_administrative_district' if n<5 else 'full_administrative_district'))
assert [len(x['legal_scope_village_names_as_printed']) for x in boundary]==[33,14,12,27,23]
all_areas=[(b['administrative_district'],x) for b in boundary for x in b['legal_scope_village_names_as_printed']]
assert len(all_areas)==len(set(all_areas))==109
assert sum(x['seats'] for x in boundary)==26
assert sum(x['women_reserved_seats_from_complete_table'] for x in boundary)==2

inc=[]
for n,ballot,name,p in OCCUPATIONS:
    c=next(x for x in DIST[n]['candidates'] if x[0]==ballot)
    assert c[1]==name
    before=DIST[n].get('incumbent_sources',{}).get(str(ballot),{}).get('value')
    inc.append(dict(district=n,number=ballot,name=name,votes_in_existing_archive=c[2],incumbent_as_before=before,
                    incumbent_supported=True,source_occupation='市議員',printed_page=p,
                    registration_record_date='1994-01-15',status='new_direct_evidence' if before is None else 'already_verified'))
assert sum(x['status']=='new_direct_evidence' for x in inc)==4
checked=[]
for n, w in enumerate(WINNERS,1):
    existing={x[0]: x[2] for x in DIST[n]['candidates'] if x[5]}
    assert dict(w)==existing
    for ballot,votes in w:
        checked.append(dict(district=n,number=ballot,votes_printed=votes,printed_page=902 if n==1 and ballot in (14,3,17,1,10) else 903))
assert len(checked)==26
emit('scope-and-checks.json',dict(date='1994-01-29',office='council',county='新竹市',districts=boundary,
                                 city_statistics=dict(zip(FIELDS,CITY)),city_statistics_page=902,
                                 town_statistics_derived=town_groups(boundary),winner_votes_corroborated=checked))
emit('incumbent-evidence.json',inc)
if len(sys.argv)>1 and sys.argv[-1]!='--write':
    for s in json.loads((HERE/'source-evidence.json').read_text())['scans']:
        b=(Path(sys.argv[-1])/s['filename_for_reproduction']).read_bytes()
        assert b[:2]==b'\xff\xd8' and b[-2:]==b'\xff\xd9'
        assert hashlib.sha256(b).hexdigest()==s['sha256']
print('5 legal district scopes, 109 named units for provenance, 26 winner vote checks, 4 new positive incumbent records')
