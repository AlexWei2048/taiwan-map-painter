import json,collections,subprocess,unicodedata,re,pathlib,hashlib
from opencc import OpenCC
cc=OpenCC('t2s');p=json.load(open('preflight.json'));h=json.load(open('/tmp/isl1271/main/assets/history-local-2009.json'));c={(r['contest_id'],r['ballot_number']):r for r in h['candidacies']}
v={'10002':[241883,97154,92867,None,None,51862],'10003':[736857,397879,183252,None,None,155726],'10004':[243220,186442,None,None,None,56778],'10005':[283726,157835,None,None,None,125891],'10007':[618827,359544,73006,None,None,186277],'10008':[258142,159122,6173,None,7966,84881],'10009':[344877,56871,101404,None,None,186602],'10010':[306405,76367,100146,2257,None,127635],'10013':[448834,136036,174714,None,None,138084],'10014':[103679,75343,None,None,None,28336],'10015':[147501,101167,22031,None,None,24303],'10016':[43841,29068,12223,None,None,2550],'09020':[38047,27551,None,None,None,10496],'09007':[4971,4780,None,None,None,191]}
names=['中国国民党','民主进步党','中华统一促进党','大道慈悲济世党','无党籍'];out={}
for k,z in p.items():
 a=collections.Counter()
 for r in z['rows'].values():
  for n,x in r['votes'].items():a[c[r['contestId'],n]['party_name']]+=x
 values=[sum(a.values()),*[a[n] for n in names]]
 assert all(x is None or x==y for x,y in zip(v[k],values))
 out[k]={'indexed':v[k],'actual':values,'namedFieldsExact':sum(x is not None for x in v[k])}
city={z['city']:k for k,z in p.items()};s=unicodedata.normalize('NFKC',subprocess.check_output(['pdftotext','-layout','nccu-township.pdf','-']).decode());cnt=0
for l in s.splitlines():
 a=l.split()
 if len(a)<2:continue
 k=city.get(cc.convert(a[0]))
 if not k:continue
 x=[int(t.replace(',','')) for t in a[1:] if re.fullmatch(r'[\d,]+',t)];verify=[z for z in v[k] if z is not None];assert x==verify,(k,x,verify);cnt+=len(x)
assert cnt==sum(x['namedFieldsExact'] for x in out.values());print('direct named fields',cnt)
pathlib.Path('nccu-check.json').write_text(json.dumps({'url':'https://vote.nccu.edu.tw/cec/H2009005.PDF','sha256':hashlib.sha256(pathlib.Path('nccu-township.pdf').read_bytes()).hexdigest(),'directNamedFieldsExact':cnt,'fields':['valid_votes',*names],'cities':out},ensure_ascii=False,indent=2))
