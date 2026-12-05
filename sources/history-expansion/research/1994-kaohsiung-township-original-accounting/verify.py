import csv,json,hashlib,sys,subprocess
from pathlib import Path
from decimal import Decimal,ROUND_HALF_UP
p=Path(subprocess.check_output(['git','rev-parse','--show-toplevel'],text=True).strip())
here=Path(__file__).resolve().parent
pdf=Path(sys.argv[1])
out=Path(sys.argv[2]) if len(sys.argv)>2 else here
out.mkdir(parents=True,exist_ok=True)
sha=hashlib.sha256(pdf.read_bytes()).hexdigest()
assert sha=='dcee37247dc407b648d378a523c15e493f11525d2d6dc70138fb814faf385bb0'
raw,run,old,reg,tasks=[json.loads((p/f).read_text()) for f in ('sources/history-1994-township.json','assets/history-local-1994.json','reports/1994-kaohsiung-township-accounting-text-review-20261202.json','sources/history-1994-township-reviewed-registers-20261202.json','reports/backfill-task-library.json')]
orig=next(a for a in raw['counties'] if a['county']=='高雄縣')
regrow={ (r[0],r[1]):r for x in reg['counties'] if x['county']=='高雄縣' for page in x['pages'] for r in page['rows']}
rawtown={r['town']:r for r in orig['districts']}
runtime={a['district_name_official']:a for a in run['contests'] if a['contest_id'].startswith('1994-township:高雄县:')}
rd={a['candidacy_id']:a for a in run['candidacies']}
ocr={(x['town'],i):a[0] for x in old['rows'] for i,(a,b) in enumerate(zip(x['source_candidates'],x['stored_candidates']),1) if a[0]!=b[0]}
req=['registered_voters','ballots_cast','valid_votes','invalid_votes']
extra=['issued_not_cast','issued_ballots','unused_ballots']
cells=[];profiles=[];raw_order=[];names=set()
def share(n,d):
 return (Decimal(n)*100/d).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
for line in (here/'scan-transcription.txt').read_text().splitlines():
 l,r=line.split('|'); page,town,win,*cand=l.split();page=int(page);win=int(win)
 assert town not in names
 names.add(town)
 vals=r.split(); v,inv,cast,unc,issued,unused,registered=map(int,vals[:-1]); pct=Decimal(vals[-1]); profile=[registered,cast,v,inv]
 q=rawtown[town]; ru=runtime[town]
 assert profile==q['profile']==[ru[k] for k in req]
 assert len(q['candidates'])==len(cand) and 1<=win<=len(cand)
 assert sum(int(x.rsplit(':',1)[1]) for x in cand)==v
 assert registered>=cast==v+inv and cast+unc==issued and issued+unused==registered
 assert pct==share(issued,registered)
 ev=dict(zip(extra,[unc,issued,unused]))
 if any(k in ru for k in extra):assert all(ru[k]==ev[k]==q[k] for k in extra)
 status='existing_verified' if all(k in ru for k in extra) else 'proposed_missing_only'
 profiles.append(dict(pdf_page=page,printed_page=page+2,town=town,contest_id=ru['contest_id'],**dict(zip(req,profile)),**ev,printed_turnout_pct=str(pct),calc_cast_turnout_pct=str(share(cast,registered)),additional_status=status))
 raw_order.append([v,inv,cast,unc,issued,unused,registered])
 for i,x in enumerate(cand,1):
  name,vs=x.rsplit(':',1); votes=int(vs); elected=i==win
  num,n,_,_,vv,e=q['candidates'][i-1]
  c=rd[ru['contest_id']+':'+str(i)]; regc=regrow[town,i]
  assert (i,votes,elected)==(num,vv,e)==(int(c['ballot_number']),c['votes'],c['elected_official'])
  assert (regc[3],bool(regc[4]))==(votes,elected)
  assert n==c['candidate_name_official']
  cells.append(dict(pdf_page=page,printed_page=page+2,town=town,candidacy_id=c['candidacy_id'],ballot_number=i,image_name_reading=name,main_name=n,register_transcription_name=regc[2],old_ocr_variant=ocr.get((town,i),''),votes=votes,marked_elected=elected,name_status='match' if name==n else 'retain_source_glyph_variant_no_rename'))
