#!/usr/bin/env python3
"""Stage independently replayed original reporting supplements; immutable old files."""
import argparse,collections as C,gzip,hashlib,json,subprocess
from pathlib import Path
BASE='48e10aaff908aae708ac0407ecc4c5e669e784fc'
RUN=49598252047
ARTIFACT=16907232976
REPLAY_HEAD='fee21d4890ef3d4801c969617314fd98140f9233'
CASES=[
 (824,'10008','nantou','1ba18f9161c1d79fe415b3804a513593e1bc8fe4','supplemental.json.gz','c78ea4b64ef72d6ff7fe1e147dc59393aa8902706ba89dd755e5e634c3ed541e',74),
 (822,'10004','hsinchu-county','19587213c18d345f0facec892ecb34bec49c5a3d','outcome.json.gz','f61f70333e9be3d75547bc717cb26f2b2fcbc56571a33e7c7df01041d2a2cf01',18),
 (825,'10017','keelung','3fe0759223a18fc639f700c7ea6c5619941a24de','supplement.json','cd225b4f26245f1a12e92f977ab73e7144459e961ad9fa3e07caa7dd2572cd23',9)]
PREFIX='assets/village-precincts/2026-council-reporting-'
MAN=PREFIX+'supplement-20261216.json'
EVIDENCE='sources/villages/2026-council-reporting-supplement-20261216-replay.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def show(ref,p):return subprocess.check_output(['git','show',ref+':'+p])
def write(p,v):
    f=Path(p);assert not f.exists(),p
    f.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
    return sha(f.read_bytes())
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--replay',type=Path,required=True)
    a=p.parse_args()
    replay=json.loads(a.replay.read_bytes())
    assert replay['baselineMain']==BASE and replay['candidateGroups']==101 and replay['candidateFields']==404 and replay['originalRowsReplayed']==2552
    bypr={x['pr']:x for x in replay['results']};assert len(bypr)==3
    entries=[];counts=C.Counter()
    for pr,county,name,head,fn,expected,n in CASES:
        source='sources/history-expansion/research/2026-'+name+'-indigenous-official-report-unit-statistics/'+fn
        data=show(head,source)
        if fn.endswith('.gz'):data=gzip.decompress(data)
        assert sha(data)==expected
        units=json.loads(data)['units'];assert len(units)==n
        rr=bypr[pr]
        assert rr['head']==head and rr['candidateSHA256']==expected and rr['status']=='replayed_candidate_only'
        assert sorted(u['reportingKey'] for u in units)==rr['reportingKeys']
        for ballot in ('plains','mountain'):
            oldfile=PREFIX+county+'-'+ballot+'.json'
            oldbytes=show(BASE,oldfile);assert Path(oldfile).read_bytes()==oldbytes
            old=json.loads(oldbytes);new=[dict(u,researchPR=pr,researchHead=head) for u in units if u['ballot']==ballot]
            if not new:continue
            # Reuse the existing official download schema; old rows are byte-
            # independent immutable history and remain deep-equal in the combined export.
            combined=dict(old,units=old['units']+new)
            file=PREFIX+county+'-'+ballot+'-expanded.json'
            digest=write(file,combined)
            counts.update(dict(rows=len(new),statisticsFields=4*len(new),
                         stationRows=sum(len(u['stationEvidence']) for u in new),
                         controls=sum(len(u['candidateVotesControlOnly']) for u in new),
                         zero=sum(u['statisticsAfter']['registered_voters']==0 for u in new),
                         combined=sum(len(u['originalMembers'])>1 for u in new),
                         noPriorPartial=sum(u['priorPartialStatistics'] is None for u in new),
                         differentPriorPartial=sum(u['priorPartialStatistics'] is not None for u in new)))
            entries.append(dict(countyCode=county,ballot=ballot,baseFile=oldfile,baseSha256=sha(oldbytes),
                                file=file,sha256=digest,oldRows=len(old['units']),addedRows=len(new),
                                newRows=len(combined['units']),researchPR=pr,researchHead=head))
    assert counts['rows']==101 and counts['statisticsFields']==404 and counts['stationRows']==154
    evidence=dict(replay,run=RUN,artifact=ARTIFACT,replayHead=REPLAY_HEAD)
    ed=write(EVIDENCE,evidence)
    manifest=dict(schemaVersion=1,baselineMain=BASE,date='2026-11-28',office='council',
        grain='original_printed_reporting_unit_not_legal_village_mapping',
        acceptance=dict(run=RUN,artifact=ARTIFACT,replayHead=REPLAY_HEAD,evidence=EVIDENCE,evidenceSha256=ed),
        files=entries,totals=dict(counts),newVotes=0,newVillageMappings=0,newBoundaries=0)
    write(MAN,manifest)
    print(json.dumps(manifest,ensure_ascii=False))
if __name__=='__main__':main()
