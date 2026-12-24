import json,csv,collections,re,hashlib,sys,pathlib
p=pathlib.Path(sys.argv[1]);proof=json.load(open(pathlib.Path(__file__).parent/'proof.json'))
sha=lambda n:hashlib.sha256((p/n).read_bytes()).hexdigest()
assert sha('returns.pdf')==proof['officialSource']['returns']['sha256']
assert sha('electors.pdf')==proof['officialSource']['electors']['sha256']
assert sha('dir.json')==proof['officialDirectory']['sha256']
assert sha('nlsc.zip')==proof['sourceSHA256']
D=json.load(open(p/'dir.json'));names={'10013'+d['deptCode']+l['liCode']:(d['deptName'],l['liName']) for d in D['depts'] for l in d['lis']}
for b,x in proof['ballots'].items():
 a=proof['sourceCrosscheck'][b];assert sha(b+'-tv.csv')==a['sha256'];assert sha(b+'-scope.json')==a['scopeSha256']
 assert sha('replay/'+b+'.csv')==a['sourceCsvSha256']
 tv=list(csv.DictReader(open(p/(b+'-tv.csv'),encoding='utf-8-sig')))
 for q in x['accepted']:
  t=q['row']['historical_town'];ns=q['row']['reported_scope'].split('、');cid=q['row']['contest_id'][-2:]
  assert all(names[c]==(t,name) for c,name in zip(q['scopeCodes'],ns))
  rows=[(i+2,r) for i,r in enumerate(tv) if r['鄉鎮市區']==t and re.search(r'第'+cid+'選',r['選區']) and (r['村里'] in ns or set(r['村里'].split('、'))==set(ns))]
  got=collections.Counter()
  for _,r in rows:got[int(r['號次'])]+=int(r['得票數'])
  want={int(a[1]):a[2] for a in q['raw']['votes']}
  assert got==want and len(rows)==len(want)
  assert q['taiwanVotes']['sourceRows']==[{'line':i,'label':r['村里'],'number':int(r['號次']),'votes':int(r['得票數'])} for i,r in rows]
 print(b,len(x['accepted']),'official codes and exact TaiwanVotes whole-group vote cells match')
