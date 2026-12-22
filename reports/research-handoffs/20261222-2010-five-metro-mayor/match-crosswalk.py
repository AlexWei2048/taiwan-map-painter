import json,re,collections,pathlib
p=json.load(open('preflight.json'))
out={}
for c,src in p.items():
 a=json.load(open(c+'-geo-10012.json'))
 geom={g['properties']['id']:g['properties'] for g in a['objects'][c]['geometries']}
 idx=collections.defaultdict(list)
 if c=='63000':
  for g in geom.values():idx[(g['town'],g['name'])].append(g['id'])
 else:
  text=pathlib.Path(c+'-merger-crosswalk.txt').read_text()
  pat=r'^\s*(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s+(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s*$'
  rows=re.findall(pat,text,re.M)
  print(c,'parsed official rows',len(rows),'unique new id',len({r[0]+r[1] for r in rows}))
  for nt,nv,narea,nname,ot,ov,oarea,oname in rows:
   gid=nt+nv
   # RIS 2010 PDF explicitly assigns separate household offices inside the same
   # administrative districts (三民/鳳山), while source and SEGIS use district code.
   # Require exact official printed name and unique geometry within the explicit district.
   if c=='64000' and narea in {'高雄市三民區第一','高雄市三民區第二','高雄市鳳山區第一','高雄市鳳山區第二'}:
    district=nt[:-1]+'0'
    found=[g['id'] for g in geom.values() if g['town']==district and g['name']==nname]
    if len(found)==1:
     for nm in {nname,oname}:idx[(district,nm)].append(found[0])
    continue
   if gid in geom and geom[gid]['name']==nname and geom[gid]['town']==nt:
    # Exact new official name and old equivalent name; old source often uses new label.
    for nm in {nname,oname}:idx[(nt,nm)].append(gid)
    # Namasia: direct source code blank; explicit old & new name in official registry.
    if narea.endswith('那瑪夏區') and oarea.endswith('那瑪夏鄉'):
      idx[(c+'000',nname)].append(gid)
 matched={};miss=[]
 for k,r in src['rows'].items():
  keys=set(idx[(r['risTownCode'],r['nameOfficial'])])
  if len(keys)==1:matched[k]=next(iter(keys))
  else:miss.append([k,r['risTownCode'],r['townOfficial'],r['nameOfficial'],sorted(keys)])
 counts=collections.Counter(matched.values())
 duplicates={k:v for k,v in matched.items() if counts[v]>1}
 for k,v in duplicates.items(): del matched[k];miss.append([k,'duplicate',v])
 out[c]={'matched':matched,'miss':miss}
 print(c,len(matched),'miss',len(miss),miss[:30])
pathlib.Path('crosswalk-match.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
