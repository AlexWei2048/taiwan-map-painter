import json,csv,collections as C,hashlib,re,copy
from pathlib import Path
def rd(p):return json.load(open(p))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def write(p,v):
 p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
D=Path('../cec'); A=Path('assets/village-elections'); F=rd('assets/history-legislative-2016.json')['rows']; P=rd('assets/history-legislative-turnout-2016.json')['ballots']; M=rd('assets/map-base.json'); counties={r['id']:r['name']for r in M['counties']};towns={r['id']:r['name']for r in M['towns']}
G=next(v for v in rd('assets/village-geography.json')['versions'] if v['version']=='atlas-10412-local-2016'); urls=dict(x.strip().split(' ',1) for p in ('targets','tvtargets') for x in open(D/p) if x.strip());m=rd(A/'manifest.json'); counts={};proof={}; changes=[]
keys=['prv_code','city_code','area_code','dept_code','li_code']; fields=['votable_population','vote_ticket','valid_ticket','invalid_ticket']; stats=['registered_voters','ballots_cast','valid_votes','invalid_votes']
def geo(r):
 if (r['prv_code'],r['city_code'],r['dept_code'],r['ris_dept_code'])==('64','000','380','000') and r['area_name'] in ('達卡努瓦里','瑪雅里','南沙魯里'):return '64000380'
 return r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code']
