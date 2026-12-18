import argparse,hashlib,json
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--repo',type=Path,default=Path('.'))
p.add_argument('--scan',type=Path,required=True)
p.add_argument('--prior',type=Path,required=True)
a=p.parse_args()
def read(p):return json.loads(p.read_text(encoding='utf8'))
d=read(Path(__file__).with_name('evidence.json'))
prior=read(a.prior)
assert hashlib.sha256(a.scan.read_bytes()).hexdigest()==d['source']['sha256']==prior['source']['sha256']
assert [x['station'] for x in d['stations']]==list(range(1,66))
assert [x['station'] for x in prior['stations']]==list(range(66,108))
fix=d['staged_prior']['revision']
r=next(x for x in prior['stations'] if x['station']==fix['station'])
i=fix['candidate_number']-1
assert r['votes'][i]==fix['old_transcription']
r['votes'][i]=fix['new_transcription']
all_rows=d['stations']+prior['stations']
assert len(all_rows)==107 and all(len(x['votes'])==3 and all(type(v)==int and v>=0 for v in x['votes']) for x in all_rows)
local=read(a.repo/'assets/history-legislative-1992-local.json')['ballots']['regional']['districts']
base={x[0]:x[1] for x in next(z for z in local if z['county']=='澎湖县')['towns']}
names={'馬公市':'马公市','湖西鄉':'湖西乡','白沙鄉':'白沙乡','西嶼鄉':'西屿乡','望安鄉':'望安乡','七美鄉':'七美乡'}
for t in d['towns']:
    cells=[x['votes'] for x in all_rows if x['town']==t['town']]
    assert list(map(sum,zip(*cells)))==t['press_station_sum'] and base[names[t['town']]]==t['main']
assert sum(sum(left!=right for left,right in zip(x['press_station_sum'],x['main'])) for x in d['towns'])==1
assert list(map(sum,zip(*(x['votes'] for x in all_rows))))==d['county_press_station_sum']
assert d['county_press_printed']==prior['district_total_printed'] and d['county_main']==prior['district_total_main']
print('107 stations / 321 votes across both batches; 17/18 township sums agree; original total separate.')
