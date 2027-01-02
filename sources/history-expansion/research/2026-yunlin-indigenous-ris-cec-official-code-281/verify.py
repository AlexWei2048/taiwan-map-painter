import json,collections,gzip,hashlib,xlrd,pathlib,re
P=pathlib.Path;J=lambda f:json.load(open(f));sha=lambda b:hashlib.sha256(b).hexdigest();git=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest();root='sources/history-expansion/research/';prior=root+'2026-yunlin-ris-cec-official-village-code-1161/evidence.json';D=J(prior);mf=J(D['sharedRISRawManifest'])
proof=J(root+'2026-yunlin-indigenous-ris-cec-official-code-281/evidence.json')
def fixed(q):
 b=P(q['path']).read_bytes();assert sha(b)==q['sha256'] and git(b)==q['gitBlob'] and len(b)==q['bytes']
for q in [proof['priorOrdinaryEvidence'],*proof['ordinaryProofSources'],proof['sharedRISRawManifest'],*proof['ordinaryFormalFiles'].values(),*proof['originalStationArchives'].values(),proof['originalWorkbook'],proof['prior873Proof']]:fixed(q)
def orig(n):
 q=next(x for x in mf['files'] if x['name']==n);b=P(q['archivePath']).read_bytes();assert git(b)==q['gitBlob'];r=gzip.decompress(b);assert sha(r)==q['rawSHA256'];return r
r0={a[0]:(a[1],a[2]) for a in (l.split(',') for l in orig('11509').decode('utf-8-sig').splitlines() if l.startswith('10009'))}
m={}
for mo in ['11510','11511']:
 rows=[]
 for i in range(1,5):rows+=json.loads(orig(mo+'-'+str(i)))['responseData']
 m[mo]={x['district_code']:(x['site_id'],x['village']) for x in rows if x['district_code'].startswith('10009')}
assert len(r0)==len(m['11510'])==len(m['11511'])==392
scope=J(D['cecSources']['scope.json']['path']);directory=J(D['cecSources']['directory.json']['path']);towns={d['deptCode']:d['deptName'] for d in directory['depts']};names={(d['deptCode'],v['liCode']):v['liName'] for d in directory['depts'] for v in d['lis']}
def stations(x):
 a=collections.defaultdict(list)
 for d in x['depts']:
  for l in d['lis']:
   for t in l['tboxs']:a[t['tboxNo']].append((d['deptCode'],l['liCode'],l['liName'],t['ScopeLiName'],t.get('tboxName'),t.get('addr'),t.get('neighbor')))
 return a
