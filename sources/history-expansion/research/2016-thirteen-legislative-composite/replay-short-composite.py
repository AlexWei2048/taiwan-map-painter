from pathlib import Path
import hashlib
root=Path(__file__).resolve().parents[4]
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
f=root/'history-coverage.js';raw=f.read_bytes()
oldCoverage='20f238944828bd95d91a2694118513af001bfbda'
assert gh(raw)==oldCoverage
s=raw.decode()
anchor=' const islands2024LegislativeSourcePath='
assert s.count(anchor)==1
line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l)
assert s.count(line)==1
token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert s.count(token)==1
groups=[('islands','Islands','islands','48504556f81c67c0eb725ce295ee943a6b4c8693'),('east-chiayi','EastChiayi','eastChiayi','0678038bb59fde3261c3e42d35c73a63d6e631f8'),('north-three','NorthThree','northThree','73bb3b16e99668e419ce2e6ba947d16668050d82'),('hsinchu-county','HsinchuCounty','hsinchuCounty','1828748546f1586bd8485586c1fd944e6cb466dc'),('nantou-county','NantouCounty','nantouCounty','c5a47c948e901a7b664825d6ef0adbf18afa64c1'),('miaoli-county','MiaoliCounty','miaoliCounty','c1aa2e7039955f941e98639b123d74fdabd335b5'),('yunlin-county','YunlinCounty','yunlinCounty','1066704af2556899059f4aa5ccc4bc3d128a5761')]
helpers=[];lines=[];exports=[];markers=[]
for directory,upper,lower,hsha in groups:
 b=(root/f'sources/history-expansion/research/2016-{directory}-legislative-four-ballots-source/coverage-helper.txt').read_bytes()
 assert gh(b)==hsha
 helpers.append(b.decode())
 lines.append(line.replace('islands2020LegislativeSourcePath',lower+'2016LegislativeSourcePath').replace('appendIslands2020LegislativeSource','append'+upper+'2016LegislativeSource').replace('===2020','===2016'))
 exports.append('append'+upper+'2016LegislativeSource,')
 markers.append('-legislative2016-'+directory+'-four-ballots-source-v1')
new=s.replace(anchor,''.join(helpers)+anchor).replace(line,line+''.join(lines)).replace(token,token+''.join(exports))
assert new.replace(''.join(helpers),'',1).replace(''.join(lines),'',1).replace(token+''.join(exports),token,1)==s
newCoverage=gh(new.encode());assert newCoverage=='637adf02cf1f0c6a431e5af1473c8272fb047ae7'
f.write_bytes(new.encode());print('coverage',newCoverage)
l=root/'history-loader.js';old=l.read_bytes();oldLoader='e569b9f874304621c169be10923498b06a431d37'
assert gh(old)==oldLoader
a=" versions['history-coverage.js']='20270101-gov94check-'+versions['history-coverage.js'];"
v=old.decode();assert v.count(a)==1
insert=" versions['history-coverage.js']+='"+''.join(markers)+"';\n"
oldPin="const coverageContentRevision='coverage-"+oldCoverage+"';"
newPin="const coverageContentRevision='coverage-"+newCoverage+"';"
assert v.count(oldPin)==1
out=v.replace(a,insert+a).replace(oldPin,newPin)
assert out.replace(insert,'',1).replace(newPin,oldPin)==v
newLoader=gh(out.encode());assert newLoader=='458e3c659477f71e5f31cb0d201e680aa7117542'
l.write_bytes(out.encode());print('loader',newLoader)
for path in ['index.html','map-v60.html']:
 p=root/path;b=p.read_bytes();assert gh(b)=='f09050120e083c98f3f36a43f69f79ae8b623ccb'
 before=('loader-'+oldLoader).encode();after=('loader-'+newLoader).encode()
 assert b.count(before)==1
 meta=b' data-history-coverage-source-chain='
 assert b.count(meta)==1
 attr=(' data-history-coverage-2016-source-chain="'+''.join(markers)+'"').encode()
 q=b.replace(before,after).replace(meta,attr+meta,1)
 assert q.count(after)==1 and q.replace(after,before).replace(attr,b'',1)==b
 assert gh(q)=='d85e4f6eb1fff5d65e310084899d32a2d5910ee2'
 p.write_bytes(q);print(path,gh(q))
