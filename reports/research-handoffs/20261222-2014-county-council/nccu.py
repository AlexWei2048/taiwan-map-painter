import json,collections as C,os
from pathlib import Path
H=json.load(open(Path(os.environ['ISLAND_ROOT'])/'assets/history-local-2014.json'))
cities={'10002':'宜兰县','10004':'新竹县','10005':'苗栗县','10007':'彰化县','10008':'南投县','10009':'云林县','10010':'嘉义县','10013':'屏东县','10014':'台东县','10015':'花莲县','10016':'澎湖县','10017':'基隆市','10018':'新竹市','10020':'嘉义市','09020':'金门县','09007':'连江县'}
raw={'10004':[266771,152187,21795],'10005':[314552,129212,43906],'10007':[714429,281619,242667],'10008':[294467,124974,56808],'10009':[407455,63354,126952],'10010':[303569,68903,163524],'10013':[491192,149296,185330],'10002':[250213,92543,94092],'10015':[158301,95394,26431],'10014':[114992,76928,7457],'10016':[51498,19434,3821],'10017':[189213,84700,47931],'10018':[197530,70951,33124],'10020':[144568,38651,34777],'09020':[45443,33834,1491],'09007':[6640,4265,None]}
out={}
for c,city in cities.items():
 ps={x['contest_id']:x for x in H['contests'] if x['election_id']=='2014-council' and x['county_name']==city};v=C.Counter()
 for r in H['candidacies']:
  if r['contest_id'] in ps:v[r['party_name']]+=r['votes']
 vals=[sum(x['valid_votes'] for x in ps.values()),v['中国国民党'],v['民主进步党']]
 out[c]={'source':'https://vote.nccu.edu.tw/cec/G2014005.PDF','physicalPage':1,'printed':raw[c],'formal':vals,'fields':['valid_votes','中国国民党','民主进步党'],'differences':[[i,a,b] for i,(a,b) in enumerate(zip(raw[c],vals)) if a is not None and a!=b],'matched':sum(a is not None and a==b for a,b in zip(raw[c],vals)),'note':'indexed official table, direct PDF HTTP503 read_failure, source CEC noted, blank not inferred zero'}
 print(c,vals,raw[c],out[c]['differences'])
Path('nccu-proof.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
