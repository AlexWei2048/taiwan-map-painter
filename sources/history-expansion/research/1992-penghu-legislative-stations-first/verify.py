import argparse, hashlib, json
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--repo',type=Path,default=Path('.'))
p.add_argument('--scan',type=Path,required=True)
a=p.parse_args()
def j(p): return json.loads(p.read_text(encoding='utf8'))
d=j(Path(__file__).with_name('evidence.json'))
assert hashlib.sha256(a.scan.read_bytes()).hexdigest()==d['source']['sha256']
assert [x['station'] for x in d['stations']]==list(range(66,108))
names={'白沙鄉':'白沙乡','西嶼鄉':'西屿乡','望安鄉':'望安乡','七美鄉':'七美乡'}
rows=j(a.repo/'assets/history-legislative-1992-local.json')['ballots']['regional']['districts']
base={x[0]:x[1] for x in next(z for z in rows if z['county']=='澎湖县')['towns']}
for t in d['towns']:
    arr=[x['votes'] for x in d['stations'] if x['town']==t['town']]
    assert all(len(v)==3 and all(type(n)==int and n>=0 for n in v) for v in arr)
    assert list(map(sum,zip(*arr)))==t['press_sum'] and base[names[t['town']]]==t['main']
district=j(a.repo/'assets/history-legislative-1992.json')
main=sorted((x for x in district['rows'] if x['county']=='澎湖县' and x['electorate']=='regional' and x['level']=='county'),key=lambda x:x['number'])
assert [x['votes'] for x in main]==d['district_total_main']
assert [a-b for a,b in zip(d['district_total_printed'],d['district_total_main'])]==[6,0,0]
assert sum(sum(a!=b for a,b in zip(t['press_sum'],t['main'])) for t in d['towns'])==1
print('42 consecutive stations, 126 candidate vote cells; 11/12 township sums agree; two source discrepancies preserved.')
