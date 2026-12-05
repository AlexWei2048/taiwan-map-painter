import csv,json,hashlib,sys,subprocess
from pathlib import Path
from collections import Counter
p=Path(subprocess.check_output(['git','rev-parse','--show-toplevel'],text=True).strip())
here=Path(__file__).resolve().parent
in_imgs=Path(sys.argv[1])
out=Path(sys.argv[2]) if len(sys.argv)>2 else here
out.mkdir(parents=True,exist_ok=True)
paths=['assets/history-provincial-council-1994.json','assets/history-provincial-council-1994-adjudications.json','reports/backfill-task-library.json','reports/data-completeness.matrix.json']
d,adj,tasks,matrix=[json.loads((p/a).read_text()) for a in paths]
assert tasks['revision']==matrix['revision']
byid={x['candidacy_id']:x for x in d['candidacies']}
for x in adj['decisions']:
 if x['id'] in byid: byid[x['id']][x['field']]=x['newValue']
w={x['candidate_name_official']:x for x in byid.values() if x['elected_official']}
assert len(w)==79
contests={x['contest_id']:x for x in d['contests']}
assert len(contests)==24
cell=[]; seats=[]
seen=set()
with (here/'transcription.tsv').open() as f:
 for row in csv.DictReader(f,delimiter='\t'):
  for i,name in enumerate(row['identity_reading_matched_in_context'].split(),1):
   assert name not in seen and name in w
   seen.add(name);x=w[name]
   cell.append(dict(page=int(row['page']),portrait_row=int(row['row']),portrait_index_skipping_headers=i,contest_id=x['contest_id'],candidacy_id=x['candidacy_id'],matched_name=name,reported_elected=True))
assert seen==set(w)
counts=Counter(x['contest_id'] for x in cell)
cd={a['district_name']:a for a in contests.values()}
with (here/'printed-seats.tsv').open() as f:
 for row in csv.DictReader(f,delimiter='\t'):
  c=cd[row['main_district']]
  n=int(row['printed_seats'])
  assert c['seats']==n==counts[c['contest_id']]
  seats.append(dict(page=int(row['page']),portrait_row=int(row['row']),district_reported=row['label'],contest_id=c['contest_id'],reported_seats=n,main_seats=c['seats']))
assert len(seats)==24 and sum(x['reported_seats'] for x in seats)==79
assert sum(x['reported_seats'] for x in seats if '原住民' in x['district_reported'])==4
for name,rows in [('winner-matches.csv',cell),('district-seat-check.csv',seats)]:
 with (out/name).open('w',newline='') as f:
  o=csv.DictWriter(f,lineterminator='\n',fieldnames=list(rows[0]))
  o.writeheader();o.writerows(rows)
urls={i:f'https://ens.phlib.nat.gov.tw/rb/ReadImg.asp?imgName=rb19941226_{i}.jpg&imgFolder=rb19941226_149' for i in [10,12,13]}
sha={i:hashlib.sha256((in_imgs/f'{i}.jpg').read_bytes()).hexdigest() for i in urls}
assert list(sha.values())==['1e7e4ec615c22b85d8c7e047d40ec86c50d93e9893675cfdcee913e55f034222','a6f41761eca751d30284b2eb7694c336229306e8f191b26a791a1898889667bf','bac7653fd7a3c07931ae8eb6de420d5335c47bbc9484244637776f817c2f04f4']
ph=cd['澎湖县']
assert (ph['ballots_cast'],ph['valid_votes'])==(40311,38760)
meta={'schemaVersion':1,'status':'research-only','electionDate':'1994-12-03','baselineMain':subprocess.check_output(['git','rev-parse','HEAD'],cwd=p,text=True).strip(),'auditRevision':tasks['revision'],'baselineFiles':paths,'sources':[{'printedPage':i,'url':u,'sha256':sha[i]} for i,u in urls.items()],'archive':'澎湖縣文化局典藏《路與橋》149期，1994-12-26','role':'contemporaneous reported announcement and winner directory, not a certified election-office original','summary':{'reportedAnnouncementDate':'1994-12-10','reportedAnnouncementStatus':'contemporaneous reportage; original announcement and document number not yet obtained','winnerMatches':len(w),'constituencies':len(seats),'regionalElected':75,'minorityDirectElected':4,'rosterTaskIds':[r['taskId'] for r in tasks['records'] if r['year']==1994 and r['office']=='provincial-council' and r['field']=='independent_roster']},'penghuReporting':{'page':10,'contestId':ph['contest_id'],'printedBallotsCast':40311,'printedValidVotes':38760,'printedTurnoutPercent':'62.82','registeredVotersAlternative':None,'note':'版面印列的选举人数与现档不同且十位字模不够明晰；本轮不转成替换值。其余县级同刊乡镇表已在前批保存，不据此裁定 64,170/64,218/64,200 或细分冲突。'},'limits':['姓名列为核对后匹配键，少量形近字不作正式字形裁定；版面未列号次。','只核报载初始当选名单及应选，不把政治简介党籍或相片转写为正式推荐、性别或投票日现任。','妇保、落选人、票数和地理边界不是两页图录的覆盖内容。']}
(out/'evidence.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False)+'\n')
print('Matched all 79 illustrated winners (75+4) and all 24 reported seat counts.')
