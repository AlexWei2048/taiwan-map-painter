"""python verify.py history-local-2014.json history-council-town-2014.json original.pdf [--write]"""
import csv,gzip,hashlib,io,json,re,subprocess,sys
from collections import Counter,defaultdict
from decimal import Decimal
from pathlib import Path
D=Path(__file__).resolve().parent
URL='https://web.cec.gov.tw/api/file/69eef8ce-540a-491b-b4bf-ecf3731765e3.pdf'
source=Path(sys.argv[3])
digest=hashlib.sha256(source.read_bytes()).hexdigest()
assert digest=='be88b35c6cb812ffcb0f54230439f75061902c58ccb9056d0308528e58bd3e0c'
raw=subprocess.check_output(['pdftotext','-layout',str(source),'-'])
pages=raw.decode().split('\f')[:-1]
assert len(pages)==71
# (geography panel starts, following panel starts; accepted column widths)
layout=[
 (13,2,((1,3),(3,7),(5,7),(7,4))),
 (2,1,((9,3),(10,7))),
 (14,3,((11,3),(14,7),(17,7),(20,5))),
 (6,2,((23,3),(25,7),(27,4))),
 (5,4,((29,3),(33,7),(37,3))),
 (4,2,((41,3),(43,7),(45,2))),
 (5,2,((47,3),(49,7),(51,3))),
 (3,4,((53,3),(57,7),(61,1))),
 (2,2,((65,3),(67,7))),
 (4,1,((69,3),(70,7),(71,2))),
]
towns=dict(zip('花蓮市 新城鄉 秀林鄉 吉安鄉 壽豐鄉 鳳林鎮 光復鄉 豐濱鄉 萬榮鄉 瑞穗鄉 玉里鎮 富里鄉 卓溪鄉'.split(),'花莲市 新城乡 秀林乡 吉安乡 寿丰乡 凤林镇 光复乡 丰滨乡 万荣乡 瑞穗乡 玉里镇 富里乡 卓溪乡'.split()))
number=r'[0-9]+(?:,[0-9]{3})*'
rate=r'[0-9]*\.[0-9]{2}'
def parse(l): return [int(n.replace(',','')) for n in l]
local=json.loads(Path(sys.argv[1]).read_bytes())
sub=json.loads(Path(sys.argv[2]).read_bytes())
council={x['district_number']:x for x in local['contests'] if x['county_id']=='花莲县' and x['election_id']=='2014-council'}
town_vote={(x['contest_id'],r['town_official'],r['ballot_number']):r['votes'] for x in sub['contests'] if x['county']=='花莲县' for r in x['rows']}
formal={(x['electorate'],x['district'],x['number']):x for x in local['rows'] if x['county']=='花莲县' and x['type']=='council' and x['level']=='district'}
candidates=[]; station=[]; villages=[]; ds=[]; diffs=[]; stotal=0; dtotal=0
keys='valid_votes invalid_votes ballots_cast issued_not_cast issued_ballots unused_ballots registered_voters'.split()
for dn,(nc,blocks,panels) in enumerate(layout,1):
 c=council[dn]; cid=c['contest_id']; ballot=c['electorate']
 assert c['election_date']=='2014-11-29'
 bytown=defaultdict(Counter); byvillage=defaultdict(Counter); village_stations=defaultdict(list); printed={}; seen=set(); town=None
 fields=[str(i) for i in range(1,nc+1)]+keys
 def filtered(p,width,decimal):
  a=rf'{number}(?:\s+{number}){{{width-1}}}' if width>0 else ''
  if decimal: a+=(r'\s+' if width else '')+rate
  return [x.split() for x in pages[p-1].splitlines() if re.fullmatch(a,x.strip())]
 for j in range(blocks):
  left=[]
  for ln,s in enumerate(pages[panels[0][0]+j-1].splitlines(),1):
   a=s.split()
   if len(a)==4 and a[0] in towns:
    town=a[0]; left.append((town,None,None,a[1:],ln))
   elif len(a)>=5 and a[-4].isdigit() and all(re.fullmatch(number,x) for x in a[-3:]) and any('村' in x or '里' in x for x in a[:-4]):
    left.append((town,' '.join(a[:-4]),int(a[-4]),a[-3:],ln))
  more=[filtered(p+j,w-int(i==len(panels)-1),i==len(panels)-1) for i,(p,w) in enumerate(panels[1:],1)]
  if dn in (1,3) and j==0 and more[0][0]==[str(i) for i in range(4,11)]: more[0].pop(0)
  assert all(len(a)==len(left) for a in more),(dn,j,len(left),list(map(len,more)))
  pg=';'.join(str(p+j) for p,_ in panels)
  for ix,((t,v,no,a,ln),*extra) in enumerate(zip(left,*more),1):
   b=a+sum(extra,[])
   assert len(b)==len(fields)+1
   values=Counter(dict(zip(fields,parse(b[:-1]))))
   va,iv,ca,ncst,issued,unused,reg=[values[k] for k in keys]
   assert sum(values[str(i)] for i in range(1,nc+1))==va and va+iv==ca and ca+ncst==issued and issued+unused==reg,(dn,t,no,values)
   assert abs(Decimal(b[-1])-(Decimal(100)*ca/reg if reg else 0))<Decimal('0.006'),(dn,t,no,b[-1],ca,reg)
   if no is None:
    assert t not in printed; printed[t]=values
    continue
   assert no not in seen and t in printed
   seen.add(no); bytown[t].update(values); byvillage[t,v].update(values); village_stations[t,v].append(no)
   row=dict(election_date='2014-11-29',office='council',county_code='10015',district_id=cid,district_number=dn,ballot=ballot,town_original=t,village_original=v,station_original=no,pdf_pages=pg,table_data_row=ix,geography_panel_text_line=ln,turnout_percent_printed=b[-1])
   station.append({**row,**{k:values[k] for k in keys}})
   for i in range(1,nc+1):
    n=str(i); f=formal[ballot,c['district_name'],n]
    candidates.append({**row,'candidate_number':i,'candidate_id':f'{cid}:{i}','candidate_display_name':f['name'],'votes':values[n]})
 assert dict(bytown)==printed,(dn,bytown,printed)
 assert set(towns[t] for t in printed)==set(c['scope_names'])
 dis=sum(printed.values(),Counter())
 for k in ('valid_votes','invalid_votes','ballots_cast','registered_voters'):
  if c.get(k)!=dis[k]: diffs.append(dict(district=dn,field=k,main=c.get(k),pdf=dis[k]))
 for i in range(1,nc+1):
  n=str(i); dtotal+=1
  assert formal[ballot,c['district_name'],n]['votes']==dis[n],(dn,n)
  for t,v in printed.items():
   if (cid,t,n) not in town_vote: continue
   assert town_vote[cid,t,n]==v[n],(dn,t,n)
   stotal+=1
 for (t,v),x in byvillage.items():
  villages.append(dict(election_date='2014-11-29',district_id=cid,district_number=dn,ballot=ballot,town_original=t,village_original=v,official_village_code='',station_ids=';'.join(map(str,village_stations[t,v])),**{k:x[k] for k in keys},candidate_votes_json=json.dumps({str(i):x[str(i)] for i in range(1,nc+1)},separators=(',',':'))))
 assert sum(byvillage.values(),Counter())==dis
 ds.append(dict(number=dn,ballot=ballot,physical_pages=[panels[0][0],panels[-1][0]+blocks-1],stations=len(seen),villages=len(byvillage),candidates=nc,statistics={k:dis[k] for k in keys}))
