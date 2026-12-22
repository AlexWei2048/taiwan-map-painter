import json,pathlib,hashlib
out={}
for c in ['10014','10017','10018','09007']:
 for k in ['council-regional','council-plains','council-mountain','township-regional']:
  a=json.load(open('../out-'+c+'/'+k+'.json'))['rows'];
  if not a:continue
  p=pathlib.Path(f'{c}-{k}-tickets.json');q=pathlib.Path(f'{c}-{k}-profiles.json')
  if not p.exists() or not q.exists():continue
  src=json.loads(p.read_bytes());prof=json.loads(q.read_bytes());r={(u['district'],u['townCode'][-3:],u['sourceVillage'],int(n)):(u['nameOfficial'],v) for u in a for n,v in u['votes'].items()};z={(u['district'],u['townCode'][-3:],u['sourceVillage']):(u['nameOfficial'],u['stats']) for u in a};
  y={(u['area_code'],u['dept_code'],u['li_code'],u['cand_no']):(u['area_name'],u['ticket_num']) for rows in src.values() for u in rows};w={(u['area_code'],u['dept_code'],u['li_code']):(u['area_name'],[u[x] for x in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]) for rows in prof.values() for u in rows};
  vdiff=[(x,r[x],y[x]) for x in r.keys()&y.keys() if r[x]!=y[x]];sdiff=[(x,z[x],w[x]) for x in z.keys()&w.keys() if z[x]!=w[x]];o={'votes':len(r),'votesExact':len(r.keys()&y.keys())-len(vdiff),'stats':len(z)*4,'statisticsRowsExact':len(z.keys()&w.keys())-len(sdiff),'missingVotes':sorted(r.keys()-y.keys()),'extraVotes':sorted(y.keys()-r.keys()),'voteDifferences':vdiff,'missingStats':sorted(z.keys()-w.keys()),'extraStats':sorted(w.keys()-z.keys()),'statDifferences':sdiff,'ticketSha256':hashlib.sha256(p.read_bytes()).hexdigest(),'profileSha256':hashlib.sha256(q.read_bytes()).hexdigest()};out[c+'-'+k]=o;print(c,k,o['votesExact'],o['statisticsRowsExact'],[len(o[x]) for x in ['missingVotes','extraVotes','voteDifferences','missingStats','extraStats','statDifferences']])
pathlib.Path('direct-verification.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
