import csv,urllib.request as U,json,hashlib,concurrent.futures as C,time
from pathlib import Path
ballots={'00':'president','L1':'regional','L2':'plains','L3':'mountain','L4':'party'}
jobs=[]
countries=[(r[0].lstrip("'"),r[1].lstrip("'")) for r in csv.reader(open('president-elbase.csv',encoding='utf-8-sig')) if [x.lstrip("'") for x in r[2:5]]==['00','000','0000'] and r[0].lstrip("'")!='00']
for sub in ['P0','L0']:
 a=json.load(open('ELC_'+sub+'.json'))
 for z in a:
  for e in z['theme_items']:
   if not e['vote_date'].startswith('2008-'):continue
   t=e['legislator_type_id'];h=e['theme_id']
   for p,c in countries:
    for kind,lv in [('tickets','L'),('profiles','L'),('profiles','D')]:
     jobs.append((ballots[t],p+c,kind,lv,f'https://db.cec.gov.tw/static/elections/data/{kind}/ELC/{sub}/{t}/{h}/{lv}/{p}_{c}_00_000_0000.json'))
print(len(jobs),flush=True)
def get(x):
 t,c,k,l,u=x;file=Path(f'{t}-{c}-{k}-{l}.json')
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://db.cec.gov.tw/'}),timeout=35).read();data=json.loads(b);assert isinstance(data,dict) and data
  file.write_bytes(b);return [t,c,k,l,u,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [t,c,k,l,u,str(e),0]
with C.ThreadPoolExecutor(max_workers=8) as ex:r=list(ex.map(get,jobs))
Path('cec-direct-pins.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('Fetched',sum(bool(i[-1]) for i in r),'/',len(r));print([i[:4]+i[-2:] for i in r if not i[-1]])
