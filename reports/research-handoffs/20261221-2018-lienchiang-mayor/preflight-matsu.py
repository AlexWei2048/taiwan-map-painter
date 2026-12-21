"""Check 2018 Lienchiang mayor published counting grains without creating village votes."""
import collections, csv, hashlib, json, pathlib, sys
files={'elbase.csv':'8a127165bfa331ba84785e55af7e0c6bb7e24ba8bc177ae0b6a9549fa07bd3ba',
'elprof.csv':'0c01ef99dde34a0f623640be87fedfb306a77adc136f3db3d9313d3a4cc03bf9',
'elctks.csv':'836293dd8cd8e22f2e524047ca6c1bc73960294051c60c20d6d3fe76af773e81'}
def selected(p):
 assert hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()==files[p]
 return [[s.lstrip("'") for s in r] for r in csv.reader(open(p,encoding='utf8')) if r[:2]==["'09","'007"]]
base={tuple(r[:5]):r[5] for r in selected('elbase.csv')}
stats=selected('elprof.csv'); votes=collections.defaultdict(dict)
for r in selected('elctks.csv'):
 n=tuple(r[:6]);number=int(r[6]);assert number not in votes[n];votes[n][number]=int(r[7])
formal=json.load(open(sys.argv[1]))
county='连江县';order=['valid_votes','invalid_votes','ballots_cast','registered_voters']
constituency=next(r for r in formal['contests'] if r['election_id']=='2018-mayor' and r['county_name']==county)
town_names={'010':'南竿乡','020':'北竿乡','030':'莒光乡','040':'东引乡'}
groups=collections.defaultdict(list)
rows=[]
claims=collections.Counter()
for raw in stats:
 if raw[5]=='0':continue
 k=tuple(raw[:6]);p=list(map(int,raw[6:10]));v=[votes[k][i] for i in range(1,5)]
 assert sum(v)==p[0] and p[0]+p[1]==p[2] and p[2]<=p[3]
 same=next(r for r in stats if tuple(r[:5])==k[:5] and r[5]=='0')
 assert same[6:10]==raw[6:10] and votes[tuple(same[:6])]==votes[k]
 name=base[k[:5]]; members=name.split('、'); town=raw[3];claims.update((town,m) for m in members)
 groups[town].append(v+p)
 rows.append(dict(printedLabel=name,town=town_names[town],sourceStationId=raw[5],grain='single_labeled' if len(members)==1 else 'combined_unsplit',candidateVotes=v,statistics=dict(zip(order,p))))
assert len(rows)==9 and sum(x['grain']=='single_labeled' for x in rows)==1 and len(claims)==22 and max(claims.values())==1
for key,vals in groups.items():
 name=town_names[key];p=next(x for x in formal['townProfiles'] if x['office']=='mayor' and x['county']==county and x['town']==name)
 v={int(x['number']):x['votes'] for x in formal['rows'] if x['type']=='mayor' and x['county']==county and x['level']=='town' and x['town']==name}
 assert list(map(sum,zip(*vals)))==[v[i] for i in range(1,5)]+[p[k] for k in order]
p=[constituency[k] for k in order]
v=sorted([r for r in formal['candidacies'] if r['contest_id']==constituency['contest_id']],key=lambda r:int(r['ballot_number']))
assert list(map(sum,zip(*(r['candidateVotes']+list(r['statistics'].values()) for r in rows))))==[x['votes'] for x in v]+p
print(json.dumps(dict(contest=constituency['contest_id'],sourceSha256=files,recordedCountingUnits=rows,countyTotals=[x['votes'] for x in v]+p,crossCheck='formal county and four townships, 40 values exact',additionalIndependentSource='https://www.matsu-news.gov.tw/news/article/6387',sourceLimitations='Origination of the signed local tally and time-appropriate geometry pending. Only 介壽村 has an explicit single-village reporting label; no assignment or allocation to the other 21 villages.',status='candidate_not_released'),ensure_ascii=False,indent=2))
