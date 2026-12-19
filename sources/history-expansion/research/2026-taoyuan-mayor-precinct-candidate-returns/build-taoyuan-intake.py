"""Replay 2026 Taoyuan mayor precinct candidate returns; research outputs only."""
import csv
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import io
import json
from pathlib import Path
import sys
import zipfile

import xlrd

base, prior, output = map(Path, sys.argv[1:4])
output.mkdir(parents=True, exist_ok=True)
main_sha = sys.argv[4]
code = '68000'
prefix = 'mayor:68000:'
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
city = load(base/'68000.json')
assert (city['countyCode'],city['office'],city['ballot'],city['electionDate'])==(code,'mayor','regional',day)
official = [r for r in hist['rows'] if r['candidateId'].startswith(prefix)]
candidates = unique([r for r in official if r['level']=='county'],lambda r:int(r['number']))
assert len(candidates)==2
prod = load(base/'village-2026-precincts.json')
assert prod['date']==day and not any(d['code']==code and d['office']=='mayor' for d in prod['batches'])
assert not any(d['id'].startswith('2026-mayor') for d in load(base/'village-precinct-intake.json')['datasets'])

shards = sorted(prior.glob('precinct-votes-*.json.gz'))
assert len(shards)==13
legacy = unique([r for p in shards for r in load(p)],lambda r:r['station'])
assert len(legacy)==1479
assert digest(archive)==expected_sha
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    (member,) = [n for n in z.namelist() if n.rsplit('/',1)[-1].startswith('縣表3-1-68000')]
    raw = z.read(member)
sheet = xlrd.open_workbook(file_contents=raw).sheet_by_name('桃園市')
assert sheet.cell_value(0,0)=='115年桃園市市長選舉候選人在各投開票所得票數一覽表'
assert sheet.row_values(1)[:3]==['行政區別','村里別','投開票所別']
assert ['有效票數' in v for v in sheet.row_values(1)].index(True)==5
header={}
for column in (3,4):
    no,name,party = sheet.cell_value(2,column).split('\n')
    cid = candidates[int(no)]['candidateId']
    header[cid] = {'ballotNumber':int(no),'nameOriginal':name,'partyOriginal':party,'sourceExcelColumn':column+1}
assert {b['ballotNumber'] for b in header.values()}==set(candidates)
assert len(header)==2
records={}
subtotals={}
labels=[]
for i in range(5,sheet.nrows):
    t,label,number,*v = sheet.row_values(i)
    if not any([t,label,number,*v]):
        continue
    x,y,valid,invalid,cast,unused_after_issue,issued,left,registered = [
        int(s.replace(',','')) for s in v[:9]]
    assert all(k >= 0 for k in (x,y,valid,invalid,cast,unused_after_issue,issued,left,registered))
    assert x+y==valid and valid+invalid==cast and cast+unused_after_issue==issued and issued+left==registered
    votes = dict(zip(header,(x,y),strict=True))
    stats = dict(zip(fields,(valid,invalid,cast,registered),strict=True))
    if t:
        assert t not in subtotals and not (label or number)
        town = t
        subtotals[t] = (votes,stats)
        continue
    assert number.isdecimal() and label
    station = number.zfill(4)
    assert station not in records
    ref = legacy[station]
    assert (ref['electionDate'],ref['office'],ref['electorate'],ref['countyCode'])==(day,'mayor','regional',code)
    assert (town,votes,stats)==(ref['town'],ref['candidateVotes'],ref['statistics']),station
    if label!=ref['village']:
        labels.append({'station':station,'row':i+1,'workbook':label,'legacy':ref['village']})
    records[station] = {'town':town,'label':label,'row':i+1,'votes':votes,'stats':stats}
assert records.keys()==legacy.keys()
assert len(subtotals)==13
units = unique(city['units'],lambda r:r['id'])
assert len(units)==529
station_units={}
town_votes, town_stats = defaultdict(Counter), defaultdict(Counter)
for unit in units.values():
    assert unit['unitType']=='village' and unit['stationIds'], unit['id']
    votes,stats = Counter(),Counter()
    for station in unit['stationIds']:
        assert station not in station_units
        r,ref = records[station],legacy[station]
        assert (r['town'],ref['townCecId'],ref['villageCecId'])==(
            unit['townOfficial'],unit['cecTownId'],unit['cecVillageId']),station
        station_units[station] = unit
        votes.update(r['votes'])
        stats.update(r['stats'])
    assert (dict(votes),dict(stats))==(dict(unit['votes']),unit['statistics']),unit['id']
    town_votes[unit['townOfficial']].update(votes)
    town_stats[unit['townOfficial']].update(stats)
assert records.keys()==station_units.keys()
assert subtotals=={t:(dict(town_votes[t]),dict(town_stats[t])) for t in town_votes}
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
    ref=legacy[s]
    for c in sorted(header,key=lambda x:header[x]['ballotNumber']):
        vote_rows.append((code,day,'mayor','regional','00',s,header[c]['ballotNumber'],c,r['votes'][c],r['row']))
    control_rows.append((code,s,station_units[s]['id'],r['town'],r['label'],*(r['stats'][k] for k in
                          ('registered_voters','ballots_cast','valid_votes','invalid_votes')),
                          r['row'],ref['candidatePage'],ref['candidatePageSha256']))
assert len(vote_rows)==2958
q=load(base/'village-backfill-queue.json')['tasks']
tasks=[r['id'] for r in q if r['year']==2026 and r['office']=='mayor' and r['ballot']=='regional'
       and r.get('townCode') in {u['townCode'] for u in units.values()}]
m={'status':'candidate_only','verifiedMain':main_sha,'electionDate':day,'nature':'regular',
   'sourceResearchPR':815,'existingMappingPR':787,'countyCode':code,
   'checked':{'stations':len(records),'knownVillages':len(units),'towns':len(subtotals),'voteCells':len(vote_rows),
              'stationStatisticsCells':len(records)*4},
   'origin':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','zipSha256':expected_sha,'member':member,
             'memberSha256':sha256(raw).hexdigest(),'sheet':sheet.name,'candidateHeaderExcelRow':3,
             'candidateColumnsById':header,'variantVillageLabels':labels},
   'comparisonOnly':{p.name:digest(p) for p in shards},
   'baseline':{p:digest(base/p) for p in ('68000.json','history-2026.json','village-2026-precincts.json',
                                        'village-precinct-intake.json','village-backfill-queue.json')},
   'relatedVillageTasksNoClosure':sorted(set(tasks)),
   'candidates':archive_csv('taoyuan-candidate-votes.csv.gz',
          ('county_code','election_date','office','ballot','district_id','station','ballot_number',
           'candidate_id','votes','source_excel_row'),vote_rows),
   'supportOnly':archive_csv('taoyuan-station-controls.csv.gz',
          ('county_code','station','baseline_village_unit_id','town_original','village_original',
           'registered_voters','ballots_cast','valid_votes','invalid_votes','source_excel_row',
           'prior_cec_page','prior_cec_page_sha256'),control_rows),
   'remaining':['主 Chat 独立复验及审核；正式逐所清单未接入。',
                'CEC 的 XLS 与网页同属同一计票体系；不计为独立三源核验。',
                '不补写村里边界、辖邻或其他票种。']}
(output/'taoyuan-intake-manifest.json').write_text(
    json.dumps(m,ensure_ascii=False,sort_keys=True,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'checked':m['checked'],'memberSha256':m['origin']['memberSha256'],'labelVariants':len(labels),
                  'relatedTasks':len(tasks)},ensure_ascii=False))