for f in sorted(D.glob('L?-?????-profiles.json')):
 L,co,_=f.name.split('-'); b='plains' if L=='L2' else 'mountain';city=counties[co]; tf=D/f'{L}-{co}-tickets.json';tv=D/f'{b}-{co}.csv'; 
 base=rd(A/f'2016-legislative-{b}/09007.json'); cands=base['candidates'];cn={int(c['number']):c for c in cands}; profile=[r for v in rd(f).values() for r in v];tick=[r for v in rd(tf).values() for r in v]; 
 ref=[rd(A/f'2016-legislative-{x}/{co}.json') for x in ('regional','party')]; rf=C.defaultdict(list); meta={}; geomref=C.defaultdict(set)
 for obj in ref:
  for u in obj['units']:
   key=(u['townCode'],u.get('originalReportingCode'),u['nameOfficial']);rf[key].append(u);meta[u['townCode']]=(u['townOfficial'],u['countyOfficial']);gref=obj.get('historicalReferenceScope',{}).get('unitCodes',{}).get(u['id'])
   if gref:geomref[key].add(gref)
 geometry={}
 if co in G['countyFiles']:
  gp=Path(G['countyFiles'][co]);assert sha(gp)==G['renderSHA256ByCounty'][co]
  geometry={x['id']:x for x in rd(gp)}
 scopes={}; data=C.defaultdict(dict); st=C.defaultdict(lambda:[0]*4); votes=C.defaultdict(C.Counter);tvdata={}
 for z in profile:
  k=tuple(z[x] for x in keys);tc=geo(z);assert k not in scopes and tc in meta and z['tbox_no']=='0000',(b,co,k,tc);scopes[k]=z
  for i,n in enumerate(fields):st[towns[tc]][i]+=z[n]
 for z in tick:
  k=tuple(z[x] for x in keys);tc=geo(z); n=z['cand_no'];assert k in scopes and z['area_name']==scopes[k]['area_name'] and tc==geo(scopes[k]) and cn[n]['nameOfficial']==z['cand_name'] and n not in data[k] and z['tbox_no']=='0000';data[k][n]=z['ticket_num'];votes[towns[tc]][str(n)]+=z['ticket_num']
 for q in csv.DictReader(tv.open(encoding='utf-8-sig')):
  key=(q['鄉鎮市區'],q['村里'],q['號次'],q['候選人']);assert key not in tvdata;tvdata[key]=int(q['得票數'].replace(',',''))
 direct={}; units=[]; maps={}; special=[]; original=[]
 for k,z in scopes.items():
  tc=geo(z);tn,countyOfficial=meta[tc];stt=[z[x] for x in fields];v=data[k];assert len(v)==len(cn) and sum(v.values())==stt[2] and stt[2]+stt[3]==stt[1]<=stt[0]
  for n,val in v.items():
   key=(tn,z['area_name'],str(n),cn[n]['nameOfficial']);assert key not in direct;direct[key]=val
  rr=rf[tc,k[-1],z['area_name']]; types={u['unitType'] for u in rr}; codeSet={u.get('sourceCode') for u in rr}; unitType=next(iter(types)) if len(types)==1 else 'unresolved'; sourceCode=next(iter(codeSet)) if len(codeSet)==1 and unitType=='village' else None
  if not rr and re.search('[、／/＋+，,]',z['area_name']):unitType='combined'
  uid=':'.join([k[0],k[1],'01',k[3],k[4]]);rawgeo=z['ris_prv_code']+z['ris_city_code']+z['ris_dept_code']
  if rawgeo!=tc:
   p=D/f'{L}-{co}-town-profiles.json'; d=[q for x in rd(p).values() for q in x if q['dept_code']=='380']; assert len(d)==1 and d[0]['area_name']=='那瑪夏區' and tn=='那瑪夏區';special.append(uid)
  u=dict(id=uid,county=city,countyOfficial=countyOfficial,countyCode=co,town=towns[tc],townOfficial=tn,townCode=tc,name=rr[0]['name'] if rr else z['area_name'],nameOfficial=z['area_name'],sourceCode=sourceCode,originalReportingCode=k[-1],originalReportingKey=':'.join(k),originalCECRISTownCode=rawgeo,districtCode='01',unitType=unitType,statistics=dict(zip(stats,stt)),votes=[[cn[n]['id'],v[n]] for n in sorted(v)],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if sourceCode: u['memberSourceCodes']=[sourceCode]
  grefs=geomref[tc,k[-1],z['area_name']];gcode=next(iter(grefs)) if len(grefs)==1 else None
  if sourceCode and gcode in geometry:
   a=geometry[gcode]
   if a['nameOfficial']==u['nameOfficial'] and a['townId']==tc and a['county']==city and a.get('d'):maps[uid]=gcode
  original.append([uid,':'.join(k),rawgeo,tc,z['area_name'],stt,[v[n] for n in sorted(v)]])
  units.append(u)
 assert direct==tvdata,(b,co,len(direct),len(tvdata))
 for t,v in P[b]['town'][city].items():
  fv={r['number']:r['votes'] for r in F if r['electorate']==b and r['county']==city and r['level']=='town' and r['town']==t}
  assert st[t]==v and dict(votes[t])==fv,(b,co,t,st[t],v,dict(votes[t]),fv)
 assert [sum(x[i] for x in st.values()) for i in range(4)]==P[b]['county'][city]
 cv=C.Counter();[cv.update(x) for x in votes.values()]; assert dict(cv)=={r['number']:r['votes'] for r in F if r['electorate']==b and r['county']==city and r['level']=='county'}
 provenance=[]
 for p in [f,tf,tv]+([D/f'{L}-{co}-town-profiles.json'] if special else []):
  url=urls.get(p.name)
  if not url:
   theme='b4eee69a891594ebf24bfbc8ae489542' if L=='L2' else '2e5611eb0fe8cb38c412330cf829050f';kind='tickets' if 'tickets' in p.name else 'profiles'
   if p==tv:raise ValueError(p)
   url=f'https://db.cec.gov.tw/static/elections/data/{kind}/ELC/L0/{L}/{theme}/{"D" if "town" in p.name else "L"}/{co[:2]}_{co[2:]}_00_000_0000.json'
  provenance.append(dict(url=url,sha256=sha(p),access='record',delivery='direct_public_original' if p!=tv else 'TaiwanVotes_public_transcription',sourceFile=p.name))
 s={k:base[k] for k in ('schemaVersion','year','nature','electionDate','office','ballot','mapRenderable','candidates')};s.update(countyCode=co,county=city,units=units,provenance=provenance,coverageScope='cec2016_direct_indigenous_village_returns',verification={'cec':{'status':'record','delivery':'direct_public_village_original'},'nccu':{'status':'not_verified_at_village'},'taiwanvotes':{'status':'all_original_names_and_candidate_votes_match','independentSourceFamily':False},'decision':'中选会公开村里原表与 TaiwanVotes 逐原名逐候选人票数一致，各乡镇及县级正式票数、四项统计完全对账。仅收录原表实际记录；未印零票不得补造，历史参考非当届法定边界。'})
 if maps:s['historicalReferenceScope']=dict(version=G['version'],date=G['date'],unitCodes=maps)
 path=A/f'2016-legislative-{b}/{co}.json';assert not path.exists();write(path,s);changes.append(str(path))
 d=next(x for x in m['datasets'] if x['id']==f'2016-legislative-{b}');ct=C.Counter(u['unitType'] for u in units)
 d['counties'].append(dict(code=co,name=city,file=str(path),units=len(units),villages=ct['village'],combined=ct['combined'],unresolved=ct['unresolved'],towns=len(st)))
 d['unitCount']+=len(units);d['candidateVoteCells']+=len(tick);d['parentChecks']+=(len(st)+1)*(len(cn)+4);d['coverage']['includedCounties']=len(d['counties']);d['coverage']['scope']='已收录各县市中选会村里原表实印统计单元，乡镇和县级对账；未印零票不推定、合报不拆、地图仅历史参考。';d['counties'].sort(key=lambda x:x['code'])
 if len(d['counties'])==22:d['coverage']['status']='partial';d['coverage']['scope']+='22县市均已取得原表；仍需核实未印统计单元和历史边界。'
 counts[b+'-'+co]=[len(units),len(maps)];proof[b+'-'+co]=dict(units=len(units),votes=len(tick),statistics=4*len(units),mapReferences=len(maps),zeroRegistered=sum(u['statistics']['registered_voters']==0 for u in units),missingGeneralRoster=len({(u['townCode'],u.get('originalReportingCode'),u['nameOfficial']) for u in ref[1]['units']}-set((geo(z),k[-1],z['area_name']) for k,z in scopes.items())),originalTownCodeCorrections=special,originalRecords=original,sources=provenance,file=str(path),sha256=sha(path))
 print(b,co,len(units),len(tick),len(maps),ct,flush=True)
write(A/'manifest.json',m);changes.append(str(A/'manifest.json'))
p='reports/research-handoffs/20261223-2016-native-direct/scope.json';write(p,{'coverageScope':'cec2016_direct_indigenous_village_returns','counts':counts,'scopes':proof});changes.append(p)
Path('native_changes').write_text('\n'.join(changes)+'\n');print('TOTAL',sum(x['units'] for x in proof.values()),sum(x['votes'] for x in proof.values()),sum(x['statistics'] for x in proof.values()),sum(x['mapReferences'] for x in proof.values()))
