import json,re,collections,pathlib
p=json.load(open('preflight.json'))['10003']
geo=json.load(open('68000-geo-10012.json'))['objects']['68000']['geometries'];raw={g['properties']['id']:g['properties'] for g in geo}
text=pathlib.Path('10003-merger-crosswalk.txt').read_text();pat=r'^\s*(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s+(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s*$'
rows=re.findall(pat,text,re.M)
print('official crosswalk rows',len(rows),'controlled codes',sum(n.startswith('68000') and o.startswith('10003') and '桃園市' in aa and '桃園縣' in bb for n,nv,aa,nm,o,ov,bb,om in rows))
by=collections.defaultdict(list)
for nt,nv,na,nn,ot,ov,oa,on in rows:
 if not (nt.startswith('68000') and ot.startswith('10003') and na.startswith('桃園市') and oa.startswith('桃園縣')):continue
 gid=nt+nv
 if gid in raw and raw[gid]['name']==nn and raw[gid]['town']==nt:by[ot,on].append([gid,ot+ov,oa,na,nn])
affected={'中壢市','楊梅鎮','八德市','觀音鄉','蘆竹鄉'};m={};held={}
for k,u in p['rows'].items():
 if u['townOfficial'] in affected:held[k]=['official_SEGIS_2010_or_2014_adjustment',u['townOfficial'],u['nameOfficial']];continue
 a=by[u['risTownCode'],u['nameOfficial']]
 if len(a)==1:
  # Official crosswalk explicitly supplies old county and village code.
  m[k]=a[0]
 else:held[k]=['taoyuan_official_crosswalk_or_atlas_not_unique',u['townOfficial'],u['nameOfficial'],len(a)]
counts=collections.Counter(x[0] for x in m.values())
assert all(n==1 for n in counts.values())
pathlib.Path('taoyuan-reference-match.json').write_text(json.dumps({'matched':m,'held':held,'crosswalkRows':len(rows)},ensure_ascii=False,indent=2))
print('matched',len(m),'held',len(held),collections.Counter(x[0] for x in held.values()))
