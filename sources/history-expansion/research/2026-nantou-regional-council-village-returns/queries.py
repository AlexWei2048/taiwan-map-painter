import json
D={1:['010','060'],2:['030','080'],3:['050','110','090','120'],4:['040','070'],5:['020','100','130']}
def path(k,d,t='000',s='0000'):return f'{k}/10008{d:02d}{t}000{s}.html'
if __name__=='__main__':
 root={a['deptCode']:a['lis'] for a in json.load(open('0110008.json'))['depts']}
 for d,ts in D.items():
  print(path('T1',d))
  for t in ts:
   print(path('ST',d,t));print(path('T1',d,t))
   for s in sorted({s['tboxNo'] for v in root[t] for s in v['tboxs']}):
    print(path('T1',d,t,s))
