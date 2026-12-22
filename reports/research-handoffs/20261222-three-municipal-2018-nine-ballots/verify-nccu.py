import json,re,collections as C,hashlib
from pathlib import Path
root=Path('/tmp/isl1253/sources'); main=Path('/tmp/isl1253/main'); p=json.load(open(main/'assets/history-local-2018.json'));P={(a['contest_id'],a['ballot_number']):a['party_name_official'] for a in p['candidacies']}
meta={'68000':('桃园市',['中國國民黨','民主進步黨','綠黨','親民黨','軍公教聯盟黨','時代力量','民國黨','左翼聯盟']), '66000':('台中市',['中國國民黨','民主進步黨','親民黨','台灣整復師聯盟工黨','軍公教聯盟黨','時代力量','信心希望聯盟','青年陽光黨']), '64000':('高雄市',['中國國民黨','民主進步黨','親民黨','台灣團結聯盟','無黨團結聯盟','時代力量','信心希望聯盟','基進黨'])}
for code,(name,names0) in meta.items():
 mayor=json.load(open(main/f'assets/village-elections/2018-mayor-regional/{code}.json'));T={u['town']:u['townOfficial'] for u in mayor['units']};agg=C.defaultdict(C.Counter);districtBallot={}
 for k in ['council-regional','council-plains','council-mountain']:
  a=json.load(open(root/f'out-{code}'/(k+'.json')))
  for u in a['rows']:
   dt=u['district'];town=T[u['town']];contest=f"2018-council:{name}:{k.split('-')[1]}:第{int(dt)}选举区";districtBallot[dt]=k
   for n,v in u['votes'].items():agg[(k,dt,town)][P[(contest,n)]]+=v
 names=names0+['無黨籍及未經政黨推薦'];ix=[2+2*i for i in range(len(names0))]+[4+2*len(names0)];pages=Path(f'{code}-nccu.txt').read_text().split('\f')
 rows=[];diff=[];dt='00';seen=set();printedCounty=None
 for i,page in enumerate(pages,1):
  for line in page.splitlines():
   a=line.split();m=re.match(r'\s*第\s*(\d+)\s*選區',line)
   if m:dt=m[1].zfill(2);continue
   if not a or len(a)<=max(ix) or not a[1].isdigit():continue
   if a[0] in ['桃園市','臺中市','台中市','高雄市']:
    printedCounty=[int(a[1])]+[int(a[j]) for j in ix]
   if a[0] not in T.values():continue
   k=(districtBallot.get(dt,''),dt,a[0]);x=agg[k];v=[int(a[1])]+[int(a[j]) for j in ix];actual=[sum(x.values())]+[x[n] for n in names];rec=[k,i,v,actual];rows.append(rec);seen.add(k)
   if actual!=v:diff.append(rec)
 needed=set(agg);tot=C.Counter()
 for x in agg.values():tot.update(x)
 county=[sum(tot.values())]+[tot[n] for n in names];report={'rows':len(rows),'equal':len(rows)-len(diff),'differences':diff,'missing':sorted(needed-seen),'columns':names,'sourceSha256':hashlib.sha256(Path(f'{code}-nccu.pdf').read_bytes()).hexdigest(),'printedCounty':printedCounty,'rawCounty':county,'countyMatches':county==printedCounty,'partyNamesInSource':sorted(tot.keys())};print(code,len(rows),len(diff),len(needed-seen),diff[:1],printedCounty,county,report['partyNamesInSource'],flush=True);Path(f'{code}-nccu-proof.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
