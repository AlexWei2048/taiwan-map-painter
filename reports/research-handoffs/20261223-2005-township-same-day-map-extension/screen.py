import json,glob,collections as C
out={}; held=C.Counter()
for p in sorted(glob.glob('assets/village-elections/2005-township-regional/*.json')):
 t=json.load(open(p));m=json.load(open(p.replace('township','mayor')));mt=m.get('historicalReferenceScope',{}).get('unitCodes',{});tt=t.get('historicalReferenceScope',{}).get('unitCodes',{});towns=C.defaultdict(list);ms=C.defaultdict(list)
 for u in t['units']:towns[u['townCode']].append(u)
 for u in m['units']:ms[u['townCode']].append(u)
 sel=[]
 for tc,rows in towns.items():
  z=ms[tc];keys=lambda u:(u['nameOfficial'],u.get('originalReportingCode'));a={keys(u):u for u in rows};b={keys(u):u for u in z}; 
  if all(u['id'] in tt for u in rows):continue
  if len(a)!=len(rows) or len(b)!=len(z) or a.keys()!=b.keys():held['town_roster_mismatch']+=1;continue
  if not all(u['unitType']=='village' and u.get('originalReportingCode') and u.get('originalReportingCode').isdigit() for u in rows+z):held['not_single_full_roster']+=1;continue
  if not any(u['id'] in mt for u in z):held['mayor_no_map']+=1;continue
  if not all(b[k].get('archiveReportingKey')==a[k]['id'] and b[k]['townOfficial']==a[k]['townOfficial'] and b[k]['countyOfficial']==a[k]['countyOfficial'] for k in a):held['archive_key_mismatch']+=1;continue
  n=[(a[k],b[k],mt[b[k]['id']]) for k in a if a[k]['id'] not in tt and b[k]['id'] in mt and b[k].get('historicalHouseholdVillageCode')==mt[b[k]['id']]]
  if not n:continue
  assert all(a[k]['id'] not in tt or b[k]['id'] not in mt or tt[a[k]['id']]==mt[b[k]['id']]for k in a)
  sel.append({'town':tc,'name':rows[0]['townOfficial'],'total':len(rows),'new':len(n),'pairs':[[u['id'],v['id'],g,u['nameOfficial']]for u,v,g in n]})
 if sel:out[p.split('/')[-1][:-5]]=sel
print('counties',len(out),'towns',sum(map(len,out.values())),'new maps',sum(x['new']for v in out.values()for x in v),'held',held)
print({c:[(x['name'],x['new'])for x in v]for c,v in out.items()})
json.dump(out,open('screen.json','w'),ensure_ascii=False,indent=2)
