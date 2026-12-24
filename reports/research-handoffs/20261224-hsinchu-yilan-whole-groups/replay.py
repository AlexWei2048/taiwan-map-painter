import json,re,collections,hashlib,zipfile,xlrd,pathlib
P=pathlib.Path('.')
load=lambda f:json.load(open(f));H=lambda p:hashlib.sha256(P.joinpath(p).read_bytes()).hexdigest()
assert H('returns.zip')=='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
h=load('history-2026.json')
def workbook(c):
 z=zipfile.ZipFile('returns.zip')
 paths=[x for x in z.namelist() if f'縣表3-2-{c}(' in x and x.endswith('.xls')]
 assert len(paths)==1,paths
 b=z.read(paths[0]);P.joinpath(c+'.xls').write_bytes(b)
 w=xlrd.open_workbook(file_contents=b);out={}
 for sh in w.sheets():
  m=re.fullmatch('第(\d+)選舉區',sh.name)
  if not m:continue
  cid='council:'+c+':'+m.group(1).zfill(2)
  can={str(x['ballot_number']):x['candidacy_id'] for x in h['candidacies'] if x['contest_id']==cid}
  if not can:continue
  ns=len(can);hdr=sh.row_values(2)
  try:keys=[can[re.match(r'(\d+)',str(x)).group(1)] for x in hdr[3:3+ns]]
  except Exception:continue
  assert len(set(keys))==ns
  town=None
  for i in range(5,sh.nrows):
   v=sh.row_values(i)
   if str(v[0]).strip():town=str(v[0]).strip()
   if not re.fullmatch(r'\d{1,4}',str(v[2])):continue
   st=str(v[2]).zfill(4);k=(cid,st);assert k not in out,k
   stats=dict(zip(['valid_votes','invalid_votes','ballots_cast','registered_voters'],[int(str(v[3+ns]).replace(',','')),int(str(v[4+ns]).replace(',','')),int(str(v[5+ns]).replace(',','')),int(str(v[9+ns]).replace(',',''))]))
   votes={key:int(str(v[3+j]).replace(',','')) for j,key in enumerate(keys)}
   assert sum(votes.values())==stats['valid_votes'] and stats['ballots_cast']==stats['valid_votes']+stats['invalid_votes']
   name=v[1].strip();loc=[i+1]
   if name.endswith('、'):
    for j in range(i+1,sh.nrows):
     v2=sh.row_values(j)
     if not v2[1] or v2[2]:break
     name+=str(v2[1]).strip();loc.append(j+1)
     if not name.endswith('、'):break
   out[k]={'town':town,'name':name,'station':st,'statistics':stats,'votes':votes,'rows':loc,'sheet':sh.name}
 return out
strip=lambda x:re.sub('<[^>]*>','',x or '')
accepted={};held={}
for c in ['10004','10002']:
 raw=workbook(c);print(c,H(c+'.xls'),len(raw))
 assert H(c+'.xls')=={'10004':'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd','10002':'e0c5eb10ffea94abf4a61e4c913e2a02ffa509736f3609cdba823b9f90c67579'}[c]
 D=load(c+'-dir.json');dn={x['deptCode']:x['deptName'] for x in D['depts']}
 for b in ['plains','mountain']:
  s=load(f'{c}-{b}-village.json');AR=load(f'{c}-{b}-print.json')['units'];A=load(f'{c}-{b}-scope.json');used={i for u in s['units'] for i in u.get('stationIds',[])};names={(u['townOfficial'],u['nameOfficial']) for u in s['units']};ar={r['reportingKey']:r for r in AR}
  if c=='10002':
   for x in s['units']:
    if x.get('sourceReportingKey'):
     assert x['sourceReportingKey'] in ar;used.update(e['station'] for e in ar[x['sourceReportingKey']]['stationEvidence'])
   used.update(r['station'] for x in load('yilan-direct-proof.json')['candidate'] if x['ballot']==b for r in x['stations'])
  claims=collections.defaultdict(list);sc=collections.defaultdict(list)
  for d in A['depts']:
   for l in d['lis']:
    for x in l['tboxs']:
     q={'town':dn[d['deptCode']],'dept':d['deptCode'],'li':l['liCode'],'name':l['liName'],'station':x['tboxNo'],'scope':strip(x['ScopeLiName']),'neighbor':strip(x['neighbor'])};claims[q['station']].append(q);sc[q['town'],q['name']].append(q)
  out=[];bad=[]
  for q in AR:
   ns=q['originalMembers'];t=q['townOfficial'];ids={x['station'] for x in q.get('stationEvidence',[])};cid=q['contestId']
   if len(ns)<2:continue
   def hold(reason):bad.append({'reportingKey':q['reportingKey'],'members':ns,'reason':reason})
   if ids&used or any((t,n) in names for n in ns):hold('overlap formal');continue
   if len(ids)!=1 or any((t,n) not in sc for n in ns):hold('member absent or multiple stations');continue
   actual={(x['town'],x['name']) for i in ids for x in claims[i] if '不含' not in x['scope']}
   if actual!={(t,n) for n in ns}:hold('claims mismatch');continue
   outside={x['station'] for n in ns for x in sc[t,n] if x['station'] not in ids}
   outs=[x for n in ns for x in sc[t,n] if x['station'] in outside]
   if any('不含' not in x['scope'] for x in outs):hold('outside not excluded');continue
   st=next(iter(ids));r=raw[cid,st];zero=[raw[cid,z] for z in sorted(outside)]
   if r['town']!=t or set(r['name'].split('、'))!=set(ns) or r['statistics']!=q['statisticsAfter'] or r['votes']!=q['candidateVotesControlOnly']:hold('source original mismatch');continue
   if any(any(z['statistics'].values()) or any(z['votes'].values()) for z in zero) or ({st}|outside)&used:hold('outside nonzero or overlap');continue
   assert r['rows']==q['stationEvidence'][0]['rows']
   scope=[x for n in ns for x in sc[t,n] if x['station'] in ids]
   out.append({'original':q,'raw':r,'zeroOutside':zero,'scope':scope,'outsideStationExclusions':outs})
  accepted[c+':'+b]=out;held[c+':'+b]=bad;print(c,b,len(out),len(bad))
json.dump({'accepted':accepted,'held':held,'sourceArchiveSHA256':H('returns.zip'),'workbookSHA256':{c:H(c+'.xls') for c in ['10002','10004']}},open('exact-original-groups.json','w'),ensure_ascii=False,indent=2)
