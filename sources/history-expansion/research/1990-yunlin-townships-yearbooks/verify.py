"""Research only. Optional path to the original Mailiao ZIP checks its XLS row."""
import hashlib
import json
import sys
import zipfile
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

e = json.loads(Path(__file__).with_name('evidence.json').read_text())
assert e['date']=='1990-01-20' and e['nature']=='regular'
rows = {r['town']:r for r in e['rows']}
assert len(rows) == len(e['rows']) == 4
fields = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
sources = set()
for t,r in rows.items():
    assert r['winner'] and r['source'] in e['sources']
    sources.add(r['source'])
    if r['missing_token']:
        assert all(r[k] is None for k in (*fields,'candidate_count'))
    else:
        reg,cast,valid,invalid = (r[k] for k in fields)
        assert reg >= cast == valid+invalid > 0
        assert r['candidates_male']+r['candidates_female']==r['candidate_count']
        assert (Decimal(cast*100)/reg).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(r['turnout_printed'])
assert sources==set(e['sources'])
assert rows['四湖鄉']['candidate_count']==2  # Never assign all valid votes to this winner.
manual = e['officeholder_only']
assert len(manual)==1 and manual[0]['from']>e['date'] and manual[0]['town'] not in rows
prior = json.loads(Path('sources/history-1994-township.json').read_text())
four_later = next(r for r in prior['partial_counties'] for rr in r.get('profiles',[]) if rr['town']=='四湖鄉')
assert four_later['election_date']=='1994-01-29'
assert [rows['四湖鄉'][k] for k in fields] != four_later['profile_totals']
if len(sys.argv)>1:
    import xlrd
    with zipfile.ZipFile(sys.argv[1]) as z:
        names=[n for n in z.namelist() if n.endswith('/T3-6.xls')]
        assert len(names)==1
        b=z.read(names[0])
    m=e['sources']['M']
    assert hashlib.sha256(b).hexdigest()==m['workbook_sha256']
    x=xlrd.open_workbook(file_contents=b).sheet_by_name(m['worksheet']).row_values(m['excel_row']-1)
    assert x[:2]==['第十一屆 The 11th Term','79/1/20']
    assert all(v==rows['麥寮鄉']['missing_token'] for v in x[2:9])
    assert x[9]==rows['麥寮鄉']['winner']
print('Four published winners; one complete four-field township subtotal; one separate officeholder')
