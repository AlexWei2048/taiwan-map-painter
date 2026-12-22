import json,collections
p=json.load(open('preflight.json'));g=json.load(open('/tmp/isl1994gov/1994-official-preflight.json'));m=json.load(open('/tmp/isl1994gov/1994-map-preflight.json'))['maps'];gs={x['townCode']:x for x in g['good']};out={};held=[]
for t in p['good']:
 a=gs.get(t['townCode'])
 if not a or a['county']!=t['county'] or {x['nameOfficial'] for x in a['units']}!={x['nameOfficial'] for x in t['units']}:held.append(t['code']);continue
 old={x['nameOfficial']:':'.join(x['key'])for x in a['units']}
 for u in t['units']:
  k=':'.join(u['key']);prev=old[u['nameOfficial']]
  if prev in m:out[k]=m[prev]
print('maps',len(out),'held towns',len(held));assert len(out)==len(set(out.values()))
json.dump({'maps':out,'held':held,'basis':'same-day governor official RIS town code and exact complete village roster (no electoral statistics transferred)'},open('map-preflight.json','w'),ensure_ascii=False)
