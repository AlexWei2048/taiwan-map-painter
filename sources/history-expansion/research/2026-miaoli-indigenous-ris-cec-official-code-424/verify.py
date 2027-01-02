import json,collections,gzip,csv,hashlib,xlrd,pathlib,re
P=pathlib.Path;J=lambda f:json.load(open(f));sha=lambda b:hashlib.sha256(b).hexdigest();git=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest();root='sources/history-expansion/research/';prior=root+'2026-miaoli-ris-cec-official-village-code-831/evidence.json';D=J(prior);mf=J(D['sharedRISRawManifest'])
proof=J('sources/history-expansion/research/2026-miaoli-indigenous-ris-cec-official-code-424/evidence.json')
def fixed(q):
 b=P(q['path']).read_bytes();assert sha(b)==q['sha256'] and git(b)==q['gitBlob'] and len(b)==q['bytes']
for q in [proof['priorOrdinaryEvidence'],*proof['ordinaryProofSources'],*proof['noticeSources'],proof['sharedRISRawManifest'],*proof['ordinaryFormalFiles'].values(),proof['rawCandidateVotes'],proof['rawStatistics'],proof['originalWorkbook'],proof['prior833ZeroProof']]:fixed(q)
def orig(n):
 q=next(x for x in mf['files'] if x['name']==n);b=P(q['archivePath']).read_bytes();assert git(b)==q['gitBlob'];r=gzip.decompress(b);assert sha(r)==q['rawSHA256'];return r
r0={a[0]:(a[1],a[2]) for a in (l.split(',') for l in orig('11509').decode('utf-8-sig').splitlines() if l.startswith('10005'))}
m={}
for mo in ['11510','11511']:
 rows=[]
 for i in range(1,5):rows+=json.loads(orig(mo+'-'+str(i)))['responseData']
 m[mo]={x['district_code']:(x['site_id'],x['village']) for x in rows if x['district_code'].startswith('10005')}
assert len(r0)==len(m['11510'])==len(m['11511'])==277
scope=J(D['cecSources']['scope']['path']);directory=J(D['cecSources']['directory']['path']);towns={d['deptCode']:d['deptName'] for d in directory['depts']};names={(d['deptCode'],v['liCode']):v['liName'] for d in directory['depts'] for v in d['lis']}
def stations(x):
 a=collections.defaultdict(list)
 for d in x['depts']:
  for l in d['lis']:
   for t in l['tboxs']:a[t['tboxNo']].append((d['deptCode'],l['liCode'],l['liName'],t['ScopeLiName'],t.get('tboxName'),t.get('addr'),t.get('neighbor')))
 return a
ordinary=stations(scope);maps={b:{(u['townOfficial'],u['nameOfficial']):u for u in J(f'assets/village-elections/2026-{b}/10005.json')['units']} for b in ['mayor-regional','council-regional','township-regional']}
vfile=root+'2026-miaoli-indigenous-council-precinct-votes/station-candidate-votes.csv.gz';sfile=root+'2026-miaoli-precinct-turnout/station-voting-statistics.csv.gz';wfile=root+'2026-miaoli-indigenous-original-village-statistics/cec-miaoli-table-3-2.xls.gz'
with gzip.open(vfile,'rt')as f:vr=list(csv.DictReader(f))
with gzip.open(sfile,'rt')as f:sr=list(csv.DictReader(f))
v=collections.defaultdict(dict);st={};K=['registered_voters','ballots_cast','valid_votes','invalid_votes']
for x in vr:
 k=x['ballot'],x['station'];assert x['candidate_id'] not in v[k];v[k][x['candidate_id']]=int(x['votes'])
for x in sr:
 if x['office']!='council' or x['ballot'] not in ['plains','mountain']:continue
 k=x['ballot'],x['station'];assert k not in st;st[k]={y:int(x[y]) for y in K}
