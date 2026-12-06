"""Recheck the staged evidence against the repository, optionally regenerating 2010 rows from original files."""
from pathlib import Path
import argparse, csv, hashlib, json, re, subprocess

here = Path(__file__).resolve().parent
root = here.parents[3]
p = argparse.ArgumentParser()
p.add_argument('--original-dir', type=Path)
p.add_argument('--write-csv', action='store_true')
args = p.parse_args()
evidence = json.loads((here/'evidence.json').read_text())
original = args.original_dir
if original:
    for item in evidence['sources'].values():
        if 'file' in item:
            assert hashlib.sha256((original/item['file']).read_bytes()).hexdigest() == item['sha256'], item['file']
staged = {x['date']:x for x in json.loads((root/'sources/history-expansion/national-assembly-by-elections-staging.json').read_text())['records'] if x['date'] != '1999-03-27'}
catalog = json.loads((root/'assets/history-by-elections.json').read_text())['contests']
hl = next(x for x in catalog if x['id']==evidence['hualien2010']['id'])
hs = evidence['hsinchu1998']
now = staged['1998-04-25']
assert now['seats']==hs['seats']==2
assert [(x['name'],x['votes'],x['elected']) for x in now['candidates']]==[(x['name'],x['votes'],x['elected']) for x in hs['candidates']]
assert sum(x['votes'] for x in hs['candidates']) == hs['statistics']['valid_votes']['value']
assert hs['statistics']['ballots_cast']['value']-hs['statistics']['valid_votes']['value'] == hs['statistics']['invalid_votes']['value']
assert all(x['votes'] >= hs['minimum_elected_votes'] for x in hs['candidates'])
assert all(now['statistics'][k]==v['value'] for k,v in hs['statistics'].items())
tc = evidence['taichung1993']
assert tc['towns'] == staged['1993-10-02']['towns']
assert sum(x['votes'] for x in tc['candidates']) == tc['statistics']['valid_votes']
assert tc['statistics']['valid_votes']+tc['statistics']['invalid_votes']==tc['statistics']['ballots_cast']
assert sum(x['elected'] for x in tc['candidates'])==staged['1993-10-02']['seats']==2
assert tc['status']=='secondary-transcription-pending-primary'
towns = {t['name']:t for t in hl['town_results']}
row_names = set(towns) | {'總計'}
by_name = {r['town']:r for r in evidence['hualien2010']['rows']}
assert row_names==set(by_name) and len(towns)==13
if original:
    def pdf(name): return subprocess.check_output(['pdftotext','-layout',str(original/name),'-'], text=True)
    page_count = 0
    matched = set()
    for page_count,page in enumerate(pdf('stations.pdf').split('\f'),1):
        for line in page.splitlines():
            m = re.match(r'^('+'|'.join(sorted(row_names))+r')\s+([\d,]+(?:\s+[\d,]+){9})\s+([\d.]+)%\s*$',line)
            if not m: continue
            name,raw,rate=m.groups()
            assert name not in matched
            matched.add(name)
            assert [int(x.replace(',','')) for x in raw.split()]==by_name[name]['printed']
            assert rate==by_name[name]['printed_rate'] and page_count==by_name[name]['station_pdf_page']
    assert matched==row_names
    for name in towns:
        m=re.search(r'^\s*'+name+r'\s+男\s+[\d,]+\s+女\s+[\d,]+\s+([\d,]+)\s*$',pdf('register.pdf').split('\f')[1],re.M)
        assert m and int(m[1].replace(',',''))==by_name[name]['printed'][9]
    minutes=pdf('archive.pdf')
    for token in ['二三四、五八九','三五、二四Ｏ','李榮勝二二、三六三','魏秀珍一二、一六二','一一、七三Ｏ']:
        assert token in minutes,token
    ward=pdf('hsinchu2009.pdf').split('\f')[85]
    assert re.search(r'魏秀珍\s+女',ward)
assert [sum(by_name[n]['printed'][i] for n in towns) for i in range(10)]==by_name['總計']['printed']
for name,r in by_name.items():
    v=r['printed']
    assert sum(v[:3])==v[3] and v[3]+v[4]==v[5] and v[5]+v[6]==v[7] and v[7]+v[8]==v[9]
    item=towns.get(name,hl)
    assert [x['votes'] for x in sorted(item['candidates'],key=lambda x:x['number'])]==v[:3]
    assert [item['turnout'][k] for k in ['valid','invalid','ballots','electorate']]==[v[3],v[4],v[5],v[9]]
header=['town','votes_1','votes_2','votes_3','valid','invalid','ballots','issued_not_cast','issued','unused','electorate','printed_rate','station_pdf_page','register_pdf_page']
lines=[[r['town'],*r['printed'],r['printed_rate'],r['station_pdf_page'],r['register_pdf_page']] for r in by_name.values()]
target=here/'hualien-2010-original-crosscheck.csv'
if args.write_csv:
    with target.open('w',encoding='utf-8',newline='') as f: csv.writer(f,lineterminator='\n').writerows([header,*lines])
with target.open(encoding='utf-8',newline='') as f:
    assert list(csv.reader(f))==[header,*[[str(k) for k in row] for row in lines]]
print('Three contests: Hualien 13 town totals + county, Hsinchu primary minutes, Taichung provisional transcription.')