assert names==set(rawtown)==set(runtime)
assert len(cells)==66 and len(profiles)==sum(x['marked_elected'] for x in cells)==27
assert sum(x['additional_status']=='proposed_missing_only' for x in profiles)==26
assert sum(x['printed_turnout_pct']!=x['calc_cast_turnout_pct'] for x in profiles)==8
sums=list(map(sum,zip(*raw_order)))
county_print=[582302,13987,596289,32,596321,156889,753209]
assert sums[:5]==county_print[:5] and sums[6]==county_print[6] and county_print[5]-sums[5]==1
assert orig['profile_totals']==[county_print[i] for i in [6,2,0,1]]
def dumpcsv(name,records):
 with (out/name).open('w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(records[0]),lineterminator='\n');w.writeheader();w.writerows(records)
dumpcsv('town-accounting.csv',profiles)
dumpcsv('candidate-image-crosscheck.csv',cells)
img=[{'town':x['town'],'name':x['main_name'],'resultImageReading':x['image_name_reading'],'priorTextReading':x['old_ocr_variant'],'ballotNumber':x['ballot_number']} for x in cells if x['name_status']!='match']
aligned=sum(bool(x['old_ocr_variant']) and x['name_status']=='match' for x in cells)
meta={'electionDate':'1994-01-29','office':'township','county':'高雄縣','status':'official-images-checked-research-only','baselineMain':subprocess.check_output(['git','rev-parse','HEAD'],cwd=p,text=True).strip(),'auditRevision':tasks['revision'],'source':{'url':'https://web.cec.gov.tw/api/file/d8d09103-4f24-44d2-997e-a35939ccd3d7.pdf','sha256':sha,'title':'高雄縣第十二屆鄉鎮市長（鳳山市第七屆）選舉投開票結果統計表','pdfPages':[1,2],'printedPages':[3,4],'repro':'顺时针旋转270°等价于逆时针90°（正立方向：从 PDF 原坐标按 PIL rotate(270) 转）。'},'candidateRegister':{'url':'https://web.cec.gov.tw/api/file/76759c27-9c79-446a-9cd1-f8f50e658e06.pdf','record':'sources/history-1994-township-reviewed-registers-20261202.json','sha256':next(x['sourceSha256'] for x in reg['counties'] if x['county']=='高雄縣')},'checks':{'candidateVoteAndElectedRowsMatched':len(cells),'towns':len(profiles),'requiredProfileCellsMatched':4*len(profiles),'priorTextNameDisagreements':len(ocr),'disagreementsThatMatchMainOnImage':aligned,'retainedResultImageVariants':img,'newOptionalCells':26*3,'existingOptionalCells':3,'rateMatchingIssuedDenominator':len(profiles),'rateDifferingFromCastDenominator':8},'countyAccounting':{'fields':['valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued_ballots','unused_ballots','registered_voters'],'printed':county_print,'summedRows':sums,'printedTurnout':'79.17','resolvedStatus':'印刷用餘票 156,889 与27地和及登记减发出 156,888 差1。不建议改县级主库或把差额放入乡镇；县级32票已领未投与596,321发出为原印且加总一致。'},'limits':'正式四项和逐人结果已存，只增可选票券核算资料与影像核验；不因光学转录更改姓名，不核定推荐或现任，不把本册当成1990。'}
meta['source']['repro']='对下载的PDF第1、2页作版面旋转（Pillow Image.rotate(270, expand=True)）后对照印刷栏位。'
(out/'evidence.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
print(len(cells),len(profiles),'old OCR resolves',aligned,'image readings',img)
