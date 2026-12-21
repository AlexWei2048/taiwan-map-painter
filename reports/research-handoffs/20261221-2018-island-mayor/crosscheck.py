import csv, json, collections, hashlib, pathlib, re
PIN={
 'elbase.csv':'8a127165bfa331ba84785e55af7e0c6bb7e24ba8bc177ae0b6a9549fa07bd3ba',
 'elcand.csv':'3ff2e471a8a9c69465913366787a530c95c7fcc70e66d548e9205c35afd7b28a',
 'elctks.csv':'836293dd8cd8e22f2e524047ca6c1bc73960294051c60c20d6d3fe76af773e81',
 'elprof.csv':'0c01ef99dde34a0f623640be87fedfb306a77adc136f3db3d9313d3a4cc03bf9'
}
def rows(p):
 assert hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()==PIN[p]
 return [[x.lstrip("'") for x in a] for a in csv.reader(open(p,encoding='utf-8-sig'))]
base=rows('elbase.csv'); prof=rows('elprof.csv');votes=rows('elctks.csv'); roster=rows('elcand.csv')
meta=[('penghu','10','016','澎湖县',['翁珍聖','鄭清發','陳大松','吳政隆','賴峰偉','陳光復','呂華苑']),('kinmen','09','020','金门县',['楊鎮浯','洪志恒','汪承樺','陳福海','謝宜璋','洪和成'])]
for region,a,b,county,official_names in meta:
 arr=[r for r in base if r[:3]==[a,b,'00']]
 names={tuple(r[:5]):r[5] for r in arr}
 assert len(arr)==len(names)
 towns={k[3]:val for k,val in names.items() if k[3]!='000' and k[4]=='0000'}
 num=len(official_names)
 disk=json.load(open(region+'.json')); assert disk['region']==region
 literal={tuple([u['town'],u['village']]):u for u in disk['units']}
 candidates=[r for r in roster if r[:3]==[a,b,'00']]
 assert [r[6] for r in sorted(candidates,key=lambda r:int(r[5]))]==official_names
 assert len(literal)==len(disk['units'])
 sp={tuple(r[:5]):list(map(int,[r[9],r[8],r[6],r[7]])) for r in prof if r[:3]==[a,b,'00'] and r[5]=='0'}
 sv=collections.defaultdict(dict)
 for r in votes:
  if r[:3]!=[a,b,'00'] or r[5]!='0':continue
  k=tuple(r[:5]);assert int(r[6]) not in sv[k];sv[k][int(r[6])]=int(r[7])
 matched=set()
 for k,name in names.items():
  expected=[sv[k][i] for i in range(1,num+1)]+sp[k]
  if k[3]=='000':
   assert expected==disk['totals'];continue
  town=towns[k[3]]
  if k[4]=='0000':
   assert expected==disk['parents'][town];continue
  r=literal[(town,name)]; assert r['values']==expected,(region,town,name,r['values'],expected)
  matched.add((town,name));r.update(townCode=a+b+k[3],officialVillageCode=a+b+k[3]+k[4],candidatePartySource='CEC archived local-election candidate roster',valueVerification='exact_match_2018_official_printed_and_archived_CEC_village_subtotal')
 assert matched==set(literal)
 disk['baseSourcesSha256']=PIN
 disk['parentComparisons']={'countyAndTownGroups':7,'candidateAndStatisticValues':7*(num+4),'result':'exact'}
 json.dump(disk,open(region+'-verified.json','w'),ensure_ascii=False,indent=2)
 print(region,'full data match',len(matched), 'cells',len(matched)*(num+4))
