"""Dry-run. Compare the original reporting space to the current mapping space."""
import gzip, hashlib, json, pathlib, re, sys, collections, zipfile
H=lambda b:hashlib.sha256(b).hexdigest()
P=pathlib.Path
K=['registered_voters','ballots_cast','valid_votes','invalid_votes']
def write(p,x):
    b=(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
    P(p).write_bytes(gzip.compress(b,mtime=0) if str(p).endswith('.gz') else b)
def read(p):
    b=P(p).read_bytes()
    return json.loads(gzip.decompress(b) if str(p).endswith('.gz') else b)
def marks(v): return tuple(sorted(v))
def main(base, out):
    out=P(out);out.mkdir(exist_ok=True)
    meta=read('metrics-and-sources.json')
    exact='same_scope_same_fields_do_not_reoffer'
    stated='unmatched_original_reporting_scope'
    label='same_label_different_station_set_hold'
    shifted='same_station_set_with_different_label_or_values_hold'
    actual_tasks={r['id'] for r in read('queue.json')['tasks']}
    town_tasks={}
    groups=read('results-miaoli/new-report-unit-statistics.json.gz')
    assert groups==read('new-report-unit-statistics.json.gz')
    assert read('results-miaoli/held-report-differences.json.gz')==read('held-report-differences.json.gz')
    archive=P('all-home.zip')
    assert H(archive.read_bytes())==meta['zipSha256']
    with zipfile.ZipFile(archive) as z: raw=z.read(meta['member'])
    assert H(raw)==meta['memberSha256']
    (out/'cec-miaoli-table-3-2.xls.gz').write_bytes(gzip.compress(raw,mtime=0))
    nums=collections.Counter(); status=collections.Counter(); decisions=[]; checks=[]; files=[]
    for ballot,d in [('plains',7),('mountain',8)]:
        bp=P(f'baseline-{ballot}.json'); old=read(bp)['units']; found=[]; prefix=f'village:2026-council-{ballot}:10005:'
        towncodes={}
        for r in old:
            assert towncodes.setdefault(r['townOfficial'],r['townCode'])==r['townCode']
        loc=collections.defaultdict(list); site=collections.defaultdict(list)
        for r in old:
            ls=r.get('printedVillageLabels') or [r['nameOfficial']]
            loc[(r['contestId'],r['townOfficial'],marks(ls))].append(r)
            site[(r['contestId'],r['townOfficial'],marks(r['stationIds']))].append(r)
        for g in [r for r in groups if r['electorate']==ballot]:
            town=g['town']; task=prefix+towncodes[town]; assert task in actual_tasks
            contest=g['contestId']; members=g['originalReportMemberLabels']
            stations=marks([s['station'] for s in g['originalWorksheetRows']]); assert len(stations)==len(set(stations))
            official=g['statistics']; cand=g['candidateVotes']
            assert sum(cand.values())==official['valid_votes'] and 0<=official['valid_votes']+official['invalid_votes']==official['ballots_cast']<=official['registered_voters']
            matching=loc[(contest,town,marks(members))]
            equal=[r for r in matching if marks(r['stationIds'])==stations and r['statistics']==official and dict(r['votes'])==cand]
            same_site=site[(contest,town,stations)]
            if equal: verdict=exact
            elif same_site: verdict=shifted
            elif matching: verdict=label
            elif official['registered_voters'] and any(set(stations)&set(r['stationIds']) and r['townOfficial']==town and r['contestId']==contest for r in old):
                verdict='positive_statistics_already_in_mapped_subset_hold'
            else: verdict=stated
            status[(ballot,verdict)]+=1
            cid=H(json.dumps([contest,town,members,stations],ensure_ascii=False).encode())[:24]
            ev=f'cec-d{d}'
            rec=dict(fullyMappedStatisticsBefore=None,priorPartialStatistics=None,oldPartialDifferences={},ballot=ballot,boundaryNotProposed=True,candidateVotesControlOnly=cand,contestId=contest,countyCode='10005',electionDate='2026-11-28',mappingNotProposed=True,nature='regular',office='council',originalMembers=members,originalWorkbook=meta['member'],priorCandidateSource={'file':g['priorTaiwanVotes']['file'],'rows':g['priorTaiwanVotes']['csvRows']},scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',scopeType='original_single_village_reporting_unit' if len(members)==1 else 'original_combined_village_reporting_unit',sourceArchiveSha256=meta['zipSha256'],stationEvidence=[dict(station=s['station'],sheet=s['sheet'],rows=s['excelRows'],originalLabelLines=s['rawLabelLines']) for s in g['originalWorksheetRows']],statisticsAfter=official,targetFields=K,taskId=task,townOfficial=town,unitId=None,workbookSha256=meta['memberSha256'],evidenceIds=[ev],reportingKey=cid)
            selected={r['id']:r for r in matching+same_site}
            decisions.append(dict(reportingKey=cid,taskId=task,decision=verdict,town=town,originalMembers=members,stationIds=stations,statisticsAfter=official,candidateVotesControlOnly=cand,originalWorksheetRows=g['originalWorksheetRows'],comparison=[dict(id=r['id'],statistics=r['statistics'],stationIds=r['stationIds']) for r in selected.values()]))
            if verdict==stated:
                town_tasks[task]=town
                found.append(rec); nums['units']+=1; nums['fields']+=4
                nums['zero']+=official['registered_voters']==0; nums['composite']+=len(members)>1
                checks.append(dict(id=cid,kind='turnout',**dict(zip(['electorate','cast','valid','invalid'],(official[k] for k in K)))))
                checks.append(dict(id=cid+'-votes',kind='sum',parts=list(cand.values()),total=official['valid_votes']))
        output=f'candidate-miaoli-reporting-{ballot}.json.gz'
        write(out/output,dict(schemaVersion=1,date='2026-11-28',office='council',ballot=ballot,countyCode='10005',grain='original_printed_reporting_unit_not_legal_village_mapping',scopeStatus='partial_coverage_no_legal_assignment',sourceArchive={'url':meta['workbook'],'sha256':meta['zipSha256']},statisticsFields=K,proposedTarget=f'assets/village-precincts/2026-council-reporting-10005-{ballot}.json',units=found))
        files.append((output,'candidate'))
    write(out/'miaoli-scope-disposition.json.gz',decisions)
    remaining=[f'86 源间原统计单元或票值未对齐，保持原隔离。与现有村里标签同名但所集合不同者未提交装载；相同所集合但标签有差异者仍待复核。通霄鎮平安里0166/0167原印组有票，但正式0166已含全部非零值，暂不重复报送。','未确认法定辖里、边界，不改变原村里分片，不重报候选票。政大同口径未核。']
    files += [('cec-miaoli-table-3-2.xls.gz','raw'),('new-report-unit-statistics.json.gz','structured'),('miaoli-scope-disposition.json.gz','reconciliation'),('metrics-and-sources.json','evidence'),('held-report-differences.json.gz','remaining'),('miaoli-intake.py','replay'),('fetch-inputs.sh','replay'),('verify-county.py','replay'),('reconcile-miaoli.py','replay'),('reference-inputs.tsv','evidence')]
    hashes=[]
    for n,role in files:
        p=out/n if n.startswith(('candidate-', 'cec-', 'miaoli-scope-')) else P(n)
        hashes.append(dict(path=n,role=role,sha256=H(p.read_bytes())))
    evidence=[dict(id=f'cec-d{d}',url=meta['workbook'],rawPath='cec-miaoli-table-3-2.xls.gz',locator=f'{meta["member"]} / 第{d}選舉區；候選人表頭第3行；每组附物理行与续列',memberSha256=meta['memberSha256'],compression='gzip',primary=dict(cec='record',taiwanvotes='record',nccu='unchecked'),sourceScope={'cec':'四项、逐候选票及原印记录；已从锁定 XLS 重放','taiwanvotes':'仅候选票和原印标签控制，不作为独立四项统计证据','nccu':'本包未验证同口径记录'}) for d in (7,8)]
    write(out/'research-package.json',dict(schemaVersion=2,batchId='2026-miaoli-indigenous-original-village-statistics',baseSha=base,owner='eggroll',tasks=[dict(queue='village-regular',taskId=k,scope=f'2026-11-28 {v} 苗栗議員原印统计单元四项；不认证村里映射',state='ready') for k,v in sorted(town_tasks.items())],files=hashes,evidence=evidence,checks=checks,candidates=[],specializedCandidates=[n for n,r in files if r=='candidate'],originalReviewHead='0d0098afa76dc8ee9ef5f8c65be61a20c71f27e8',remaining=remaining,stationReplayRows=1016,stationReplayCandidateCells=2032,priorMappedComparison=[dict(ballot=b,disposition=d,units=n) for (b,d),n in sorted(status.items())],intakeCounts=nums,baselineFiles={b:H(P(f'baseline-{b}.json').read_bytes()) for b in ('plains','mountain')}))
    print(dict(nums), dict(status))
if __name__=='__main__': main(sys.argv[1],sys.argv[2])
