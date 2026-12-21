import collections,contextlib,io,json,re,hashlib,pathlib
with contextlib.redirect_stdout(io.StringIO()):
 exec(open('replay.py').read())
page_sets=[(49,60,60),(50,61,72),(51,73,84),(52,85,96),(53,97,108),(54,109,120),(55,121,126)]
scopes="""1-10,18-20,26-27;11-17,22-25;2-10;11-21;1-4,7-14;5,6,15-22;1-8;9-15;1-5,12-16;6-11;1-8;9-16;全里;全里;1-6,16-25,29-30;7-15,28,31-32;全里;全里;10-15;1-9;1-4,7-10,16-19;5-6,11-15,20;1-3,15;5-6,8-14;1-4,6-9;5,15-16,19-20,21,23;10-14,17-18,22,24-25;1-4,14;5-8;9-13,15-19;全里;全里;全里;全里;全里;1-10,21;11-20,22-24;1-10;11-19;1-7,17-21;8-16,22-24;1-14;15-27;全里;1-10,17-20;11-16,21-22;10-19;1-9,20,21;10-20;1-9;全里;全里;7-16;1-6,17-18;全里;全里;1-21;22-32;1-10,15;11-14;10-19;1-9;全里;11-19;1-10,20;1-9;10-16""".split(';')
assert len(scopes)==67
maps=json.load(open('map.json')); matches=collections.defaultdict(list)
for x in maps: matches[x['townId'],x['nameOfficial']].append(x['id'])
town_id={'旗山區':'64000300','美濃區':'64000310'}
district_counts=collections.defaultdict(list)
for x in maps:
 if x['townId'] in town_id.values():district_counts[x['townId']].append(x['nameOfficial'])
rows=[];conflicts=[]
for p,a,b in page_sets:
 blocks={int(m[1]):blk for blk in re.split(r'\n\s*\n',pages[p-1]) if (m:=re.search(r'(\d{4})投開票所',blk))}
 for n in range(a,b+1):
  rp,t,ret,v=records[n]; blk=blocks[n]
  # Standalone township-village label from the jurisdiction column, not the address.
  labels=re.findall(r'(?m)^\s{24,}([\u3400-\u9fff]+里)(?=\s|$)|(?m:^[^\n]+?\s{4,}([\u3400-\u9fff]{2,3}里)\s+(?=[\d全]))',blk)
  # Verify the visible jurisdiction label; the sole mismatch retains both strings.
  labels=set(a or b for a,b in labels if a or b); expected=ret
  assert expected in labels,(n,expected,labels)
  scope=scopes[n-60]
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
pathlib.Path('qishan-meinong.json').write_text(json.dumps({'noticePages':[49,55],'returnsPages':[465,467],'referenceDate':'2019-11-21','referenceNotElectionDayBoundary':True,'officialReportSHA256':hashlib.sha256(open('report.pdf','rb').read()).hexdigest(),'scopeVerifiedRows':rows,'quarantinedRows':conflicts},indent=2,ensure_ascii=False)+'\n')

