import csv,json,re,hashlib,subprocess,sys
from pathlib import Path
from decimal import Decimal,ROUND_HALF_UP
p=Path(subprocess.check_output(['git','rev-parse','--show-toplevel'],text=True).strip())
src=Path(sys.argv[1]);out=Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).resolve().parent
out.mkdir(parents=True,exist_ok=True)
assert hashlib.sha256(src.read_bytes()).hexdigest()=='11e39ec392ddca20a9ebbdb1d8352fcc3173a08b815969949441bd7bbe788369'
t=subprocess.check_output(['pdftotext','-layout',str(src),'-'],text=True)
base89='sources/history-expansion/legislative-1989-secondary-staging.json';base94='assets/history-provincial-council-1994.json'
d=json.loads((p/base94).read_text())
keys='中壢 楊梅 龍潭 平鎮 新屋 觀音 桃園 大溪 蘆竹 大園 龜山 八德'.split()
keys94=[x.replace('鎮','镇') for x in keys]
c=[a for a in d['candidacies'] if a['contest_id'].endswith('|003')]
rows={(a['candidacy_id'],a['town']):a['votes'] for a in d['rows'] if a['contest_id'].endswith('|003') and a['level']=='town'}
profiles={a['town']:a for a in d['townProfiles'] if a['contest_id'].endswith('|003')}
def read(title,n):
 i=t.rindex(title)
 return [z.split() for z in t[i:].split('\f')[0].splitlines() if len(z.split())==n and re.fullmatch(r'[\d.]+',z.split()[-1])]
def pct(v,den):
 return (Decimal(v)*100/den).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
def write(name,z):
 with (out/name).open('w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(z[0]),lineterminator='\n');w.writeheader();w.writerows(z)
def verify_totals(v):
 for a in v: assert sum(map(int,a[1:-1]))==int(a[-1])
r=read('1994 年第十屆桃園縣省議員各鄉鎮得票比例',13); v=read('1994 年第十屆桃園縣省議員客家地區得票數',8)
assert len(r)==len(v)==len(c)==14
verify_totals(v)
r94=[]
for a,b,y in zip(r,v,c):
 assert a[0]==b[0]==y['candidate_name_official']
 for i,k0 in enumerate(keys94):
  k=next(k for k in profiles if k[:2]==k0)
  vv=rows[y['candidacy_id'],k]; pv=profiles[k]['valid_votes']
  s=pct(vv,pv)
  if i<6: assert vv==int(b[i+1])
  r94.append(dict(candidate_id=y['candidacy_id'],name_as_printed=a[0],town_as_printed=keys[i],town_key_main=k,printed_votes=b[i+1] if i<6 else '',main_votes=vv,main_valid=pv,printed_share_pct=a[i+1],share_pct_recomputed=str(s),share_status='match' if s==Decimal(a[i+1]) else 'printed_share_conflict',vote_pdf_page=153 if i<6 else '',share_pdf_page=145))
miss=[a for a in r94 if a['share_status']!='match']
assert len(miss)==1 and miss[0]['name_as_printed']=='郭義輝' and miss[0]['town_as_printed']=='新屋' and miss[0]['printed_share_pct']=='0.2'
assert all(sum(rows[y['candidacy_id'],k] for y in c)==profiles[k]['valid_votes'] for k in profiles)
r=read('1989 年第一屆第六次增額立法委員各鄉鎮得票比例',13); v=read('1989 年第一屆第六次增額立法委員客家地區得票數',8)
c89=next(a for a in json.loads((p/base89).read_text())['contests'] if a.get('county')=='桃園縣')
assert len(r)==len(v)==len(c89['candidates'])==8
verify_totals(v)
alltot=[sum(int(x[i+1]) for x in v) for i in range(6)]
inden=[sum(int(x[i+1]) for x in v[:-1]) for i in range(6)]
r89=[]
for a,b,y in zip(r,v,c89['candidates']):
 assert a[0]==b[0]==y['name'] and int(b[-1])<=y['votes']
 for i,k in enumerate(keys):
  q=int(b[i+1]) if i<6 else None
  r89.append(dict(ballot_number_existing=y['number'],name_as_printed=a[0],town_as_printed=k,printed_votes=q,printed_share_pct=a[i+1],recomputed_share_all_candidate_sum=str(pct(q,alltot[i])) if q is not None else '',recomputed_share_excluding_huang_denominator=str(pct(q,inden[i])) if q is not None else '',vote_pdf_page=155 if q is not None else '',share_pdf_page=147,status='secondary_transcription_exact_votes' if q is not None else 'percentage_only_not_for_import'))
assert len(r89)==96 and sum(a['printed_votes'] is not None for a in r89)==48
assert sum(alltot)<=c89['statistics']['valid_votes']
cmp=lambda field:sum(Decimal(a[field])==Decimal(a['printed_share_pct']) for a in r89 if a['printed_votes'] is not None)
a,b=cmp('recomputed_share_all_candidate_sum'),cmp('recomputed_share_excluding_huang_denominator')
assert (a,b)==(0,48) and sum(alltot)==274766
write('1989-town-source-cells.csv',r89);write('1994-town-crosscheck.csv',r94)
meta={'schemaVersion':1,'status':'research-only','baselineMain':subprocess.check_output(['git','rev-parse','HEAD'],cwd=p,text=True).strip(),'baselineFiles':[base89,base94],'auditRevision':json.loads((p/'reports/backfill-task-library.json').read_text())['revision'],'source':{'url':'https://www.hakka.gov.tw/File/Attach/42328/File_79012.pdf','title':'中壢事件對桃園客家族群政治發展之研究','author':'陳婕如','sourceKind':'researcher transcription citing original county election reports, not a reproduction of certified result','sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'locators':{'legislative1989':{'pdfPages':[124,125,147,155],'printedPages':[106,107,129,137]},'provincial1994':{'pdfPages':[121,122,145,153],'printedPages':[103,104,127,135]}}},'legislative1989':{'eventDate':'1989-12-02','district':c89['district'],'county':c89['county'],'townReturnsTaskId':'74f986f37ef981533bb09048','newExactVoteCells':48,'townsWithExactVotes':keys[:6],'candidateVoteSumsPerTownNotCertifiedValidVotes':dict(zip(keys,alltot)),'recomputedShareMatchesUsingAll8Candidates':a,'recomputedShareMatchesUsing7CandidateDenominator':b,'comparedPercentageCellsWithExactVotes':48,'limits':['县选务总报告为原始线索，未取得。保留48个原印票数为二手待原册验证，不用未闭合比例替代数据。','乡镇简称不充当法定名。无复兴乡原印行，乡镇四项统计与县总候选票不可倒算。','县级5位当选姓名吻合，论文党籍不冒充正式推荐。']},'provincial1994':{'eventDate':'1994-12-03','contestId':c[0]['contest_id'],'sourceVerificationTaskId':'45e168020a562ae1b940335f','exactVoteMatches':84,'printedShareMatches':167,'printedShareConflict':miss[0],'townsCompared':12,'limitations':'复兴乡未见原印，不作交叉核验。原表并非登记公报或法定名额公告。'}}
(out/'verification.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
print('48 new secondary vote cells; 84 existing votes and 167 printed shares match; 1 printed share conflict.')
