CO='10004'
TOWN={f'{i*10:03}':(t,t.translate(str.maketrans('東鎮關鄉豐橫寶','东镇关乡丰横宝'))) for i,t in enumerate('竹北市 竹東鎮 新埔鎮 關西鎮 湖口鄉 新豐鄉 芎林鄉 橫山鄉 北埔鄉 寶山鄉 峨眉鄉 尖石鄉 五峰鄉'.split(),1)}
D={1:['010'],2:['010'],3:['050'],4:['060'],5:['040'],6:['030'],7:['080','120'],8:['070'],9:['020','130'],10:['100'],11:['090','110']}
D1=set('尚義里 崇義里 新港里 大義里 白地里 大眉里 麻園里 溪州里 新庄里 聯興里 泰和里 新社里 新國里 竹義里 新崙里'.split())
D2=set('竹北里 竹仁里 福德里 北崙里 中崙里 文化里 興安里 斗崙里 北興里 十興里 鹿場里 東興里 中興里 東平里 東海里 隘口里'.split())
def district(t,v):
 if t=='010':
  assert (v in D1) != (v in D2),v
  return 1 if v in D1 else 2
 return next(k for k,ts in D.items() if t in ts)
def path(k,d,t='000',s='0000'):return f'{k}/{CO}{d:02}{t}000{s}.html'
if __name__=='__main__':
 import json
 from pathlib import Path
 raw=json.loads(Path('raw/scope/01.json').read_text())
 assert {v['liName'] for t in raw['depts'] if t['deptCode']=='010' for v in t['lis']}==D1|D2 and not D1&D2
 for d,ts in D.items():
  print(path('T1',d))
  for t in ts:
   for k in ('T1','ST'): print(path(k,d,t))
   rows=next(x['lis'] for x in raw['depts'] if x['deptCode']==t)
   for s in sorted(s['tboxNo'] for v in rows if district(t,v['liName'])==d for s in v['tboxs']): print(path('T1',d,t,s))
