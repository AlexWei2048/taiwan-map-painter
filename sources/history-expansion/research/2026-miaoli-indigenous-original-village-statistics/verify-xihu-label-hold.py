"""Replay #917's single Miaoli hold against an exact main shard and official workbook.
Usage: python verify-xihu-label-hold.py /path/to/replay-917.zip /path/to/10005.json
"""
import gzip, hashlib, json, sys, zipfile
from pathlib import Path
import xlrd
def sha(b): return hashlib.sha256(b).hexdigest()
artifact, main_file = (Path(x) for x in sys.argv[1:])
root=Path(__file__).resolve().parent
a=artifact.read_bytes()
assert sha(a)=='4e8bc96019dba4b12b4807f2963b5ae8cb76e193fba516c1afac56b7d348da54'
with zipfile.ZipFile(artifact) as z:
    h=z.read('held-overlaps.json')
assert sha(h)=='97a9cb886948e3fdbff50b2ca3e1096db859418fd13790626d41f71191894462'
[held]=json.loads(h)
u=held['unit']
assert u['taskId']=='village:2026-council-plains:10005:10005140'
assert u['researchHead']=='5e86dcff9758c7c81b2f3499c3416b0a8aec8ea2'
raw=main_file.read_bytes()
assert sha(raw)=='d17a2a531e135d6174d0cf8b6c38d244d69a2a812414a50856d6b0be236ed5b5'
d=json.loads(raw)
[old]=[v for v in d['units'] if v['id'] in held['existingMappedIds']]
assert old['contestId']==u['contestId'] and old['townOfficial']==u['townOfficial']
k='candidate-miaoli-reporting-plains.json.gz'
match=[x for x in json.loads(gzip.decompress((root/k).read_bytes()))['units'] if x['reportingKey']==u['reportingKey']]
assert match==[{k:v for k,v in u.items() if k not in ('researchHead','researchPR')}]
b=gzip.decompress((root/'cec-miaoli-table-3-2.xls.gz').read_bytes())
assert sha(b)==u['workbookSha256']
sheet=xlrd.open_workbook(file_contents=b).sheet_by_name('第7選舉區')
fields={'registered_voters':11,'ballots_cast':7,'valid_votes':5,'invalid_votes':6}
id_by_no={x['number']:x['id'] for x in d['candidates']}
assert len(id_by_no)==2
def read(row, last):
    first=sheet.row_values(row-1)
    vv={id_by_no[sheet.cell_value(2,col).splitlines()[0]]:int(first[col]) for col in (3,4)}
    stats={k:int(first[col]) for k,col in fields.items()}
    lines=[sheet.cell_value(i-1,1) for i in range(row,last+1)]
    assert sum(vv.values())==stats['valid_votes']
    return dict(rows=list(range(row,last+1)), station=first[2].zfill(4), rawLabelLines=lines,statistics=stats,candidateVotes=vv)
single=read(178,178); group=read(181,183)
assert single['statistics']==u['statisticsAfter'] and single['candidateVotes']==u['candidateVotesControlOnly']
assert single['rawLabelLines']==u['originalMembers'] and single['station']==u['stationEvidence'][0]['station']=='0156'
assert group['statistics']==old['statistics'] and group['candidateVotes']==dict(old['votes'])
assert old['stationIds']==[group['station']]==['0159']
printed=set(old['printedVillageLabels']); labels=set(u['originalMembers'])
assert printed&labels=={'三湖村'} and set(old['stationIds']).isdisjoint([single['station']])
assert [x.rstrip('、') for x in group['rawLabelLines']]==['龍洞村','湖東村','二湖村']
receipt=dict(artifactId=16724178295,artifactSha256=sha(a),heldSha256=sha(h),
    reviewHead='bc3d375c24ad3c70697c8ee62ecb5bb51fb0d7a2',researchHead=u['researchHead'],
    main='0d95edd83047a4998d5fd401f8c6cf4339037c4e',mainPath='assets/village-elections/2026-council-plains/10005.json',
    mainFileSha256=sha(raw), taskId=u['taskId'], reportingKey=u['reportingKey'], workbookSha256=sha(b),
    officialSheet=sheet.name, candidateOriginal=single, officialOriginalForMappedStation=group,
    production={'id':old['id'],'printedVillageLabels':old['printedVillageLabels'],'stationIds':old['stationIds'],
                'statistics':old['statistics'],'stationEvidenceSourcePR':752,'stationEvidenceMappingSheetRow':53,
                'sanhuSupportingRow':55},
    overlap={'stationIds':[],'labels':sorted(printed&labels)}, disposition='hold_separate_original_zero_label_collision_non_additive',
    rationale='原印0156单独明确为零；正式0159按票种设所表保留四村合报，所别不重合。命中的是三湖村标签，不代表同一个计票所或相同统计范围。保留正式四村合报，不替换、不拆票、不把零值当作全村统计，本轮维持隔离。')
print(json.dumps(receipt,ensure_ascii=False,indent=2,sort_keys=True))