work=gzip.decompress(P(wfile).read_bytes());assert sha(work)=='4c414e649bdab676be6db02239af8981d29e27a28e5cc9999d19571f05632858';book=xlrd.open_workbook(file_contents=work)
out={}
for b,ds in [('plains',7),('mountain',8)]:
 ps=next(q for q in proof['shards'] if q['ballot']==b);fixed(ps['officialBallotScope']);fixed(ps['new']);a=J(ps['officialBallotScope']['path']);m2=stations(a);p=J(f'assets/village-elections/2026-council-{b}/10005.json')
 sheet=book.sheet_by_name(f'第{ds}選舉區');wr={};town=None;prev=None
 for i in range(4,sheet.nrows):
  row=sheet.row_values(i);n=row[2]
  if row[0] and not n:town=str(row[0]).strip();prev=None
  if str(n).strip().isdigit():
   sid=str(n).zfill(4);assert sid not in wr; wr[sid]={'town':town,'parts':[str(row[1]).strip()] if row[1] else [],'row':i+1,'stats':dict(zip(K,[int(row[x]) for x in (11,7,5,6)])),'votes':{f'council:10005:0{ds}:002':int(row[3]),f'council:10005:0{ds}:001':int(row[4])}};prev=sid
  elif prev and row[1] and not n:wr[prev]['parts'].append(str(row[1]).strip())
 assert len(wr)==508
 accepted=[];held=[];units=p['units']
 for u in units:
  if u['unitType']!='village':held.append({'id':u['id'],'reason':'whole original scope or distinct non-village remains unsplit'});continue
  nm=u['nameOfficial'];tn=u['townOfficial'];code=maps['mayor-regional'][(tn,nm)]['sourceCode'];d=code[5:8];li=code[-3:];deps=[]
  assert r0[code]==(code[:8],nm) and all(m[mo][code]==('苗栗縣'+tn,nm) for mo in m)
  if not all(o[(tn,nm)]['sourceCode']==code and all(s in o[(tn,nm)]['stationIds'] for s in u['stationIds']) for o in maps.values()):held.append({'id':u['id'],'reason':'ordinary station identity mismatch'});continue
  assert names[d,li]==nm and towns[d]==tn
  tstats=collections.Counter();tvotes=collections.Counter();bad=[]
  for sid in u['stationIds']:
   q=wr[sid]; vv=v[b,sid]; ss=st[b,sid]; assert q['votes']==vv and q['stats']==ss,(sid,b,q,vv,ss)
   # Workbook is explicit raw village label, including continuations; no whole-group alias or split.
   parts=''.join(q['parts']); labels=[x for x in re.split('[、,，]',parts) if x]
   if q['town']!=tn or labels!=[nm]:bad.append((sid,'workbook label',labels,q['town']));continue
   oq=ordinary[sid]; assert len(oq)==1 and oq[0][:3]==(d,li,nm)
   nq=m2.get(sid,[])
   if nq:
    if any(x[:3]!=(d,li,nm) for x in nq):bad.append((sid,'ballot scope not singleton',nq));continue
    if len(nq)>1:
     def neighbors(text):
      values=set()
      for v in text.split(','):
       if re.fullmatch(r'[0-9]+',v):q={int(v)}
       elif re.fullmatch(r'[0-9]+-[0-9]+',v):x,y=map(int,v.split('-'));q=set(range(x,y+1))
       else:return None
       if q&values:return None
       values.update(q)
      return values
     subsets=[neighbors(x[6]) for x in nq]
     if len({(x[4],x[5]) for x in nq})!=1 or any(q is None for q in subsets) or len(set.union(*subsets))!=sum(map(len,subsets)):bad.append((sid,'same-village subdivision not exclusive',nq));continue
   elif any(vv.values()) or any(ss.values()):bad.append((sid,'nonzero omitted from ballot scope'));continue
   tstats.update(ss);tvotes.update(vv);deps.append({'station':sid,'originalWorkbookRow':q['row'],'directScope':bool(nq),'cecRawScope':nq,'ordinaryScope':oq})
  if bad:held.append({'id':u['id'],'reason':'scope unresolved','details':bad});continue
  assert tstats==u['statistics'] and tvotes==dict(u['votes'])
  accepted.append({'id':u['id'],'code':code,'town':tn,'name':nm,'deps':deps})
 print(b,'accepted',len(accepted),'held',len(held),'direct',sum(z['directScope'] for x in accepted for z in x['deps']),'omitted',sum(not z['directScope'] for x in accepted for z in x['deps']),'bad',[(q['id'],q.get('details')) for q in held if 'details'in q][:8])
 out[b]={'accepted':accepted,'held':held}
for q in proof['shards']:
 assert json.loads(json.dumps(out[q['ballot']]['accepted']))==q['acceptedRows'] and json.loads(json.dumps(out[q['ballot']]['held']))==q['held']
