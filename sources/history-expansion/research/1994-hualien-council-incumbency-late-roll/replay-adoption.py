"""Compare 13 research fields with a frozen checkout or a Pages mirror.
Run: python replay-adoption.py REPO_OR_MIRROR_DIR
No mutation. Loads the project's 1994 council runtime, not original nulls.
"""
import csv, hashlib, json, subprocess, sys
from pathlib import Path
p=Path(__file__).resolve().parent
root=Path(sys.argv[1]).resolve()
e=json.loads((p/'evidence.json').read_text())
for g in e['rolls']:
 for x in g['pages']:
  assert hashlib.sha256((p/'raw'/f"{x['scan']}.jpg").read_bytes()).hexdigest()==x['sha256'],x['printed']
old={n for x in e['rolls'][0]['pages'] for n in x['names']}
new={n for x in e['rolls'][1]['pages'] for n in x['names']}
assert old==new and len(old)==33
assert e['rolls'][0]['date_last']<e['polling_date']<e['rolls'][1]['date_first']
js="""const f=require('node:fs');const L=require('./history-local.js');L.loadCycle(1994,'council',async p=>({ok:true,json:()=>JSON.parse(f.readFileSync(p.split('?')[0]))})).then(r=>console.log(JSON.stringify(r.candidacies))).catch(e=>{console.error(e);process.exit(1)});"""
x=json.loads(subprocess.check_output(['node','-e',js],cwd=root,text=True))
active={r['candidacy_id']:r for r in x}
prior={(int(r['district_number']),r['candidate_name']) for r in csv.DictReader((root/'sources/history-expansion/research/1990-hualien-council-elected/transcription.tsv').open(),delimiter='\t')}
ds={(r['electorate'],r['number']):r for r in json.loads((root/'assets/history-local-1994-council.json').read_text())['districts'] if r['county']=='花蓮縣'}
checked=[]
for r in e['recommendations']:
 assert r['original_name'] in old and (r['district'],r['original_name']) in prior
 c=active[r['recordId']]
 assert (c['candidate_name_official'],c['votes'],c['elected_official'],c['incumbent_at_election'])==(r['original_name'],r['votes'],r['elected'],True),r['recordId']
 assert c['incumbent_source']['source_report'].endswith('1994-hualien-council-incumbency-late-roll/evidence.json')
 v=ds[r['electorate'],r['district']]
 assert v['valid_votes']==sum(i[2] for i in v['candidates']) and v['seats']==sum(i[5] is True for i in v['candidates'])
 checked.append({'taskId':r['taskId'],'recordId':r['recordId'],'existing':True,'votesControl':r['votes'],'name':r['original_name']})
assert len(checked)==len({c['recordId'] for c in checked})==13
print(json.dumps({'scope':'1994-hualien-council-existing-incumbents','status':'already_adopted_do_not_reimport','officialNewFields':0,'existing':checked},ensure_ascii=False,indent=2))
