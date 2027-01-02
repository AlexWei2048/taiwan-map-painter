import pathlib,json,gzip,hashlib,collections,sys,xlrd
P=pathlib.Path
dir='sources/history-expansion/research/2026-taoyuan-indigenous-ris-cec-official-code-1042/'
ordinary='sources/history-expansion/research/2026-taoyuan-ordinary-ris-cec-official-code-1058/evidence.json'
scopePath='reports/research-handoffs/20261224-tainan-taoyuan-828-830-direct/68000-scope-'
workbook='sources/history-expansion/research/2026-taoyuan-council-precinct-votes/cec-68000-council.xls.gz'
preflight='sources/villages/taoyuan-2026-indigenous/taoyuan-790-workbook-preflight.json'
sha=lambda b:hashlib.sha256(b).hexdigest()
git=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
raw=lambda p:P(p).read_bytes()
read=lambda p:json.loads(raw(p))
dump=lambda j:(json.dumps(j,ensure_ascii=False,separators=(',',':'))+'\n').encode()
pin=lambda p:{'path':p,'bytes':len(raw(p)),'sha256':sha(raw(p)),'gitBlob':git(raw(p))}
check=lambda p,a: (sha(raw(p))==a['sha256'] and git(raw(p))==a['gitBlob'] and len(raw(p))==a['bytes'])
def stations(s):
 d=collections.defaultdict(list)
 for t in s['depts']:
  for l in t['lis']:
   for x in l['tboxs']:d[x['tboxNo']].append([t['deptCode'],l['liCode'],l['liName'],x['ScopeLiName'],x['neighbor']])
 return d

