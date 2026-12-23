import json,html,re,hashlib,csv,collections as C,zipfile
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');n=lambda x:cc.convert(x).replace('臺','台').strip()
root=Path('../mayor');D=json.load(open(root/'label-permutation.json'));screen=json.load(open(root/'screen.json'));P=json.load(open('direct-nccu-town-proof.json'));rp=json.load(open(root/'ris-pins.json'))
rosters=[]
for _,_,f,sha,sz,_ in rp:
 q=root/'ris'/f;assert hashlib.sha256(q.read_bytes()).hexdigest()==sha
 z=zipfile.ZipFile(q);d={}
 for l in z.read(z.namelist()[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m;d[m.group(1)]=m.group(2).strip()
 rosters.append(d)
sourceTowns={}
for y,lev in [(1997,13),(2001,14)]:
 r=C.defaultdict(set)
 for row in csv.DictReader(open(root/f'{lev}-votes.csv',encoding='utf-8-sig')):
  c,t,v=row['地區'],row['鄉鎮區'],row['里']
  if t.startswith(c) and v.startswith(t):r[n(c),n(t[len(c):])].add(v[len(t):])
 sourceTowns[str(y)]=r
out={}
for key,perm in D.items():
 y,co=key.split('-');f=Path(key+'-votes.html')
 if not f.exists():continue
 s=screen[key];c=s['county'];raw=html.unescape(f.read_text());vv=C.defaultdict(dict)
 for row in re.split(r'<tr(?:\s[^>]*)?>',raw,flags=re.I):
  td=[html.unescape(re.sub('<[^>]+>','',z)).strip() for z in re.findall(r'<td[^>]*>(.*?)</td>',row,re.S|re.I)]
  if len(td)!=5 or not td[0].startswith(c):continue
  t=td[0][len(c):]
  if td[2].isdigit() and td[3].replace(',','').isdigit():vv[n(t)][str(int(td[2]))]=int(td[3].replace(',',''))
 prof=Path(root/key.replace('-','-',1)).with_name(key+'-profiles.json')
 direct={n(z['area_name']):z for l in json.load(open(prof)).values()for z in l} if prof.exists() else {}
 ret={}
 for old,new in perm.items():
  if old=='乌坵乡':continue # issue is exact known alias, not permutation
  h=next(e for t,e in s['held'].items() if n(t)==old)
  page=old if old in vv else ('头份市' if old=='头份镇' and '头份市' in vv else old)
  vgood=vv.get(page)==h[3]
  st=P[key]['rawTownProfiles'].get(page);sgood=st==h[1]
  # stable code from direct CEC geographic RIS field (only location code, not disputed numerical values)
  code=co+direct[old]['ris_dept_code'] if old in direct else ''
  ar=sourceTowns[y][n(c),old]
  counts=[]
  if code.isdigit() and len(code)==8:
   regs=[{k:v for k,v in z.items()if k.startswith(code)}for z in rosters]
   counts=[len(set(q.values())&ar) for q in regs]
   whole=bool(regs[0]) and all(z==regs[0] for z in regs) and set(regs[0].values())==ar and len(regs[0])==len(ar)
   # Check original CEC modern code may use 05A for 頭份; cannot assign stable mapping without verified crosswalk.
  else:whole=False
  ret[old]={'formalWrongLabelCandidate':new,'currentNCCUPageName':page,'directNCCUStatsExact':sgood,'directNCCUVotesExact':vgood,'originalStats':h[1],'originalVotes':h[3],'directNCCUVoteUrl':dict(z.rstrip().split(' ',1)for z in open('vote-targets'))[f.name],'directNCCUVoteSHA256':hashlib.sha256(f.read_bytes()).hexdigest(),'officialHistoricalTownCode':code,'sourceVillageNames':sorted(ar),'rosterIntersectionMinAcross13':min(counts) if counts else 0,'wholeRosterExactAll13':whole}
 out[key]=ret
 print(key,'confirmed',sum(x['directNCCUStatsExact']and x['directNCCUVotesExact']for x in ret.values()),'/',len(ret),'whole',sum(x['wholeRosterExactAll13']for x in ret.values()))
Path('label-diagnostic-proof.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('TOTAL',sum(len(v)for v in out.values()),sum(sum(x['directNCCUStatsExact']and x['directNCCUVotesExact']for x in v.values())for v in out.values()))
