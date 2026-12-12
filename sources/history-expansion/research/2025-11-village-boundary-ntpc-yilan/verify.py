"""python verify.py boundary-change-list.pdf legal-notice.pdf cec-65000.json cec-10002.json output.csv"""
import sys,re,json,csv,subprocess,hashlib,unicodedata
from pathlib import Path
from collections import defaultdict,Counter
pdf,legal,ntpc,yilan,out=sys.argv[1:]
for f,h in [(pdf,'d112f49bbc8784e4ca74d34dbde2d72fa553c33d3195c99f0926fc92984da469'),(legal,'a3b66f9e9f483698ae17ee2467eefd72ad1a69618b742c02b185fb4c730a1ce9')]:
    assert hashlib.sha256(Path(f).read_bytes()).hexdigest()==h
def norm(s): return ''.join(unicodedata.normalize('NFKC',s).split())
byname=defaultdict(list)
for f in (ntpc,yilan):
    d=json.loads(Path(f).read_text())
    assert d['electionDate']=='2024-01-13' and d['office']=='president'
    for u in d['units']:
        if u['unitType']=='village':
            byname[(u['townCode'],norm(u['nameOfficial']))].append(u)
extract=subprocess.check_output(['pdftotext','-layout',pdf,'-'],text=True)
pat=re.compile(r'^\s*(\d+)\s+(新北市|宜蘭縣)\s+.*?\s+([\u3400-\u9fff]+)\s+[^\u3400-\u9fff]+?\s+(\d{8})\s+(\S+)\s+.*?\s+(\d{11})\s+(\S+)\s+(\d{4}/\d{2}/\d{2})')
result=[]
for page,p in enumerate(extract.split('\f'),1):
    for l in p.splitlines():
        m=pat.match(l)
        if not m:continue
        serial,c,t,tc,v,vc,kind,date=m.groups(); assert vc.startswith(tc)
        matches=byname[tc,norm(v)]
        assert len(matches)<=1,(vc,matches)
        u=matches[0] if matches else {}
        result.append(dict(notice_serial=serial,county=c,town=t,town_code=tc,village=v,nlsc_village_code=vc,
            change_original=kind,nlsc_revision_date=date.replace('/','-'),source_pdf_page=page,
            cec_2024_president_unit_id=u.get('id',''),cec_source_code_original=u.get('sourceCode',''),
            match_method='exact_town_code_and_official_name_not_boundary' if u else 'no_exact_2024_vote_label_match',
            comparability='do_not_assume_same_boundaries',geometry_status='not_supplied_by_change_list'))
assert [int(r['notice_serial']) for r in result]==list(range(1,736))
assert len({r['nlsc_village_code'] for r in result})==735
assert Counter(r['county'] for r in result)=={'新北市':726,'宜蘭縣':9}
assert len({r['town_code'] for r in result if r['county']=='新北市'})==28
assert not any(r['town']=='烏來區' for r in result)
assert {r['village'] for r in result if r['town']=='壯圍鄉'}==set('復興村 過嶺村 忠孝村 古亭村 功勞村 美城村 壯六村 順和村 美間村'.split())
with open(out,'w',encoding='utf-8',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(result[0]),lineterminator='\n');w.writeheader();w.writerows(result)
print('PASS',len(result),'official revisions',Counter((r['county'],bool(r['cec_2024_president_unit_id'])) for r in result))
print('No exact label:',[(r['town'],r['village']) for r in result if not r['cec_2024_president_unit_id']])
