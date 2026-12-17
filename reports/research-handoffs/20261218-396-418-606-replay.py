import csv,hashlib,html,json,re,collections as C
from pathlib import Path
J=lambda p:json.loads(Path(p).read_bytes())
H=lambda b:hashlib.sha256(b).hexdigest()
H1=lambda b:hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
D=lambda p:Path(p).read_bytes()
public=[]
for file,path in {"A.json":"assets/history-local-1994-council.json","local.js":"history-local.js","coverage.js":"history-coverage.js","N.csv":"sources/history-expansion/research/1994-nantou-council-town-turnout/district-derived.csv","N-town.csv":"sources/history-expansion/research/1994-nantou-council-town-turnout/town-as-printed.csv","K.json":"sources/history-expansion/research/1990-1992-kinmen-township-returns/evidence.json","396.json":"sources/history-expansion/research/1994-lienchiang-council-d1-incumbency-identity/evidence.json","606.json":"sources/history-expansion/research/1990-jinning-township-incumbency/evidence.json","418.json":"sources/history-expansion/research/1994-nantou-council-town-turnout/evidence.json"}.items():
 b=D(file);assert b==D('live-'+file),file
 public.append(dict(path=path,blob=H1(b),sha256=H(b)))
a=J('A.json')
l=next(v for v in a['districts'] if v['county']=='連江縣' and v['number']==1)
c=[r for r in l['candidates'] if r[0]==6];assert len(c)==1 and c[0][:3]==[6,'陳書建',295] and c[0][5] is True
e=l['incumbent_sources']['6'];assert (e['value'],e['original_name'],e['votes'])==(False,'陳書建',295)
assert len(l['candidates'])==7 and sum(q[2] for q in l['candidates'])==1595 and l['seats']==5
def text(p):return ' '.join(html.unescape(re.sub(r'<[^>]+>',' ',D(p).decode('utf-8'))).split())
it,ft=text('interim.html'),text('first.html')
q=re.search(r'姓名：陳書平.{0,95}民國44年',it);assert q and '姓名：陳書建' not in it
assert re.search(r'陳議員書建.{0,30}民國46年出生',ft) and '介壽村村長' in ft
nn=J('418.json')
assert H(D('nantou.jpg'))==nn['source']['page_images'][2]['sha256']
town={x['town']:x for x in csv.DictReader(open('N-town.csv'))}
assert len(town)==13 and all(int(x['combined_electorate'])==int(x['regional_electorate'])+int(x['mountain_electorate']) and int(x['combined_cast'])==int(x['regional_cast'])+int(x['mountain_cast']) for x in town.values())
counts=C.Counter()
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
for q in csv.DictReader(open('N.csv')):
 d=int(q['district']);scope=q['towns'].split(';');b=q['electorate'];assert scope==nn['scope'][str(d)]
 v=[int(q[k]) for k in ['registered_voters_town_sum','ballots_cast_town_sum','valid_votes_existing','invalid_votes_derived']]
 assert v[:2]==[sum(int(town[t][b+suffix]) for t in scope) for suffix in ('_electorate','_cast')]
 k=next(x for x in a['districts'] if x['county']=='南投縣' and x['number']==d and x['electorate']==b)
 assert v==[k[f] for f in F]
 assert v[2]==sum(x[2] for x in k['candidates']) and v[1]==v[2]+v[3]<=v[0]
 counts.update(dict(zip(F,v)))
assert [counts[f] for f in F]==[360037,275659,271015,4644]
g=J('606.json')
assert all(H(D(s+'.pdf'))==row['sha256'] for s,row in g['sources'].items())
k=J('K.json');date=k['regular']['date']
assert date=='1990-01-20'
z=next(u for u in k['incumbencyReview']['rows'] if u['district']=='金寧鄉')
w=next(u for u in k['regular']['winners'] if u['district']=='金寧鄉')
assert (w['name'],w['votes'],z['name'],z['incumbent'])==('許加發',3266,'許加發',True)
assert z['tenureHolderFrom']<=date<=z['tenureHolderTo'] and all(u['district']!='烈嶼鄉' for u in k['incumbencyReview']['rows'])
r=dict(baselineMain='0edbceb14a1fab5f8331c69570271f996a7481fa',publicBytes=public,lienchiang=dict(verifiedField=False,candidate='陳書建',votes=295,officialHtmlSha256={'interim':H(D('interim.html')),'first':H(D('first.html'))},profileBirthYearsROC={'interimDifferentPerson':44,'firstCouncilCandidate':46},separatePollDayRegisterNotObtained=True),nantou=dict(districts=7,stats=28,priorLogicalAdditions=21,originalTownCells=52,totals=dict(counts),imageSha256=H(D('nantou.jpg'))),jinning=dict(verifiedField=True,candidate='許加發',votes=3266,rawSourceFingerprints={s:H(D(s+'.pdf')) for s in g['sources']},days=[z['tenureHolderFrom'],date,z['tenureHolderTo']],lieyuUnknown=True),netNew=0)
Path('result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(r,ensure_ascii=False))
