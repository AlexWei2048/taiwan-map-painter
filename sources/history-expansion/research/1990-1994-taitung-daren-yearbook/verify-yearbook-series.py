"""Reconcile the series without promoting any disputed line."""
import argparse,hashlib,json
from pathlib import Path
from decimal import Decimal,ROUND_HALF_UP
import xlrd
root=Path(__file__).resolve().parent
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('snapshots',type=Path)
p.add_argument('--additional-originals',type=Path,help='folder with daren109/110/111/113.xls for byte-and-cell replay')
a=p.parse_args()
s=json.loads((root/'earlier-series.json').read_text())
assert set(e['year'] for e in s)=={'108','109','110','111','113'}
original=json.loads((root/'evidence.json').read_text())
reference=original['raw_rows']['114']
def percent(x,y):
    return (Decimal(int(x)*100)/Decimal(int(y))).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
n=0
for e in s:
    rows={r['row']:r for r in e['records']}
    assert set(rows)=={18,19,20,24} and len(rows)==len(e['records'])
    if e['year']=='108':
        f=root/'daren108.xls'
    elif a.additional_originals:
        f=a.additional_originals/f"daren{e['year']}.xls"
    else:
        f=None
    if f:
        assert hashlib.sha256(f.read_bytes()).hexdigest()==e['sha256']
        w=xlrd.open_workbook(str(f));n+=1
    for i,r in rows.items():
        assert r['values']==reference[str(i)]
        if f:
            sht=w.sheet_by_name(r['sheet'])
            assert sht.row_values(i-1)==r['values']
    a94=rows[19]['values'];a98=rows[20]['values']
    assert a94[6:9]==a98[6:9]==[1761,1674,87]
    assert a94[12]==a98[12]==59.23
    assert percent(a94[6],a94[2])==Decimal('59.96') and percent(a98[6],a98[2])==Decimal('59.23')
    assert rows[24]['values'][6:9]==[1930,1908,11]
def load(f):
    return json.loads((a.snapshots/f).read_bytes())
x,=[r for r in load('history-local-1994.json')['partialTownshipReturns'] if
       r.get('reported_partial_profile',{}).get('town')=='達仁鄉' and r.get('county')=='臺東縣']
q=x['reported_partial_profile']
assert [q[k] for k in ('registered_voters_as_printed','candidate_count','male_candidates','female_candidates','winner_name')]==[2937,5,5,0,'王光清']
assert q['status']=='yearbook-row-conflict-registered-voters-provisional'
assert all(q[k] is None for k in ('ballots_cast','valid_votes','invalid_votes'))
y,=[r for r in load('history-local-1998.json')['contests'] if r['contest_id']=='1998-township:台东县:regional:达仁乡']
assert [y[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]==[2973,1761,1674,87]
z,=[r for r in load('history-by-elections.json')['contests'] if r['id']=='by:township:2011-07-09:台东县:達仁鄉']
assert z['turnout']==dict(electorate=3212,ballots=1919,valid=1908,invalid=11)
assert z['turnout']['ballots']==sum(z['turnout'][k] for k in ('valid','invalid'))
assert percent(1919,3212)==Decimal('59.74')
print(f'PASS: {n} workbook(s) replayed; 5 annual transcriptions, 20 matched historical rows and 1994/1998/2011 production guard.')
