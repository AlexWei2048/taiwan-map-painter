"""Verify CEC metadata against effective data, without overwriting production.
From the repo root: python <script> votedata.zip [--write].
"""
import collections
import csv
import hashlib
import io
import json
import pathlib
import re
import subprocess
import sys
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
p = pathlib.Path(sys.argv[1])
with p.open('rb') as f:
    assert hashlib.file_digest(f, 'sha256').hexdigest() == '84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'
zipdata = zipfile.ZipFile(p)
YEARS = {1995:'3屆立委', 1998:'4屆立委', 2001:'5屆立委', 2004:'2004第6屆立法委員'}
runtime = json.loads(subprocess.check_output(['node','-e',"""
const api=require('./history-legislative.js');
const fs=require('node:fs');
const fetcher=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(url.split('?')[0],'utf8'))});
Promise.all([1995,1998,2001,2004].map(y=>api.load(y,fetcher))).then(years=>{
  console.log(JSON.stringify(Object.fromEntries(years.map(y=>[y.year,{contests:y.contests,candidacies:y.candidacies}]))));
}).catch(error=>{console.error(error);process.exitCode=1});
"""]))
def csvrows(folder, name):
    return [(i, [c.strip() for c in row]) for i,row in enumerate(csv.reader(io.StringIO(
        zipdata.read(folder+'/'+name+'.csv').decode('utf-8-sig'))),1)]
def simple(strings):
    return json.loads(subprocess.check_output(['node','-e',
        "const f=require('./assets/opencc.js').Converter({from:'t',to:'cn'});"
        "console.log(JSON.stringify(Object.fromEntries(JSON.parse(require('node:fs').readFileSync(0,'utf8')).map(x=>[x,f(x)]))));"],
        input=json.dumps(sorted(strings),ensure_ascii=False),text=True))
stats = []
gaps = []
for year,archive in YEARS.items():
    data = runtime[str(year)]
    for electorate,sub in [('regional','區域'),('plains','平原'),('mountain','山原')]:
        folder = f'votedata/votedata/voteData/{archive}/{sub}'
        candidates = csvrows(folder,'elcand')
        base = {tuple(r[:3]):r[5] for _,r in csvrows(folder,'elbase') if r[3:5]==['000','0000']}
        party = {r[0]:r[1] for _,r in csvrows(folder,'elpaty')}
        contests = {x['contest_id']:x for x in data['contests'] if x['electorate']==electorate}
        target = {(x['contest_id'],int(x['ballot_number'])):x for x in data['candidacies'] if x['contest_id'] in contests}
        smap = simple(set(base.values())|set(party.values())|{r[6] for _,r in candidates})
        def norm(s): return re.sub(r'[\s．‧・·]', '', smap.get(s,s)).replace('臺','台').replace('ㄧ','一')
        def part(s):
            value=norm(s).replace('及未经政党推荐','')
            return '无党籍' if value=='无' else value
        cnnum={'一':1,'二':2,'三':3,'四':4}
        geo = collections.defaultdict(list)
        for cid,c in contests.items(): geo[c['county_name']].append(cid)
        counts=collections.Counter()
        seen=set()
        for line,r in candidates:
            p,c,d,t,v,n,name,party_code,sex,*_=r
            assert [t,v]==['000','0000']
            choices=geo[norm(base[p,c,'00'])] if electorate=='regional' else list(contests)
            if len(choices)>1:
                assert electorate=='regional'
                choices=[cid for cid in choices if (q:=re.search(r'第([0-9一二三四]+)选',contests[cid]['district_name'])) and
                    cnnum.get(q[1],int(q[1]) if q[1].isdigit() else -1)==int(d)]
            (cid,)=choices
            candidate=target[cid,int(n)]
            ident=candidate['candidacy_id']
            assert ident not in seen
            seen.add(ident)
            g,i=candidate['gender'],candidate['incumbent_at_election']
            left=[norm(name),part(party[party_code]),bool(r[14]),{'1':'男','2':'女','0':None}[sex],{'Y':True,'N':False,'0':None}[r[13]]]
            right=[norm(candidate['candidate_name']),part(candidate['party_name']),candidate['elected_official'],g,i]
            for key,a,b in zip(('name','party','elected','gender','incumbent'),left,right):
                if a==b: counts[key+'_agree']+=1
                else:
                    counts[key+'_different']+=1
                    gaps.append([year,electorate,ident,folder+'/elcand.csv',line,key,a,b])
        assert len(seen)==len(target)==len(candidates), (year,electorate,len(seen),len(target),len(candidates))
        stats.append({'year':year,'electorate':electorate,'candidates':len(seen),**dict(sorted(counts.items()))})
def output(name,content):
    path=HERE/name
    if '--write' in sys.argv: path.write_text(content,encoding='utf-8')
    else: assert path.read_text(encoding='utf-8')==content,name
output('reconciliation.json',json.dumps(stats,ensure_ascii=False,indent=2)+'\n')
s=io.StringIO()
w=csv.writer(s,lineterminator='\n')
w.writerow(['year','electorate','candidacy_id','archive_member','csv_line','field','cec','effective_main'])
w.writerows(gaps)
output('differences-do-not-import.csv',s.getvalue())
print(len(stats),'groups;',sum(x['candidates'] for x in stats),'matched candidates;',len(gaps),'different fields')
with (HERE/'incumbency-review.csv').open(encoding='utf-8',newline='') as f:
    review={r['candidacy_id']:r for r in csv.DictReader(f)}
assert set(review)=={r[2] for r in gaps if r[5]=='incumbent'}
for _,_,cid,_,_,field,cec,main in gaps:
    if field!='incumbent': continue
    row=review[cid]
    assert row['prior_main']==str(main).lower() and row['cec_mark']=={True:'Y',False:'N',None:'0'}[cec]
    if row['disposition']=='supported_change':
        assert cec is True and main is False and row['proposed_incumbent_at_election']=='true'
        assert row['independent_source'].startswith('https://www.ly.gov.tw/')
    else:
        assert not row['proposed_incumbent_at_election']
assert collections.Counter(r['disposition'] for r in review.values())=={
    'supported_change':8,'unresolved_conflict':5,'archive_unknown':2}
