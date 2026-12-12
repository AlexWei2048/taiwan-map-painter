import csv,json
from pathlib import Path
with Path(__file__).with_name('cecbulletin-final-1-2-9.tsv').open() as stream:
    rows=list(csv.DictReader(stream,delimiter='\t'))
assert len(rows)==75
assert sum(x['gender_as_printed']=='女' for x in rows)==18
assert all(x['gender_as_printed'] in ('男','女') for x in rows)
asset=json.loads(Path('assets/history-national-assembly-2005.json').read_text())
for n,count,win in ((1,50,21),(2,22,1),(9,3,1)):
    part=[x for x in rows if x['list_number']==str(n)]
    assert [int(x['nomination_rank']) for x in part]==list(range(1,count+1))
    assert len({x['name_official'] for x in part})==count
    main=next(x for x in asset['lists'] if x['number']==n)
    assert main['seats']==win
    assert [x['name_official'] for x in part if x['certified_elected']=='true']==[x['name'] for x in main['members']]
assert [(x['name_official'],x['county_minutes_name_if_different']) for x in rows if x['county_minutes_name_if_different']]==[('蘇淑眞','蘇淑真'),('吳綉瑾','吳琇瑾')]
print('PASS: 75 final registrations across three lists, 23 winners, 18 explicit female and 57 explicit male, 2 preserved name variants')
