import json,collections as C,os
from pathlib import Path
H=json.load(open(Path(os.environ['ISLAND_ROOT'])/'assets/history-local-2014.json'))
cities={'63000':'台北市','65000':'新北市','68000':'桃园市','66000':'台中市','67000':'台南市','64000':'高雄市'}
# NCCU indexed PDF table page 1 totals, labelled columns only; source same CEC family. Read failure on direct PDF (503) separately recorded.
raw={'63000':[1471980,567792,578068],'65000':[1903028,741177,824417],'68000':[962750,361213,302881],'66000':[1464979,560089,584725],'67000':[974600,272235,448577],'64000':[1450401,500038,686758]}
out={}
for c,city in cities.items():
 ps={x['contest_id']:x for x in H['contests'] if x['election_id']=='2014-council' and x['county_name']==city};v=C.Counter()
 for r in H['candidacies']:
  if r['contest_id'] in ps:v[r['party_name']]+=r['votes']
 vals=[sum(x['valid_votes'] for x in ps.values()),v['中国国民党'],v['民主进步党']]
 out[c]={'source':f'https://vote.nccu.edu.tw/cec/E2014{c[:2]}5.PDF','physicalPage':1,'printed':raw[c],'formal':vals,'fields':['valid_votes','中国国民党','民主进步党'],'differences':[[i,a,b] for i,(a,b) in enumerate(zip(raw[c],vals)) if a!=b],'directPdf':'503 read_failure; indexed original table only; same CEC source stated'}
 print(c,vals,raw[c],out[c]['differences'])
Path('nccu-proof.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