ordinary=stations(scope);maps={b:{(u['townOfficial'],u['nameOfficial']):u for u in J(f'assets/village-elections/2026-{b}/10009.json')['units']} for b in ['mayor-regional','council-regional','township-regional']};replay=J('sources/villages/2026-yunlin-indigenous-village-intake/replay.json')
wfile=root+'2026-yunlin-council-original/official-precinct-workbook-10009.xls.gz';work=gzip.decompress(P(wfile).read_bytes());assert sha(work)=='96bac2d7f4f88738c82e32a4435836c7985bc09d4e19f2ae34d2e9b1208224f7';book=xlrd.open_workbook(file_contents=work);K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];out={}
for b,ds in [('plains',7),('mountain',8)]:
 ps=next(q for q in proof['shards'] if q['ballot']==b);fixed(ps['officialBallotScope']);fixed(ps['new']);a=J(ps['officialBallotScope']['path']);m2=stations(a);p=J(f'assets/village-elections/2026-council-{b}/10009.json');
 assert sha(P(ps['officialBallotScope']['path']).read_bytes())==next(x['sha256'] for x in replay['ballots'][b]['sourceFiles'] if x['id']=='cec-scope')
 stationfile=f'assets/village-precincts/2026-council-{b}-10009.json';assert git(P(stationfile).read_bytes())==replay['ballots'][b]['stationProductionBlob'];ssource={s['station']:s for s in J(stationfile)['stations']};sheet=book.sheet_by_name(f'第{ds}選舉區');wr={};town=prev=None;N=3 if ds==7 else 4
 for i in range(5,sheet.nrows):
  row=sheet.row_values(i);n=row[2]
  if row[0] and not n:town=str(row[0]).strip();prev=None
  if str(n).strip().isdigit():
   sid=str(n).zfill(4);assert sid not in wr;v=list(map(lambda x:int(x.replace(',','')),row[3:-1]));wr[sid]={'town':town,'parts':[str(row[1]).strip()] if row[1] else [],'row':i+1,'stats':dict(zip(K,[v[-1],v[-5],v[-7],v[-6]])),'votes':v[:N]};prev=sid
  elif prev and row[1] and not n:wr[prev]['parts'].append(str(row[1]).strip())
 assert len(wr)==len(ssource)==638,(len(wr),len(ssource))
 for sid,q in wr.items():
  ss=ssource[sid];assert q['stats']==ss['statistics'] and q['votes']==[x[2] for x in sorted(ss['votes'],key=lambda x:x[1])],(sid,q,ss)
 rr={(q['townNameAsPrinted'],q['villageNameAsPrinted']):q for q in replay['ballots'][b]['rows']}
 accepted=[];held=[]
 for u in p['units']:
  if u['unitType']!='village':held.append({'id':u['id'],'reason':'whole scope'});continue
  nm=u['nameOfficial'];tn=u['townOfficial'];k=tn,nm; o=maps['mayor-regional'].get(k);code=(o or {}).get('sourceCode')
  if not code or code in D['holdCodes'] or not (code in r0 and r0[code]==(code[:8],nm) and all(m[mo][code]==('雲林縣'+tn,nm) for mo in m)):held.append({'id':u['id'],'reason':'literal RIS / ordinary code unresolved'});continue
  d=code[5:8];li=code[-3:];deps=[]
  if not all(k in o and o[k]['sourceCode']==code and all(s in o[k]['stationIds'] for s in u['stationIds']) for o in maps.values()) or names.get((d,li))!=nm or towns.get(d)!=tn:held.append({'id':u['id'],'reason':'ordinary station/CEC directory identity mismatch'});continue
  rw=rr.get(k);assert rw and rw['villageOfficialCode']==code and rw['statistics']==u['statistics'] and rw['candidateVotes']==dict(u['votes']) and rw['stations']==u['stationIds']
  tstats=collections.Counter();tvotes=collections.Counter();bad=[]
  for sid in u['stationIds']:
   q=wr[sid];ss=ssource[sid];vv={x[0]:x[2] for x in ss['votes']};stats=ss['statistics'];labels=[x for x in re.split('[、,，]',''.join(q['parts'])) if x]
   if q['town']!=tn or labels!=[nm]:bad.append((sid,'workbook label',labels,q['town']));continue
   oq=ordinary[sid];nq=m2.get(sid,[])
   if any(x[:3]!=(d,li,nm) for x in oq) or not oq:bad.append((sid,'ordinary scope not singleton',oq));continue
   if not nq or any(x[:3]!=(d,li,nm) for x in nq):bad.append((sid,'ballot scope not singleton',nq));continue
   def exclusive(rows):
    if len({(x[4],x[5]) for x in rows})!=1:return False
    if len(rows)==1:return True
    seen=set()
    for x in rows:
     nums=set()
     for y in x[6].split(','):
      if re.fullmatch(r'[0-9]+',y):a={int(y)}
      elif re.fullmatch(r'[0-9]+-[0-9]+',y):lo,hi=map(int,y.split('-'));a=set(range(lo,hi+1))
      else:return False
      if nums&a:return False
      nums.update(a)
     if not nums or seen&nums:return False
     seen.update(nums)
    return True
   if not exclusive(nq) or not exclusive(oq) or nq[0][4:6]!=oq[0][4:6]:bad.append((sid,'multiple/venue segments not safely corroborated',nq,oq));continue
   tstats.update(stats);tvotes.update(vv);deps.append({'station':sid,'originalWorkbookRow':q['row'],'cecRawScope':nq,'ordinaryScope':oq})
  if bad:held.append({'id':u['id'],'reason':'scope unresolved','details':bad});continue
  assert tstats==u['statistics'] and tvotes==dict(u['votes']);accepted.append({'id':u['id'],'code':code,'town':tn,'name':nm,'deps':deps})
 print(b,'accepted',len(accepted),'held',len(held),'held details',held[:12]);assert json.loads(json.dumps(accepted,ensure_ascii=False))==ps['acceptedRows'] and json.loads(json.dumps(held,ensure_ascii=False))==ps['held'];out[b]={'accepted':accepted,'held':held}
print('281 exact village identities; 20 singles and two whole units held; original XLS full station matrix exact')
