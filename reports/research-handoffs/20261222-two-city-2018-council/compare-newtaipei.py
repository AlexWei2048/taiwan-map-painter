import re,json,collections as C,unicodedata
from pathlib import Path
normal=lambda t: ''.join(unicodedata.normalize('NFKC',t).split())
P=Path('newtaipei.txt').read_text().split('\f')
parts={}
for file,st,en in [("council-regional",38,177),("council-plains",38,177),("council-mountain",38,177)]:
 d=json.load(open(f'out-65000/{file}.json'));parts[file]=(d,st,en)
prod=json.load(open('src/assets/map-base.json')); townjson={x['id']:x for x in prod['towns'] if x['id'].startswith('65000')}
# Town labels derive from the signed printed table and exact official publication row names.
src=json.load(open('src/assets/village-elections/2018-mayor-regional/65000.json'))
towns={u['townCode']:u['townOfficial'] for u in src['units']};byTown={normal(v):k for k,v in towns.items()}
assert len(towns)>0
toNum=lambda a:int(re.sub('[, ]','',a))
allResult={}
for name,(desc,start,end) in parts.items():
 isTown=desc['office']=='township'
 exact={(u['district'],u['townCode'],normal(u['nameOfficial'])):u for u in desc['rows']}; assert len(exact)==1032
 subset=C.defaultdict(list)
 for k in exact: subset[k[0],k[2]].append(k)
 selected={};current=None;oldDistrict=None
 def add(k,page,row,cells):
  pos=selected.setdefault(k,dict(votes=[],stat=None,pages=[],rows=[]))
  pos['pages'].append(page);pos['rows'].append(row)
  if '.' in cells[-1]:
   assert len(cells)>=8
   nums=list(map(toNum,cells[-8:-1]))
   a,b,c,used,issued,unused,g=nums
   assert a+b==c and c+used==issued and issued+unused==g,(page,row,cells)
   assert pos['stat'] is None,(page,row,k)
   pos['stat']=[g,c,a,b]
   cells=cells[:-8]
  pos['votes']+=list(map(toNum,cells))
 for page in range(start,end+1):
  lines=P[page-1].splitlines()
  h=' '.join(lines[:5])
  if isTown:district='00'
  else:
   num=re.search('第\\s*(\\d+)\\s*選舉區',h)
   assert num,(page,h)
   district=num[1].zfill(2)
  if not any(k[0]==district for k in exact):continue
  if oldDistrict!=district:current=None
  oldDistrict=district
  for li,line in enumerate(lines,1):
   arr=re.split(r'\s{2,}',line.strip())
   if len(arr)<2 or not all(re.fullmatch(r'\d[ ,\d]*(?:\.\d+)?',n) for n in arr[1:]):continue
   label=normal(arr[0])
   if (page,district,current,label) in {(97,"08","65000200","石╖里"),(136,"11","65000200","石╖里"),(173,"12","65000200","石╖里")}: label=normal("石𥕢里")
   if label in byTown:current=byTown[label];continue
   j=(district,current,label)
   if j not in exact:
    look=subset[district,label]
    if len(look)==1:j=look[0];current=j[1]
    else:continue
   add(j,page,li,arr[1:])
 found=0; stats=0; mismatch=[];missing=[]
 for k,u in exact.items():
  want=[u['votes'][f] for f in sorted(u['votes'],key=int)];p=selected.get(k)
  if not p:
   missing.append(k);continue
  if want==p['votes']:found+=len(want)
  else:mismatch.append([k,want,p['votes'],p['pages']])
  if u['stats']==p['stat']:stats+=4
  else:mismatch.append([k,u['stats'],p['stat'],p['pages']])
 print(name,len(selected),found,stats,'MISSING',len(missing),missing[:4],'DIFF',len(mismatch),mismatch[:4])
 allResult[name]=dict(rows=len(selected),exactVotes=found,exactStats=stats,missing=missing,differences=mismatch)
Path('form4-newtaipei-crosscheck.json').write_text(json.dumps(allResult,ensure_ascii=False,separators=(',',':'))+'\n')
