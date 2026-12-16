#!/usr/bin/env python3
"""Independent read-only replay of three original printed reporting supplements.
Only data are read from research commits; never run their scripts.
No production write. An exact current-main station archive is a control,
not a second reporting unit or a legal village mapping.
"""
import argparse,collections as C,gzip,hashlib,json,re,subprocess,zipfile
from pathlib import Path
import xlrd
BASE='48e10aaff908aae708ac0407ecc4c5e669e784fc'
ZIP_SHA='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
F=('registered_voters','ballots_cast','valid_votes','invalid_votes')
CASES=[
 (824,'10008','nantou','1ba18f9161c1d79fe415b3804a513593e1bc8fe4','supplemental.json.gz','c78ea4b64ef72d6ff7fe1e147dc59393aa8902706ba89dd755e5e634c3ed541e','66c64f1f3f23817866563ca5498c9b271ece84710772276807a82ba5f0fad42f',{6:'plains',7:'mountain',8:'mountain'},74,95,73),
 (822,'10004','hsinchu-county','19587213c18d345f0facec892ecb34bec49c5a3d','outcome.json.gz','f61f70333e9be3d75547bc717cb26f2b2fcbc56571a33e7c7df01041d2a2cf01','c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd',{12:'plains',13:'mountain',14:'mountain'},18,20,340),
 (825,'10017','keelung','3fe0759223a18fc639f700c7ea6c5619941a24de','supplement.json','cd225b4f26245f1a12e92f977ab73e7144459e961ad9fa3e07caa7dd2572cd23','3501be01e534a674af312f87d65c20806d9d2ca1ecb9fc673da39a245a060a03',{8:'plains',9:'mountain'},9,39,121),
]
def sha(b): return hashlib.sha256(b).hexdigest()
def show(ref,path): return subprocess.check_output(['git','show',ref+':'+path])
def load(ref,path): return json.loads(show(ref,path))
def labels(parts): return tuple(sorted(x.strip() for x in re.split(r'[、，,]',''.join(parts)) if x.strip()))
def count(v):
    n=int(str(v).replace(',',''))
    assert n>=0
    return n
def totals(rows,k):
    c=C.Counter()
    for x in rows: c.update(x[k])
    return dict(c)
