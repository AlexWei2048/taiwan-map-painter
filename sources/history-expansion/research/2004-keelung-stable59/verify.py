import json,hashlib,zipfile,tarfile,io,re,collections,sys,subprocess
from pathlib import Path
root=Path(sys.argv[1]).resolve()
B=lambda p:(root/p).read_bytes()
J=lambda p:json.loads(B(p))
H=lambda b:hashlib.sha256(b).hexdigest()
D=lambda x:(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
prior='reports/research-handoffs/20270101-2005-keelung-stable-three-ballots177/proof.json'
source='assets/village-elections/2004-legislative-regional/10017.json'
archive='sources/history-expansion/research/2004-keelung-stable59/originals.tar.gz'
proof='reports/research-handoffs/20270102-2004-keelung-stable59/proof.json'
key='keelung2004Stable59Reference'
srcURLs={
 'cec-L-tickets.json':'https://db.cec.gov.tw/static/elections/data/tickets/ELC/L0/L1/d36526e5df9fd2ca60c91b0efba2cbf9/L/03_017_00_000_0000.json',
 'cec-L-profiles.json':'https://db.cec.gov.tw/static/elections/data/profiles/ELC/L0/L1/d36526e5df9fd2ca60c91b0efba2cbf9/L/03_017_00_000_0000.json',
 'cec-D-profiles.json':'https://db.cec.gov.tw/static/elections/data/profiles/ELC/L0/L1/d36526e5df9fd2ca60c91b0efba2cbf9/D/03_017_00_000_0000.json',
 'cec-D-tickets.json':'https://db.cec.gov.tw/static/elections/data/tickets/ELC/L0/L1/d36526e5df9fd2ca60c91b0efba2cbf9/D/03_017_00_000_0000.json',
 'ris9301.zip':'https://www.ris.gov.tw/documents/data/5/1/a66305e9-2179-45fa-a4a8-2e0120ec3faf.zip'}
srcSHA={'cec-L-tickets.json':'8565f8199305ed46069db728cbbb075d9600b97cc573dc0288057fa61aa17868','cec-L-profiles.json':'e0c723b91f21d6d2b943e8c1e359405452deb08ef6a12bf4ee0f3a975a5d2e9b','cec-D-profiles.json':'90780c24b027af242bbd2a6c9b6bfc2eb7b7e13320d00098d17391385a928fb8','cec-D-tickets.json':'50004443a4613c915bccf2fb23547c3201316d6e88449f0b7cd9cf8ae16f49e8','ris9301.zip':'760f0eb6818a1c99569f19f7d8999b38efab9c52894ea26f188bb141edfb962d'}
def ris(raw):
 z=zipfile.ZipFile(io.BytesIO(raw));r={}
 for n in z.namelist():
  for l in z.read(n).decode('cp950','replace').splitlines():
   a=re.match(r'^(10017\d{6})(.*)',l)
   if a:
    code,rest=a.groups();name=[x.strip() for x in re.split(r'[,\t ]+',rest) if x.strip()][-1];assert code not in r;r[code]=name
 return r
def replay(build=False):
 P=J(prior); assert H(B(prior))=='7b6119b779a1b5f0a71b7276d0c6d5cc1f06f6eb2adfc2c5c297c7e7db91af5b'
 # Replay the accepted 2005 three-ballot source and its full 20-period RIS matrix. This is not new vote or map evidence.
 subprocess.run([sys.executable,str(root/'sources/history-expansion/research/2005-keelung-stable-three-ballots177/verify.py'),str(root)],check=True,stdout=subprocess.DEVNULL)
 with tarfile.open(fileobj=io.BytesIO(B(archive)),mode='r:gz') as t:
  raws={n:t.extractfile(n).read() for n in srcURLs}
 assert all(H(raws[k])==v for k,v in srcSHA.items())
 def rows(p):return [r for v in json.loads(raws[p]).values() for r in v]
 with tarfile.open(fileobj=io.BytesIO(B(P['originals']['file'])),mode='r:gz') as t:
  r94=ris(t.extractfile('ris0.zip').read())
 r93=ris(raws['ris9301.zip']);assert r93==r94 and len(r93)==154
 s=J(source);marker=s.pop(key,None);assert H(D(s))=='f2ea4d931b8aa68953252ef27d70a0879684a015783b744c7468790dd78d5e23'
 assert (s['year'],s['office'],s['ballot'],s['electionDate'],s['countyCode'],s['nature'])==(2004,'legislative','regional','2004-12-11','10017','regular')
 assert all(any(v['url']==srcURLs[k] and v['sha256']==srcSHA[k] for v in s['provenance']) for k in ['cec-L-tickets.json','cec-L-profiles.json','cec-D-profiles.json','ris9301.zip'])
 assert len(s['units'])==154 and all(u['unitType']=='village' for u in s['units'])
 f=J(P['geometry']['file']);f09=J(P['geometry']['sameOfficialReference2009']['file']);assert H(B(P['geometry']['file']))==P['geometry']['sha256'];assert H(B(P['geometry']['sameOfficialReference2009']['file']))==P['geometry']['sameOfficialReference2009']['sha256']
 g={x['id']:x for x in f};assert len(g)==len(f)==157
 towns=set(P['towns']);target=[u for u in s['units'] if u['townOfficial'] in towns];assert len(target)==62
 ids={u['id']:u for u in s['units']};cn={str(x['id']):str(x['number']) for x in s['candidates']};k=lambda x:':'.join(x[z] for z in ('prv_code','city_code','area_code','dept_code','li_code'));stat={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
 lv=collections.defaultdict(list);lp=collections.defaultdict(list)
 for x in rows('cec-L-tickets.json'):lv[k(x)].append(x)
 for x in rows('cec-L-profiles.json'):lp[k(x)].append(x)
 assert set(lv)==set(lp)==set(ids)
 vv=collections.defaultdict(collections.Counter);ss=collections.defaultdict(collections.Counter)
 for u in s['units']:
  t=u['townOfficial'];a=lv[u['id']];b=lp[u['id']];assert len(b)==1 and b[0]['area_name']==u['nameOfficial'] and {v['area_name'] for v in a}=={u['nameOfficial']}
  v={str(x['cand_no']):x['ticket_num'] for x in a};assert len(a)==len(v)==len(u['votes']);assert v=={cn[i]:n for i,n in u['votes']};assert {k:b[0][f] for k,f in stat.items()}==u['statistics'];vv[t].update(v);ss[t].update(u['statistics'])
  assert sum(v.values())==u['statistics']['valid_votes']
 for t in vv:
  d=[r for r in rows('cec-D-profiles.json') if r['area_name']==t];v=[x for x in rows('cec-D-tickets.json') if x['area_name']==t];assert len(d)==1;assert dict(ss[t])=={k:d[0][f] for k,f in stat.items()};assert dict(vv[t])=={str(x['cand_no']):x['ticket_num'] for x in v}
 oldMaps=s['historicalReferenceScope']['unitCodes'];assert len(oldMaps)==92
 priorRows={(x['town'],x['name']):x for x in P['rows']};holdNames={x['mother'] for x in P['held']};hold=[];accept=[];codeMap={}
 for u in target:
  t,n=u['townOfficial'],u['nameOfficial'];assert u['sourceCode'] is None and u['boundaryStatus']=='missing' and u['id'] not in oldMaps
  if n in holdNames:hold.append({'id':u['id'],'town':t,'name':n,'reason':'2006 independently documented mother split retained as location-only'});continue
  q=priorRows[(t,n)];code=q['code'];x=g[code];assert x['townOfficial']==t and x['nameOfficial']==n and x['townId']==u['townCode'] and r93[code]==r94[code]==n
  for b,field in [('mayor','mayorId'),('council','councilId'),('assembly','assemblyId')]:
   sib=J(P['ballots'][b]['sourceFile']);w=[z for z in sib['units'] if z['id']==q[field]];assert len(w)==1 and w[0]['nameOfficial']==n and w[0]['townOfficial']==t and w[0]['townCode']==u['townCode'] and w[0]['originalReportingCode']==u['originalReportingCode'];assert sib['keelung2005Stable59Reference']['unitCodes'][q[field]]==code
  codeMap[u['id']]=code;accept.append({'id':u['id'],'town':t,'name':n,'code':code,'reference2005':q})
 assert len(codeMap)==59 and len(set(codeMap.values()))==59 and len(hold)==3 and len(target)==62
 result={'schemaVersion':1,'status':'historical-reference-only','base':'2d00c07d10f6b3d7ec4543cf81596c920cb83b7d','sourceFile':source,'oldShardSHA256':H(D(s)),'electionDate':s['electionDate'],'office':'legislative','ballot':'regional','countyCode':'10017','priorProof':prior,'priorProofSHA256':H(B(prior)),'exactElectionDayBoundary':False,'formalDataUnchanged':True,'sourceCodesUnchanged':True,'originals':{'file':archive,'sha256':H(B(archive)),'bytes':len(B(archive))},'raw':[{'file':k,'url':srcURLs[k],'sha256':srcSHA[k],'bytes':len(raws[k])} for k in srcURLs],'risBracketing':{'93年1月官码':len(r93),'94年1月官码':len(r94),'fullCityCodeNameEqual':True,'same2005AcceptedRows':59,'laterArchivedPeriods':20},'administrativeChanges':P['administrativeChanges'],'geometry':P['geometry'],'geometryAggregateSHA256':H(D(f)),'rows':accept,'unitCodes':codeMap,'held':hold,'sourceCounts':{'countyUnits':len(ids),'countyVoteCells':sum(len(u['votes']) for u in s['units']),'countyStatCells':len(ids)*4,'scopeUnits':len(target),'scopeVoteCells':sum(len(u['votes']) for u in target),'scopeStatCells':len(target)*4,'parentVotes':{k:dict(vv[k]) for k in sorted(towns)},'parentStatistics':{k:dict(ss[k]) for k in sorted(towns)}},'oldRuntime':{'matched':92,'groups':0,'locations':62},'newRuntime':{'matched':151,'groups':0,'locations':3},'locatorUpgrades':59,'newlyRendered':0,'limitations':'Nonlegal 2011 reference only; 93–94 complete official code/name roster exact, 2005 20 original RIS periods and 3 ballot sources/2009 comparator replayed, three mother/child splits retain location only. All original 2004 votes and geography other than certified display association unchanged.'}
 if build:(root/proof).write_bytes(D(result))
 else:
  assert J(proof)==result
  assert marker and marker['unitCodes']==codeMap and marker['oldShardSHA256']==result['oldShardSHA256'] and marker['proofFile']==proof and marker['proofSHA256']==H(B(proof))
 print('EXACT',result['sourceCounts'],'RIS93/94 exact, prior 20 RIS',len(codeMap),'held',hold)
if __name__=='__main__':replay('--build-proof' in sys.argv)