for ballot in ('regional','plains','mountain'):
 ids=[r['station_original'] for r in station if r['ballot']==ballot]
 assert len(ids)==len(set(ids)) and set(ids)==set(range(1,301)),(ballot,len(ids),sorted(set(range(1,301))-set(ids)))
assert dtotal==58 and stotal==len(town_vote)==222
proof=dict(source=URL,sha256=digest,districts=ds,station_ballot_rows=len(station),vote_cells=len(candidates),explicit_zero_votes=sum(r['votes']==0 for r in candidates),village_district_rows=len(villages),candidate_district_checks=dtotal,candidate_town_checks=stotal,core_differences=diffs,combined_labels=sorted({v['village_original'] for v in villages if not re.fullmatch(r'[\u3400-\u9fff]+[村里]',v['village_original'])}))
def table(a):
 s=io.StringIO(newline='')
 w=csv.DictWriter(s,list(a[0]),lineterminator='\n');w.writeheader();w.writerows(a)
 return s.getvalue().encode()
for name,body in [('station-statistics.csv.gz',table(station)),('station-candidate-votes.csv.gz',table(candidates)),('village-aggregates.csv.gz',table(villages)),('source-layout.txt.gz',raw),('crosscheck.json',(json.dumps(proof,ensure_ascii=False,indent=2)+'\n').encode())]:
 if '--write' in sys.argv: (D/name).write_bytes(gzip.compress(body,mtime=0) if name.endswith('.gz') else body)
 else: assert (gzip.decompress((D/name).read_bytes()) if name.endswith('.gz') else (D/name).read_bytes())==body
print('PASS', {k:v for k,v in proof.items() if k!='districts'})
