"""python verify.py SOURCEDIR output.csv; use the pinned two release lists, two legal PDFs and seven CEC JSONs."""
import csv, hashlib, json, re, subprocess, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path
src=Path(sys.argv[1]);out=Path(sys.argv[2])
hashes={'feb.pdf':'b9385bc439f8921b61eab93a3bdce6af37b6fc57888abf689b336d180244298a',
'apr.pdf':'09573f3e798311b2957d46556d470491035f6b7fa468444bcaa3fc3125f20ef9',
'gt.pdf':'243b8961b581ba6ec60a317185170a6a02a2ec77131bb3d95aefafad6551987c',
'ys-cec.pdf':'5a8f3eb7c4ab203fbbdb7c09a03b30a99e272dd18665604e8f45842ea0e96b49'}
for f,h in hashes.items():assert hashlib.sha256((src/f).read_bytes()).hexdigest()==h
def norm(s):return ''.join(unicodedata.normalize('NFKC',s).split())
votes=defaultdict(list)
for c in ['10002','68000','10005','65000','64000','10014','67000']:
 d=json.loads((src/f'cec-{c}.json').read_text())
 assert d['electionDate']=='2024-01-13' and d['office']=='president'
 for r in d['units']:
  if r['unitType']=='village': votes[r['townCode'],norm(r['nameOfficial'])].append(r)
pat=re.compile(r'^\s*(\d+)\s+(宜蘭縣|桃園市|苗栗縣|新北市|高雄市|臺東縣|臺南市)\s+.*?\s+([\u3400-\u9fff]+)\s+([^\u3400-\u9fff]+?)\s+(\d{8})\s+(\S+)\s+.*?\s+(\d{11})\s+(\S+)\s+(\d{4}/\d{1,2}/\d{1,2})')
rows=[]
labs={}
for f,month,n in [('feb.pdf','2026-02',73),('apr.pdf','2026-04',12)]:
 count=[]
 pages=subprocess.check_output(['pdftotext','-layout',str(src/f),'-'],text=True).split('\f')
 for page,s in enumerate(pages,1):
  for l in s.splitlines():
   m=pat.match(l)
   if not m:continue
   no,county,town,english,tc,v,vc,kind,date=m.groups()
   assert vc.startswith(tc)
   count.append(int(no))
   normdate='-'.join([date.split('/')[0]]+[p.zfill(2) for p in date.split('/')[1:]])
   ms=votes[tc,norm(v)]
   unit=ms[0] if len(ms)==1 else {}
   assert len(ms)<=1,(town,v)
   legal=''
   if tc=='10002070': legal='2026-03-01'
   if tc=='67000100': legal='2026-04-30'
   labs[v]=vc
   rows.append(dict(release_month=month,source_pdf_page=page,serial=no,county=county,town=town,town_english_original=english.strip(),
    town_code=tc,village=v,nlsc_village_code=vc,change_original=kind,nlsc_revision_date=normdate,
    legal_effective_date_if_confirmed=legal,cec_2024_unit_id=unit.get('id',''),cec_2024_source_code=unit.get('sourceCode',''),
    match_method='exact_town_code_and_original_name_not_geometry' if unit else 'no_exact_2024_vote_label_match',
    boundary_status='geometry_not_provided_no_automatic_cross_year'))
 assert count==list(range(1,n+1)),(f,count)
assert len({(r['release_month'],r['nlsc_village_code']) for r in rows})==85
assert {r['nlsc_village_code'] for r in rows if r['town_code']=='10002070'}=={'10002070001','10002070017','10002070018'}
assert {r['nlsc_village_code'] for r in rows if r['town_code']=='67000100'}=={'67000100016','67000100017','67000100018'}
with out.open('w',encoding='utf-8',newline='') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
print('PASS',len(rows),Counter((r['release_month'],r['change_original']) for r in rows))
print('Unmatched:',[(r['town'],r['village']) for r in rows if not r['cec_2024_unit_id']])
print('Official date differs from measurement revision on:',[(r['village'],r['nlsc_revision_date'],r['legal_effective_date_if_confirmed']) for r in rows if r['legal_effective_date_if_confirmed']])
