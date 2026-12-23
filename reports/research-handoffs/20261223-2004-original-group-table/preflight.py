import json,csv,collections,pathlib,hashlib,sys
p0=json.load(open(sys.argv[1]))
p1=json.load(open(sys.argv[2]))
allscopes={**p0['scopes'],**p1['scopes']}
assert all(next(x for x in p['pins'] if x['name']=='nccu-votes.csv')['sha256']==hashlib.sha256(pathlib.Path(sys.argv[3]).read_bytes()).hexdigest() for p in [p0,p1])
nv=list(csv.DictReader(open(sys.argv[3],encoding='utf-8-sig')))
assert all(next(x for x in p['pins'] if x['name']=='nccu-stats.csv')['sha256']==hashlib.sha256(pathlib.Path(sys.argv[4]).read_bytes()).hexdigest() for p in [p0,p1])
ns=list(csv.DictReader(open(sys.argv[4],encoding='utf-8-sig')))
counties={'10008':'南投縣','10011':'台南縣','10014':'台東縣','10013':'屏東縣','10015':'花蓮縣'}
families={
'10008:名間鄉':[(['0144','0145'],'田仔村'),(['0146','0147'],'大庄村'),(['0148'],'部下村')],
'10011:西港鄉':[(['0256','0266'],'南海村'),(['0264'],'永樂村'),(['0265'],'新復村')],
'10014:成功鎮':[(['0050','0051'],'忠智里'),(['0049'],'忠仁里')],
'10014:長濱鄉':[(['0105','0106'],'樟原村'),(['0104'],'三間村')],
'10015:壽豐鄉':[(['0088','0091'],'池南村'),(['0090'],'志學村')],
'10013:屏東市':[([c],n) for c,n in [('0001','武廟里'),('0002','光榮里'),('0003','文明里'),('0005','大埔里'),('0006','崇智里'),('0008','安樂里'),('0009','金泉里'),('0017','楠樹里'),('0025','永順里'),('0040','擇仁里'),('0043','一心里'),('0063','明正里')]],
'10015:花蓮市':[(['0021'],'主睦里')]}
out={}
for key,fs in families.items():
 co,town=key.split(':');scope=counties[co]+town;x=allscopes[key]
 R={r['code']:r for r in x['held']};N=collections.defaultdict(dict);S={}
 for r in nv:
  if r['鄉鎮區'].replace('臺','台')==scope.replace('臺','台'):N[r['里'][len(scope):]][int(r['號次'])]=int(r['里_得票數'])
 for r in ns:
  if r['鄉鎮'].replace('臺','台')==scope.replace('臺','台'):S[r['里'][len(scope):]]=[int(v) if v!='--' else None for v in [r['里_選舉人數'],r['里_投票數'],r['里_有效票數'],r['里_無效票數']]]
 seen=set();rec=[];members={n for r in R.values() if '、' in r['name'] for n in r['name'].split('、')}
 for codes,n in fs:
  rows=[R[c] for c in codes];a=[sum(r['votes'][i]for r in rows) for i in range(2)];st=[sum(r['stats'][i]for r in rows)for i in range(4)]
  assert N[n]==dict(enumerate(a,1)) and S[n]==st,(key,codes,n,a,st,N[n],S[n])
  matches=[name for name in N if N[name]==dict(enumerate(a,1)) and S.get(name)==st]
  assert matches==[n],(key,codes,n,matches)
  for r in rows:
   assert r['code'] not in seen and dict(r['tvRows'])==dict(enumerate(r['votes'],1))
   seen.add(r['code']);assert '、' in r['name'] or r['name'] in members
   r={**r,'nccuAggregateVotes':a,'nccuAggregateStats':st,'unitType':'combined' if '、' in r['name'] else 'unresolved','originalVillageMembers':r['name'].split('、'),'nccuAggregationLabel':n,'aggregationCodes':codes}
   rec.append(r)
  print(key,codes,'NCCU',n,a,st)
 assert len(rec)==len(seen)
 out[key]={'town':town,'groups':rec,'fullParent':x['parent'],'remaining': [r for r in x['held'] if r['code'] not in seen]}
print('TOTAL',sum(len(x['groups'])for x in out.values()),'combined',sum(r['unitType']=='combined' for x in out.values()for r in x['groups']))
import hashlib
paths=sys.argv[1:3]
proof={'schemaVersion':1,'scopes':out,'parentProofSha256':[hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest() for f in paths],'decision':'只保留中選會明示原始群組及部分單村行，TaiwanVotes原行一致，政大對應原組或合計六欄唯一閉合；不拆票、不配圖、不聲稱完整單村或當屆法定邊界。'}
pathlib.Path(sys.argv[5]).write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
