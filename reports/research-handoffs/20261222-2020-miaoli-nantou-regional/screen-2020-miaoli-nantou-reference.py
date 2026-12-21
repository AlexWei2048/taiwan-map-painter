#!/usr/bin/env python3
"""Screen dated reference-map identity only. Do not certify election-day geometry."""
import json,re,sys,hashlib,collections
from pathlib import Path
base=Path(sys.argv[1]);folder=Path(sys.argv[2]);outpath=Path(sys.argv[3])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
load=lambda p:json.loads(p.read_text())
p=load(folder/'proof.json'); ledger=load(base/'assets/village-geography.json')
cfg=next(v for v in ledger['versions'] if v['version']=='atlas-108-local-2020')
assert cfg['date']=='2019-11-21' and cfg['exactElectionDayBoundary'] is False
assert sha(folder/'nov2019.pdf')=='9b6b45c9a44ed96d2e5dd8f0b5037d97ebbef1c01b977a33b29cbb0561ce1229'
changes=set(re.findall(r'\b10008\d{6}\b',(folder/'nov2019-p2.txt').read_text()))
assert len(changes)==25
out={}
for cid,q in p.items():
 county='10'+cid; f=folder/f'shape{county}.json';s=load(f);rf=base/cfg['countyFiles'][county]; rendered=load(rf)
 assert sha(f)==cfg['sourceHashes'][county] and sha(rf)==cfg['renderSHA256ByCounty'][county]
 geom=s['objects'][county]['geometries']; by_id={x['properties']['id']:x for x in geom}
 idx=collections.defaultdict(list)
 assert len({x['id'] for x in rendered})==len(rendered)
 for x in rendered:
  if x.get('d') and x.get('nameOfficial'):idx[x['townId'],x['nameOfficial']].append(x['id'])
 good={};held=[]
 for district,town,n,orig,row,w in q['strictRows']:
  k=district+':'+town+':'+orig;ids=idx[town,n]
  if len(ids)!=1:
   held.append([k,n,'original_combined_not_split']);continue
  x=ids[0]
  assert x==town+orig[1:] and x in by_id and by_id[x]['properties']['town']==town and by_id[x]['properties']['name']==n
  if county=='10005' and town=='10005070':
   held.append([k,n,'zhuolan_2019_boundary_dispute_hold']);continue
  if x in changes:
   held.append([k,n,'official_2019_notice_changed_polygon_held']);continue
  good[k]=x
 if county=='10008': assert '10008030016' not in good.values()
 assert len(good)+len(held)==len(q['strictRows'])
 out[county]=dict(version=cfg['version'],sourceDate=cfg['date'],geometrySHA256=sha(f),renderSHA256=sha(rf),exactElectionDayBoundary=False,scopedMatches=good,unreleasedMatches=len(good),holds=held)
outpath.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print({k:(v['unreleasedMatches'],collections.Counter(x[2] for x in v['holds'])) for k,v in out.items()})
