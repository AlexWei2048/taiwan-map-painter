"""Transcribe selected fields from the two 1996 Kaohsiung City official candidate bulletins.
Run with the repository and a directory of source originals. The data in TRANSCRIPT
is a visual reading of page 1; source images are not redistributed with the CSV.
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

ROOT = 'https://bulletin.cec.gov.tw/'
FOLDER = '01選舉公報/09國大代表/085年/01區域/06高雄市'
NCCU = 'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=K9AA%3EI8888888888iii%28%28'
TRANSCRIPT = {
 '北': '蔡財源 男 D|謝仲瑜 男 J|李昆澤 男 D|劉憲同 男 K|黃李玉惠 女 D|叢樹貴 女 K|張榮顯 男 K|林仙龍 男 K|荊溪昱 男 J|蘇明賢 男 B|顏明聖 男 D|鄭德耀 男 B|張益郎 男 B|周信男 男 K|戴榮聖 男 D',
 '南': '于樹潔 女 J|劉貞祥 男 D|黃哲三 男 K|林杰正 男 B|朱逢基 男 B|林景元 男 B|蔡信德 男 D|吳靜瑜 女 K|王思民 男 B|郭建智 男 D|黃慶林 男 D|蘇淑娟 女 B|陳村雄 男 K|劉孟昌 男 K',
}
PARTIES = {'D':'民主進步黨','J':'新黨','K':'中國國民黨','B': None}
EVIDENCE = {
 ('北', 2): ('existing_only_conflict_unresolved', '公報列律師等資歷，未見當屆國民大會代表身分；不能用未見記載判定非現任。'),
 ('北', 4): ('term_role_corroborates_nccu', '經歷列「國民大會主席團主席」，無任期或現任標記；與政大逐人 Y 相符。'),
 ('北',11): ('confirmed_current', '職業欄直接列「國民大會代表」。'),
 ('北',14): ('confirmed_current', '經歷直接列「現任：國大代表、主席團主席」。'),
 ('南', 2): ('confirmed_current', '經歷直接列「現任：一、國民大會代表」；職業欄的「無」不能取代經歷。'),
 ('南',14): ('term_role_corroborates_nccu', '經歷列「第二屆國民大會代表」及「第二屆國民大會主席團主席」；與政大逐人 Y 相符，公報未明示現任。'),
}
parser = argparse.ArgumentParser()
parser.add_argument('repo',type=Path)
parser.add_argument('originals',type=Path,help='directory holding 北.pdf, 南.pdf, nccu-vote3.html')
parser.add_argument('out',type=Path)
a = parser.parse_args()
sha = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()
h = a.originals/'nccu-vote3.html'
text = h.read_text(encoding='utf-8-sig')
rr = [[html.unescape(re.sub('<[^>]*>','',x)).strip() for x in re.findall(r'<td\b[^>]*>(.*?)</td>',t,re.I|re.S)] for t in re.findall(r'<tr\b[^>]*>(.*?)</tr>', text,re.I|re.S)]
assert len(rr[0]) == 20 and all(len(r)==10 for r in rr[1:])
nccu = {(r[0],int(r[2])):r for r in [rr[0][10:]]+rr[1:]}
assert len(nccu)==420
base = a.repo/'sources/history-expansion'
raw = json.loads((base/'national-assembly-1996-regional-raw-reconciled.json').read_text())
aggregate = json.loads((base/'national-assembly-1996-nccu-elected-profile-review.json').read_text())
city_summary = next(x for x in aggregate['counties'] if x['county']=='高雄市')
districts = {'北':'高雄市第一選區','南':'高雄市第二選區'}
rows = []
sources = {'nccu_candidate': {'url':NCCU,'sha256':sha(h)}}
for zone, district in districts.items():
    key = f'cec_{zone}'
    name = ('01' if zone=='北' else '02')+f'高雄市{zone}區選舉國大代表.pdf'
    sources[key] = {'url':ROOT+quote(FOLDER+'/'+name,safe='/'),'sha256':sha(a.originals/(zone+'.pdf'))}
    d = next(x for x in raw['districts'] if x['county']=='高雄市' and x['district']==district)
    entries = TRANSCRIPT[zone].split('|')
    assert len(entries)==len(d['candidates'])
    for number, entry in enumerate(entries,1):
        name, sex, code = entry.split()
        party = PARTIES[code]
        orig = next(x for x in d['candidates'] if x['number']==number)
        n = nccu[district, number]
        assert (name, sex, party or '無')==(orig['name'],orig['gender'],orig['party']), (district,number,entry,orig)
        assert (name, {'男':'M','女':'F'}[sex],party or '無黨籍及未經政黨推薦',orig['votes'],orig['elected'])==(n[1],n[3],n[5],int(n[6]),n[8]=='Y'), n
        status,evidence = EVIDENCE.get((zone,number), ('nccu_only_unresolved','公報第 1 頁未見足以單獨確認當屆現任的明文。') if n[9]=='Y' else ('not_independently_adjudicated',None))
        rows.append(dict(year=1996,election_type='national-assembly.regional',county=d['county'],district=district,
                         district_code=d['code'],bulletin_district=f'高雄市{zone}區',number=number,name=name,gender=sex,
                         bulletin_party_raw=party,bulletin_party_status='printed_party' if party else 'cell_blank',
                         nccu_party_raw=n[5],existing_elected=orig['elected'],existing_incumbent=orig['incumbent'],
                         nccu_incumbent_raw=n[9],incumbency_evidence_status=status,incumbency_evidence=evidence,
                         proposed_incumbent=True if status=='confirmed_current' else None,source_key=key,source_pdf_page=1))
assert len(rows)==29 and Counter(x['gender'] for x in rows)=={'男':24,'女':5}
assert sum(x['bulletin_party_raw'] is not None for x in rows)==21
assert sum(x['existing_elected'] for x in rows)==15
assert sum(x['nccu_incumbent_raw']=='Y' for x in rows)==10
assert sum(x['nccu_incumbent_raw']=='Y' and x['existing_elected'] for x in rows)==9
assert sum(x['existing_incumbent'] and x['existing_elected'] for x in rows)==city_summary['mirror']['incumbent']==1
assert city_summary['nccu']['incumbent']==4
assert Counter(x['incumbency_evidence_status'] for x in rows)=={'confirmed_current':3,'term_role_corroborates_nccu':2,'existing_only_conflict_unresolved':1,'nccu_only_unresolved':5,'not_independently_adjudicated':18}
m = dict(record_type='research_handoff_not_canonical',
         bulletin_index=ROOT+'?dir='+quote(FOLDER,safe='/'),sources=sources,
         incumbent_aggregate_comparison={'existing_mirror_elected':1,'nccu_candidate_table_elected':9,'nccu_published_city_summary_elected':4,'elected_direct_bulletin_confirmation':2},
         records=rows)
a.out.mkdir(parents=True,exist_ok=True)
(a.out/'candidate-evidence.json').write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
with (a.out/'candidate-evidence.csv').open('w',encoding='utf-8',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
with (a.out/'candidate-evidence.csv').open(encoding='utf-8',newline='') as f:
    assert list(csv.DictReader(f))==[{k:'' if v is None else str(v) for k,v in r.items()} for r in rows]
