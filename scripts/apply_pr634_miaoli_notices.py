"""Reviewed PR634 intake. Only two existing contests, four notice objects; no vote changes."""
import copy, hashlib, json, pathlib, subprocess, sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
REQ=ROOT/'reports/release-preparation-request.json'
BASE='472d60f9f0ee0511d0cc67e45836276f3a650d93'
DIR=ROOT/'sources/history-expansion/research/20261211-miaoli-signed-election-notices'
paths=['assets/history-by-elections.json','sources/history-by-election-gazette-returns.json']
blobs=['9acbeb15c4653fd69a2e128d63e102e36d98326f','1d80e4b5fb0d2166fd75b3e9613234dbd98be13c']
def read(p): return json.loads(p.read_text(encoding='utf-8'))
def old(p,sha):
    assert subprocess.check_output(['git','rev-parse',BASE+':'+p],cwd=ROOT,text=True).strip()==sha
    return json.loads(subprocess.check_output(['git','show',BASE+':'+p],cwd=ROOT))
def records(pair,cid):
    rows=[x for x in pair[0]['contests'] if x['id']==cid]
    assert len(rows)==1 and cid in pair[1]
    return rows[0],pair[1][cid]
def expected():
    prior=[old(p,s) for p,s in zip(paths,blobs)]
    # Reconstruct the only approved PR338 metadata from the pinned research proposal,
    # so a detached chat candidate commit need not be fetched by CI.
    proposal338=read(ROOT/'sources/history-expansion/research/2006-chiayi-shoufeng-precincts/chiayi-precinct-attach-proposal.json')
    for obj in records(prior,'by:legislative:2006-03-11:嘉义市:all'):
        assert 'precinctReturnEvidence' not in obj
        obj['precinctReturnEvidence']=copy.deepcopy(proposal338['proposal']['value'])
    after=copy.deepcopy(prior)
    proposal=read(DIR/'notice-intake-preview.json')
    ev=read(DIR/'evidence.json')
    assert len(proposal['rows'])==len(ev['contests'])==2
    controls={x['id']:x for x in ev['contests']}
    for row in proposal['rows']:
        cid=row['contestId']
        assert cid in ('by:township:2020-03-21:苗栗县:南庄鄉','by:township:2020-05-16:苗栗县:銅鑼鄉')
        c,s=records(after,cid)
        assert c['office']=='township' and c['nature']=='by-election' and c['seats']==s['seats']==1
        for k in ['candidates','turnout','winnerAnnouncement']:
            assert c[k]==s[k]
        assert c['turnout']==row['turnoutControl'] and c['winnerAnnouncement']['date']==row['winnerDateControl']
        assert sum(x['votes'] for x in c['candidates'])==c['turnout']['valid']
        assert c['turnout']['valid']+c['turnout']['invalid']==c['turnout']['ballots']
        for k in ['electionNotice','registrationNotice']:
            assert k not in c and k not in s
            value=row['proposedOnly'][k]; proof=controls[cid][k]
            assert value['documentNumber']==proof['number'] and value['date']==proof['issueDate'] and value['source']==proof['url']
            assert hashlib.sha256((DIR/proof['fixture']).read_bytes()).hexdigest()==proof['sha256']==value['sourceSha256']
            c[k]=copy.deepcopy(value); s[k]=copy.deepcopy(value)
    return prior,after
def main():
    import os
    prior,after=expected()
    actual=[read(ROOT/p) for p in paths]
    if '--write' in sys.argv:
        req=read(REQ)
        assert req['release']==os.environ.get('GITHUB_REF_NAME')=='release/20261215-by-election-notices-and-precincts' and req['applyPr634MiaoliNotices'] is True
        assert req['base']=='472d60f9f0ee0511d0cc67e45836276f3a650d93'
        assert actual==prior or actual==after, 'unexpected changes, mixed mirrors, or stale candidate'
        if actual==prior:
            for p,doc in zip(paths,after): (ROOT/p).write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    assert [read(ROOT/p) for p in paths]==after
    print('PR634: 4 logical notice objects, 2 mirrors; other fields and records unchanged; all 4 PDF SHA256 verified')
if __name__=='__main__': main()
