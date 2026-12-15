"""Run with Python and Node: python replay-current.py REPO_ROOT ORIGINALS_DIR."""
from pathlib import Path
import csv, hashlib, json, re, subprocess, sys
p=Path(__file__).resolve().parent
root, external=map(lambda s:Path(s).resolve(),sys.argv[1:])
src=json.loads((p/'source-controls.json').read_text())
for item in src:
    f=(p/item['path']) if item.get('committed') else (external/item['path'])
    assert hashlib.sha256(f.read_bytes()).hexdigest()==item['sha256'],item['id']
national=subprocess.check_output(['pdftotext','-layout','-f','379','-l','379',str(external/'national-2001.pdf'),'-'],text=True)
assert re.search(r'^\s*6\s+楊\s+德\s+金\s+男\s+.*親\s+民\s+黨\s+一八五\s*$',national,re.M)
proc=subprocess.run([sys.executable,str(p/'reconcile.py'),str(p/'raw')],cwd=root,check=True,stdout=subprocess.PIPE,text=True)
assert 'town print vs main: []' in proc.stdout
js=r'''const L=require('./history-legislative.js'),fs=require('node:fs');(async()=>{const rows={};for(const y of [1998,2001]){const s=await L.load(y,async u=>({ok:true,json:()=>JSON.parse(fs.readFileSync(u.split('?')[0]))}));rows[y]=Object.fromEntries(s.candidacies.map(r=>[r.candidacy_id,r.gender]));}console.log(JSON.stringify(rows));})().catch(e=>{console.error(e);process.exit(1)});'''
effective=json.loads(subprocess.check_output(['node','-e',js],cwd=root,text=True))
rows=list(csv.DictReader((p/'candidate-county-crosscheck.csv').open()))
gender=[dict(candidacyId=r['candidacy_id'],year=int(r['year']),physicalPage=int(r['pdf_page']),original=r['gender_original'],effective=effective[r['year']][r['candidacy_id']]) for r in rows]
diff=[(x['year'],x['original'],x['effective']) for x in gender if x['effective']!=x['original']]
assert len(gender)==52 and diff==[(2001,'女','男')]
assert [x['candidacyId'].split(':')[-2:] for x in gender if x['effective']!=x['original']]==[['6','杨德金']]
print(json.dumps({'countyCandidates':len(gender),'effectiveGenderMatches':51,'regionalTownVoteCells':192,'changesRecommended':0,'gender':gender,'judgments':json.loads((p/'remaining.json').read_text())},ensure_ascii=False,indent=2))
