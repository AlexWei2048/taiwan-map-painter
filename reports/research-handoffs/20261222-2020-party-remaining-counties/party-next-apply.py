from pathlib import Path
from collections import Counter
import json,re,sys,shutil
root,replayed,derived=map(Path,sys.argv[1:4])
R=lambda p:json.loads(p.read_text())
def replace(path,t):
 q=path.with_name(path.name+'.tmp');q.write_text(t);q.replace(path)
def dump(p,o):replace(p,json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n')
m=root/'assets/village-elections/manifest.json'; manifest=R(m)
source=R(replayed/'report.json')
codes=sorted(source['counties'])
assert codes==['10010','10013','10014','10017','10018','10020','63000','64000','65000','66000','67000','68000']
tv=R(derived)
assert sorted(tv)==codes and not any(v['mismatches'] for v in tv.values())
d=next(x for x in manifest['datasets'] if x['id']=='2020-legislative-party')
assert d['unitCount']==2262 and d['candidateVoteCells']==42978 and len(d['counties'])==10
core=root/'history-village-core.js'; text=core.read_text()
regex=r'(const party2020Reference=Object\.freeze\()(\{[^\n]+\})(\);)'
a=re.search(regex,text);assert a
nmap=json.loads(a[2]); aliases={}; audit={}
for c in codes:
 name=f'2020-legislative-party/{c}.json'
 fp=root/'assets/village-elections'/name
 assert not fp.exists() and c not in nmap
 s=R(replayed/(c+'.json')); r=R(root/f'assets/village-elections/2020-legislative-regional/{c}.json'); reg=r['historicalReferenceScope']
 assert (reg['version'],reg['date'])==('atlas-108-local-2020','2019-11-21')
 idx={(u['townCode'],u['originalReportingCode'],u['nameOfficial']):reg['unitCodes'][u['id']] for u in r['units'] if u['id'] in reg['unitCodes']}
 assert len(idx)==len(reg['unitCodes'])
 fc=R(root/f'assets/village-history/2019-11-21/{c}.json'); fs={f['id']:f for f in fc}
 assert len(fs)==len(fc)
 out={}
 for u in s['units']:
  k=(u['townCode'],u['originalReportingCode'],u['nameOfficial'])
  if u['unitType']!='village' or k not in idx:continue
  geo=idx[k]; f=fs[geo]
  assert f['townId']==u['townCode'] and f['county']==u['county'] and f['d']
  if f['nameOfficial']!=u['nameOfficial']:
   assert (geo,u['nameOfficial'],f['nameOfficial']) in [('66000220004','龜壳里','龜売里'),('67000140004','檨林里','檨林里')]
   aliases[u['id']]=[c,geo,u['nameOfficial'],f['nameOfficial']]
  out[u['id']]=geo
 assert len(out)==len(idx) and len(out)==len(set(out.values()))
 vt=tv[c]; sc=source['counties'][c]; nmap[c]=len(out)
 assert sc['votes']==vt['official'] and vt['exact']+len(vt['missing'])==vt['official']
 assert not vt['extra'] or c in ['10013','10018','10020']
 s['historicalReferenceScope']=dict(version=reg['version'],date=reg['date'],unitCodes=out)
 s['verification']['taiwanvotes']=dict(status='same_cec_derivative_crosscheck',matched=vt['exact'],missing=len(vt['missing']),extra=len(vt['extra']),conflicts=0,url=vt['url'],sha256=vt['sha256'])
 dump(fp,s)
 z=Counter(u['unitType'] for u in s['units'])
 d['counties'].append(dict(code=c,name=s['county'],file=f'assets/village-elections/{name}',units=sc['units'],villages=z['village'],combined=z['combined'],unresolved=z['unresolved'],towns=len({u['townCode'] for u in s['units']})))
 d['unitCount']+=sc['units'];d['candidateVoteCells']+=sc['votes'];d['parentChecks']+=sc['parent_checks']
 audit[c]=dict(scope=s['county'],units=sc['units'],votes=sc['votes'],statistics=sc['stats'],parentChecks=sc['parent_checks'],maps=len(out),tableOnly=sc['units']-len(out),originalUnitTypes=z,derivedMatched=vt['exact'])
assert len(nmap)==17 and len(d['counties'])==22
d['coverage'].update(includedCounties=22,scope='22县市原列政党票统计单元可查；村里地图仅展示已核验的历史参考范围。')
dump(m,manifest)
text=text[:a.start(2)]+json.dumps(nmap,separators=(',',':'))+text[a.end(2):]
anchor='const central2020Aliases=Object.freeze({\n'
assert len(aliases)==2 and text.count(anchor)==1
replace(core,text.replace(anchor,anchor+''.join(f' {json.dumps(k)}: {json.dumps(v,ensure_ascii=False)},\n' for k,v in sorted(aliases.items()))))
p=root/'scripts/village-reconciliation.cjs'
text=p.read_text(); old="s.ballot==='party'&&['10004','10005','10007','10008','10009'].includes(s.countyCode)"
assert text.count(old)==1
replace(p,text.replace(old,"s.ballot==='party'&&"+str(sorted(nmap)).replace(' ','')+".includes(s.countyCode)"))
old='20261222-yilan-local-villages-2018-v1'; new='20261222-yilan-party-complete-v1'
for f in ('index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs'):
 p=root/f;s=p.read_text();assert old in s;replace(p,s.replace(old,new))
out=root/'reports/research-handoffs/20261222-2020-party-remaining-counties';out.mkdir(parents=True,exist_ok=True)
dump(out/'scope.json',dict(cec=source['sources'],scope=audit,historicalGeometry={'date':'2019-11-21','electionDayLegalBoundary':False,'exactJoin':'reference already accepted for same date regional ballot; exact town and original village code/name, same official 2019 geometry variant already pinned','aliasExceptions':aliases},totals={k:sum(z[k] for z in audit.values()) for k in ['units','votes','statistics','parentChecks','maps','tableOnly','derivedMatched']}))
dump(out/'taiwanvotes-crosscheck.json',tv)
test=root/'tests/party-2020-remaining-village-map-browser.mjs'
initial=(root/'tests/party-2020-central-village-map-browser.mjs').read_text()
a=initial.index(" ['新竹县'"); b=initial.index("\n])test",a)
replace(test,initial[:a]+',\n'.join(' '+json.dumps([v['scope'],k,v['units'],v['maps']],ensure_ascii=False,separators=(',',':')) for k,v in audit.items())+initial[b:])
print((out/'scope.json').read_text()[-800:])
