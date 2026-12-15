"""Generate a detached, two-contest notice-only proposal; never update production."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from datetime import date
HERE=Path(__file__).resolve().parent
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('snapshot',type=Path,help='Folder with runtime JSON, source JSON and by-election queue.')
p.add_argument('--out',type=Path)
a=p.parse_args()
def read(path):
    return json.loads(path.read_text())
def unique(items,key):
    result={r[key]:r for r in items}
    assert len(result)==len(items)
    return result
files=['history-by-elections.json','history-by-election-gazette-returns.json','by-election-backfill-queue.json']
runtime,raw,queue=[read(a.snapshot/name) for name in files]
contests=unique(runtime['contests'],'id')
tasks=unique(queue['records'],'taskId')
rows=[]
for x in read(HERE/'evidence.json')['contests']:
    cid=x['id']; c=contests[cid]; s=raw[cid]; q=tasks[x['taskId']]
    assert q['contestId']==cid and q['field']=='primary-source'
    assert (c['office'],c['nature'],c['district'],c['term'],c['seats'])==('township','by-election',x['town'],18,1)
    assert c['date']==cid.split(':')[2]
    assert all(c[k]==s[k] for k in ['winnerAnnouncement','turnout','candidates','seats'])
    stats=c['turnout']; assert sum(r['votes'] for r in c['candidates'])==stats['valid']
    assert stats['valid']+stats['invalid']==stats['ballots']<=stats['electorate']
    fields={f['field']:f['new'] for f in x['fields']}
    common=dict(evidenceReport='sources/history-expansion/research/20261211-miaoli-signed-election-notices/evidence.json',
                sourceEvidenceLevel='signed-county-election-commission-notice')
    # Both official mirrors must be absent, not null, partially present, or already adopted.
    assert all(k not in m for k in ['electionNotice','registrationNotice'] for m in [c,s])
    notices={}
    for k in ['electionNotice','registrationNotice']:
        old=x[k]; full=HERE/old['fixture']
        assert sha256(full.read_bytes()).hexdigest()==old['sha256']
        assert fields[k+'.number']==old['number'] and fields[k+'.issueDate']==old['issueDate']
        notices[k]=dict(date=old['issueDate'],documentNumber=old['number'],source=old['url'],sourceSha256=old['sha256'],**common)
    notices['electionNotice'].update(legalScopeText=fields['legalScopeText'],seats=c['seats'],pollDate=c['date'])
    interval=fields['registrationPeriod']; notices['registrationNotice']['registrationPeriod']=interval
    d=lambda s:date.fromisoformat(s)
    assert (d(interval['end'])-d(interval['start'])).days+1==interval['days']==3
    assert notices['electionNotice']['date']<notices['registrationNotice']['date']<interval['start']<=interval['end']<c['date']<c['winnerAnnouncement']['date']
    rows.append(dict(contestId=cid, taskId=x['taskId'],expected='both notice objects absent in both mirrors',
       proposedOnly=notices, leaveUntouched=['winnerAnnouncement','turnout','candidates','geometry','queues'],
       winnerDateControl=c['winnerAnnouncement']['date'], turnoutControl=stats))
result=dict(schemaVersion=1,mode='notice-metadata-only',rows=rows,
            targets=['assets/history-by-elections.json','sources/history-by-election-gazette-returns.json'],
            scope='Two existing records only; prefer explicit structural importer, never replace old snapshots.')
txt=json.dumps(result,ensure_ascii=False,indent=2)+'\n'
if a.out:
    with a.out.open('x') as out: out.write(txt)
else:
    assert (HERE/'notice-intake-preview.json').read_text()==txt
    print('Verified 4 original PDFs, 2 contests, 2 live tasks, and 8 untouched old turnout controls.')
