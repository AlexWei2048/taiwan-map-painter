from collections import Counter
from pathlib import Path
import csv,json
d=Path(__file__).parent
with (d/'cec-final-11.tsv').open() as f:
    r=list(csv.DictReader(f,delimiter='\t'))
e=json.loads((d/'evidence.json').read_text())
assert [int(x['nomination_rank']) for x in r]==list(range(1,151))
assert {x['list_number'] for x in r}=={'11'}
assert len({x['name_official'] for x in r})==150
assert Counter(x['gender_as_printed'] for x in r)=={'男':118,'女':32}
assert r[70]['name_official']=='陳福誠' and r[-1]['name_official']=='許信良'
assert e['april_count_comparison']['final_rows']==len(r)==e['april_count_comparison']['county_rows']+1
for page, col, start, end in e['gazette']['pdf_page_and_column_boundaries']:
    assert all((x['bulletin_pdf_page'],x['bulletin_column'])==(str(page),col) for x in r[start-1:end])
asset=json.loads(Path('assets/history-national-assembly-2005.json').read_text())
s=next(x for x in asset['lists'] if x['number']==11)
assert [x['name'] for x in s['members']]==[x['name_official'] for x in r if x['certified_elected']=='true']
assert s['seats']==5
print('PASS: 150 official registration rows, printed rank, 118 male and 32 female, five certified winners against main')
