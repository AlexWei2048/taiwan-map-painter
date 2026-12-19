import copy,json,hashlib,sys
from pathlib import Path
before = json.loads(Path('original.json').read_bytes())
review = json.loads(Path('review.json').read_bytes())
after = copy.deepcopy(before)
records = {r['id']: r for r in after['contests']}
dates={'by:council:2007-04-15:彰化县:9':('2007-02-15',17,655),'by:legislative:1990-08-18:嘉义市:all':('1990-07-02',5,632)}
sources = {e['id']:e for e in review['evidence']}
for claim in review['claims']:
    cid=claim['contestId']
    date,page,pr = dates[cid]
    row=records[cid]
    assert row['status']=='catalog-only' and row['date']==claim['pollDate']
    assert date==claim['announcementDate'] and page==claim['pdfPage'] and row['turnout'] is None
    assert 'electionNotice' not in row.get('catalogVerification',{})
    row.setdefault('catalogVerification',{})['electionNotice']={
       'date':date,'status':'recorded-in-official-chronology','issuingAuthority':'臺灣省選舉委員會' if pr==655 else None,
       'noticeDocumentLocated':False,'actualWinnerNoticeDate':None,
       'evidenceReport':'reports/research-handoffs/20261219-632-655-by-election-chronology-review.json',
       'sources':[{'url':sources[k]['url']+'#page='+str(page),'sha256':sources[k]['sha256'],'pdfPage':page} for k in claim['sourceIds']]}
    row['source_notes'] += f' 中选会选举大事纪记载：{date}发布选举公告；这不是当选公告，公告原张尚待查。'
for old,new in zip(before['contests'],after['contests']):
    if old['id'] in dates:
        chk=copy.deepcopy(new)
        chk['source_notes']=old['source_notes']
        del chk['catalogVerification']['electionNotice']
        if 'catalogVerification' not in old: del chk['catalogVerification']
        assert chk==old
    else: assert old==new
assert sum(x!=y for x,y in zip(before['contests'],after['contests']))==2 and len(before['contests'])==len(after['contests'])
assert all(v==after[k] for k,v in before.items() if k!='contests')
Path('proposed.json').write_text(json.dumps(after,ensure_ascii=False,indent=2)+'\n')
print(f"records={len(records)} changed=2 metadata_only=true")
