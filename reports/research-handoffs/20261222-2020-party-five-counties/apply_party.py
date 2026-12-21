from pathlib import Path
import json,re,sys,collections as C,hashlib
root,staged=map(Path,sys.argv[1:3])
RD=lambda p:json.loads(p.read_text())
def wr(p,x):p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
def patch(f,a,b):
 p=root/f;s=p.read_text();assert s.count(a)==1,(f,s.count(a));p.write_text(s.replace(a,b))
codes=['10004','10005','10007','10008','10009']
proof=RD(staged/'report.json')
scope={}
aliases={}
counts={}
mfile=root/'assets/village-elections/manifest.json'; mani=RD(mfile)
d=next(z for z in mani['datasets'] if z['id']=='2020-legislative-party')
assert (d['unitCount'],d['candidateVoteCells'],d['coverage']['includedCounties'])==(551,10469,5)
info={}
for c in codes:
 f=f'assets/village-elections/2020-legislative-party/{c}.json';dest=root/f
 assert not dest.exists()
 s=RD(staged/(c+'.json')); reg=RD(root/f'assets/village-elections/2020-legislative-regional/{c}.json')
 r=reg['historicalReferenceScope']
 assert (r['version'],r['date'])==('atlas-108-local-2020','2019-11-21')
 sig={(u['townCode'],u['originalReportingCode'],u['nameOfficial']):r['unitCodes'][u['id']] for u in reg['units'] if u['id'] in r['unitCodes']}
 ref=RD(root/f'assets/village-history/2019-11-21/{c}.json'); lookup={e['id']:e for e in ref}
 matches={}
 for u in s['units']:
  t=(u['townCode'],u['originalReportingCode'],u['nameOfficial'])
  if u['unitType']!='village' or t not in sig:continue
  code=sig[t]; v=lookup[code]
  assert v['townId']==u['townCode'] and v['id']==code and v['d'] and v['county']==u['county']
  if v['nameOfficial']!=u['nameOfficial']:
   assert code in ['10009200021','10009010015','10007240011']
   aliases[u['id']]=[c,code,u['nameOfficial'],v['nameOfficial']]
  matches[u['id']]=code
 assert len(matches)==len(r['unitCodes']) and len(set(matches.values()))==len(matches),(c,len(matches),len(r['unitCodes']))
 s['historicalReferenceScope']=dict(version=r['version'],date=r['date'],unitCodes=matches)
 wr(dest,s)
 g=C.Counter(u['unitType'] for u in s['units']); units=len(s['units']); cells=units*19
 d['counties'].append(dict(code=c,name=s['county'],file=f,units=units,villages=g['village'],combined=g['combined'],unresolved=g['unresolved'],towns=len({u['townCode'] for u in s['units']})))
 d['unitCount']+=units;d['candidateVoteCells']+=cells;d['parentChecks']+=proof['counties'][c]['parent_checks']
 counts[c]=len(matches);info[c]={'units':units,'votes':cells,'statistics':units*4,'maps':len(matches),'mapHolds':units-len(matches),'towns':len({u['townCode'] for u in s['units']})}
