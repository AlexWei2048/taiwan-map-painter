"""Replay 2026 Taipei mayor precinct candidate returns; research outputs only."""
import csv
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import io
import json
from pathlib import Path
import sys
import tarfile
from lxml import html
import zipfile

import xlrd

base, prior, output = map(Path, sys.argv[1:4])
output.mkdir(parents=True, exist_ok=True)
main_sha = sys.argv[4]
code = '63000'
prefix = 'mayor:63000:'
day = '2026-11-28'
archive = base/'all-home.zip'
expected_sha = '29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
fields = ['valid_votes', 'invalid_votes', 'ballots_cast', 'registered_voters']

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

def load(path):
    return json.loads(gzip.decompress(path.read_bytes()) if path.suffix == '.gz' else path.read_bytes())

def unique(rows, key):
    result = {}
    for r in rows:
        k = key(r)
        assert k not in result, k
        result[k] = r
    return result

def archive_csv(name, cols, rows):
    f = io.StringIO(newline='')
    w = csv.writer(f, lineterminator='\n')
    w.writerow(cols)
    w.writerows(rows)
    dst = output/name
    dst.write_bytes(gzip.compress(f.getvalue().encode(), mtime=0))
    return {'path':name,'sha256':digest(dst),'rows':len(rows)}

def four(r):
    return {f:r[f] for f in fields}

hist = load(base/'history-2026.json')
city = load(base/'63000.json')
assert (city['countyCode'],city['office'],city['ballot'],city['electionDate'])==(code,'mayor','regional',day)
official = [r for r in hist['rows'] if r['candidateId'].startswith(prefix)]
candidates = unique([r for r in official if r['level']=='county'],lambda r:int(r['number']))
assert len(candidates)==6
prod = load(base/'village-2026-precincts.json')
assert prod['date']==day and not any(d['code']==code and d['office']=='mayor' for d in prod['batches'])
assert not any(d['id'].startswith('2026-mayor') for d in load(base/'village-precinct-intake.json')['datasets'])

