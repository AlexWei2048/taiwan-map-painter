"""Append only four previously verified 2016 county scopes to materialized 13+1024; exact 1314 maps and 82 original-unit/3674 official-code predecessor."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[4]
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
manifest=Path(__file__).with_name('file-pins.json').read_bytes()
assert gh(manifest)=='1b4c682ebf64b0a18f51117b5f12b88a15981528', 'reviewed manifest changed'
pins=json.loads(manifest)
assert pins['schemaVersion']==1 and len(pins['stagedFiles'])==56
base=pins['baseRuntime']; assert set(base)=={'history-coverage.js','history-loader.js','history-villages.js','index.html','map-v60.html'}
for path,expected in pins['stagedFiles'].items():
 p=root/path;assert p.is_file() and not p.is_symlink() and gh(p.read_bytes())==expected,path
assert len(pins['integrationTestFiles'])==49 and len(pins['exactShardRoutes'])==16
for path,expected in pins['integrationTestFiles'].items():
 p=root/path;assert p.is_file() and not p.is_symlink() and gh(p.read_bytes())==expected,path
old={path:(root/path).read_bytes() for path in base}
assert {path:gh(b) for path,b in old.items()}==base,'four-source replay requires exact 13+1024, 1314 maps and new raw/code predecessor'
groups=[('chiayi-county','ChiayiCounty','chiayiCounty'),('pingtung-county','PingtungCounty','pingtungCounty'),('changhua-county','ChanghuaCounty','changhuaCounty'),('tainan-city','TainanCity','tainanCity')]
s=old['history-coverage.js'].decode();helpers=[];lines=[];exports=[];markers=[]
anchor=' const islands2024LegislativeSourcePath=';assert s.count(anchor)==1
line=next(l for l in s.splitlines(True) if 'options.evidence=appendYunlinCounty2016LegislativeSource' in l);assert s.count(line)==1
api='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,appendIslands2016LegislativeSource,appendEastChiayi2016LegislativeSource,appendNorthThree2016LegislativeSource,appendHsinchuCounty2016LegislativeSource,appendNantouCounty2016LegislativeSource,appendMiaoliCounty2016LegislativeSource,appendYunlinCounty2016LegislativeSource,'
assert s.count(api)==1
for district,upper,lower in groups:
 h=(root/f'sources/history-expansion/research/2016-{district}-legislative-four-ballots-source/coverage-helper.txt').read_text()
 assert 'append'+upper+'2016LegislativeSource' not in s
 helpers.append(h);lines.append(line.replace('yunlinCounty2016LegislativeSourcePath',lower+'2016LegislativeSourcePath').replace('appendYunlinCounty2016LegislativeSource','append'+upper+'2016LegislativeSource'))
 exports.append('append'+upper+'2016LegislativeSource,');markers.append('-legislative2016-'+district+'-four-ballots-source-v1')
new=s.replace(anchor,''.join(helpers)+anchor,1).replace(line,line+''.join(lines),1).replace(api,api+''.join(exports),1)
assert new.replace(''.join(helpers),'',1).replace(''.join(lines),'',1).replace(api+''.join(exports),api,1)==s
out={'history-coverage.js':new.encode()};newCoverage=gh(out['history-coverage.js'])
l=old['history-loader.js'].decode();a=" versions['history-coverage.js']='20270101-gov94check-'+versions['history-coverage.js'];";assert l.count(a)==1
insert=" versions['history-coverage.js']+='"+''.join(markers)+"';\n"
oldPin="const coverageContentRevision='coverage-"+base['history-coverage.js']+"';";newPin="const coverageContentRevision='coverage-"+newCoverage+"';";assert l.count(oldPin)==1
n=l.replace(a,insert+a,1).replace(oldPin,newPin,1)
assert n.replace(insert,'',1).replace(newPin,oldPin,1)==l
mapTail=pins['mapSemanticTail']; moduleTail=pins['rawModuleSemanticTail']; manifestTail=pins['manifestSemanticTail']
assert moduleTail=='-changhua783-five-whole-scope-v1-changhua783-ten-whole-scope-v1-yilan807-three-whole-scope-v1-cy2026-mountain64-exact-v1-cy2026-mountain32-ris-code-v1-ch2026-indigenous-ris-code-v1-ntp2026-indigenous-ris-code-v1-kh2026-indigenous-ris-code-v1' and manifestTail=='-changhua783-five-whole-scope-v1-changhua783-ten-whole-scope-v1-yilan807-three-whole-scope-v1-cy2026-mountain64-exact-v1'
a=mapTail+"';"; b=mapTail+moduleTail+"';";assert n.count(a)==2 and b not in n
new=n.replace(a,b);assert new.replace(b,a)==n;n=new
out['history-loader.js']=n.encode();newLoader=gh(out['history-loader.js'])
ui=old['history-villages.js'].decode();ma="-hsinchu776-whole-groups3-v1-hsinchu777-five-scope-v1').then(m=>";mb=ma.replace("').then",manifestTail+"').then");assert ui.count(ma)==1 and mb not in ui
newUI=ui.replace(ma,mb,1);assert newUI.replace(mb,ma,1)==ui;out['history-villages.js']=newUI.encode()
for path in ['index.html','map-v60.html']:
 b=old[path];before=('loader-'+base['history-loader.js']).encode();after=('loader-'+newLoader).encode();assert b.count(before)==1
 meta=b' data-history-coverage-2016-source-chain=';assert b.count(meta)==1
 attr=(' data-history-coverage-2016-later-source-chain="'+''.join(markers)+'"').encode();assert attr not in b
 legacy=b'-taoyuan2004to2005-stable515-v1-pt2026-indigenous-ris-code-v1"'; mapTail=pins['mapSemanticTail'].encode(); assert mapTail==b'-taipeicounty2004to2005-five125-v1-kaohsiungcounty2004to2005-stable145-v1-taoyuan2005-indigenous262-v1'
 assert b.count(legacy)==1
 nextLegacy=legacy[:-1]+mapTail+moduleTail.encode()+b'"';assert nextLegacy not in b
 q=b.replace(before,after,1).replace(meta,attr+meta,1).replace(legacy,nextLegacy,1);assert q.replace(after,before,1).replace(attr,b'',1).replace(nextLegacy,legacy,1)==b
 out[path]=q
result={path:gh(b) for path,b in out.items()}
assert pins['outputRuntime']==result,'unexpected scope/runtime output'
for path,b in out.items(): (root/path).write_bytes(b)
print(json.dumps(result))
