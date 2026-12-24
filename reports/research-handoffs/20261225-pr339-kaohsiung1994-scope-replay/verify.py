#!/usr/bin/env python3
"""Replay fixed #339 governor and council source range; preserve discrepancy."""
import subprocess,sys,hashlib
from pathlib import Path
d,m,p=map(lambda x:Path(x).resolve(),sys.argv[1:])
for f,h in [('governor.pdf','b2c6a2435251c864711ae9dea2f582bc67838e66313c90c3e814c2209e35369f'),('mountain.pdf','cb767999939ff1a051a9feb3ea1d6072ee1360ef09c13418374d9cca0bb40633')]:
 assert hashlib.sha256((d/f).read_bytes()).hexdigest()==h
for f in ['assets/history-governor-1994.json','assets/history-provincial-council-1994.json','reports/history-expansion-provincial-council-1994-kaohsiung-minority-original.json','history-coverage.js','history-governor.js','history-provincial-council.js','assets/opencc.js']:
 assert (m/f).read_bytes()==(p/f).read_bytes()
subprocess.run([sys.executable,'sources/history-expansion/research/1994-kaohsiung-governor-official/check.py',str(m)],cwd=m,check=True)
js="""const assert=require('node:assert/strict'),a=require('./history-coverage.js'),g=require('./assets/history-governor-1994.json'),c=require('./assets/history-provincial-council-1994.json'),o=require('./reports/history-expansion-provincial-council-1994-kaohsiung-minority-original.json'),norm=require('./assets/opencc.js').Converter({from:'t',to:'cn'});
const x=a.governorCoverage(g,norm).counties.find(r=>r.county==='原高雄县');const y=a.provincialCouncilCoverage(c,norm,{kaohsiungOriginal:o}).counties.find(r=>r.county==='原高雄县');
assert.deepEqual([x.towns,x.townRows,x.verificationStatus],[27,135,'partial']);assert.deepEqual([y.towns,y.townRows,y.verificationStatus],[27,324,'partial']);assert.equal(y.metrics.find(m=>m.label==='原高雄县少数民族乡镇候选人票').complete,216);assert.equal(y.metrics.find(m=>m.label==='原高雄县少数民族乡镇投票统计（按票种）').complete,54);"""
subprocess.run(['node','-e',js],cwd=p,check=True)
print('PASS fixed originals, exact formal/source discrepancy replay, actual public runtime and normalization; no extra geography/seat assignment.')