def replay(build=False):
 q=read(ordinary); assert q['administrativeIdentityOnly'] and q['electionDayLegalBoundary'] is False
 assert check(q['roster']['path'],q['roster']) and check(q['scope']['path'],q['scope'])
 roster={(d['deptCode'],l['liCode'],d['deptName'],l['liName']) for d in read(q['roster']['path'])['depts'] for l in d['lis']}
 ordinaryScope=stations(read(q['scope']['path']));m={};months={}
 for a in q['risOriginalArchives']:
  z=raw(a['archivePath']); assert sha(z)==a['archiveSHA256'] and git(z)==a['gitBlob'] and len(z)==a['archiveBytes']
  b=gzip.decompress(z);assert sha(b)==a['rawSHA256'] and len(b)==a['rawBytes'];mm=a['name'][:5];m.setdefault(mm,{})
  if mm=='11509':
   for line in b.decode().splitlines():
    code,parent,name=line.strip().split(',',2)
    if code.startswith('68000'):assert code not in m[mm];m[mm][code]=(parent,name)
  else:
   j=json.loads(b); assert j['responseCode']=='OD-0101-S' and j['totalPage']=='4'
   for row in j['responseData']:
    code=row['district_code']
    if code.startswith('68000'):
     assert row['statistic_yyymm']==mm and code not in m[mm];m[mm][code]=(row['site_id'],row['village'])
 assert all(len(v)==529 for v in m.values())
 ordinaryBallots={}
 for k in ['mayor','council']:
  a=q['ballots'][k];s=read(a['path']);assert check(a['path'],a['new'])
  rows={x[0]:x for x in a['acceptedRows']};assert len(rows)==len(s['units'])==529
  ordinaryBallots[k]={(u['townOfficial'],u['nameOfficial']):u for u in s['units']}
  assert len(ordinaryBallots[k])==529
  for u in s['units']:
   code=u['sourceCode'];t,n=u['townOfficial'],u['nameOfficial'];assert rows[u['id']][1]==code and rows[u['id']][3]==u['stationIds']
   assert u['sourceCodeStatus']=='official_ris_election_period_corroborated' and code==('68000'+u['cecTownId']+u['cecVillageId'])
   assert (u['cecTownId'],u['cecVillageId'],t,n) in roster and m['11509'][code]==(code[:8],n) and all(m[mm][code]==('桃園市'+t,n) for mm in ['11510','11511'])
 wraw=gzip.decompress(raw(workbook));assert sha(wraw)=='953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54';assert read(preflight)['source']['memberSha256']==sha(wraw)
 wb=xlrd.open_workbook(file_contents=wraw)
 proof={'schemaVersion':1,'sourceBase':'f6ddf676a31cbe395b16f037ebcc5a4f2f1f9052','administrativeIdentityOnly':True,'electionDayLegalBoundary':False,'crossYearComparabilityNotInferred':True,'originalReturnsUnchanged':True,'priorOrdinaryEvidence':pin(ordinary),'ordinaryRoster':q['roster'],'ordinaryScope':q['scope'],'risArchives':q['risOriginalArchives'],'officialWorkbook':{**pin(workbook),'originalSHA256':sha(wraw)},'preflight':pin(preflight),'ordinaryFormalFiles':{k:pin(q['ballots'][k]['path']) for k in ordinaryBallots},'shards':[]}
 identity={'kind':'official_ris_cec_election_period','proofFile':dir+'evidence.json','risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
 expected=read(dir+'evidence.json') if not build else None
 num=lambda x:int(str(x).replace(',',''))
 for b,di,n,accepted,omitted in [('plains','13',6,527,169),('mountain','14',8,515,254)]:
  path='assets/village-elections/2026-council-'+b+'/68000.json';s=read(path)
  if not build:
   a=next(x for x in expected['shards'] if x['ballot']==b);assert check(path,a['new'])
   for u in s['units']:
    if u['sourceCode'] is not None:
     assert u['sourceCodeEvidence']==identity and u['sourceCodeStatus']=='official_ris_election_period_corroborated';u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
   old=dump(s);assert sha(old)==a['prior']['sha256'] and git(old)==a['prior']['gitBlob']
  else:old=raw(path);assert old==dump(s)
  oldpin={'path':path,'bytes':len(old),'sha256':sha(old),'gitBlob':git(old)}
  cec=scopePath+b+'.json';st=stations(read(cec));sheet=wb.sheet_by_name('第'+di+'選舉區');w={};town=None
  for i in range(5,sheet.nrows):
   a=sheet.row_values(i)
   if a[0]:town=a[0]
   if str(a[2]).isdigit():
    sid=str(a[2]).zfill(4);assert sid not in w;w[sid]=(town,a,i+1)
  for c in s['candidates']:assert int(c['number'])==int(sheet.cell_value(2,2+int(c['number'])).split('\n')[0])
  rows=[];held=[];seen=set();zero=0;total=0
  for u in s['units']:
   assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending'
   if u['unitType']!='village':
    assert b=='mountain' and u['nameOfficial']=='大海里、竹圍里' and u['townOfficial']=='大園區' and u['stationIds']==['0673'] and len(st['0673'])==2
    held.append({'id':u['id'],'reason':'original cross-village whole group remains unassigned','rawScope':st['0673']});continue
   t,v=u['townOfficial'],u['nameOfficial'];a=ordinaryBallots['mayor'][(t,v)];g=ordinaryBallots['council'][(t,v)];code=a['sourceCode'];assert g['sourceCode']==code and a['cecTownId']==g['cecTownId']==u['cecTownId'] and a['cecVillageId']==g['cecVillageId']
   assert code not in seen;seen.add(code);ref=[u['cecTownId'],a['cecVillageId'],v]
   assert len(set(u['stationIds']))==len(u['stationIds'])
   direct=[];zeroStations=[];wr=[]
   for sid in u['stationIds']:
    assert sid in a['stationIds'] and sid in g['stationIds']
    o=ordinaryScope[sid];assert len(o)==1 and o[0][:3]==ref and o[0][3]==v
    wtown,z,ri=w[sid];assert wtown==t and z[1]==v;wr.append((z,ri));total+=1
    r=st.get(sid,[])
    if r:assert len(r)==1 and r[0][:3]==ref and r[0][3]==v;direct.append(sid)
    else:
     assert all(num(x)==0 for x in z[3:10+n]);zeroStations.append(sid);zero+=1
   assert direct and sorted(r[1] for r in wr)==sorted(u['sourceRows'])
   stat=[sum(num(z[i]) for z,_ in wr) for i in (3+n,4+n,5+n,9+n)]
   assert stat==[u['statistics'][k] for k in ['valid_votes','invalid_votes','ballots_cast','registered_voters']]
   assert {c['id']:sum(num(z[2+int(c['number'])]) for z,_ in wr) for c in s['candidates']}==dict(u['votes'])
   rows.append({'id':u['id'],'code':code,'town':t,'name':v,'cecTownId':u['cecTownId'],'cecVillageId':a['cecVillageId'],'directStations':direct,'zeroOmittedStations':zeroStations,'workbookRows':u['sourceRows'],'mayorId':a['id'],'councilId':g['id']})
   u['sourceCode']=code;u['sourceCodeStatus']='official_ris_election_period_corroborated';u['sourceCodeEvidence']=identity
  assert len(rows)==accepted and zero==omitted and len(held)==(1 if b=='mountain' else 0)
  new=dump(s);newpin={'path':path,'bytes':len(new),'sha256':sha(new),'gitBlob':git(new)}
  if build:P(path).write_bytes(new)
  else:assert new==raw(path)
  proof['shards'].append({'ballot':b,'prior':oldpin,'new':newpin,'cecScope':pin(cec),'verifiedStationRows':total,'zeroOmittedStations':zero,'acceptedRows':rows,'held':held})
 if build:P(dir+'evidence.json').write_bytes(dump(proof))
 else:assert proof==expected
 print([(a['ballot'],len(a['acceptedRows']),a['verifiedStationRows'],a['zeroOmittedStations'],len(a['held'])) for a in proof['shards']])
if __name__=='__main__':replay('--build-detached' in sys.argv)
