import csv, hashlib, json, collections, sys
from pathlib import Path
D=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
towns={t['deptCode']:t for t in json.loads((D/'yunlin-head.json').read_text())['depts']}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
summaries=[]
for ballot, district, ids in [('plains','07',3),('mountain','08',4)]:
 rawpath=D/f'yunlin-{ballot}-stations.json'
 raw=json.loads(rawpath.read_text())['stations']
 official_tbox=json.loads((D/f'yunlin-{ballot}.json').read_text())['depts']
 assert len(raw)==638 and len({s['station'] for s in raw})==638
 S={s['station']:s for s in raw}
 lookup=collections.defaultdict(set); vlookup=collections.defaultdict(set); names={}; odd=set()
 for d in official_tbox:
  code=d['deptCode']; town=towns[code]; root={v['liCode']:v['liName'] for v in town['lis']}
  for v in d['lis']:
   vcode=v['liCode']; label=v['liName']; assert label==root[vcode]
   k=(town['deptName'],label);names[k]='10009'+code+vcode
   for p in v['tboxs']:
    assert p["tboxNo"].isdigit()
    if p["ScopeLiName"]!=label: odd.add(p["tboxNo"].zfill(4))
    lookup[p['tboxNo'].zfill(4)].add(k);vlookup[k].add(p['tboxNo'].zfill(4))
 tv=collections.defaultdict(dict)
 for p in csv.DictReader((D/f'yunlin-{ballot}.csv').open(encoding='utf-8-sig',newline='')):
  if p['縣市']!='雲林縣' or not p['村里'] or p['村里'] in ['合計','總計','總數']: continue
  k=(p['鄉鎮市區'],p['村里']);n=int(p['號次']);assert n not in tv[k]
  tv[k][n]=int(p['得票數'].replace(',',''))
 result=[];hold=collections.Counter();used=set()
 for k,stations in sorted(vlookup.items()):
  if k not in tv:hold['no_same_named_county_table_row']+=1;continue
  if not stations or not stations<=S.keys():hold['station_not_in_exact_return']+=1;continue
  if any(lookup[n]!={k} or n in odd for n in stations):hold['official_multi_village_station_no_split']+=1;continue
  if any(S[n]['townOfficial']!=k[0] or S[n]['originalVillageLabel']!=k[1] for n in stations):hold['printed_label_differs_from_official_scope']+=1;continue
  # Exclude any village whose printed label occurs on another positive-voter station lacking the same scope.
  other=[n for n,s in S.items() if s['townOfficial']==k[0] and s['originalVillageLabel']==k[1] and s['statistics']['registered_voters'] and n not in stations]
  if other:hold['positive_outside_exclusive_scope']+=1;continue
  vote=collections.Counter(); ident={}; stats={s:0 for s in fields}
  for n in stations:
   x=S[n];assert x['contestId']=='council:10009:'+district
   xx={no:value for _,no,value,*unused in x['votes']};assert len(xx)==ids and sum(xx.values())==x['statistics']['valid_votes']
   for id,no,val,*_ in x['votes']:
    if no in ident:assert ident[no]==id
    ident[no]=id;vote[no]+=val
   for p in fields:stats[p]+=x['statistics'][p]
  if dict(vote)!=tv[k]:hold['nonmatching_vote_vector']+=1;continue
  assert len(used&stations)==0 and stats['ballots_cast']==stats['valid_votes']+stats['invalid_votes'] and stats['registered_voters']>=stats['ballots_cast']
  used|=stations
  result.append({'townNameAsPrinted':k[0],'villageNameAsPrinted':k[1], 'villageOfficialCode':names[k], 'candidateVotes':{ident[n]:vote[n] for n in sorted(vote)},'statistics':stats,'stations':sorted(stations)})
 unassigned=[s['station'] for s in raw if s['statistics']['registered_voters'] and s['station'] not in lookup]
 s={'ballot':ballot,'district':district,'officialRosterVillages':len(vlookup),'tvGroups':len(tv),'heldCounts':dict(hold),'unassignedPositiveStations':unassigned,'selectedVillageCount':len(result),'selectedStations':len(used),'voteCells':sum(len(r['candidateVotes']) for r in result),'validVotes':sum(r['statistics']['valid_votes'] for r in result),'countyValidVotes':sum(x['statistics']['valid_votes'] for x in raw),'scope':'only complete exclusive single-village station sets, literal scope and all candidate votes agree; no allocations, no boundary claim', 'rows':result}
 print(json.dumps({k:v for k,v in s.items() if k not in ['rows','unassignedPositiveStations']},ensure_ascii=False))
 summaries.append(s)
(D/'yunlin-selected-villages.json').write_text(json.dumps(summaries,ensure_ascii=False,indent=2)+'\n')

