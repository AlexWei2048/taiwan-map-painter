"""Combine original notices and precinct controls without allocating any votes.

Point to the pinned #862 and #864 research folders and latest-main reports.
Original inputs: union of the two sources.json manifests. Requires pdftotext.
"""
import argparse, gzip, json, re, shutil, subprocess, sys, tempfile
import xml.etree.ElementTree as ET
from collections import Counter
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

T = '{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
def read(p): return json.loads(p.read_bytes())
def sha(p): return sha256(p.read_bytes()).hexdigest()
def reproduce(folder, inputs, names):
    with tempfile.TemporaryDirectory() as work:
        for name in ['verify.py','sources.json','CHECKSUMS.sha256',*names]:
            if (folder/name).exists():
                shutil.copyfile(folder/name, Path(work)/name)
        subprocess.run([sys.executable,'verify.py',str(inputs)],cwd=work,check=True)
        for name in names:
            if name.endswith('.json'):
                assert (Path(work)/name).read_bytes()==(folder/name).read_bytes(),name

def ods_controls(file):
    with ZipFile(file) as z:
        root=ET.fromstring(z.read('content.xml'))
    sheet,=[s for s in root.iter(T+'table') if s.get(T+'name')=='高雄市']
    controls={}
    for i,r in enumerate(sheet.iter(T+'table-row'),1):
        c=[]
        for cell in r:
            val=' '.join(''.join(p.itertext()) for p in cell if p.tag.endswith('}p')).strip()
            c.extend([val]*min(6,int(cell.get(T+'number-columns-repeated','1'))))
            if len(c)>=6: break
        if i==4: assert c[:6]==['','','','區域','平原','山原']
        if len(c)<6 or not re.fullmatch(r'[0-9]{4}',c[1]): continue
        for colletter,col,ballot in [('E',4,'plains'),('F',5,'mountain')]:
            k=(ballot,c[1]); assert k not in controls
            value=c[col]; assert re.fullmatch(r'(?:\d+|\d{1,3}(?:,\d{3})+)',value)
            controls[k]={'xmlRow':i,'column':colletter,'printedTown':c[0],'printedValue':value,
                         'registeredVoters':int(value.replace(',',''))}
    assert len(controls)==4178
    return controls

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for n in ('routes','final','originals','baseline','outfile'): p.add_argument(n,type=Path)
    p.add_argument('--main',required=True)
    a=p.parse_args(); inputs=a.originals.resolve()
    ar=read(a.routes/'sources.json'); br=read(a.final/'sources.json')
    for f in ar.keys() & br.keys(): assert ar[f]==br[f]
    sources=ar|br
    for f,row in sources.items(): assert sha(inputs/f)==row['sha256'],f
    reproduce(a.routes,inputs,['notice-moves.tsv','routing.json'])
    reproduce(a.final,inputs,['reconciliation.json'])
    routes=read(a.routes/'routing.json')
    end=read(a.final/'reconciliation.json')
    assert routes['pollDate']==end['pollDate']=='2026-11-28'
    assert end['stations']==2089 and end['districts']==38 and not end['differences']
    assert all(v['agreement']==2089 and not v['differences'] for v in end['ballotChecks'].values())
    ods,=[f for f in br if f.endswith('.ods')]
    control=ods_controls(inputs/ods)
    unique={}
    for n in ar:
        if not n.endswith('.json.gz'): continue
        for r in json.loads(gzip.decompress((inputs/n).read_bytes())):
            assert (r['countyCode'],r['electionDate'])==('64000','2026-11-28')
            k=(r['electorate'],r['station']); assert k not in unique,k
            unique[k]=r
    queue_path='reports/village-backfill-queue.json'
    audit_path='reports/village-completeness.json'
    ledger_path='sources/villages/research-ledger.json'
    queue=read(a.baseline/queue_path)['tasks']
    audit=read(a.baseline/audit_path)['datasets']
    ids={}
    for ballot in ('plains','mountain'):
        contest='2026-council-'+ballot
        dataset,=[d for d in audit if d['dataset']==contest]
        assert not any(c['countyCode']=='64000' for c in dataset['counties']), 'Check latest adopted data first'
        task_id=f'village:{contest}:64000'
        task,=[t for t in queue if t['id']==task_id]
        assert 'ballot_specific_station_mapping' in task['fields']
        ids[ballot]=task_id
    for r in end['focusPriorPR862']:
        c=control[r['ballot'],r['station']]
        assert (c['xmlRow'],c['column'],c['registeredVoters'])==(r['odsRow'],r['odsColumn'],r['announcedRegisteredVoters'])
    endpoints={}
    def review(r): 
        ballot,town=r['ballot'],r['town']
        ends={}; extra=[]
        for target,station,workbook in [('before',r['fromStation'],r['officialReturnsFrom']),
                                        ('after',r['toStation'],r['officialReturnsTo'])]:
            k=ballot,station
            c=control[k]; src=unique[k]; four=src['statistics']
            assert c['printedTown']==workbook['town'], (r, target, c)
            if c['printedTown']!=town:
                assert target=='after' and r['comparison']=='unresolved_target_village_label_not_listed'
                extra.append('destination_station_official_town_differs_from_village_town')
            assert c['registeredVoters']==four['registered_voters']==workbook['registeredVoters']
            assert four['valid_votes']==workbook['validVotes']
            assert 0<=four['valid_votes']+four['invalid_votes']==four['ballots_cast']<=four['registered_voters']
            assert sum(src['candidateVotes'].values())==four['valid_votes']
            assert src['originalExcelRows']==workbook['excelRows'] and src['originalSheet']==workbook['sheet']
            key=ballot+':'+station
            value=dict(electorateNotice=c,countingWorksheet=workbook,statistics=four)
            assert key not in endpoints or endpoints[key]==value
            endpoints[key]=value
            ends[target]=key
        placed=r['comparison']=='present_in_target_label'
        assert placed==(r['village'] in r['officialReturnsTo']['villageLabels'])
        if not placed: disposition='hold_destination_label_contradiction'
        elif not r['officialReturnsTo']['registeredVoters']: disposition='zero_registered_on_ballot_scope_only'
        elif len(r['officialReturnsTo']['villageLabels'])>1: disposition='co_reported_scope_evidence_only'
        else: disposition='single_label_scope_evidence_only'
        return dict(taskId=ids[ballot],officialTown=town,officialVillage=r['village'],ballot=ballot,
                    noticeChangeGroup=r['changeGroup'],noticeScope=r['noticeScope'],
                    noticePagesBefore=r['physicalPagesBefore'],noticePagesAfter=r['physicalPagesAfter'],
                    octoberOriginal=r['octoberODSBefore'],endpoints=ends,findings=r['findings']+extra,
                    disposition=disposition,productionWriteAllowed=False)
    items=[review(r) for r in routes['records']]
    assert len(items)==20 and len({(r['taskId'],r['officialTown'],r['officialVillage']) for r in items})==20
    status=Counter(r['disposition'] for r in items)
    assert status['hold_destination_label_contradiction']==2 and status['zero_registered_on_ballot_scope_only']==3
    output=dict(schemaVersion=1,status='research_evidence_review_only',verifiedMain=a.main,
        electionDate=routes['pollDate'],countyCode='64000',office='council',
        taskIds=ids,priorResearchPRs=[862,864],sourceNotice=dict(date=routes['noticeDate'],
          documentId=routes['documentId'],file='nov.pdf'),electorateNotice=dict(date=end['noticeDate'],
          file=ods,sheet=end['odsSheet']),verifiedSourceFiles=sources,baselineHashes={f:sha(a.baseline/f)
            for f in [queue_path,audit_path,ledger_path]},legacyRoutingSha256=sha(a.routes/'routing.json'),
        legacyReconciliationSha256=sha(a.final/'reconciliation.json'),items=items,endpoints=endpoints,
        counts=dict(changes=len(items),stationBallotControls=len(endpoints),byDisposition=dict(status),
           addedVotes=0,addedMappings=0,addedExactBoundaries=0,citywideElectorateChecks=8356),
        separateIssues=routes['separateIssues'],comparison='CEC sources from different stages, not independently originated',
        limitations=['No vote allocation or village-ID derivation','Electorate agreement does not settle village labels',
          'No task closure or production edits'])
    a.outfile.write_text(json.dumps(output,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(output['counts'])

if __name__=='__main__':main()
