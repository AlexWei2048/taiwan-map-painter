from pathlib import Path
from opencc import OpenCC
import json,collections as C,re,glob,csv
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台')
read=lambda p:json.loads(Path(p).read_text())
# official SEGIS catalogue changes between 2008M01 and 2011M01 are explicitly excluded;
# the 2010 administrative merger recoding uses original official village-level crosswalks.
affected={'高雄縣':{'三民鄉','桃源鄉','岡山鎮'},'新竹縣':{'寶山鄉','新豐鄉'},'臺北縣':{'淡水鎮','汐止市','三峽鎮'},'高雄市':{'小港區','三民區'},'桃園縣':{'中壢市','楊梅鎮','八德市','觀音鄉','蘆竹鄉'},'澎湖縣':{'馬公市'},'嘉義市':{'東區','西區'},'苗栗縣':{'竹南鎮','頭份鎮'},'臺北市':{'文山區','南港區','內湖區'},'臺南市':{'東區'}}
# 2011 official vector from earlier verified 2009/2010 raw SEGIS archive
geo=C.defaultdict(list);geoid={}
for f in list(Path('../2009-county-mayor').glob('*-geo-10012.json'))+list(Path('../2010-metro-mayor').glob('*-geo-10012.json')):
 for g in next(iter(read(f)['objects'].values()))['geometries']:
  u=g['properties'];geo[u['town'],u['name']].append(u['id']);geoid[u['id']]=u
cross=C.defaultdict(list)
for f in list(Path('../2010-metro-mayor').glob('*-merger-crosswalk.txt'))+[Path('../2009-county-mayor/10003-merger-crosswalk.txt')]:
 x=f.read_text();a=re.findall(r'^\s*(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s+(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s*$',x,re.M)
 for nt,nv,na,nn,ot,ov,oa,on in a:
  gid=nt+nv
  if gid in geoid and geoid[gid]['name']==nn and geoid[gid]['town']==nt:cross[ot,oa,on].append([gid,ot+ov,nn,na,f.name])
def rows(t,f):return ([x.strip().lstrip("'") for x in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
results={};global_pairs={}
for t in ['president','regional','party','plains','mountain']:
 names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
 d={}
 for f in glob.glob(t+'-*-profiles-D.json'):
  for rr in read(f).values():
   for r in rr:
    d[tuple(r[x] for x in ['prv_code','city_code','area_code','dept_code'])]=(r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code'],r['area_name'])
 out={};held={};used=C.defaultdict(list)
 for k,n in names.items():
  if k[3]=='000' or k[4]=='0000':continue
  co=names[k[:2]+('00','000','0000')];town=names[k[:4]+('0000',)] if k[:4]+('0000',) in names else names[k[:2]+('00',)+k[3:4]+('0000',)]
  key=':'.join(k);raw=n
  if t=='president' and key=='03:012:00:016:0182':n='公舘村'
  x=d.get(k[:4])
  if x is None or x[1]!=town:held[key]=[co,town,raw,'direct_CEC_town_scope_missing_or_disagrees'];continue
  tc=x[0]
  if town in affected.get(co,set()):held[key]=[co,town,raw,'official_2008_to_2011_boundary_change_town'];continue
  if '、' in n or (t in ('party','plains','mountain') and co=='桃園縣' and town=='中壢市' and n in ['2龍德里','龍德里','6內定里','內定里','7舊明里','舊明里']):held[key]=[co,town,raw,'combined_or_split_reporting_grain'];continue
  a=cross.get((tc,co+town,n),[])
  if len(a)==1:
   g,rid,gn,area,source=a[0];out[key]=[g,rid,tc,co,town,n,source]
  elif len(geo.get((tc,n),[]))==1:
   g=geo[tc,n][0];out[key]=[g,g,tc,co,town,n,'unchanged_town_code_and_exact_name']
  else:held[key]=[co,town,raw,'no_unique_dated_reference']
  if key in out:used[out[key][0]].append(key)
 for g,ks in used.items():
  if len(ks)>1:
   for k in ks:
    z=out.pop(k);held[k]=z[3:6]+['duplicate_reference_geometry']
 for k,z in list(out.items()):
  if z[0]=='10013280006':
   held[k]=z[3:6]+['existing_Majia_Sanhe_quarantine'];out.pop(k);continue
  # Same geometry may be reused across election ballot only if old identifier/town/name equal.
  g,rid,tc,co,town,n,source=z
  v=global_pairs.setdefault(rid,z)
  assert v==z,(rid,v,z)
 print(t,'matched',len(out),'held',len(held),C.Counter(z[-1] for z in held.values()),flush=True)
 results[t]={'matches':out,'held':held}
Path('map-preflight-2008.json').write_text(json.dumps({'source':'2011-01 SEGIS historical reference only (after election); explicit 2008M01 to 2011M01 official change-catalog exclusion and 2010 original crosswalk. Not election-day legal polygons. ','catalog':'https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482','ballots':results,'geometryPairs':global_pairs},ensure_ascii=False,indent=2))
print('unique',len(global_pairs))