def key(row): return row['contestId'],row['station']
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--zip',type=Path,required=True)
    p.add_argument('--out',type=Path,required=True)
    a=p.parse_args()
    assert sha(a.zip.read_bytes())==ZIP_SHA,'official archive changed'
    history=load(BASE,'assets/history-2026.json')
    contests={r['contest_id']:r for r in history['contests']}
    by_id={r['candidacy_id']:r for r in history['candidacies']}
    report=[]
    with zipfile.ZipFile(a.zip) as archive:
        for pr,county,name,head,fn,expected_hash,workbook_hash,ballots,nunits,nstations,nold in CASES:
            root=f'sources/history-expansion/research/2026-{name}-indigenous-official-report-unit-statistics/'
            meta=load(head,root+'metrics-and-source.json')
            assert meta['zipSha256']==ZIP_SHA and meta['memberSha256']==workbook_hash
            raw=archive.read(meta['member']);assert sha(raw)==workbook_hash
            payload=show(head,root+fn)
            if fn.endswith('.gz'): payload=gzip.decompress(payload)
            assert sha(payload)==expected_hash,(pr,'candidate bytes differ')
            units=json.loads(payload)['units'];assert len(units)==nunits
            book=xlrd.open_workbook(file_contents=raw)
            formal={};printed=set();printed_groups=set();printed_keys=set();existing_villages=set();existing_village_stations=set()
            for ballot in sorted(set(ballots.values())):
                station=load(BASE,f'assets/village-precincts/2026-council-{ballot}-{county}.json')
                assert station['noVillageAllocation'] is True
                for s in station['stations']:
                    k=key(s);assert k not in formal and s['unitId'] is None
                    formal[k]=s
                old=load(BASE,f'assets/village-precincts/2026-council-reporting-{county}-{ballot}.json')
                for u in old['units']:
                    assert u['reportingKey'] not in printed_keys
                    printed_keys.add(u['reportingKey'])
                    printed_groups.add((u['contestId'],u['townOfficial'],tuple(sorted(u['originalMembers']))))
                    printed.update((u['contestId'],e['station']) for e in u['stationEvidence'])
                vp=f'assets/village-elections/2026-council-{ballot}/{county}.json'
                if subprocess.run(['git','cat-file','-e',BASE+':'+vp],capture_output=True).returncode==0:
                    for u in load(BASE,vp)['units']:
                        existing_villages.add((u['contestId'],u['townOfficial'],tuple(sorted(u.get('printedVillageLabels') or [u['nameOfficial']]))))
                        existing_village_stations.update((u['contestId'],s) for s in u.get('stationIds',[]))
                        existing_village_stations.update((u['contestId'],e['id']) for e in u.get('stationEvidence',[]) if 'id' in e)
            assert len(printed_keys)==nold,(pr,len(printed_keys))
            stations={};groups=C.defaultdict(set)
            for d,ballot in ballots.items():
                cid=f'council:{county}:{d:02}'
                sheet=book.sheet_by_name(f'第{d}選舉區')
                roster={int(r['ballot_number']):r for r in by_id.values() if r['contest_id']==cid}
                header=[(int(m[1]),j) for j,v in enumerate(sheet.row_values(2)) if isinstance(v,str) and (m:=re.match(r'^(\d+)\n',v))]
                assert set(roster)=={n for n,_ in header}
                town=None;last=None
                for i in range(4,sheet.nrows):
                    row=sheet.row_values(i)
                    if row[0]: town=str(row[0]);last=None
                    if town and re.fullmatch(r'\d{1,4}',str(row[2])):
                        sid=str(row[2]).zfill(4);k=(cid,sid)
                        assert k not in stations
                        st={f:count(row[len(header)+j]) for f,j in zip(F,(9,5,3,4))}
                        votes={roster[n]['candidacy_id']:count(row[j]) for n,j in header}
                        assert sum(votes.values())==st['valid_votes']
                        assert st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
                        last=dict(town=town,rows=[i+1],labels=[row[1]],sheet=sheet.name,statistics=st,votes=votes)
                        stations[k]=last
                    elif row[2]:last=None
                    elif row[1] and last is not None:last['rows'].append(i+1);last['labels'].append(row[1])
                rows=[v for (c,s),v in stations.items() if c==cid]
                assert totals(rows,'statistics')=={f:contests[cid][f] for f in F}
                assert totals(rows,'votes')=={r['candidacy_id']:r['votes'] for r in roster.values()}
            assert stations.keys()==formal.keys(),(pr,len(stations),len(formal))
            for k,s in stations.items():
                f=formal[k];loc=f['sourceLocator']
                assert (s['town'],s['statistics'],s['votes'])==(f['townOfficial'],f['statistics'],{v[0]:v[2] for v in f['votes']}),k
                assert (s['sheet'],s['rows'],s['labels'])==(loc['sheet'],[loc['row']]+loc['continuationRows'],f['originalLabels']),k
                groups[k[0],s['town'],labels(s['labels'])].add(k)
            used=set();new_keys=set();new_groups=set()
            for u in units:
                cid=u['contestId'];town=u['townOfficial'];group=(cid,town,tuple(sorted(u['originalMembers'])))
                ks={(cid,e['station']) for e in u['stationEvidence']}
                assert ks and len(ks)==len(u['stationEvidence'])
                assert group not in printed_groups and group not in new_groups,(pr,'duplicate original label group',group)
                assert ks.isdisjoint(used|printed),(pr,'duplicate reporting station',group)
                assert u['unitId'] is None and u['mappingNotProposed'] is True and u['boundaryNotProposed'] is True
                assert u['scopeStatus']=='original_printed_reporting_unit_not_legal_village_mapping'
                assert u['workbookSha256']==workbook_hash and u['sourceArchiveSha256']==ZIP_SHA
                assert set(u['targetFields'])==set(F)
                assert ks==groups[group],(pr,'incomplete exact original label group',group)
                for e in u['stationEvidence']:
                    s=stations[cid,e['station']]
                    assert (s['town'],s['sheet'],s['rows'],s['labels'])==(town,e['sheet'],e['rows'],e['originalLabelLines'])
                values=[stations[k] for k in ks]
                assert totals(values,'statistics')==u['statisticsAfter']
                assert totals(values,'votes')==u['candidateVotesControlOnly']
                rid=sha(json.dumps([cid,town,u['originalMembers'],sorted(s for _,s in ks)],ensure_ascii=False).encode())[:24]
                assert rid==u['reportingKey'] and rid not in printed_keys|new_keys
                if pr in (824,822):
                    assert not any(u['statisticsAfter'].values()) and not any(u['candidateVotesControlOnly'].values())
                    assert group not in existing_villages and ks.isdisjoint(existing_village_stations)
                    assert u['priorPartialStatistics'] is None
                else:
                    old={(cid,s) for s in u['priorPartialStationNumbers']}
                    extra={(cid,s) for s in u['additionalStationNumbers']}
                    assert old and old<ks and extra==ks-old
                    assert totals([stations[k] for k in old],'statistics')==u['priorPartialStatistics']
                    assert u['oldPartialDifferences']=={f:u['statisticsAfter'][f]-u['priorPartialStatistics'][f] for f in F}
                used.update(ks);new_keys.add(rid);new_groups.add(group)
            assert len(used)==nstations,(pr,len(used))
            report.append(dict(pr=pr,head=head,county=county,officialRowsChecked=len(stations),existingOriginalGroups=nold,candidateGroups=nunits,candidateFields=4*nunits,candidateStationRows=nstations,candidateSHA256=expected_hash,workbookSHA256=workbook_hash,reportingKeys=sorted(new_keys),status='replayed_candidate_only'))
    a.out.parent.mkdir(parents=True,exist_ok=True)
    out=dict(schemaVersion=1,baselineMain=BASE,sourceArchiveSHA256=ZIP_SHA,results=report,
             candidateGroups=sum(x['candidateGroups'] for x in report),candidateFields=sum(x['candidateFields'] for x in report),
             originalRowsReplayed=sum(x['officialRowsChecked'] for x in report),newVotes=0,newVillageMappings=0,newBoundaries=0,
             scope='Independent source and current formal station/reporting controls; candidate-only; no formal import or closure.')
    a.out.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(out,ensure_ascii=False))
if __name__=='__main__':main()
