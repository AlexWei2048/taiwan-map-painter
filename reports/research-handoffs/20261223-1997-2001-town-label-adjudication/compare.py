import re,html,json,collections as C,hashlib
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台')
base=Path('../mayor');S=json.load(open(base/'screen.json'));out={}
for key,s in S.items():
 y,co=key.split('-');f=Path(key+'.html');name=s['county'];x=f.read_text();rr={}
 for row in re.split(r'<tr(?:\s[^>]*)?>',x,flags=re.I):
  td=[html.unescape(re.sub('<[^>]+>','',z)).strip() for z in re.findall(r'<td[^>]*>(.*?)</td>',row,re.S|re.I)]
  if len(td)!=6 or not td[0].startswith(name):continue
  try:vals=[int(v.replace(',','')) for v in td[1:5]]
  except:continue
  rr[norm(td[0][len(name):])]=vals
 held={}
 for t,e in s['held'].items():
  if not isinstance(e,list) or e[0]!='parent':continue
  tn=norm(t)
  if tn in rr: direct=rr[tn]
  else:direct=None
  held[tn]={'nccuOriginalTownLabel':tn,'currentNCCUPageDirectStats':direct,'mirrorNamedTownStats':e[1],'matched':direct==e[1]}
  if direct!=e[1]:
   candidates=[k for k,v in rr.items() if v==e[1]]
   if len(candidates)==1:held[tn]['exactVectorWithAlternateLabel']=candidates[0]
 print(key,'raw page labels',len(rr),'held stats exact',sum(v['matched']for v in held.values()),'/',len(held),'variant',[(t,v.get('exactVectorWithAlternateLabel'),v['currentNCCUPageDirectStats'],v['mirrorNamedTownStats']) for t,v in held.items() if not v['matched']][:5])
 out[key]={'sourceURL':dict(z.rstrip().split(' ',1)for z in open('targets'))[f.name],'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'rawTownProfiles':rr,'heldComparison':held}
Path('direct-nccu-town-proof.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
