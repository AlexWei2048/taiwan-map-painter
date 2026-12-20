import pathlib,json,re,hashlib,unicodedata,collections
sha=lambda p:hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
read=lambda p:json.loads(pathlib.Path(p).read_text())
p=pathlib.Path('/tmp/map1167/assets/historical-by-election-returns/2019-taipei-d2-village-results.json')
d=read(p)
raw=pathlib.Path('taipei.txt').read_text()
scope_raw=raw.split('士林區─',1)[1].split('臨溪里等38里',1)[0]+'臨溪里'
# The gazette is two-column; only use the left text before the next column.
lines=[x.split('            ')[0] for x in scope_raw.splitlines()]
joined=''.join(re.sub(r'[\s\x07]+','',' '.join(x.split('、')[:-1])+'、') if '、' in x else '' for x in lines[:-1])
# Preserve the original printed roster explicitly, checked against the exact 38 listed.
text='仁勇里、義信里、福林里、福德里、福志里、舊佳里、福佳里、後港里、福中里、前港里、百齡里、承德里、福華里、明勝里、福順里、富光里、葫蘆里、葫東里、社子里、社新里、社園里、永倫里、福安里、富洲里、岩山里、名山里、聖山里、芝山里、東山里、永福里、公館里、新安里、陽明里、菁山里、平等里、溪山里、翠山里、臨溪里'
scope=text.split('、')
assert len(set(scope))==38 and all(re.search(v,scope_raw) for v in scope)
norm=lambda s:unicodedata.normalize('NFC',s)
g=read('63000.json')['objects']['63000']['geometries']
t={q['properties']['id']:q['properties']['name'] for o in read('towns.json')['objects'].values() for q in o['geometries'] if q['properties']['county']=='63000'}
ix=collections.defaultdict(list)
for q in g:
 f=q['properties'];town=t[f['town']]
 if town in ('大同區','士林區'):ix[town,norm(f['name'])].append(f['id'])
units={(x['townNameAsPrinted'],norm(x['villageNameAsPrinted'])):x for x in d['units']}
assert len(units)==63 and {v for town,v in units if town=='士林區'}==set(scope)
assert {v for town,v in units if town=='大同區'}=={v for town,v in ix if town=='大同區'}
matched=[[t,n,ix[t,n][0]] for t,n in units if len(ix[t,n])==1]
bad=[[t,n,ix[t,n]] for t,n in units if len(ix[t,n])!=1]
for u in units.values():
 assert sum(u['ballotVotes'])==u['turnout']['valid'] and u['turnout']['valid']+u['turnout']['invalid']==u['turnout']['ballots']
print('taipei',len(matched),bad)
detail={'contestId':d['contestId'],'date':d['date'],'officialScope':'https://web.cec.gov.tw/api/file/55cb5288-879e-46c2-828f-40abfa9c640a.pdf#page=2','officialScopeSha256':sha('taipei.pdf'),'returns':p.name,'returnsSha256':sha(p),'source':'https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/107','geometrySha256':sha('63000.json'),'matched':matched,'unmatched':bad,'valid':sum(z['turnout']['valid'] for z in units.values()),'noExactBoundaryClaim':True}
pathlib.Path('taipei-proof.json').write_text(json.dumps(detail,ensure_ascii=False,indent=2)+'\n')