shards = sorted(prior.glob('precinct-votes-*.json.gz'))
assert len(shards)==11
legacy = unique([r for p in shards for r in load(p)],lambda r:r['station'])
assert len(legacy)==1632
reference=base/'reference'
station_ref=unique(load(reference/'station-statistics.json.gz'),lambda r:r['station'])
assert len(station_ref)==1790
old_index=load(reference/'official-page-index.json.gz')
old_stations={s:r for s,r in station_ref.items() if r['town']=='中山區'}
assert len(old_stations)==158 and legacy.keys().isdisjoint(old_stations)
assert legacy.keys() | old_stations.keys()==station_ref.keys()
old_files={f"TC_6300000{r['townCecId']}000{s}.html":s for s,r in old_stations.items()}
old_votes={}
prior_bundles=sorted(reference.glob('bundle-*.tar.gz'))
assert len(prior_bundles)==8
for f in prior_bundles:
    with tarfile.open(f,'r:gz') as t:
        for member in t:
            name=Path(member.name).name
            if name not in old_files: continue
            assert member.isfile()
            s=old_files[name]
            assert s not in old_votes,s
            b=t.extractfile(member).read()
            assert sha256(b).hexdigest()==old_index[name]['sha256'],name
            h=html.fromstring(b.decode('utf-8-sig'))
            assert h.xpath('string(//*[@id="vote-table-header"]//b)').strip()=='臺北市 直轄市長選舉 中山區 候選人得票數'
            vals=[[c.text_content().strip() for c in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
            assert len(vals)==len(candidates) and {int(r[1]) for r in vals}==set(candidates),name
            old_votes[s]={candidates[int(r[1])]['candidateId']:int(r[4].replace(',','')) for r in vals}
assert old_votes.keys()==old_stations.keys()
assert digest(archive)==expected_sha
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    (member,) = [n for n in z.namelist() if n.rsplit('/',1)[-1].startswith('縣表3-1-63000')]
    raw = z.read(member)
sheet = xlrd.open_workbook(file_contents=raw).sheet_by_name('臺北市')
assert sheet.cell_value(0,0)=='115年臺北市市長選舉候選人在各投開票所得票數一覽表'
assert sheet.row_values(1)[:3]==['行政區別','村里別','投開票所別']
assert ['有效票數' in v for v in sheet.row_values(1)].index(True)==9
header={}
for column in range(3,9):
    no,name,party = sheet.cell_value(2,column).split('\n')
    cid = candidates[int(no)]['candidateId']
    header[cid] = {'ballotNumber':int(no),'nameOriginal':name,'partyOriginal':party,'sourceExcelColumn':column+1}
assert {b['ballotNumber'] for b in header.values()}==set(candidates)
assert len(header)==6
records={}
subtotals={}
labels=[]
version_differences=[]
original_town_votes=defaultdict(Counter)
for i in range(5,sheet.nrows):
    t,label,number,*v = sheet.row_values(i)
    if not any([t,label,number,*v]):
        continue
    cells=[int(s.replace(',','')) for s in v[:13]]
    valid,invalid,cast,unused_after_issue,issued,left,registered=cells[6:]
    assert all(k>=0 for k in cells)
    assert sum(cells[:6])==valid and valid+invalid==cast and cast+unused_after_issue==issued and issued+left==registered
    votes=dict(zip(header,cells[:6],strict=True))
    stats = dict(zip(fields,(valid,invalid,cast,registered),strict=True))
    if t:
        assert t not in subtotals and not (label or number)
        town = t
        subtotals[t] = (votes,stats)
        continue
    assert number.isdecimal() and label
    station = number.zfill(4)
    assert station not in records
    ref = station_ref[station]
    assert (ref['electionDate'],ref['office'],ref['electorate'],ref['countyCode'])==(day,'mayor','regional',code)
    candidate_ref=legacy[station]['candidateVotes'] if station in legacy else old_votes[station]
    assert (town,stats)==(ref['town'],ref['statistics']),station
    original_town_votes[town].update(votes)
    if votes!=candidate_ref:
        diff=[{'candidateId':c,'ballotNumber':header[c]['ballotNumber'],'workbookVotes':votes[c],
               'archivedOfficialPageVotes':candidate_ref[c]} for c in sorted(votes) if votes[c]!=candidate_ref[c]]
        assert (station,town,label)==('0929','中山區','康樂里'),(station,diff)
        assert diff==[
            {'candidateId':'mayor:63000:001','ballotNumber':5,'workbookVotes':0,'archivedOfficialPageVotes':353},
            {'candidateId':'mayor:63000:004','ballotNumber':4,'workbookVotes':353,'archivedOfficialPageVotes':0}],diff
        page=next(k for k,v in old_files.items() if v==station)
        version_differences.append({'station':station,'town':town,'village':label,'excelRow':i+1,
              'archivedPage':old_index[page], 'values':diff,
              'decision':'excluded_legacy_784_already_accepted_page_values_never_emitted_as_candidate'})
        votes=candidate_ref
    if label!=ref['village']:
        labels.append({'station':station,'row':i+1,'workbook':label,'legacy':ref['village']})
    records[station] = {'town':town,'label':label,'row':i+1,'votes':votes,'stats':stats}
assert records.keys()==station_ref.keys()
assert len(subtotals)==12 and len(version_differences)==1
units = unique(city['units'],lambda r:r['id'])
assert len(units)==456
station_units={}
town_votes, town_stats = defaultdict(Counter), defaultdict(Counter)
for unit in units.values():
    assert unit['unitType']=='village' and unit['stationIds'], unit['id']
    votes,stats = Counter(),Counter()
    for station in unit['stationIds']:
        assert station not in station_units
        r,ref = records[station],station_ref[station]
        assert (r['town'],ref['townCecId'],ref['villageCecId'])==(
            unit['townOfficial'],unit['cecTownId'],unit['cecVillageId']),station
        station_units[station] = unit
        votes.update(r['votes'])
        stats.update(r['stats'])
    assert (dict(votes),dict(stats))==(dict(unit['votes']),unit['statistics']),unit['id']
    town_votes[unit['townOfficial']].update(votes)
    town_stats[unit['townOfficial']].update(stats)
assert records.keys()==station_units.keys()
assert subtotals=={t:(dict(original_town_votes[t]),dict(town_stats[t])) for t in town_votes}
assert {t for t in town_votes if dict(town_votes[t])!=dict(original_town_votes[t])}=={'中山區'}
localized={u['townOfficial']:u['town'] for u in units.values()}
town_ref=unique([r for r in official if r['level']=='town'],lambda r:(r['town'],r['candidateId']))
profiles=unique([r for r in hist['townProfiles'] if r['office']=='mayor' and r['county']==city['county']
                 and r['town'] in localized.values()],lambda r:r['town'])
assert {(t,c) for t in localized.values() for c in header}==town_ref.keys()
assert profiles.keys()==set(localized.values())
totals=Counter()
for t,v in town_votes.items():
    totals.update(v)
    local = localized[t]
    assert all(town_ref[local,c]['votes']==value for c,value in v.items()),t
    assert dict(town_stats[t])==four(profiles[local]),t
assert dict(totals)=={r['candidateId']:r['votes'] for r in candidates.values()}

vote_rows=[]
control_rows=[]
for s,r in sorted(records.items()):
    if s in old_stations: continue
    ref=legacy[s]
    for c in sorted(header,key=lambda x:header[x]['ballotNumber']):
        vote_rows.append((code,day,'mayor','regional','00',s,header[c]['ballotNumber'],c,r['votes'][c],r['row']))
    control_rows.append((code,s,station_units[s]['id'],r['town'],r['label'],*(r['stats'][k] for k in
                          ('registered_voters','ballots_cast','valid_votes','invalid_votes')),
                          r['row'],ref['candidatePage'],ref['candidatePageSha256']))
assert len(vote_rows)==9792
q=load(base/'village-backfill-queue.json')['tasks']
tasks=[r['id'] for r in q if r['year']==2026 and r['office']=='mayor' and r['ballot']=='regional'
       and r.get('townCode') in {u['townCode'] for u in units.values()}]
m={'status':'candidate_only','verifiedMain':main_sha,'electionDate':day,'nature':'regular',
   'sourceResearchPR':814,'existingMappingPR':784,
   'excludedPreviouslyArchived':{'PR':784,'formalReleasePR':870,'town':'中山區','stations':158,'voteCells':948},'countyCode':code,
   'checked':{'stations':len(records),'knownVillages':len(units),'towns':len(subtotals),'voteCells':len(vote_rows),'comparedVoteCells':len(records)*6,'workbookVsPageDifferingVoteCells':2,
              'stationStatisticsCells':len(records)*4},
   'origin':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','zipSha256':expected_sha,'member':member,
             'memberSha256':sha256(raw).hexdigest(),'sheet':sheet.name,'candidateHeaderExcelRow':3,
             'candidateColumnsById':header,'variantVillageLabels':labels},
   'versionDifferences':version_differences,
   'comparisonOnly':{p.name:digest(p) for p in shards},
   'reference784Hashes':{p.name:digest(p) for p in [*prior_bundles,reference/'station-statistics.json.gz', reference/'official-page-index.json.gz']},
   'baseline':{p:digest(base/p) for p in ('63000.json','history-2026.json','village-2026-precincts.json',
                                        'village-precinct-intake.json','village-backfill-queue.json')},
   'relatedVillageTasksNoClosure':sorted(set(tasks)),
   'candidates':archive_csv('taipei-candidate-votes.csv.gz',
          ('county_code','election_date','office','ballot','district_id','station','ballot_number',
           'candidate_id','votes','source_excel_row'),vote_rows),
   'supportOnly':archive_csv('taipei-station-controls.csv.gz',
          ('county_code','station','baseline_village_unit_id','town_original','village_original',
           'registered_voters','ballots_cast','valid_votes','invalid_votes','source_excel_row',
           'prior_cec_page','prior_cec_page_sha256'),control_rows),
   'remaining':['主 Chat 独立复验及审核；正式逐所清单未接入。',
                'CEC 的 XLS 与网页同属同一计票体系；不计为独立三源核验。',
                '不补写村里边界、辖邻或其他票种。']}
(output/'taipei-intake-manifest.json').write_text(
    json.dumps(m,ensure_ascii=False,sort_keys=True,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'checked':m['checked'],'memberSha256':m['origin']['memberSha256'],'labelVariants':len(labels),
                  'relatedTasks':len(tasks)},ensure_ascii=False))
