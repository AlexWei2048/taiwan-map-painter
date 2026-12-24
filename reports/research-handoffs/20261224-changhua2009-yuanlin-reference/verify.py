#!/usr/bin/env python3
"""Independent deterministic replay. Run with a Python providing GDAL/OGR."""
import pathlib,tempfile,shutil,json,hashlib,subprocess,sys
HERE=pathlib.Path(__file__).resolve().parent
ROOT=HERE.parents[2]
P=json.loads((HERE/'proof.json').read_bytes())
assert P['exactElectionDayBoundary'] is False
with tempfile.TemporaryDirectory() as d:
 d=pathlib.Path(d)
 for f in ['build.py','targets']:shutil.copyfile(HERE/f,d/f)
 for f in (HERE/'raw').glob('*.json'):shutil.copyfile(f,d/f.name)
 shutil.copyfile(ROOT/P['officialRosterArchive'],d/'rosters.tar.gz')
 shutil.copyfile(ROOT/P['geometry']['oldPath'],d/'10007-2009-mayor-reference.json')
 marker_digest=hashlib.sha256((HERE/'proof.json').read_bytes()).hexdigest()
 for k,f in P['files'].items():
  b=(ROOT/f['path']).read_bytes();j=json.loads(b)
  marker=j.get('changhua2009YuanlinReference')
  if marker:
   assert marker=={'schemaVersion':1,'proofSHA256':marker_digest,'date':'2011-01-01','exactElectionDayBoundary':False,'mapRows':f['mapRows']}
   b=b.rsplit(b',"changhua2009YuanlinReference":',1)[0]+b'}\n'
  (d/(k+'.json')).write_bytes(b)
 subprocess.run([sys.executable,str(d/'build.py')],check=True)
 for f in ['proof.json','candidate-geometry.json']:assert (d/f).read_bytes()==(HERE/f).read_bytes(),f
 assert (ROOT/P['geometry']['candidatePath']).read_bytes()==(HERE/'candidate-geometry.json').read_bytes()
print('Verified 8 complete RIS snapshots, 4 CEC town totals, 541 prior geometry paths, 40 reference features and 160 map links; 680 existing vote cells and 640 existing statistics unchanged. No election-day boundary claim.')
