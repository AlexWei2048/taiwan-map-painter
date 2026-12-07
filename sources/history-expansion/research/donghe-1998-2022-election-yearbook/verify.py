"""Compare 113 yearbook transcription with project runtime and precise ticket types.
python3 verify.py [path/to/113-yearbook.pdf]
"""
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import csv,hashlib,json,subprocess,sys

here=Path(__file__).resolve().parent
root=here.parents[3]
if len(sys.argv)>1:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()=='d10061c2f9416f1074f5a1a012ab22ffebcbf716d6ac8b351f1619f17b14edb8'
def j(name):return json.loads((root/'assets'/name).read_text())
js="""const fs=require('fs'),l=require('./history-local.js'),leg=require('./assets/history-legislative-candidates.js');
const f=async u=>{const p=u.split('?')[0];return {ok:fs.existsSync(p),json:async()=>JSON.parse(fs.readFileSync(p,'utf8'))}};
(async()=>{let x={};for(const y of [1998,2001,2002,2005,2009,2014,2018])x[y]=await l.load(y,f);console.log(JSON.stringify({local:x,leg}));})().catch(e=>{console.error(e);process.exit(1)});"""
rt=json.loads(subprocess.check_output(['node','-e',js],cwd=root,text=True))
local=rt['local']
local['2022']=j('history-2022.json')
county,town='台东县','东河乡'
f=['registered_voters','ballots_cast','valid_votes','invalid_votes']
by={a['id']:a for a in j('history-by-elections.json')['contests']}
names={'邱一郎':'邱一郎','林東滿':'林东满','陳式鴻':'陈式鸿','葉啟伸':'叶启伸',
       '徐慶元':'徐庆元','吳俊立':'吴俊立','鄺麗貞':'邝丽贞','黃健庭':'黄健庭',
       '饒慶齡':'饶庆铃','饒穎奇':'饶颖奇','賴坤成':'赖坤成','劉櫂豪':'刘櫂豪'}
parties={'國民黨':'中国国民党','民進黨':'民主进步党'}
def simple(n):return names.get(n,n)
def party(p):return {'中國國民黨':'中国国民党','民主進步黨':'民主进步党','無黨籍':'无党籍'}.get(p,p)
out=[]
with (here/'observations.csv').open(encoding='utf-8') as h:
    for r in csv.DictReader(h):
        date,office,nature=r['date'],r['office'],r['nature']
        y=date[:4]
        if nature=='by-election':
            c=by[f'by:{office}:{date}:{county}:all']
            cs=c['candidates']
            t=next(t for t in c['town_results'] if t['name']=='東河鄉')['turnout']
            actual=[t[k] for k in ['electorate','ballots','valid','invalid']]
            winners=[(simple(p['name']),party(p['party'])) for p in cs if p['elected']]
        elif office=='legislative':
            d=j(f'history-legislative-{y}.json')
            actual=j(f'history-legislative-turnout-{y}.json')['ballots']['regional']['town'][county][town]
            c=next(c for c in d['contests'] if c['county_name']==county and c['electorate']=='regional')
            cs=[p for p in d['candidacies'] if p['contest_id']==c['contest_id']]
            meta=rt['leg'].get(y,{}).get('candidates',{})
            cs=[dict(p,gender=p.get('gender') or meta.get(p['candidacy_id'],[None])[0]) for p in cs]
            winners=[(p['candidate_name'],p['party_name']) for p in cs if p['elected_official']]
        else:
            d=local[y]
            c=next(c for c in d['contests'] if c['county_name']==county and c['election_id']==y+'-'+office and (office=='mayor' or c['district_name']==town))
            cs=[p for p in d['candidacies'] if p['contest_id']==c['contest_id']]
            p=c if office=='township' else next(p for p in d['townProfiles'] if p['county']==county and p['town']==town and p['office']=='mayor')
            actual=[p.get(k) for k in f]
            winners=[(p['candidate_name'],p['party_name']) for p in cs if p['elected_official']]
        old=[int(r[k]) for k in ('registered','cast','valid','invalid')]
        assert old[2]+old[3]==old[1] and old[1]<=old[0]
        assert len(winners)==1,(date,office,winners)
        n,c,w,g=old
        pr=Decimal(r['turnout_pct'])
        abandoned=r['issued_not_cast_printed']
        def pct(v):return (Decimal(100*v)/n).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
        printed_rebuilt=pct(c+(int(abandoned) if abandoned.isdigit() else 0))
        s=Counter(p.get('gender') for p in cs)
        observed_counts=[int(r[k]) if r[k]!='-' else None for k in ['candidates','male','female']]
        actual_counts=[len(cs),s['男'],s['女']]
        printed_party=parties.get(r['winner_party_printed'],r['winner_party_printed'])
        out.append(dict(date=date,office=office,nature=nature,stats_source=old,stats_runtime=actual,
            observed_counts=observed_counts,runtime_counts=actual_counts,winner_name_match=simple(r['winner_printed'])==winners[0][0],
            winner_printed=r['winner_printed'],winner_runtime=winners[0][0],
            printed_party=r['winner_party_printed'] or None,nomination_runtime=winners[0][1],
            party_labels_match=(printed_party==winners[0][1]) if printed_party else None,
            printed_turnout=str(pr),printed_formula_rebuild=str(printed_rebuilt),cast_only_turnout=str(pct(c))))
print(json.dumps(dict(baseline=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),fields=f,
    checked_rows=len(out),core_matches=sum(x==y for r in out for x,y in zip(r['stats_source'],r['stats_runtime'])),
    matching_winner_names=sum(r['winner_name_match'] for r in out),checks=out),ensure_ascii=False,indent=2))
