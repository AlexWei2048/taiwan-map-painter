from pathlib import Path
import hashlib
root=Path(__file__).resolve().parents[4]
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
f=root/'history-coverage.js'; raw=f.read_bytes()
assert gh(raw)=='20f238944828bd95d91a2694118513af001bfbda'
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
assert gh(new.encode())=='637adf02cf1f0c6a431e5af1473c8272fb047ae7'
f.write_bytes(new.encode());print('coverage',gh(f.read_bytes()))
l=root/'history-loader.js';old=l.read_bytes();assert gh(old)=='7423f6477f2dae2265f2ef863994183c75f9a5b0'
a=" versions['history-coverage.js']='20270101-gov94check-'+versions['history-coverage.js'];"
v=old.decode();assert v.count(a)==1
insert=" versions['history-coverage.js']+='"+''.join(markers)+"';\n"
out=v.replace(a,insert+a)
assert out.replace(insert,'',1)==v
newloader=gh(out.encode());assert newloader=='4036eef3cc2c3035f35609e27fd609ada71f8fc5'
l.write_bytes(out.encode());print('loader',newloader)
for path in ['index.html','map-v60.html']:
 p=root/path;b=p.read_bytes();assert gh(b)=='c510a3bb5f280853c3b79a73ed127c8720ca6cc9'
 before=b'loader-7423f6477f2dae2265f2ef863994183c75f9a5b0';after=('loader-'+newloader).encode()
 assert b.count(before)==1
 q=b.replace(before,after);assert q.count(after)==1 and q.replace(after,before)==b
 assert gh(q)=='521f74b7635f41f5227af8a56e67c99f4b7ce38c'
 p.write_bytes(q);print(path,gh(q))
