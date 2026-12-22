import json,csv,collections as C,re
from pathlib import Path
r=json.load(open('metro-exact-archive-review.json'));out={}
for c,d in r.items():
 tv=C.defaultdict(dict)
 for z in csv.DictReader(open(c+'-tv.csv',encoding='utf-8-sig')):tv[z['鄉鎮市區'],z['村里']][z['號次']]=int(z['得票數'])
 aliases={};held=[]
 for k,u in d['rows'].items():
  name=u['nameOfficial'];town=u['townOfficial'];q=tv.get((town,name))
  if q==u['votes']:continue
  if not any('\ue000'<=ch<='\uf8ff' for ch in name):held.append([k,name,q]);continue
  pat=''.join('.' if '\ue000'<=ch<='\uf8ff' else re.escape(ch) for ch in name)
  hits=[(n,vs) for (t,n),vs in tv.items() if t==town and re.fullmatch(pat,n) and vs==u['votes']]
  if len(hits)!=1:held.append([k,name,[n for n,vs in hits]]);continue
  aliases[k]={'townOfficial':town,'originalLabel':name,'sameSourceDisplayLabel':hits[0][0],'votesExact':len(u['votes']),'note':'Display-only; same town, same non-PUA literal characters and all candidate votes; original preserved; no geometry association or boundary identity inferred.'}
 out[c]={'displayAliases':aliases,'held':held,'count':len(aliases),'voteCells':sum(v['votesExact'] for v in aliases.values())}
 print(c,len(aliases),out[c]['voteCells'],len(held))
Path('tv-display-label-proof.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
