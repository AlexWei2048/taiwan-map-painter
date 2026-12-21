import collections,contextlib,io,json,re,hashlib,pathlib
with contextlib.redirect_stdout(io.StringIO()):
 exec(open('replay.py').read())
page_sets=[(62,216,216),(63,217,228),(64,229,240),(65,241,252),(66,253,260)]
scopes="全里;1-12,27;13-26;全里;1-11,18-19;12-17;全里;1-13;14-28;29-39;40-51;1-12,24-28;13-23;1-6,8-12,24-25;7,13-23;全里;1-4,6-10,14-15;5,11-13,16-20;全里;1-13,27;14-26;全里;14-22;1-13;全里;全里;全里;全里;全里;全里;全里;4-8;2-3,9-15;1-6;7-14;1-6;7-12;1-5,7;6,8-12;13-15;全里;1-10,16;11-15;1-10;11-16".split(';')
assert len(scopes)==45
maps=json.load(open('map.json')); matches=collections.defaultdict(list)
for x in maps: matches[x['townId'],x['nameOfficial']].append(x['id'])
town_id={'阿蓮區':'64000230','田寮區':'64000220','永安區':'64000270'}
district_counts=collections.defaultdict(list)
for x in maps:
 if x['townId'] in town_id.values():district_counts[x['townId']].append(x['nameOfficial'])
rows=[];conflicts=[]
for p,a,b in page_sets:
 blocks={int(m[1]):blk for blk in re.split(r'\n\s*\n',pages[p-1]) if (m:=re.search(r'(\d{4})投開票所',blk))}
 for n in range(a,b+1):
  rp,t,ret,v=records[n]; blk=blocks[n]
  # Standalone township-village label from the jurisdiction column, not the address.
  labels=re.findall(r'(?m)^\s{22,}([\u3400-\u9fff]+里)(?=\s|$)|(?m:^[^\n]+?\s+([\u3400-\u9fff]{2,3}里)\s+(?=[\d全]))',blk)
  # Verify the visible jurisdiction label; the sole mismatch retains both strings.
  labels=set(a or b for a,b in labels if a or b); expected=ret
  assert expected in labels,(n,expected,labels)
  scope=scopes[n-216]
  assert scope=='全里' or re.fullmatch(r'\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*',scope)
  codes=matches[town_id[t],expected]
  result={'station':n,'returnsPage':rp,'scopePage':p,'district':t,'villageInReturns':ret,'villageInScope':expected,'scope':scope,'values':v}
  if ret!=expected or len(codes)!=1:
   conflicts.append({**result,'scopeReferenceCodes':codes,'returnReferenceCodes':matches[town_id[t],ret]})
  else:rows.append({**result,'code':codes[0]})
for t in town_id:
 actual=[r for r in rows+conflicts if r['district']==t]
 assert [sum(r['values'][i] for r in actual) for i in range(7)]==[district[t][i] for i in [0,1,2,3,4,5,9]]
seen=collections.defaultdict(set)
for r in rows:
 scope=r['scope']; key=(r['district'],r['villageInScope'])
 values={-1} if scope=='全里' else {i for item in scope.split(',') for a,*b in [list(map(int,item.split('-')))] for i in range(a,(b[0] if b else a)+1)}
 assert all(i not in seen[key] for i in values) and -1 not in seen[key] and (values!={-1} or not seen[key]),r
 seen[key].update(values)
print(len(rows),len(seen),len(conflicts),[(x['station'],x['villageInScope'],x['villageInReturns'],x['scopeReferenceCodes'],x['returnReferenceCodes']) for x in conflicts])
pathlib.Path('alian-tianliao-yongan.json').write_text(json.dumps({'noticePages':[62,66],'returnsPages':sorted({r['returnsPage'] for r in rows+conflicts}),'referenceDate':'2019-11-21','referenceNotElectionDayBoundary':True,'officialReportSHA256':hashlib.sha256(open('report.pdf','rb').read()).hexdigest(),'scopeVerifiedRows':rows,'quarantinedRows':conflicts},indent=2,ensure_ascii=False)+'\n')

