import json,sys,hashlib,collections
from pathlib import Path
p,lp,mp,signed=map(Path,sys.argv[1:5])
urls=['https://info.cec.gov.tw/vote2026/static/json/tbox/10002/0310002.json','https://info.cec.gov.tw/vote2026/static/json/tbox/10002/0210002.json','https://web.cec.gov.tw/api/file/b269dba4-363c-421f-b0df-30c22c82e028.pdf']
expected=['3b35e947527714bf1575ecf8252368490bfaecd4515d9d4abb6afa00c141827a','4e6bdc720028eaa32f2fd1d550c9f8a2056bd150180a0f0e2a47822d7849da8e','7b603a8a02ba990ec96e9b2d3ff3f64315e83453fea916a5b7206a6f597c18d7']
a=json.loads(p.read_bytes()); assert len(a['staged']['plains'])==68 and len(a['staged']['mountain'])==81
f=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
assert [f(lp),f(mp),f(signed)]==expected
rows=[]
for i,b in enumerate(('plains','mountain')):
 dc=collections.defaultdict(list)
 for d in json.loads([lp,mp][i].read_bytes())['depts']:
  for l in d['lis']:
   for t in l['tboxs']:
    if '不含' in t['ScopeLiName'] or '不含' in (t.get('neighbor') or ''):continue
    dc[t['tboxNo']].append({'deptCode':d['deptCode'],'liCode':l['liCode'],'name':l['liName'],'scope':t['ScopeLiName'],'neighbor':t.get('neighbor')})
 for u in a['staged'][b]:
  for s in u['stationEvidence']:
   ok=dc[s['station']]
   assert sorted({v['name'] for v in ok})==u['originalMembers'],(b,s['station'],ok)
   rows.append({'ballot':b,'contestId':u['contestId'],'reportingKey':u['reportingKey'],'station':s['station'],'ballotProfileRows':ok})
assert len(rows)==254 and len({(x['contestId'],x['station']) for x in rows})==254
print('PASS: 254 distinct same-ballot station profiles exactly match certified printed members.')
if len(sys.argv)>5:
 data={'schemaVersion':1,'status':'ballot-scope-reference-only','reviewedResearchHead':'7f5df6a0cc62024431deef97d450a46dfbc3d7c8','checkedMain':'2f80c817cf89f79bbe0799aa80989cb80bc7b1e8','originalProofSha256':f(p),'sources':[{'url':u,'sha256':h} for u,h in zip(urls,expected)],'note':'署名設所通知只核原件指紋，覆蓋證據來自分票種已公開電子設定；不把同源設定當第三票源，不宣稱投票日法律邊界或把合報拆給各村。','rows':rows}
 Path(sys.argv[5]).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
