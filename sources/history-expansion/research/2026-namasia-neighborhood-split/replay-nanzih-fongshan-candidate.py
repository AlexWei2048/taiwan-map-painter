"""Read-only evidence replay for #889. No addresses or household rows are emitted."""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile
from xml.etree import ElementTree

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('originals',type=Path)
parser.add_argument('research',type=Path)
parser.add_argument('queue',type=Path)
parser.add_argument('output',type=Path)
parser.add_argument('--main',required=True)
args=parser.parse_args()

def load(f):
    return json.loads(f.read_bytes())

def sha(p):
    h=sha256()
    with p.open('rb') as f:
        for block in iter(lambda:f.read(1<<20),b''):
            h.update(block)
    return h.hexdigest()

def page_count(p):
    t=subprocess.check_output(['pdfinfo',str(p)],text=True)
    return int(re.search(r'^Pages:\s*(\d+)',t,re.M)[1])

root=args.originals
spec=load(args.research/'nanzih-fongshan-relations.json')
known_relations={tuple(r[:5]):r for r in spec['relations']}
assert len(known_relations)==74
known_tasks={r['id'] for r in load(args.queue)['tasks']}
assert set(spec['taskIds'])<=known_tasks
roster_path=root/'cec.json'
scope_path=root/'stations.json'
assert sha(roster_path)==spec['rosterSha256']
assert sha(scope_path)==spec['stationsSha256']
roster={t['deptName']:t for t in load(roster_path)['depts']}
bydept={t['deptCode']:t for t in load(scope_path)['depts']}
groups=defaultdict(dict)
for town,expected in spec['electionDateCodes'].items():
    record=roster[town]
    villages={r['liName']:r['liCode'] for r in record['lis']}
    assert {v:villages[v] for v in expected}==expected
    assert not any(v in villages for v in spec['retiredVillages'][town])
    for v in expected:
        found={}
        for group in bydept[record['deptCode']]['lis']:
            for r in group['tboxs']:
                if r['ScopeLiName']!=v: continue
                text=r['neighbor']
                if text==v:
                    found[r['tboxNo']]={'scope':'village_label_only','officialScopeLabel':v}
                else:
                    assert re.fullmatch(r'[0-9]+(?:-[0-9]+)?(?:,[0-9]+(?:-[0-9]+)?)*',text)
                    neighbors=set()
                    for token in text.split(','):
                        edges=list(map(int,token.split('-')))
                        assert edges[0]<=edges[-1]
                        neighbors.update(range(edges[0],edges[-1]+1))
                    found[r['tboxNo']]={'scope':'explicit_neighbors','neighbors':sorted(neighbors)}
        assert found==spec['officialOrdinaryScopes'][f'{town}:{v}']
        groups[town][v]=found

on_file={}
for r in spec['relations']:
    town,old_v,old_n,new_v,new_n,station,status,_=r
    dest=groups[town][new_v]
    loc=[k for k,v in dest.items() if new_n in v.get('neighbors',[])]
    assert loc==([station] if station else []),(town,new_v,new_n,loc)
    assert {'explicit_neighbor':bool(loc),'village_label_only':any(v['scope']=='village_label_only' for v in dest.values()),
            'vacant_neighborhood':(town,new_v,new_n)==('楠梓區','清豐里',26)}[status]

ods=root/'archived-notice.ods'
assert sha(ods)=='cfad23cd734b34a4b90d694f26ac288548521a546c447ce37e47c28a99fbc469'
assert sha(root/'new-notice.ods')==sha(ods)
with ZipFile(ods) as z:
    xml=ElementTree.fromstring(z.read('content.xml'))
