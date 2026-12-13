"""Usage: python verify-kaohsiung.py all.zip winner-notice.pdf court.html history-2026.json
Requires xlrd. Page 3 of scanned notice is visually transcribed; verify the
original fingerprint, then compare all 3 named winners with workbook and repo.
"""
import hashlib,html,json,pathlib,re,sys,zipfile
from collections import Counter
import xlrd
z,p,c,b=map(pathlib.Path,sys.argv[1:])
def sha(v):return hashlib.sha256(v).hexdigest()
zh,ph,ch=[sha(f.read_bytes()) for f in (z,p,c)]
assert zh=='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
assert ph=='101ed1f616d042219739dc82d76709d3f0b3b80f4608847e46490b092585e995'
w=zipfile.ZipFile(z)
member,=[n for n in w.namelist() if '縣表3-3-64000' in n]
raw=w.read(member);book=xlrd.open_workbook(file_contents=raw)
baseline=json.loads(b.read_text())
notice={'茂林區':('64000360','駱韋志',1272),'桃源區':('64000370','陳德福',737),'那瑪夏區':('64000380','孔賢傑',1778)}
assert set(notice)==set(book.sheet_names())
detail=[]
key_names=('valid_votes','invalid_votes','ballots_cast','ballots_received_not_cast','ballots_issued','unused_ballots','registered_voters')
for district,(code,winner,winner_votes) in notice.items():
 sheet=book.sheet_by_name(district)
 start,=[j for j,v in enumerate(sheet.row_values(1)) if '有效票數' in v]
 column=sheet.row_values(2)[3:start]
 h=[v.split('\n') for v in column]; count=len(h)
 def parse(row):
  return [int(v.replace(',','')) for v in sheet.row_values(row)[3:-1]]
 totals=parse(5);a=Counter();stations=[];villages=set()
 for i in range(6,sheet.nrows):
  row=sheet.row_values(i)
  if not any(row):continue
  assert row[1] and str(row[2]).isdigit()
  vs=parse(i); assert sum(vs[:count])==vs[count]
  assert vs[count]+vs[count+1]==vs[count+2]
  assert vs[count+2]+vs[count+3]==vs[count+4]
  assert vs[count+4]+vs[count+5]==vs[count+6]
  a.update(dict(enumerate(vs)));stations.append(int(row[2]));villages.add(row[1])
 assert len(stations)==len(set(stations)) and list(a.values())==totals
 cid='township:64000:'+code
 old,=[r for r in baseline['contests'] if r['contest_id']==cid]
 rr={r['number']:r for r in baseline['rows'] if r['candidateId'].startswith(cid+':') and r['level']=='town'}
 stats=dict(zip(key_names,totals[count:],strict=True))
 assert all(old[k]==stats[k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes'])
 assert [rr[no]['votes'] for no,_,_ in h]==totals[:count]
 win,=[rr[no]['candidateId'] for i,(no,name,party) in enumerate(h) if name==winner and party=='無' and totals[i]==winner_votes and rr[no]['elected']]
 r=dict(contestId=cid,districtOriginal=district,sheet=district,excelTownTotalRow=6,precinctRows=len(stations),precinctNumbers=stations,originalVillageLabels=len(villages),openingStatistics=stats,
  candidateVotesByBallotNumber={row[0]:v for row,v in zip(h,totals[:count],strict=True)},
  formalWinner=dict(candidateId=win,nameOriginal=winner,registeredPartyRecommendationOriginal='無',votes=winner_votes,pdfPage=3),intendedUse='source_verification_not_new_votes')
 if district=='桃源區':
  old_source=old['registered_voters_source']
  assert old_source['kind']=='unique_residual' and old_source['pendingDirectTable'] is True
  r['proposedRegisteredVoterSource']=dict(oldKind='unique_residual',oldValue=3377,verifiedValue=stats['registered_voters'],newKind='direct_cec_workbook',excelCell='N6')
  # Verify the HTML's public results directly; not an inferred political outcome.
  txt=html.unescape(re.sub('<[^>]*>',' ',c.read_text()))
  results={k:int(v) for k,v in re.findall(r'([1-4])號候選人[^：]{1,45}：([0-9]+)票',txt)}
  assert results==r['candidateVotesByBallotNumber'] and re.search(r'無效票：35票',txt) and re.search(r'用餘空白票：651票',txt)
  assert stats['invalid_votes']==35 and stats['unused_ballots']==651
  assert '核與原開票結果相同' in txt
  r['courtRecount']=dict(case='115年度選聲字第1號',court='臺灣橋頭地方法院',recountDate='2026-12-07',scope='district_1_through_8_precincts_no_precinct_recount_publication',candidateVotesByBallotNumber=results,invalid_votes=35,unused_ballots=651,changedFields=0)
 detail.append(r)
assert sum(r['precinctRows'] for r in detail)==15
result=dict(taskId='village:2026:township:64000:{64000360,64000370,64000380}',electionDate='2026-11-28',office='township',policyCategory='mountain_indigenous_district_executive',countyCode='64000',
  sources=dict(cec=dict(zip='https://vote.cec.gov.tw/home/assets/all.zip',zipSha256=zh,workbook=member,workbookSha256=sha(raw)),
  winnerNotice=dict(url='https://web.cec.gov.tw/api/file/9bfabcc5-1446-4426-8e46-9e058454504c.pdf',sha256=ph,noticeNumber='高市選一字第1153150340號',publicationDate='2026-12-04',coverPage=1,winnersPage=3),
  court=dict(url='https://www.judicial.gov.tw/tw/cp-1888-1662820-66d0a-1.html',retrievedHtmlSha256=ch,resultSection='三、四'),NCCU='unchecked_for_these_fields',TaiwanVotes='previous_research_cross_checked_village_votes_not_winner_notice'),
  research=detail)
print(json.dumps(result,ensure_ascii=False,indent=2))
