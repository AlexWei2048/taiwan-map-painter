from pathlib import Path
import hashlib,runpy
root=Path(__file__).resolve().parents[4]
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
# Rebuild the already verified source-only content with the accepted short-address schema.
runpy.run_path(str(Path(__file__).with_name('replay-short-composite.py')),run_name='__main__')
# Independently replay only the observed map candidate's two scoped runtime cache tails.
l=root/'history-loader.js';old=l.read_bytes()
assert gh(old)=='458e3c659477f71e5f31cb0d201e680aa7117542'
s=old.decode();tail='-taoyuan2004to2005-stable515-v1-pt2026-indigenous-ris-code-v1'
anchor="-ris2026-penghu-official-village285-v1';"
assert s.count(anchor)==2
out=s.replace(anchor,anchor[:-2]+tail+"';")
assert out.replace(tail,'',2)==s
new=gh(out.encode());assert new=='4c7a7ae1ef0e8b1d534079b691c9b69e7cfc68c2'
l.write_bytes(out.encode())
for f in ['index.html','map-v60.html']:
 p=root/f;b=p.read_bytes();assert gh(b)=='d85e4f6eb1fff5d65e310084899d32a2d5910ee2'
 before=b'loader-458e3c659477f71e5f31cb0d201e680aa7117542';after=('loader-'+new).encode();old=b'-ris2026-penghu-official-village285-v1"';replacement=old[:-1]+tail.encode()+b'"'
 assert b.count(before)==1 and b.count(old)==1
 q=b.replace(before,after).replace(old,replacement)
 assert q.replace(after,before).replace(replacement,old)==b
 assert gh(q)=='209d3ad95538f431d3fdfda084272ba9a4486304'
 p.write_bytes(q)
print('Combined exact coverage/loader/dual entry',gh((root/'history-coverage.js').read_bytes()),new,gh((root/'index.html').read_bytes()))
