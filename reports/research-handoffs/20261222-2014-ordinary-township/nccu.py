import json,collections as C,os
from pathlib import Path
H=json.load(open(Path(os.environ['ISLAND_ROOT'])/'assets/history-local-2014.json'));p=json.load(open('preflight.json'))
# Indexed NCCU H2014005, page 1: five explicitly labelled party groups, blanks are not asserted as zero.
raw={'10004':[256707,157398,2504,None,None,96805],'10005':[309544,122732,None,None,None,186812],'10007':[716176,262069,260915,2696,None,190496],'10008':[290715,92100,74601,None,4061,119953],'10009':[402326,57800,191547,None,None,152979],'10010':[301308,36708,179093,None,None,85507],'10013':[486248,108479,185342,3288,None,189139],'10002':[246181,94821,121204,None,None,30156],'10015':[157363,80585,28177,None,None,48601],'10014':[117106,67869,31064,None,None,18173],'10016':[52326,17442,6636,None,None,28248],'09020':[43135,33161,None,None,None,9974],'09007':[6516,5681,None,None,None,835]}
labels=['valid','中国国民党','民主进步党','台湾团结联盟','树党','其他'];cand={x['contest_id']:[] for x in H['contests'] if x['election_id']=='2014-township' and x['electorate']=='regional'}
for x in H['candidacies']:
 if x['contest_id'] in cand:cand[x['contest_id']].append(x)
out={}
for c,j in p.items():
 t=C.Counter();contests={x['contestId'] for x in j['rows'].values()}
 for i in contests:
  for x in cand[i]:
   k=x['party_name'];t[k if k in labels else '其他']+=x['votes']
 t['valid']=sum(r['stats'][2] for r in j['rows'].values())
 vals={k:v for k,v in zip(labels,raw[c]) if v is not None}
 diff={k:[v,t[k]] for k,v in vals.items() if v!=t[k]};print(c,len(vals),diff)
 out[c]={'printed':vals,'formal':dict(t),'matched':len(vals)-len(diff),'differences':diff}
Path('nccu-county-proof.json').write_text(json.dumps({'source':'https://vote.nccu.edu.tw/cec/H2014005.PDF','physicalPage':1,'indexedRead':'公开索引表；直接原PDF不宣称已经复取；空白不补零；政大表来源亦注明CEC，不宣称统计独立。','countyProof':out},ensure_ascii=False,indent=2)+'\n')
