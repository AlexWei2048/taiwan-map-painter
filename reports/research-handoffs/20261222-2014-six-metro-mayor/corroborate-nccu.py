import json,collections as C,re
from pathlib import Path
r=json.load(open('metro-exact-archive-review.json'));cities=json.load(open('nccu-city-extracted.json'));towns=json.load(open('nccu-town-extracted.json'));h=json.load(open('/tmp/isl1253/main/assets/history-local-2014.json'))
cc={'63000':('台北市','臺北市'),'65000':('新北市','新北市'),'68000':('桃园市','桃園市'),'66000':('台中市','臺中市'),'67000':('台南市','臺南市'),'64000':('高雄市','高雄市')}
mapParty={'63000':['中国国民党','无党籍'],'65000':['中国国民党','民主进步党'],'68000':['中国国民党','民主进步党','无党籍'],'66000':['中国国民党','民主进步党'],'67000':['中国国民党','民主进步党'],'64000':['中国国民党','民主进步党','无党籍']}
out={}
for c,d in r.items():
 city,off=cc[c];con=next(x for x in h['contests'] if x['election_id']=='2014-mayor' and x['county_name']==city);pp=C.Counter()
 for x in h['candidacies']:
  if x['contest_id']==con['contest_id']:pp[x['party_name']]+=x['votes']
 nums=[int(x.replace(',','')) for x in re.findall(r'\d[\d,]*',cities[c]['row']) if ',' in x] # all printed vote counts have comma
 vals=[con['valid_votes']]+[pp[p] for p in mapParty[c]];assert nums==vals,(c,nums,vals,dict(pp))
 cityproof={'source':cities[c]['source'],'physicalPage':1,'validVotes':nums[0],'namedPartyVotes':dict(zip(mapParty[c],nums[1:])),'otherPartiesNotInExtract':{k:v for k,v in pp.items() if k not in mapParty[c]},'recordedFieldsExact':len(nums),'directPDFStatus':'http503_indexed_original_text_verified'}
 t=towns[c];actual=d['townStats'];issues=[];known=0
 if t['rows'] and t['nameReadable']:
  for row in t['rows']:
   name=row['label'];assert name.startswith(off);name=name[len(off):];x=actual.get(name)
   if x!=row['stats']:issues.append([name,row['stats'],x])
   else:known+=1
  assert known==len(actual) and not issues
 elif t['rows']:
  assert C.Counter(tuple(z['stats']) for z in t['rows'])==C.Counter(tuple(z) for z in actual.values())
 out[c]={'city':cityproof,'town':{'source':t['source'].split('"')[0].strip(), 'readableNamedRowsExact':known,'unlabeledNumericTupleMultisetExact':len(actual) if t['rows'] and not t['nameReadable'] else 0,'rowCount':len(t['rows']),'issues':issues,'limitation':'cached official table; no byte fingerprint; Kaohsiung source name garbled; Taoyuan/Tainan town page unavailable'} }
 print(c,len(nums),known,out[c]['town']['unlabeledNumericTupleMultisetExact'])
Path('nccu-corroboration.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
