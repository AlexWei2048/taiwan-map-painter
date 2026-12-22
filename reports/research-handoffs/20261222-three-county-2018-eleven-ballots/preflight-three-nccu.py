import json,re,collections as C,hashlib
from pathlib import Path
root=Path('/tmp/isl1253/sources'); main=Path('/tmp/isl1253/main'); p=json.load(open(main/'assets/history-local-2018.json')); P={ (a['contest_id'],a['ballot_number']):a['party_name_official'] for a in p['candidacies'] }; CODES={'10007':('彰化县','彰化縣',9),'10005':('苗栗县','苗栗縣',7),'10008':('南投县','南投縣',8)}
for code,(name,cn,_) in CODES.items():
 mayor=json.load(open(main/f'assets/village-elections/2018-mayor-regional/{code}.json'));T={u['town']:u['townOfficial'] for u in mayor['units']}; agg=C.defaultdict(C.Counter); districtBallot={}
 for key in ['council-regional','council-plains','council-mountain','township-regional']:
  office,ballot=key.split('-');a=json.load(open(root/f'out-{code}'/(key+'.json')))
  for u in a['rows']:
   dt=u['district']; town=T[u['town']]; contest=f'2018-{office}:{name}:{ballot}:'+(f'第{int(dt)}选举区' if office=='council' else u['town']);districtBallot[dt]=key
   for n,v in u['votes'].items():agg[(key,dt,town)][P[(contest,n)]]+=v
 report={}
 for o in ['council','township']:
  pages=(root/'yunlin'/f'nccu-{o}.txt').read_text().split('\f');hits=[i for i,p in enumerate(pages) if (f'2018 年{cn}議員' in p if o=='council' else cn+'總計' in p)];
  if o=='council': names={'10007':['中國國民黨','勞動黨','民主進步黨','中華統一促進黨','時代力量'],'10005':['中國國民黨','民主進步黨','中華統一促進黨','時代力量'],'10008':['中國國民黨','民主進步黨','新華勞動黨']}[code]; indices=[2+2*i for i in range(len(names))]+[4+2*len(names)]; names=names+['無黨籍及未經政黨推薦']
  else:
   names=['中國國民黨','民主進步黨'] if code=='10005' else ['中國國民黨','民主進步黨','自由台灣黨','臺灣前進黨','青年陽光黨'];indices=[2+2*i for i in range(len(names))]+([4+2*len(names)] if code=='10005' else [2+2*len(names)]);names=names+['無黨籍及未經政黨推薦']
  rows=[];dt='00'; diff=[]; seen=set()
  for i in hits:
   for line in pages[i].splitlines():
    a=line.split();m=re.match(r'\s*第\s*(\d+)\s*選區',line)
    if m:dt=m[1].zfill(2);continue
    if not a:continue
    town=a[0].removeprefix(cn) if o=='township' else a[0]
    if town not in T.values() or len(a)<=max(indices) or not a[1].isdigit():continue
    k=(districtBallot.get(dt,'') if o=='council' else 'township-regional',dt,town);x=agg[k];v=[int(a[1])]+[int(a[j]) for j in indices];actual=[sum(x.values())]+[x[n] for n in names];row=[k,i+1,v,actual];rows.append(row);seen.add(k)
    if actual!=v:diff.append(row)
  needed={k for k in agg if k[0].startswith(o)};report[o]={'rows':len(rows),'equal':len(rows)-len(diff),'differences':diff,'missing':sorted(needed-seen),'sourceSha256':hashlib.sha256((root/'yunlin'/f'nccu-{o}.pdf').read_bytes()).hexdigest(),'pages':[i+1 for i in hits]};print(code,o,len(rows),len(diff),len(needed-seen),diff[:1],flush=True)
 (root/f'out-{code}'/'nccu-preflight.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
