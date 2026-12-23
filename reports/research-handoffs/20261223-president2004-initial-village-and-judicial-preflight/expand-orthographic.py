import json,gzip,copy,collections as C
from pathlib import Path
p=json.load(gzip.open('proof.json.gz'));x=json.load(open('nccu-variant-safe-preflight.json'));orig=copy.deepcopy(p['accepted']);total=0;maptotal=0;adjudicated={}
for co,rows in x['newFullTownRows'].items():
 q=p['counties'][co];assert not set(q['rows'])&set(rows)
 towns={r['townOfficial']for r in rows.values()};assert towns<=set(q['nccuHeldTowns'])
 q['rows'].update(rows);q['acceptedUnits']+=len(rows);q['acceptedTownCount']+=len(towns);q['nccuRejectedUnits']-=len(rows);q['nccuHeldTowns']=[t for t in q['nccuHeldTowns']if t not in towns]
 refs=x['mapEvidence'][co]['refs'];dest=p['mapProof']['county'][co];assert not set(dest['refs'])&set(refs)
 assert not set(z['mapId']for z in dest['refs'].values())&set(z['mapId']for z in refs.values())
 dest['refs'].update(refs);dest['count']+=len(refs);total+=len(rows);maptotal+=len(refs)
 for v in x['safeVariants']:
  if v[0]==co and v[1] in rows:
   adjudicated[co+':'+v[1]]={'originalName':v[3],'nccuName':v[4],'votes':v[5],'statistics':v[6], 'scope':'same original town and all six values match uniquely; original CEC labels retained; only clear character variants'}
print(total,maptotal,len(adjudicated));assert (total,maptotal,len(adjudicated))==(595,217,31)
p['initialAccepted']=orig;p['orthographyAdjudications']=adjudicated;p['expandedScope']='Add 24 fully closed towns (595 rows) after source-specific review of 31 admitted unique six-value NCCU character variants (36 candidates, five held in towns with other discrepancies); do not alter original values or names.'
p['accepted']['units']+=total;p['accepted']['towns']+=24;p['accepted']['voteCells']+=total*2;p['accepted']['statisticsCells']+=total*4;p['accepted']['historicalReferenceCandidates']+=maptotal;p['heldOriginalUnits']-=total
assert p['accepted']=={'units':6882,'towns':316,'counties':24,'voteCells':13764,'statisticsCells':27528,'historicalReferenceCandidates':2972}
assert p['heldOriginalUnits']==906
Path('proof-expanded.json.gz').write_bytes(gzip.compress(json.dumps(p,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
print(p['accepted'],p['heldOriginalUnits'])