d['sourceFiles'].append(proof['sources'][0]);d['coverage'].update(includedCounties=10,scope='、'.join(v['name'] for v in d['counties'])+'；政党票原列结果可查，地图只使用核验的历史参考')
assert (d['unitCount'],d['candidateVoteCells'])==(2262,42978)
wr(mfile,mani)
p=root/'history-village-core.js';h=p.read_text()
anchor='const central2020Aliases=Object.freeze({';assert h.count(anchor)==1
h=h.replace(anchor,"const party2020Reference=Object.freeze("+json.dumps(counts,separators=(',',':'))+");\nfunction historical2020Reference(s){return s?.ballot==='regional'?central2020Reference:s?.ballot==='party'?party2020Reference:{}}\n"+anchor+"\n"+ "\n".join(" "+json.dumps(k,ensure_ascii=False)+": "+json.dumps(v,ensure_ascii=False)+"," for k,v in aliases.items()))
assert h.count("!Object.hasOwn(central2020Reference,s.countyCode)")==2
h=h.replace("s.ballot!=='regional'||!Object.hasOwn(central2020Reference,s.countyCode)","!Object.hasOwn(historical2020Reference(s),s.countyCode)").replace("central2020Reference[s.countyCode]","historical2020Reference(s)[s.countyCode]")
h=h.replace("s.office!=='legislative'||s.ballot!=='regional'||s.mapRenderable!==false||\n    !Object.hasOwn(central2020Reference,s.countyCode)","s.office!=='legislative'||s.mapRenderable!==false||\n    !Object.hasOwn(historical2020Reference(s),s.countyCode)")
p.write_text(h)
cpath=root/'scripts/village-reconciliation.cjs';a=cpath.read_text()
guard=" if(s.year===2020&&s.electionDate==='2020-01-11'&&s.office==='legislative'&&s.ballot==='regional'"
b=""" if(s.year===2020&&s.electionDate==='2020-01-11'&&s.office==='legislative'&&s.ballot==='party'&&['10004','10005','10007','10008','10009'].includes(s.countyCode)){
  const p=read('assets/history-legislative-2020.json',x=>JSON.parse(fs.readFileSync(x)));
  const q=read('assets/history-legislative-turnout-2020.json',x=>JSON.parse(fs.readFileSync(x))).ballots.party;
  const c=s.county, towns=q.town[c], names=s.candidates, num=new Map(names.map(k=>[k.party,k.number]));
  if(!towns||!q.county[c]||num.size!==19||new Set(names.map(k=>k.id)).size!==19||
     names.some(x=>x.id!=='00:000:01:'+x.number||!x.listBallot||x.officialElected!==null))
   return {checks,issues:[...issues,{scope:c,field:'party_national_ballot_scope',state:'conflict'}]};
  const compareScope=(scope,units,profile,rows)=>{
   if(rows.length!==19||new Set(rows.map(b=>b.party)).size!==19||rows.some(b=>!num.has(b.party)))
    issues.push({scope,field:'party_candidate_identity',state:'conflict'});
   const vals=Object.fromEntries(rows.map(b=>[num.get(b.party),b.votes]));
   record(scope,units,Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,profile[i]])),vals);
  };
  for(const u of s.units)if(u.districtCode!=='01'||!Object.hasOwn(towns,u.town)||!u.townCode?.startsWith(s.countyCode)||
     u.votes.length!==19||new Set(u.votes.map(x=>x[0])).size!==19||u.votes.some(([id])=>!names.some(z=>z.id===id)))
   issues.push({scope:u.id,field:'party_historical_exact_ballot',state:'conflict'});
  const rows=p.rows.filter(z=>z.type==='legislative'&&z.electorate==='party'&&z.county===c);
  for(const [n,profile] of Object.entries(towns))compareScope(n,s.units.filter(u=>u.town===n),profile,rows.filter(z=>z.level==='town'&&z.town===n));
  compareScope(c,s.units,q.county[c],rows.filter(z=>z.level==='county'));
  return {checks,issues};
 }
"""
i=a.index(guard);assert i>=0;cpath.write_text(a[:i]+b+a[i:])
for f in ('index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs'):
 p=root/f;s=p.read_text();old='20261222-regional-split-2020-v3';assert old in s;p.write_text(s.replace(old,'20261222-party-2020-central-v1'))
p=root/'reports/research-handoffs/20261222-2020-party-five-counties'; p.mkdir(exist_ok=True)
wr(p/'scope.json',dict(sources=proof['sources'],scoped=info,sourceReplayAll17={k:{j:v for j,v in q.items() if j!='unitsAudit'} for k,q in proof['counties'].items()}))
print(info)
