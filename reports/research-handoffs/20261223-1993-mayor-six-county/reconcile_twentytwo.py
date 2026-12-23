import csv,glob,json,collections as C
from lxml import html
from pathlib import Path
H=json.load(open('history-local-1993.json'));simple=json.load(open('simple.json'));norm=lambda x:simple.get(x,x)
names=['新竹市','嘉義市','基隆市','澎湖縣','金門縣','新竹縣','宜蘭縣','花蓮縣','臺東縣','南投縣','桃園縣','臺中縣','臺中市','雲林縣','嘉義縣','屏東縣','彰化縣','臺南縣','臺南市','臺北縣','苗栗縣','高雄縣']
tv=C.defaultdict(dict); pv={};nv=C.defaultdict(dict)
for co in names:
 for r in csv.DictReader(open('縣市長_1993_'+co+'.csv',encoding='utf-8-sig')):
  if r['村里']:tv[(co,r['鄉鎮市區'],r['村里'])][int(r['號次'])]=int(r['得票數'])
def rows(f):
 a=html.fromstring(Path(f).read_text());return [[x.text_content().strip()for x in r.xpath('./td')]for r in a.xpath('//tr')]
for f in sorted(glob.glob('towns/*.html')):
 for r in rows(f):
  if len(r)!=6 or not r[1].isdigit():continue
  k=r[0].strip();assert k not in pv,(f,k);pv[k]=[int(x)if x.isdigit()else None for x in r[1:5]]
for f in sorted(glob.glob('votes/*.html')):
 for r in rows(f):
  if len(r)!=5 or not r[2].isdigit() or not r[3].isdigit():continue
  k=r[0].strip();no=int(r[2]);assert no not in nv[k],(f,k,no);nv[k][no]=int(r[3])
groups=C.defaultdict(list)
for k,v in tv.items():groups[k[:2]].append((k,v))
good=[];held=[]
aliases={('金門縣','烏坵鄉'):'乌丘乡',('彰化縣','員林鎮'):'员林市',('臺北縣','樹林鎮'):'树林市',('臺北縣','汐止鎮'):'汐止市',('苗栗縣','頭份鎮'):'头份市'}
for (co,t),rr in sorted(groups.items()):
 s=aliases.get((co,t),norm(t));c=norm(co)
 parent={int(r['number']):r['votes']for r in H['rows']if r['level']=='town' and r['county']==c and r['town']==s}
 profile=next((r for r in H['townProfiles']if r['county']==c and r['town']==s),None)
 got=C.Counter();sums=[0]*4;units=[];issues=[]
 for k,v in rr:
  nm=''.join(k)
  original=nm
  if k[:2]==('臺東縣','台東市'):original='臺東縣臺東市'+k[2]
  if k[:2]==('雲林縣','台西鄉'):original='雲林縣臺西鄉'+k[2]
  if k[:2]==('屏東縣','霧台鄉'):original='屏東縣霧臺鄉'+k[2]
  if k[:2]==('彰化縣','員林鎮'):original='彰化縣員林市'+k[2]
  if k[:2]==('臺北縣','樹林鎮'):original='臺北縣樹林市'+k[2]
  if k[:2]==('臺北縣','汐止鎮'):original='臺北縣汐止市'+k[2]
  if k[:2]==('苗栗縣','頭份鎮'):original='苗栗縣頭份市'+k[2]
  if k==('新竹縣','北埔鄉','水際村'):original='新竹縣北埔鄉水祭村'
  if k==('臺南縣','新營市','舊埔里'):original='臺南縣新營市舊部里'
  if k==('臺南縣','龍崎鄉','石𥕢村'):original='臺南縣龍崎鄉石槽村'
  if k==('臺北縣','中和市','灰窯里'):original='臺北縣中和市灰嗂里'
  if k==('臺北縣','坪林鄉','石𥕢村'):original='臺北縣坪林鄉石槽村'
  st=pv.get(original);vv=nv.get(original)
  if st and st[3] is None and isinstance(st[1],int) and st[1]==st[2]: st=st[:3]+[0]; derived=True
  else:derived=False
  if vv!=v or not st or any(x is None for x in st):issues.append([k,'source equality',v,vv,st]);continue
  if sum(v.values())!=st[2] or st[2]+st[3]!=st[1]:issues.append([k,'arithmetic',v,st]);continue
  got.update(v)
  for i in range(4):sums[i]+=st[i]
  units.append([k[2],v,st,derived,original if original!=nm else None])
 profileExpected=[profile[k]for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']] if profile else None
 if issues or got!=parent or sums!=profileExpected:
  held.append([co,t,len(rr),len(units),issues[:3],dict(got),parent,sums,profileExpected]);continue
 good.append([co,t,s,units])
print('good towns',len(good),'units',sum(len(x[3])for x in good),'held',len(held),'sample',held[:3])
json.dump({'good':good,'held':held},open('reconcile-twentytwo.json','w'),ensure_ascii=False,separators=(',',':'))
