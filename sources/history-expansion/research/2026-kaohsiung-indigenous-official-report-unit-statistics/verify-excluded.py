"""Verify exclusions with locked original rows; never converts them into intake."""
import collections, gzip, hashlib, json, pathlib, re, sys, zipfile, xlrd
P=pathlib.Path
def h(b):return hashlib.sha256(b).hexdigest()
def j(p):return json.loads(P(p).read_bytes())
def emit(p,x):P(p).write_bytes(gzip.compress((json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode(),mtime=0))
def main(output):
    pkg=j('reporting-units-v2.json');meta=j('metrics-and-sources.json');src=pkg['sources']['cec']
    fn='scope-and-reporting-differences.json.gz';raw=P(fn).read_bytes()
    assert h(raw)==pkg['sourceArtifactSha256'][fn]
    official=j('base/history-2026.json')
    data=json.loads(gzip.decompress(raw));assert not data['prevConflict']
    ar=P('all-home.zip'); assert h(ar.read_bytes())==src['zipSha256']
    with zipfile.ZipFile(ar) as zf: xls=zf.read(src['member'])
    assert h(xls)==src['memberSha256']
    w=xlrd.open_workbook(file_contents=xls)
    pr871=P('pr871.ndjson').read_bytes()
    glyphs={r['contestId']:r for line in pr871.splitlines() if (r:=json.loads(line)).get('pr')==829 and any(s['station']=='0635' for s in r.get('worksheetSources',[]))}
    assert len(glyphs)==2
    cc=collections.Counter();cb=collections.Counter(); allst=set(); groupkeys=set(); rows=[]
    for r in data['held']:
        dist=int(r['contestId'].split(':')[-1]);sheet=f'第{dist}選舉區';sh=w.sheet_by_name(sheet)
        ballot='plains' if dist==12 else 'mountain'
        assert dist in (12,13,14,15)
        actual={q['electorate'] for q in official['rows'] if q['level']=='district' and q['candidateId'].startswith(r['contestId']+':')}
        assert actual=={ballot}
        cv=meta['ballotSheets'][sheet]['candidates']; stats=collections.Counter();votes=collections.Counter();coordinates=[]
        first=next(i for i,k in enumerate(sh.row_values(1)) if '有效票數' in k)
        cols=dict(zip(['valid_votes','invalid_votes','ballots_cast','registered_voters'],[first,first+1,first+2,first+6]))
        def ints(row,col):return int(sh.cell_value(row-1,col).replace(',',''))
        def cell(col):return xlrd.colname(col)
        ccols={v['candidateId']:3+i for i,v in enumerate(cv.values())}
        for k in r['originalWorksheetSources']:
            assert k['worksheet']==sheet
            ln,*cont=k['excelRows']; station=k['station']; assert sh.cell_value(ln-1,2).zfill(4)==station
            assert [sh.cell_value(n-1,1) for n in (ln,*cont)]==k['originalLabelLines']
            assert all(not sh.cell_value(n-1,2) for n in cont)
            st={f:ints(ln,c) for f,c in cols.items()}; vv={f:ints(ln,c) for f,c in ccols.items()}
            assert st['registered_voters']>=st['ballots_cast']==st['valid_votes']+st['invalid_votes'] and sum(vv.values())==st['valid_votes']
            assert (dist,station) not in allst;allst.add((dist,station));stats.update(st);votes.update(vv)
            coordinates.append(dict(k,statistics=st,candidateVotes=vv,statisticsCells={f:cell(c)+str(ln) for f,c in cols.items()},candidateCells={f:cell(c)+str(ln) for f,c in ccols.items()}))
        key=(dist,r['town'],tuple(r['originalMembers']));assert key not in groupkeys;groupkeys.add(key)
        glyph=glyphs.get(r['contestId']) if r['town']=='左營區' and r['originalMembers'] in [['後里'],['廍後里']] else None
        if coordinates:
            assert dict(stats)==r['statistics'] and dict(votes)==r['candidateVotes'] and r['priorCandidateVotes'] is None
            if glyph:
                assert coordinates[0]['station']=='0635' and stats==glyph['statistics']
                assert {n:votes[v['candidateId']] for n,v in cv.items()}==glyph['taiwanVotesByBallot']==glyph['officialVotesByBallot']
                reason='glyph_original_reviewed_separately_871'
            else:
                assert all(v==0 for v in stats.values()) and all(v==0 for v in votes.values())
                reason='official_explicit_zero_no_exact_prior_reporting_key'
        else:
            assert glyph and r['statistics'] is None and r['candidateVotes'] is None
            assert {n:r['priorCandidateVotes'][v['candidateId']] for n,v in cv.items()}==glyph['officialVotesByBallot']
            reason='prior_glyph_alias_reviewed_separately_871'
        cc[reason]+=1;cb[(ballot,reason)]+=1
        rows.append(dict(r,electorate=ballot,exclusionReason=reason,physicalCells=coordinates,glyphCrossReference=glyph,legalVillageMappingNotEstablished=True))
    assert len(rows)==221 and dict(cc)=={'official_explicit_zero_no_exact_prior_reporting_key':217,'glyph_original_reviewed_separately_871':2,'prior_glyph_alias_reviewed_separately_871':2}
    emit(output,dict(schemaVersion=1,researchBase='366ca206e424e778fa3ecdacbd786b31b10e933c',scope='exclusion review only, no intake',sources=dict(cec=src,heldSHA256=h(raw),mainHistorySHA256=h(P('base/history-2026.json').read_bytes()),glyphReview=dict(pr=871,head='72b3a5db735842fda9ac050935609de9c435300e',path='reconciliation.ndjson',sha256=h(pr871))),totals=cc,byBallot={b:{c:n for (bb,c),n in cb.items() if bb==b} for b in ('plains','mountain')},officialStationBallotRows=len(allst),rows=rows))
    print(dict(cc),dict(cb),len(allst))
if __name__=='__main__':main(sys.argv[1])
