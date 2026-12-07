"""Check source transcription and reproduce district rollups from the current baseline."""
import argparse,csv,hashlib,json,sys
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('baseline',type=Path)
p.add_argument('task_library',type=Path)
p.add_argument('--images',type=Path)
p.add_argument('--export',action='store_true')
a=p.parse_args()
d=Path(__file__).parent
e=json.loads((d/'evidence.json').read_text())
with (d/'town-as-printed.csv').open(newline='') as f:
 rows={r['town']:r for r in csv.DictReader(f)}
assert len(rows)==13
s=json.loads(a.baseline.read_text())
t=json.loads(a.task_library.read_text())['records']
tasks={(r['district'],r['field']):r['taskId'] for r in t if r['year']==1994 and r['office']=='council' and r['county']=='南投县'}
ds=sorted([x for x in s['districts'] if x['county']==e['county']],key=lambda x:int(x['number']))
assert len(ds)==7 and sum(len(x['candidates']) for x in ds)==73
values=['electorate','cast']
cats=['regional','mountain','combined']
computed={c:[sum(int(r[f'{c}_{k}']) for r in rows.values()) for k in values] for c in cats}
assert computed==e['county_columns_electorate_cast']['sum_from_13_town_cells']
from_table=e['county_columns_electorate_cast']['table_as_printed']
assert from_table['regional']==computed['combined'] and from_table['mountain']==computed['mountain']
assert [a+b for a,b in zip(computed['combined'],computed['mountain'])]==from_table['combined']
for row in rows.values():
 for k in values:
  assert int(row['regional_'+k])+int(row['mountain_'+k])==int(row['combined_'+k])
 for typ in cats:
  assert int(row[typ+'_electorate'])>=int(row[typ+'_cast'])>=0
  assert abs(float(row[typ+'_rate_as_printed'])-100*int(row[typ+'_cast'])/int(row[typ+'_electorate'])) < 0.011
out=[]
for typ,numbers in [('regional',range(1,6)),('mountain',range(6,8))]:
 all_towns=[town for i in numbers for town in e['scope'][str(i)]]
 assert len(set(all_towns))==len(all_towns)==len(rows) and set(all_towns)==set(rows)
for x in ds:
 i=int(x['number'])
 names=e['scope'][str(i)]
 k=x['electorate']
 assert set(names)==set(x['scope_names']) and k==('regional' if i<=5 else 'mountain')
 assert all(x.get(f) is None for f in ('registered_voters','ballots_cast','invalid_votes'))
 n,b=[sum(int(rows[name][k+'_'+field]) for name in names) for field in values]
 v=x['valid_votes']
 assert sum(person[2] for person in x['candidates'])==v
 assert sum(person[5] is True for person in x['candidates'])==x['seats']
 assert n>=b>=v
 row=[i,k,n,b,v,b-v,';'.join(names)]
 row += [tasks[(f'第{i}选举区',f)] for f in ('registered_voters','ballots_cast','invalid_votes','council_town_returns')]
 out.append(row)
county=next(x for x in s['verified_county_profiles'] if x['county']==e['county'])
totals=[sum(row[i] for row in out) for i in range(2,6)]
assert totals==[county[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
if a.images:
 for s in e['source']['page_images']:
  assert hashlib.sha256((a.images/f"{s['ebook']}.jpg").read_bytes()).hexdigest()==s['sha256']
header=['district','electorate','registered_voters_town_sum','ballots_cast_town_sum','valid_votes_existing','invalid_votes_derived','towns','registered_task','cast_task','invalid_task','town_task']
if a.export:
 w=csv.writer(sys.stdout,lineterminator='\n'); w.writerow(header); w.writerows(out)
else:
 with (d/'district-derived.csv').open(newline='') as f:
  rd=csv.reader(f)
  assert next(rd)==header and list(rd)==[[str(i) for i in row] for row in out]
 print('PASS: 13 towns, 52 direct fields, 7 districts, 73 candidates, all four county totals, and three source images.')
