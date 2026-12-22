import re,json,collections,hashlib,pathlib
pages=open('hsinchu-township-original.txt').read().split('\f');left=[]
for pg in (1,2):
 for line in pages[pg-1].splitlines():
  m=re.match(r'\s*(\S+里)\s+(\d+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s*$',line)
  if m:left.append([m.group(1),int(m.group(2)),*[int(v.replace(',','')) for v in m.groups()[2:]]])
right=[]
for pg in (3,4):
 for l in pages[pg-1].splitlines():
  if re.fullmatch(r'\s*[\d,]+(?:\s+[\d,]+){5}\s+\d+(?:\.\d*)?\s*',l):
   a=l.split();right.append([int(x.replace(',','')) for x in a[:6]])
right=right[1:]
print(len(left),len(right))
assert len(left)==len(right)==77
rows=[];out=collections.defaultdict(lambda:{'votes':[0]*2,'stat':[0]*4,'stations':[]})
for (nm,n,v1,v2,valid),(invalid,cast,notcast,issued,spare,registered) in zip(left,right):
 assert v1+v2==valid and valid+invalid==cast and cast+notcast==issued and issued+spare==registered,(nm,n)
 row={'village':nm,'station':n,'votes':[v1,v2],'stat':[registered,cast,valid,invalid]};rows.append(row)
 x=out[nm];x['votes']=[a+b for a,b in zip(x['votes'],row['votes'])];x['stat']=[a+b for a,b in zip(x['stat'],row['stat'])];x['stations'].append(n)
p=pathlib.Path('preflight.json');x=json.loads(p.read_text());b=x['10004'];changed=[]
for k,v in b['rows'].items():
 if v['townOfficial']!='竹北市':continue
 y=out[v['nameOfficial']];assert y['votes']==[v['votes']['1'],v['votes']['2']]
 if y['stat']!=v['stats']:changed.append({'key':k,'oldStats':v['stats'],'adoptedStats':y['stat'],'originalName':v['nameOfficial'],'stations':y['stations'],'candidateVotes':y['votes']})
print(changed)
assert len(changed)==1 and changed[0]['key']=='10004:010:0010'
r=changed[0];v=b['rows'][r['key']];v['originalElectronicStats']=v['stats'];v['stats']=r['adoptedStats']
sha=hashlib.sha256(pathlib.Path('hsinchu-township-original.pdf').read_bytes()).hexdigest();assert sha=='e4e044c31d39165c04150b2fefe29d077d56c6b5a8fbd607b8a8cecbc6279683'
v['statisticsEvidence']={'url':'https://web.cec.gov.tw/api/file/745b0716-0bda-41f4-b2bf-469f9db71296.pdf','sha256':sha,'pages':[1,3],'stations':r['stations'],'printedVoteVectorMatchesElectronic':True}
assert [sum(v['stats'][i] for v in b['rows'].values() if v['townOfficial']=='竹北市') for i in range(4)]==[93714,62280,59726,2554]
b['issues']=[];b['formalChecks']+=6;b['printedStatisticsCorrections']=changed
p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':')));pathlib.Path('hsinchu-correction-proof.json').write_text(json.dumps({'source':v['statisticsEvidence'],'all77StationsChecked':True,'corrections':changed,'townParentTotalsExact':True,'newVotes':0},ensure_ascii=False,indent=2));pathlib.Path('hsinchu-original-replay.json').write_text(json.dumps({'rows':rows,'villages':out},ensure_ascii=False,indent=2))
