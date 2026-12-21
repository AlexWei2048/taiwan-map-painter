"""Only dated historical references. Establish three narrow aliases by fixed code and evidence."""
import sys,json,hashlib,collections,sqlite3,subprocess,re
from pathlib import Path
base,p=map(Path,sys.argv[1:3])
read=lambda x:json.loads(x.read_bytes())
sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
roster=read(p/'proof.json'); reg=read(base/'assets/village-geography.json')
v=next(x for x in reg['versions'] if x['version']=='atlas-108-local-2020')
assert (v['date'],v['exactElectionDayBoundary'])==('2019-11-21',False)
aliases={'66000220004': ('龜壳里','龜売里')}
expected_invalid={'66000160002','66000280005'}
dated_holds={**{k:'NLSC-110-04-19-Jiuru-change-effective-date-unverified' for k in ('10013080001','10013080002','10013080003','10013080005','10013080006')}, **{k:'NLSC-110-08-West-District-change-effective-date-unverified' for k in ('66000040020','66000040023')},**{k:'official-cadastral-correction-109_0024-effective-date-unverified' for k in ('66000020017','66000270031')}}
out={}; observed_invalid=set();used_aliases=set()
for cid,q in roster.items():
 c=cid; path=p/f'shape{c}.json'; render=base/v['countyFiles'][c]
 assert sha(path)==v['sourceHashes'][c] and sha(render)==v['renderSHA256ByCounty'][c]
 metric=p/f'metric{c}.gpkg'
 sql=lambda query:subprocess.run(['ogrinfo','-geom=NO','-dialect','SQLite','-sql',query,str(metric)],capture_output=True,text=True,check=True).stdout
 invalid=set(re.findall(r'id \(String\) = (\d+)',sql('SELECT id FROM features WHERE NOT ST_IsValid(geom)')))
 pairs=sql('''SELECT a.id AS a_id,b.id AS b_id FROM features a JOIN features b ON a.fid < b.fid AND b.fid IN (SELECT id FROM rtree_features_geom WHERE maxx>MbrMinX(a.geom) AND minx<MbrMaxX(a.geom) AND maxy>MbrMinY(a.geom) AND miny<MbrMaxY(a.geom)) WHERE ST_IsValid(a.geom) AND ST_IsValid(b.geom) AND ST_Area(ST_Intersection(a.geom,b.geom))>1''')
 assert 'Feature Count: 0' in pairs
 observed_invalid.update(invalid)
 g=read(path)['objects'][c]['geometries']; topo={o['properties']['id']:o['properties'] for o in g};r=read(render); rid={x['id']:x for x in r}
 assert len(g)==len(topo) and len(r)==len(rid)
 excluded={i for i in v['excluded'] if i.startswith(c)}
 assert set(topo)-set(rid)==excluded and not set(rid)-set(topo)
 ix=collections.defaultdict(list)
 for f in r:
  if f.get('d') and f.get('nameOfficial'):ix[f['townId'],f['nameOfficial']].append(f['id'])
 refs={};hold=[];effective_alias={}
 for d,t,name,code,*_ in q['strictRows']:
  k=f'{d}:{t}:{code}'
  if code.startswith('A'):
   assert '、' in name
   hold.append([k,name,'combined_never_split'])
   continue
  gid=t+code[1:]
  if gid in ('10013280005','10013280006'):
   assert gid not in rid and gid in excluded and topo[gid]['name']==name and topo[gid]['town']==t
   hold.append([k,name,'historical-reference-source-code-excluded-by-geometry-registry']);continue
  assert rid[gid]['d'] and topo[gid]['town']==t and topo[gid]['name']==rid[gid]['nameOfficial']
  if gid in aliases:
   assert aliases[gid]==(name,rid[gid]['nameOfficial']) and not ix[t,name] and ix[t,aliases[gid][1]]==[gid]
   used_aliases.add(gid); effective_alias[gid]=aliases[gid]
  else: assert ix[t,name]==[gid],(k,gid,name,ix[t,name])
  if gid in invalid:hold.append([k,name,'2019-11-21-topology-invalid-hold']);continue
  if gid in dated_holds:hold.append([k,name,dated_holds[gid]]);continue
  refs[k]=gid
 assert len(hold)+len(refs)==q['villageRows']
 out[c]=dict(version=v['version'],sourceDate=v['date'],exactElectionDayBoundary=False,geometrySHA256=sha(path),renderSHA256=sha(render),scopedMatches=refs,unreleasedMatches=len(refs),holds=hold,scopedEvidenceAliases=effective_alias)
assert used_aliases==set(aliases) and observed_invalid==expected_invalid
for c,i in out.items():print(c,i['unreleasedMatches'],collections.Counter(t[2] for t in i['holds']))
(p/'map-proof.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
