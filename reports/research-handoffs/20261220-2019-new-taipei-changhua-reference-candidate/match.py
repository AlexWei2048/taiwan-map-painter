import pathlib,json,hashlib,collections,re,unicodedata
D=pathlib.Path('/tmp/map1167/assets/historical-by-election-returns')
read=lambda p:json.loads(pathlib.Path(p).read_text())
sha=lambda p:hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
norm=lambda s:unicodedata.normalize('NFC',s.replace('臺','台'))
tp=[r['properties'] for o in read('towns.json')['objects'].values() for r in o['geometries']]
raw=pathlib.Path('nt.txt').read_text()
raw=re.sub(r'\s+','',''.join(raw.split('三重區－')[1].split('等 103 里')[0]))
nt=raw.split('、')
assert len(nt)==len(set(nt))==103
expected_ch=['伸港鄉','線西鄉','和美鎮','鹿港鎮','福興鄉','秀水鄉']
proof={}
for code,file,official,source,scope in [
 ('65000','2019-new-taipei-d3-village-results.json','new-taipei.pdf','https://web.cec.gov.tw/api/file/34784264-c7bd-4a66-9dab-8f1502e788e6.pdf#page=3',['三重區']),
 ('10007','2019-changhua-d1-village-results.json','changhua.pdf','https://web.cec.gov.tw/api/file/3ede4bed-39de-4bbb-aedc-58b06807f239.pdf#page=1',expected_ch)]:
 p=D/file;d=read(p);geo=code+'.json';g=read(geo)['objects'][code]['geometries'];town={x['id']:x['name'] for x in tp if x['county']==code}
 iv=collections.defaultdict(list)
 for shape in g:
  f=shape['properties'];t=town[f['town']]
  if t in scope:iv[norm(t),norm(f['name'])].append((f['id'],f['name']))
 units={(norm(x['townNameAsPrinted']),norm(x['villageNameAsPrinted'])):x for x in d['units']}
 assert len(units)==len(d['units']) and set(t for t,v in units)==set(scope)
 matches=[];bad=[]
 for k,row in units.items():
  if len(iv[k])==1:matches.append([*k,*iv[k][0]])
  else:bad.append([*k,iv[k]])
  assert sum(row['ballotVotes'])==row['turnout']['valid']
  assert row['turnout']['valid']+row['turnout']['invalid']==row['turnout']['ballots']
 missing_scope=sorted(set(nt)-set(v for t,v in units)) if code=='65000' else []
 outside_scope=sorted(set(v for t,v in units)-set(nt)) if code=='65000' else []
 only=[list(k) for k in iv if k not in units]
 print(code,len(matches),len(bad),bad,only,missing_scope,outside_scope)
 proof[code]={'contestId':d['contestId'],'legalScope':source,'officialPDFSha256':sha(official),'sourceFile':file,'returnsSha256':sha(p),'geometrySha256':sha(geo),'matched':matches,'unmatched':bad,'otherShapes':only,'fromNoticeButNotReturns':missing_scope,'fromReturnsButNotNotice':outside_scope}
pathlib.Path('proof.json').write_text(json.dumps({'version':'2018 107','townShapeSha256':sha('towns.json'),'source':'https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/107','exactElectionDayBoundary':False,'contests':proof},ensure_ascii=False,indent=2)+'\n')