ns={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0',
    'p':'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
loc={}
need={'高雄市楠梓區第0472投開票所':('清豐里','2,25','26鄰空鄰'),
      '高雄市鳳山區第1526投開票所':('成功里','全里','')}
for sheet,table in enumerate(xml.findall('.//t:table',ns),1):
    for row,r in enumerate(table.findall('t:table-row',ns),1):
        cells=[' '.join(''.join(x.itertext()) for x in c.findall('.//p:p',ns)).strip()
               for c in r.findall('t:table-cell',ns)]
        if cells and cells[0] in need:
            k=cells[0]
            actual=tuple(cells[i] if len(cells)>i else '' for i in (3,4,9))
            assert k not in loc and actual==need[k],(k,actual)
            loc[k]={'sheetOrdinal':sheet,'physicalXmlRow':row,'village':actual[0],
                    'generalElectorateNeighbors':actual[1],'remark':actual[2]}
assert loc.keys()==need.keys()
assert loc['高雄市楠梓區第0472投開票所']['physicalXmlRow']==535
assert loc['高雄市鳳山區第1526投開票所']['physicalXmlRow']==1661
geo=root/'main-geography.json'
live_geo=root/'live-geography.json'
assert sha(geo)==sha(live_geo)
original_pages={}
files={}
pat=re.compile(r'調整([前後])\s+省市縣市[：:]\s*高雄市\s+鄉鎮市區[：:]\s*(\S+)\s+村里[：:]\s*(\S+)\s+鄰[：:]\s*([0-9]{1,3})\s*鄰')
for doc in spec['documents']:
    name=doc['file']
    p=root/name
    trial={'file':name,'url':doc['url'],'expectedSha256':doc['sha256'],
           'expectedPhysicalPages':doc['pages']}
    if not p.exists() or sha(p)!=doc['sha256']:
        files[name]={**trial,'status':'no_complete_matching_byte_replay'}
        continue
    n=page_count(p)
    assert n==doc['pages']
    acc=defaultdict(set)
    method=doc['method']
    if method=='text_headings':
        txt=subprocess.check_output(['pdftotext','-layout',str(p),'-'],text=True).split('\f')
        for j,content in enumerate(txt[:n],1):
            h=pat.findall(content)
            assert len(h)==2 and h[0][0]=='前' and h[1][0]=='後'
            a,b=h
            assert a[1]==b[1]==doc['town']
            assert re.search(r'調整日期\s*[:：]\s*115年7月1日',content)
            acc[(doc['town'],a[2],int(a[3]),b[2],int(b[3]))].add(j)
    elif method=='scanned_summary':
        for j,a,b,c,d in doc['transcribedRows']:
            acc[(doc['town'],a,b,c,d)].add(j)
    elif method=='scanned_headings':
        for lo,hi,a,b,c,d in doc['transcribedPageRanges']:
            acc[(doc['town'],a,b,c,d)].update(range(lo,hi+1))
    else:
        assert method=='signed_notice_only'
    observed={k:sorted(v) for k,v in acc.items()}
    expected={k:r[7][name] for k,r in known_relations.items() if name in r[7]}
    assert observed==expected,name
    original_pages[name]=observed
    files[name]={**trial,'status':'bytes_match',
                 'relationCheck':'text_heads_reextracted' if method=='text_headings' else 'existing_scan_transcription_on_identical_original',
                 'relationsLocated':len(observed)}

reviewed=[]
for k,r in sorted(known_relations.items()):
    complete=[name for name in r[7] if name in original_pages]
    reviewed.append({'town':r[0],'oldVillage':r[1],'oldNeighbor':r[2],'newVillage':r[3],'newNeighbor':r[4],
         'ordinaryPrecinctOnly':r[5],'scopeClassification':r[6],
         'replayedPagesByFile':{name:r[7][name] for name in complete},
         'remainingOriginals':[name for name in r[7] if name not in original_pages]})

frames={}
for dataset,day,town,village,id_ in spec['confirmedExistingReturns']:
    b=root/f'base-{dataset}.json';live=root/f'live-{dataset}.json'
    if dataset not in frames:
        assert sha(b)==sha(live),(dataset,'live version differs')
        frames[dataset]=(sha(b),{u['id']:u for u in load(b)['units']})
    u=frames[dataset][1][id_]
    assert u['townOfficial']==town and u['nameOfficial']==village
    stats=u['statistics']
    assert sum(v for _,v in u['votes'])==stats['valid_votes']
    assert stats['registered_voters']>=stats['ballots_cast']==stats['valid_votes']+stats['invalid_votes']
    if day==spec['electionDate']:
        assert set(u['stationIds'])==set(groups[town][village])
        assert u['cecVillageId']==spec['electionDateCodes'][town][village]
counts=Counter('all_listed_sources' if not r['remainingOriginals'] else
               'some_listed_sources' if r['replayedPagesByFile'] else 'no_listed_sources' for r in reviewed)
result={'status':'evidence_review_candidate_only','researchPR':889,'baseMain':args.main,
        'scope':'楠梓、鳳山2026-07-01里鄰調整','taskIdsContextOnly':spec['taskIds'],
        'rawInputs':list(files.values()),'documentCoverage':dict(counts),
        'sameLiveAndMainShardHashes':{k:v[0] for k,v in frames.items()},
        'confirmedExistingReturns':len(spec['confirmedExistingReturns']),
        'rerunOrdinaryScopeCounts':dict(Counter(r['scopeClassification'] for r in reviewed)),
        'electoralRoster':{'url':spec['cecRosterUrl'],'sha256':sha(roster_path)},
        'ordinaryStationScope':{'url':spec['cecOrdinaryQueryUrl'],'sha256':sha(scope_path)},
        'mainAndLiveGeographySha256':sha(geo),
        'officialNoticeOds':{'originalUrl':'https://web.cec.gov.tw/api/file/f32a6a13-5c30-4943-84b6-e88a99ea9047.ods',
            'archivedMainPath':'sources/history-expansion/research/2026-kaohsiung-mayor-village-returns/original-scope-and-csv.tar.gz',
            'archiveMember':'notice.ods','sha256':sha(ods),'observedRows':loc},
        'remaining':['历史精确边界未证明，不分摊旧票。','凤山成功里仅里级，17组仍不标逐邻所号。',
          '清丰新26邻不分配站号；ODS行535明列26邻为空，0472仅含一般2、25邻。','已有粗粒度沿革与票表不重提。'],
        'relations':reviewed}
args.output.write_text(json.dumps(result,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
print(counts,{name:row['status'] for name,row in files.items()})
