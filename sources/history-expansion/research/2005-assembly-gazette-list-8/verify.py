from collections import Counter
from pathlib import Path
import csv,json
d=Path(__file__).parent
with (d/'cec-gazette-list8.tsv').open() as f:
    rows=list(csv.DictReader(f,delimiter='\t'))
e=json.loads((d/'evidence.json').read_text())
assert [int(x['nomination_rank']) for x in rows]==list(range(1,151))
assert {x['list_number'] for x in rows}=={'8'}
assert len({x['name_official'] for x in rows})==150
assert Counter(x['gender_as_printed'] for x in rows)=={'男':104,'女':46}
assert rows[75]['name_official']=='林翠芸'
assert rows[-1]['name_official']=='徐照雄'
for page,col,start,end in e['final_bulletin']['columns']:
    assert all((x['bulletin_pdf_page'],x['bulletin_column'])==(str(page),col) for x in rows[start-1:end])
asset=json.loads(Path('assets/history-national-assembly-2005.json').read_text())
official=next(x for x in asset['lists'] if x['number']==8)
winners=[x['name_official'] for x in rows if x['certified_elected']=='true']
assert len(winners)==len(official['members'])==official['seats']==127
aliases={x['gazette']:x['current_winner_asset'] for x in e['preserved_name_variants'] if 'current_winner_asset' in x}
assert [aliases.get(x,x) for x in winners]==[x['name'] for x in official['members']]
print('PASS: 150 original ranks + gender, 127 elected compared to main, 2 explicit orthographic aliases')
