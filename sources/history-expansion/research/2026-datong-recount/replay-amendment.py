"""Verify sources and generate a read-only two-version research preview."""
import argparse, hashlib, json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
def read(path):
    return json.loads(path.read_text())
def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('snapshot',type=Path)
    p.add_argument('--out',type=Path)
    a = p.parse_args()
    e = read(ROOT/'amendment-evidence.json')
    raw = {}
    for s in e['sources']:
        file = ROOT/s['path']
        assert hashlib.sha256(file.read_bytes()).hexdigest()==s['sha256']
        raw[s['id']] = file
    entries = re.sub(r'\s+|,', '', subprocess.check_output(
        ['pdftotext','-f','1','-l','1','-layout',str(raw['county-amendment']),'-'],text=True))
    for token in ['115年12月14日','宜選一字第1153150248號','宜選一字第1153150231號',
                  '第471次委員會議決議','當選人賴正蘭得票數為1936票',
                  '1159008845號','當選人賴正蘭得票數為1934票']:
        assert token in entries,token
    court=raw['court-recount'].read_text()
    for token in ['第420至429投開票所','胡文聰之有效票數為1932票',
                  '賴正蘭之有效票數為1934票','無效票數為70票',
                  '用餘空白票數為860票','已領未投票數為0票']:
        assert token in court, token
    cec=raw['cec-initial'].read_text()
    init_tags=re.sub(r'<[^>]+>', ' ', cec)
    for token in ['大同鄉','胡文聰','1,934','賴正蘭','1,936']:
        assert token in init_tags,token
    d=read(a.snapshot)
    contest, = [x for x in d['contests'] if x['contest_id']==e['contestId']]
    fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
    old=e['reconciliation']['initial']
    new=e['reconciliation']['recount']
    assert [contest[k] for k in fields]==old['statistics'], 'official snapshot no longer has expected prior values'
    for series in [old,new]:
        n,t,v,i=series['statistics']
        assert sum(series['votes'])==v and v+i==t and t<=n
        assert series['votes'][1]-series['votes'][0]==2
    candidate_rows=[]
    for i,(name,old_votes,new_votes) in enumerate(zip(['胡文聰','賴正蘭'],old['votes'],new['votes'],strict=True),1):
        stable=f'{e["contestId"]}:{i:03d}'
        c, = [x for x in d['candidacies'] if x['candidacy_id']==stable]
        r, = [x for x in d['rows'] if x.get('candidateId')==stable]
        assert (c['contest_id'],c['ballot_number'],c['candidate_name_official'].split()[0],c['votes'],c['elected_official'])==(e['contestId'],str(i),name,old_votes,i==2)
        assert (r['level'],r['town'],r['votes'],r['elected'])==('town','大同乡',old_votes,i==2)
        candidate_rows.append(dict(candidateId=stable,name=name,ballotNumber=i,initialVotes=old_votes,
                                   courtRecountVotes=new_votes,electedUnchanged=(i==2),
                                   countyAmendedVotes=(new_votes if i==2 else None),
                                   courtRecountVoteShare=round(100*new_votes/new['statistics'][2],6)))
    o=dict(schemaVersion=1,kind='detached-two-version-preview',contestId=e['contestId'],
           proposal='Display or ingest only an atomic, versioned court recount; no in-place replacement from this file',
           countyAmendment=e['countyAmendment'],candidateRows=candidate_rows,
           turnoutInitial=dict(zip(fields,old['statistics'],strict=True)),
           turnoutCourtRecount=dict(zip(fields,new['statistics'],strict=True)),
           stationRecountRows=None)
    text=json.dumps(o,ensure_ascii=False,indent=2)+'\n'
    if a.out:
        if a.out.exists():
            raise FileExistsError(a.out)
        a.out.write_text(text)
    else:
        assert (ROOT/'two-version-preview.json').read_text()==text
        print('Sources, exact target identity, original mirrors, and both version totals verified.')
if __name__=='__main__':
    main()
