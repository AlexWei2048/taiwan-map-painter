"""Verify official bulletin transcription with NCCU's live-source snapshots."""
import hashlib
import html
import json
import re
import sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
META=json.loads((HERE/'source-evidence.json').read_text())
BASE=json.loads((ROOT/'sources/history-expansion/national-assembly-1996-minority-raw-reconciled.json').read_text())
NCCU_SUMMARY=json.loads((ROOT/'sources/history-expansion/national-assembly-1996-nccu-elected-profile-review.json').read_text())
TARGET={'plains':'J','mountain':'K'}
# Explicitly read from the lower band of election bulletin, p.1; no other personal fields transcribed.
BULLETIN={
 'plains':[
  ('廖國棟','男','中國國民黨'),('胡大衛','男','民主進步黨'),('林忠信','男','中國國民黨'),
  ('張政治','男','中國國民黨'),('李金利','男','新黨'),('謝中光','男',None),('楊仁煌','男','中國國民黨')],
 'mountain':[
  ('林益陸','男','中國國民黨'),('吳文明','男','中國台灣原住民黨'),('華阿水','男','新黨'),
  ('李繼生','男','中國國民黨'),('馮寶成','男','中國國民黨')]
}
def table(b):
    s=b.decode('utf-8')
    for row in re.findall(r'<tr\b[^>]*>(.*?)(?=<tr\b|</table>)',s,re.I|re.S):
        cols=[' '.join(html.unescape(re.sub(r'<[^>]+>',' ',x)).split())
              for x in re.split(r'<td\b[^>]*>',row,flags=re.I)[1:]]
        if cols:
            yield cols
def run(folder):
    raw={}
    for ref in META['downloads']:
        data=(folder/ref['filename']).read_bytes()
        assert hashlib.sha256(data).hexdigest()==ref['sha256'],ref['filename']
        raw[ref['filename']]=data
    assert raw['hsinchu-bulletin.pdf'].startswith(b'%PDF-')
    result=[]
    for b in BASE['ballots']:
        key=b['ballot']; x=TARGET[key]
        nccu=list(table(raw['vote3'+x+'.html']))[1:]
        assert len(nccu)==len(BULLETIN[key])==len(b['candidates'])
        rows=[]
        for seq,(record,c,source) in enumerate(zip(nccu,b['candidates'],BULLETIN[key],strict=True),1):
            area,name,num,gender,_,party,votes,share,elected,inc=record
            assert area=='台閩地區' and seq==int(num)==c['number']
            assert (name,gender)==(source[0],'M')
            assert name==c['name'] and int(votes)==c['votes'] and (elected=='Y')==c['elected'] and (inc=='Y')==c['incumbent']
            assert (party==source[2]==c['party']) or (source[2] is None and party=='無黨籍及未經政黨推薦' and c['party']=='無')
            rows.append(dict(ballot=key,number=seq,name=name,registered_gender=source[1],previous_gender=c['gender'],
                written_recommendation=source[2],nccu_recommendation=party,votes=int(votes),vote_share_as_printed=share,
                elected_nccu=elected=='Y',incumbent_candidate_page=inc=='Y',
                action_gender='correct_to_male' if c['gender']!=source[1] else 'corroborates_existing',
                action_incumbent='unresolved_mountain_aggregate_disagrees' if key=='mountain' and (elected=='Y' and inc=='Y') else 'matches_existing_no_new_dated_tenure'))
            assert '很抱歉,無您選擇資料' in raw[x+str(seq)+'.html'].decode('utf-8')
        report=next(r for r in NCCU_SUMMARY['minority'] if r['ballot']==key)['nccu']
        assert sum(r['votes'] for r in rows)==b['stats']['valid_votes']
        assert sum(r['elected_nccu'] for r in rows)==report['seats']==b['stats']['seats']
        assert sum(r['elected_nccu'] and r['registered_gender']=='男' for r in rows)==report['male']
        assert '很抱歉,無您選擇資料' in raw['vote212'+x+'.html'].decode('utf-8')
        result.extend(rows)
    assert [(c['ballot'], c['number']) for c in result if c['action_gender']=='correct_to_male']==[('mountain',5)]
    return result
if __name__=='__main__':
    data=run(Path(sys.argv[1]))
    path=HERE/'candidate-comparison.json'
    if '--write' in sys.argv:
        path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    else:
        assert json.loads(path.read_text())==data
    print('12 candidate rows and 6 elected match on votes, one gender correction, 14 unavailable local endpoints preserved')
