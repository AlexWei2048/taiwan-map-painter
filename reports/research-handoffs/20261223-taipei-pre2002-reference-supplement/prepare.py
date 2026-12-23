import json, hashlib, collections, pathlib
d=pathlib.Path('/tmp/taipei2002'); b=d/'base'
parent=json.load(open(b/'pre2010.json'))
changed={
'松山區':'東昌 東勢 中華',
'信義區':'廣居 安康 國業 惠安 三張',
'大安區':'學府 農場 青峰',
'中山區':'成功 永安 金泰 北安',
'中正區':'建國 黎明',
'大同區':'玉泉 建明 建功 朝陽 景星 國順 國慶 重慶 保安 老師 文昌',
'萬華區':'糖廍 綠堤',
'文山區':'興豐 興旺 興光 興家 木新 樟腳 興昌 博嘉 木柵 順興 萬芳 忠順 萬美',
'南港區':'成福 仁福',
'內湖區':'湖興 港華 西湖 西康 港墘 東湖 大湖 內溝 葫洲 港都 安湖 秀湖 安泰 金湖 康寧 明湖 蘆洲 麗山',
'士林區':'岩山 名山 社子 社新 天和 天山 天玉 天母 翠山 臨溪',
'北投區':'溫泉 林泉 中和 湖山 大屯 湖田'}
exclude={(t,n+'里') for t,names in changed.items() for n in names.split()}
subset=[x for x in parent if (x['townOfficial'],x['nameOfficial']) not in exclude]
print('parent',len(parent),'subset',len(subset),'counts',collections.Counter(x['townOfficial'] for x in subset))
print('missing exclude',exclude-{(x['townOfficial'],x['nameOfficial']) for x in parent})
print('shards',[(f.name,f.stat().st_size) for f in b.glob('*.json')])
mapping={(x['townOfficial'],x['nameOfficial']):x['id'] for x in subset}
assert len(mapping)==len(subset)==370
proof={'schemaVersion':1,'notice':{'url':'https://twinfo.ncl.edu.tw/tiqry/hypage.cgi?HYPAGE=search/merge_pdf.hpg&type=g&dtd_id=12&sysid=H0225583','id':'府民一字第09116710901號','effective':'2002-09-01','printedPages':'55–59','downloadSHA256':hashlib.sha256((d/'final2002.pdf').read_bytes()).hexdigest(),'note':'PDF merge service regenerates metadata; same catalog and pages'},'parentReferenceSHA256':hashlib.sha256((b/'pre2010.json').read_bytes()).hexdigest(),'historicalReferenceOnly':True,'validElectionDates':['1994-05-01','2002-08-31'],'excludedChangeNames':{t:names.split() for t,names in changed.items()},'referenceRoster':[{'town':x['townOfficial'],'name':x['nameOfficial'],'code':x['id']} for x in subset],'scopes':{}}
for f in sorted(b.glob('*.json')):
 if f.name=='pre2010.json':continue
 s=json.load(open(f)); old=s['historicalReferenceScope']['unitCodes'];safe={};seen=set()
 for u in s['units']:
  if u.get('unitType')!='village':continue
  if 'originalVillageMembers' in u and u['originalVillageMembers']!=[u['nameOfficial']]:continue
  key=(u['townOfficial'],u['nameOfficial']); code=mapping.get(key)
  if code:
   assert code not in seen,(f.name,key)
   safe[u['id']]=code;seen.add(code)
 removed=sorted(set(old)-set(safe)); added=sorted(set(safe)-set(old))
 assert all(old[id]==safe[id] for id in set(old)&set(safe))
 print(f.stem,len(old),len(safe),len(added),len(removed))
 proof['scopes'][f.stem]={'electionDate':s['electionDate'],'sourceShardSHA256':hashlib.sha256(f.read_bytes()).hexdigest(),'historicalReferenceScopeVersion':s['historicalReferenceScope']['version'],'unitCodes':safe,'removedOldUnitIds':removed,'oldCount':len(old),'newCount':len(added),'removedCount':len(removed),'allOriginalUnits':len(s['units'])}
print('total',sum(s['newCount'] for s in proof['scopes'].values()),sum(s['removedCount'] for s in proof['scopes'].values()))
out=d/'63000-pre2002-unchanged-reference.json';out.write_text(json.dumps(subset,ensure_ascii=False,separators=(',',':'))+'\n')
proof['referenceSHA256']=hashlib.sha256(out.read_bytes()).hexdigest()
(d/'pre2002-proof.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
