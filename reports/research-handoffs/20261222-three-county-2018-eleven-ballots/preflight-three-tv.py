import csv,re,json,collections as C,hashlib,urllib.request,urllib.parse,concurrent.futures, pathlib
root=pathlib.Path('/tmp/isl1253/sources'); main=pathlib.Path('/tmp/isl1253/main'); counties={'10007':'彰化縣','10005':'苗栗縣','10008':'南投縣'}; kinds={'council-regional':'縣市議員','council-plains':'平地原住民議員','council-mountain':'山地原住民議員','township-regional':'鄉鎮市長'}
def go(code,key):
 name=counties[code]; a=json.load(open(root/f'out-{code}'/(key+'.json')));d=json.load(open(main/f'assets/village-elections/2018-mayor-regional/{code}.json'));T={x['town']:x['townOfficial'] for x in d['units']};r={(T[u['town']],u['nameOfficial'],u['district'],n):v for u in a['rows'] for n,v in u['votes'].items()};
 if not r:return code,key,{'notApplicable':True}
 url='https://www.taiwanvotes.tw/data/csv/'+urllib.parse.quote(kinds[key]+'_2018_'+name)+'.csv?v=20261215012911';p=root/f'out-{code}'/(key+'-tv.csv');
 try:
  if not p.exists():
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/'}),timeout=40) as resp:p.write_bytes(resp.read())
  tv={}
  for x in csv.DictReader(open(p,encoding='utf-8-sig')):
   dt='00' if key.startswith('township') else re.search(r'第(\d+)選區',x['選區'])[1].zfill(2); k=(x['鄉鎮市區'],x['村里'],dt,x['號次']);assert k not in tv;tv[k]=int(x['得票數'])
  diff=[(k,r[k],tv[k]) for k in r.keys()&tv.keys() if r[k]!=tv[k]];return code,key,{'expected':len(r),'exact':len(r.keys()&tv.keys())-len(diff),'missing':sorted(r.keys()-tv.keys()),'extra':sorted(tv.keys()-r.keys()),'differences':diff,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'url':url,'sameSourceFamilyAsCEC':True}
 except Exception as e:return code,key,{'error':str(e),'url':url}
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as e: results=list(e.map(lambda t:go(*t),[(c,k) for c in counties for k in kinds]));
for c,k,a in results:print(c,k,{x:(len(y) if isinstance(y,list) else y) for x,y in a.items() if x not in ('url','sha256')},flush=True)
(root/'three-next-tv-preflight.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
