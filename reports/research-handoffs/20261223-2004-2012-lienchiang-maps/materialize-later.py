from pathlib import Path
import json,copy,hashlib
p=Path(__file__).parent;repo=p.parent/'repo';load=lambda f:json.loads(Path(f).read_text())
files={'2004-legislative':['regional'],'2008-legislative':['regional','party','plains','mountain'],'2009-mayor':['regional'],'2009-council':['regional'],'2009-township':['regional'],'2012-legislative':['regional','party','plains','mountain'],'2012-president':['regional']}
# Explicit eight groups in each contemporary source. Historical aliases fixed independently in #1293.
groups=[('介壽村',['09007010001']),('復興村、福沃村',['09007010002','09007010003']),('清水村、仁愛村、津沙村、馬祖村、珠螺村、四維村',['09007010004','09007010005','09007010006','09007010007','09007010008','09007010009']),('塘岐村、后沃村、橋仔村',['09007020001','09007020002','09007020003']),('坂里村、白沙村、芹壁村',['09007020005','09007020006','09007020004']),('青帆村、田沃村、西坵村',['09007030001','09007030002','09007030003']),('大坪村、福正村',['09007030005','09007030004']),('中柳村、樂華村',['09007040001','09007040002'])]
sources={
 2004:dict(url='https://www.matsu-news.gov.tw/news/article/40154',date='2004-11-13',title='第62次選委會議確認第六屆立委投票村配置',access='indexed_primary_source',note='原站直连503，已通过搜索提取当届公告正文，保留已正式电子原表及独立范围重复证据'),
 2008:dict(url='https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/02%E7%AB%8B%E6%B3%95%E5%A7%94%E5%93%A1/097%E5%B9%B4%E7%AC%AC7%E5%B1%86/01%E5%8D%80%E5%9F%9F/29%E9%80%A3%E6%B1%9F%E7%B8%A3/%E9%80%A3%E6%B1%9F%E7%B8%A3%E7%AB%8B%E5%A7%94%E9%81%B8%E8%88%89.pdf#page=1',date='2008-01-12',file='2008-bulletin.pdf',sha256='687f702e919805a6122ca4f9f315bb08793e1df2f37863967fdb3a5f4decff5a',title='第7屆立法委員選舉公報，投票村名册',access='official_original'),
 2009:dict(url='https://www.matsu.idv.tw/topicdetail.php?f=1&t=73740',date='2009-12-03',file='2009-notice-copy.html',sha256='ea6952cfb14de41f96acb528c07aab1c470b5e6a8341584e80d71274daab4787',title='連江縣選委會公告三合一選舉投開票所配置，馬祖日報同日轉載',access='contemporaneous_reprint',note='原纸2009_12归档不可用；原载来源、当届原表及乡总项分别互证，非独立签章公告'),
 2012:dict(url='https://web.cec.gov.tw/api/file/366e320d-4e49-4a18-ba13-2ca0e6c10a65.pdf#page=1',date='2012-01-14',file='2012-bulletin.pdf',sha256='23dd25a219fef9e3eae075462b95bab16351dc1917da6faf3fefaefd11f69fb1',title='第8屆立法委員選舉公報，投票村配置',access='official_original',sameDayPresident='https://www.matsu-news.gov.tw/news/article/18498',jointNotice='https://web.cec.gov.tw/lcec/article/6511')}
def normalize(s): return s.replace('福澳','福沃').replace('后澳','后沃').replace('田澳','田沃').replace('板里','坂里')
def raw_groups(y):
 a=[g[0] for g in groups]
 if y in [2004,2009]:a=[g.replace('福沃','福澳').replace('后沃','后澳').replace('田沃','田澳') for g in a]
 if y==2004:a=[g.replace('坂里','板里') for g in a]
 return a
geom={f['id']:f for f in load(repo/'assets/village-history/2011-01-01/09007-2001-legislative-reference.json')}
spec={};changes=[];total=0
for k,bs in files.items():
 y=int(k[:4]);notice=sources[y];raw=raw_groups(y)
 for b in bs:
  key=k+'-'+b;old=load(repo/f'assets/village-elections/{key}/09007.json');s=copy.deepcopy(old);assert len(s['units'])==8 and s['countyCode']=='09007'
  singles={};combined={};rows={};seen=set()
  for i,(u,original,(g,codes)) in enumerate(zip(s['units'],raw,groups),1):
   assert u['originalReportingCode']==str(i).zfill(4) and set(normalize(u['nameOfficial']).split('、'))==set(g.split('、')) and all(code.startswith(u['townCode']) for code in codes)
   assert not seen.intersection(codes);seen.update(codes)
   u['originalReportingNameAsStored']=u['nameOfficial'];u['referenceMemberNames']=g.split('、');u['unitType']='village' if len(codes)==1 else 'combined';u['verifiedHistoricalReportingScope']=dict(source=notice['url'],sourceDate=notice['date'],originalStation=str(i).zfill(4),printedScope=original)
   if len(codes)==1:u['historicalHouseholdVillageCode']=codes[0];singles[u['id']]=codes[0]
   else:u['historicalHouseholdMemberCodes']=codes
   if len(codes)!=1 and i!=3:
    assert [geom[c]['nameOfficial'] for c in codes]==g.split('、');combined[u['id']]=codes
   rows[u['id']]=[u['townCode'],u['nameOfficial'],u['unitType'],u['originalReportingCode'],singles.get(u['id']),combined.get(u['id']),u['referenceMemberNames'],codes]
  assert len(seen)==22 and len(singles)==1 and len(combined)==6
  v='atlas-segis-201101-'+str(y)+'-lienchiang-confirmed-combined'
  s['historicalReferenceScope']=dict(version=v,date='2011-01-01',unitCodes=singles,combinedCodes=combined)
  # Dedicated gate, while old reconciliation is replayed on exact preserved shard.
  s['coverageScope']='matsu2004_2012_verified_whole_group_reference'
  s['provenance'].append(dict(url=notice['url'],access='record',delivery='contemporary_village_allocation',**({'sha256':notice['sha256']} if 'sha256' in notice else {})))
  assert all(u['votes']==o['votes'] and u['statistics']==o['statistics'] for u,o in zip(s['units'],old['units']))
  path=p/'candidates';path.mkdir(exist_ok=True);(path/(key+'.json')).write_text(json.dumps(s,ensure_ascii=False,indent=2)+'\n')
  op=p/'previous';op.mkdir(exist_ok=True);(op/(key+'.json')).write_bytes((repo/f'assets/village-elections/{key}/09007.json').read_bytes())
  spec[key]=dict(version=v,electionDate=s['electionDate'],rows=rows,counts=[8,1,6])
  changes.append([key,len(s['units']),sum(len(u['votes']) for u in s['units']),sum(o['unitType']!=u['unitType'] for o,u in zip(old['units'],s['units'])),len(combined)])
json.dump({'sources':sources,'groups':{y:raw_groups(y) for y in sources},'spec':spec,'changes':changes},open(p/'scope-evidence.json','w'),ensure_ascii=False,indent=2)
print(*changes,sep='\n');print('ballots',len(changes),'new combined',sum(x[4] for x in changes),'corrected prior unit types',sum(x[3] for x in changes))
