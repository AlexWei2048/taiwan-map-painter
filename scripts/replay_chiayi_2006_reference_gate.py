from pathlib import Path
from collections import Counter
import hashlib,json,sys
root=Path(sys.argv[1]); data=Path(sys.argv[2])
proof=json.loads(data.read_text())
assert proof['contestId']=='by:legislative:2006-03-11:嘉义市:all' and len(proof['units'])==108
target={r['villageOfficialCode']: {'name':r['villageName'],'town':r['townNameAsPrinted']} for r in proof['units']}
baseline={}
for pattern in ['map-villages-[1-5].json','map-villages-current-[1-5].json']:
 index={}; files=[]
 for f in sorted(root.glob(pattern)):
  raw=f.read_bytes()
  files.append({'file':'assets/'+f.name,'sha256':hashlib.sha256(raw).hexdigest()})
  for row in json.loads(raw):
   key=row['id']
   if not key.startswith('100200'):continue
   assert key not in index and row.get('d')
   index[key]={'file':'assets/'+f.name,'name':row['name'],'town':row['town']}
 assert len(files)==5 and len(index)==84
 baseline[pattern]={'sources':files,'paths':index}
a,b=[x['paths'] for x in baseline.values()]
assert set(a)==set(b)
matched=sorted(set(target)&set(a))
missing=sorted(set(target)-set(a))
modern=sorted(set(a)-set(target))
assert [len(matched),len(missing),len(modern)]==[56,52,28]
report={'schemaVersion':1,'contestId':proof['contestId'],'electionDate':'2006-03-11','historicalRosterSize':108,'historicalRosterSha256':hashlib.sha256(data.read_bytes()).hexdigest(),'referenceAssetSizes':[84,84],'assets':[p['sources'] for p in baseline.values()],'historicAuthority':{'publisher':'嘉義市政府','title':'第八屆第一次定期大會市長施政總報告','pdfPage':54,'cityNoticeDate':'2009-06-01','effectiveDate':'2010-02-01','before':{'東區':53,'西區':55},'after':{'東區':39,'西區':45},'url':'https://icmp-ws.chiayi.gov.tw/Download.ashx?icon=..pdf&n=56ys5YWr5bGG56ys5LiA5qyh5aSn5pyD5biC6ZW35pa95pS%2F57i95aCx5ZGKLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvMzk5L3JlbGZpbGUvOTM2OC8xNTA0MzYvM2VhYTc2ZDItOTVlNi00NmMxLTg3NzUtZGFiYWFkN2U2NzQzLnBkZg%3D%3D#page=54'},'sameCodeReferenceOnly':[{'code':k,**target[k],'paths':[a[k],b[k]]} for k in matched],'historicalNoReferenceByCode':[{'code':k,**target[k]} for k in missing],'newerReferenceNotInHistoricRoster':[{'code':k,**a[k]} for k in modern],'boundaryCertified':False,'mapRenderable':False,'historicalVerticesMatched':0,'limitation':'两套现用参考资产都只对应改编后84里。即便代码相同也不代表2006年边界不变。先找2010年2月改编前的真实界线，再核图层日期、顶点与相邻关系；禁止沿用图形或按统计摊票。'}
(root/'chiayi-2006-reference-gate.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print('2006 matches by code only',len(matched),'no reference by code',len(missing),'newer excluded',len(modern),'historical safe polygons',0)
