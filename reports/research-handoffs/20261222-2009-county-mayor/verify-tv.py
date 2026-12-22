import json,csv
from pathlib import Path
P=json.load(open('preflight.json'));res={}
for c,d in P.items():
 p=d['directCode'];rows=list(csv.DictReader(open(p+'-tv.csv',encoding='utf-8-sig')))
 assert all(r['選舉名稱']=='2009年縣市長選舉' and r['屆期']=='2009/10' for r in rows)
 tv={(r['鄉鎮市區'],r['村里'],str(int(r['號次']))):(int(r['得票數']),r['候選人']) for r in rows}
 direct={(r['townOfficial'],r['nameOfficial'],n):(v,r['names'][n]) for r in d['rows'].values() for n,v in r['votes'].items()}
 diff=[(k,v,tv.get(k)) for k,v in direct.items() if tv.get(k)!=v];extra=[(k,v) for k,v in tv.items() if k not in direct]
 res[c]={'rows':len(rows),'compared':len(direct),'matched':len(direct)-len(diff),'differences':diff,'extra':extra}
 print(c,len(rows),len(direct),len(diff),len(extra),diff[:3])
Path('tv-verified.json').write_text(json.dumps(res,ensure_ascii=False,indent=2))
