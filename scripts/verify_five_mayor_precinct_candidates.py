"""Main Chat reviewed replay of #817 five mayor candidate packages. Read-only, no production writes."""
import csv
import gzip
import io
import json
import re
import sys
import shutil
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
import tarfile
import zipfile
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path

import xlrd
from lxml import html

BASE='45cc1b825c298e40649c4dead1d0473e5d9d07f0'
RESEARCH_HEAD='6b381dcf1897e5ab4a163411275b1beb94b99140'
EXPECTED=json.loads(r'''{"ballot":"regional","baseline":"595d304863c979d0d446ab2e885d4c3e0b757838","cities":{"63000":{"controls":{"path":"63000-station-controls.csv.gz","rows":1790,"sha256":"7f1db72bb6e81029a33103f1e23e1fdca65b2903e3f419a8684f89e45b22cab3"},"officialArchivedHtmlStations":158,"originalWorkbook":{"member":"全國投開票所一覽表/計票/63000臺北市/縣表3-1-63000(臺北市)-115年臺北市縣市長選舉候選人在各投開票所得票數一覽表.xls","sha256":"9e0d92e2b049d592ca8c2b5e44e2f3a9a904507ecaae3c3f8f07fb925141d1c7","sheet":"臺北市"},"researchPackages":[{"controls":"taipei-station-controls.csv.gz","controlsSha256":"bc3b7e163cfaea6c35d0dd530ada9edcf62f411eb9f042e39ab0130a4fe5efb2","pr":814,"stations":1632,"votes":"taipei-candidate-votes.csv.gz","votesSha256":"9558deea1fa98ffd1fa7946779093468325eb40ec1921822fbe2895676105e73"}],"stations":1790,"townsReconciled":12,"villageBaselineSha256":"b2a43ea0535078a65fad40b6097c8e3c0d481e22f3c5714e46e9d6c5e8f73a72","villagesReconciled":456,"votes":{"path":"63000-candidate.csv.gz","rows":10740,"sha256":"c4f47e45975a0c328920e117c44aa190726aa16b6414d2279e2d3c75f45c6038"}},"64000":{"controls":{"path":"64000-station-controls.csv.gz","rows":2089,"sha256":"8cf68c00ce0c41b8e04f3294252cbcc5adfcad3d1fea474dfd312f3505119d4f"},"officialArchivedHtmlStations":0,"originalWorkbook":{"member":"全國投開票所一覽表/計票/64000高雄市/縣表3-1-64000(高雄市)-115年高雄市縣市長選舉候選人在各投開票所得票數一覽表.xls","sha256":"71a9dda6dfbb2df64728ae2f61faa9c460240d34e1fdbcca377eb5e7307f2bc7","sheet":"高雄市"},"researchPackages":[{"controls":"seven-district-station-controls.csv.gz","controlsSha256":"63bbd40260588c68826e7fd427c2654d444a14e4d7feca2da7b81646577aae18","pr":816,"stations":682,"votes":"seven-district-candidate-votes.csv.gz","votesSha256":"12e18768309f0d63b16f15e7215d42ac33e3288f16f6e30d59f016f32f58aee6"},{"controls":"64000-station-controls.csv.gz","controlsSha256":"774c57d1beee9855cf30cc94abdef02617f8f3acbd94512d3c7eea003cb367b8","pr":817,"stations":1407,"votes":"64000-candidate-votes.csv.gz","votesSha256":"baed6ab658c1703179c5dc4f6c25aaacad70486d3a38a6b294ff21a3e73d0e5d"}],"stations":2089,"townsReconciled":38,"villageBaselineSha256":"cfc4149d0691c56ec32b25c9ac1972bce319202981b3236471d4eeab40410721","villagesReconciled":893,"votes":{"path":"64000-candidate.csv.gz","rows":10445,"sha256":"053549b122189bed2d89e2f5ae90c9a503479a70637a9fc518341bf0e7227cac"}},"66000":{"controls":{"path":"66000-station-controls.csv.gz","rows":1980,"sha256":"102446121d411f6055937478f209655f6f755a28f6953747928006ff9aedff22"},"officialArchivedHtmlStations":0,"originalWorkbook":{"member":"全國投開票所一覽表/計票/66000臺中市/縣表3-1-66000(臺中市)-115年臺中市縣市長選舉候選人在各投開票所得票數一覽表.xls","sha256":"da5b1626dfa608d2ed46d38d5cfd13daf538cc3b1783e0246c70cd047997c7fc","sheet":"臺中市"},"researchPackages":[{"controls":"66000-station-controls.csv.gz","controlsSha256":"102446121d411f6055937478f209655f6f755a28f6953747928006ff9aedff22","pr":817,"stations":1980,"votes":"66000-candidate-votes.csv.gz","votesSha256":"c9ca5ac50e41013ae9d74d51fab3d619b2a06246ea81ac8907c4d492169aab6a"}],"stations":1980,"townsReconciled":29,"villageBaselineSha256":"1978dacdb58fa71f2daa6f88b29e11746dbce3436877e2f7f65bf452aeaec802","villagesReconciled":625,"votes":{"path":"66000-candidate.csv.gz","rows":5940,"sha256":"9b10b10d7ccb035f3131b497892a89a634fadcf623e46f78d7e7c894811da218"}},"67000":{"controls":{"path":"67000-station-controls.csv.gz","rows":1563,"sha256":"945bb26477b7b24bcb7552cf5cd654b77b43b8ef9d8303f73facbb45fb756c8a"},"officialArchivedHtmlStations":0,"originalWorkbook":{"member":"全國投開票所一覽表/計票/67000臺南市/縣表3-1-67000(臺南市)-115年臺南市縣市長選舉候選人在各投開票所得票數一覽表.xls","sha256":"c7d96766e8d0f749e206d05dde4a51e04767eaa1e7c85065fc4d25366802be76","sheet":"臺南市"},"researchPackages":[{"controls":"67000-station-controls.csv.gz","controlsSha256":"945bb26477b7b24bcb7552cf5cd654b77b43b8ef9d8303f73facbb45fb756c8a","pr":817,"stations":1563,"votes":"67000-candidate-votes.csv.gz","votesSha256":"85b3744b5d9c3212e685e8f91e23737833f1071356a2b30a9da7683db7aa5ee9"}],"stations":1563,"townsReconciled":37,"villageBaselineSha256":"109e459ab04215ff1a795f52fa90bcd07fa91594d9428d5768bde472007ebb9c","villagesReconciled":650,"votes":{"path":"67000-candidate.csv.gz","rows":6252,"sha256":"c1071f96ab9f8f79f034c679500cd113c68c360963b284478d5be2dec6f50717"}},"68000":{"controls":{"path":"68000-station-controls.csv.gz","rows":1479,"sha256":"3db9586228de4d4d223e91bad82833e82aa0b149a22905ab99f0d489e68d92bd"},"officialArchivedHtmlStations":0,"originalWorkbook":{"member":"全國投開票所一覽表/計票/68000桃園市/縣表3-1-68000(桃園市)-115年桃園市縣市長選舉候選人在各投開票所得票數一覽表.xls","sha256":"f3a06344226c6b43eb98c8e7a6d7b3ee8abe10f0f3eb40f2629073533aef0363","sheet":"桃園市"},"researchPackages":[{"controls":"taoyuan-station-controls.csv.gz","controlsSha256":"b90c967d018771352c7ef54b24dc60cb132b0c4783b1a8426fb40f51600d6350","pr":815,"stations":1479,"votes":"taoyuan-candidate-votes.csv.gz","votesSha256":"6d8b3b28321d1b0eaadfc410609bf8db9572289d28b541e28fdb88121283e2e4"}],"stations":1479,"townsReconciled":13,"villageBaselineSha256":"22441b201bea31dcbc8ffb787c54ad6f8150457337580aeee45598f5229529e6","villagesReconciled":529,"votes":{"path":"68000-candidate.csv.gz","rows":2958,"sha256":"cef920f2617f1e790b9ed7ed3aac2ce031a00ab4ba86140bd6c936dd33a51e58"}}},"electionDate":"2026-11-28","exception":{"adjudicatedVotes":{"1":1,"2":0,"3":325,"4":0,"5":353,"6":0},"officialPage":{"archive":"bundle-01.tar.gz","member":"raw/TC_63000000400000929.html","sha256":"ed79d6097f93a72e6a41160a0e66a8769b3fcc560a6b457b69efec848f8f59ee","url":"https://vote.cec.gov.tw/2026-local/zh-TW/TC/63000000400000929.html"},"originalRow":941,"originalVotes":{"1":1,"2":0,"3":325,"4":353,"5":0,"6":0},"station":"0929"},"office":"mayor","officialZip":{"sha256":"29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d","url":"https://vote.cec.gov.tw/home/assets/all.zip"},"priorResearchHeads":{"814":"fcd3fc796f68d2488b2242ca25a8dddad26a0750","815":"0dca3ae49e05860f2f36a09c82200b0387932592","816":"cc13ec82e02e1991545fad6c49ad6484501c48c7","817":"6ffda6fc44ad721522a0dcec6bbd4dbdbedfd082"},"remaining":["主 Chat 独立验收和正式逐所导入","不更新村里或上级正式数据","不认定准确历史边界、独立三源或任务结案"],"status":"candidate_only","taipeiSupplemental":{"path":"taipei-zhongshan-canonical.csv.gz","rows":948,"sha256":"b4bddc2eb0ccddfdd31615c77d14852fee648b6a70374ab7b8c95021b12301af"},"totals":{"candidateCells":36335,"stations":8901,"townsReconciled":129,"villagesReconciled":3153}}''')
CHECKOUT=Path(__file__).resolve().parents[1]
ROOT=CHECKOUT/'artifacts/five-mayor-input'
OUT=CHECKOUT/'artifacts/five-mayor-candidate'
CITIES = {'63000': (1790,456), '64000': (2089,893), '66000': (1980,625),
          '67000': (1563,650), '68000': (1479,529)}
PARTS = {'63000': [(814,'taipei',1632)], '64000': [(816,'seven-district',682),(817,'64000',1407)],
         '66000': [(817,'66000',1980)], '67000': [(817,'67000',1563)], '68000': [(815,'taoyuan',1479)]}
FIELDS = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
ARCHIVE_SHA = '29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
DATE = '2026-11-28'

def read(p):
    blob = p.read_bytes()
    return json.loads(gzip.decompress(blob) if p.suffix == '.gz' else blob)

def rows(p):
    return list(csv.DictReader(io.StringIO(gzip.decompress(p.read_bytes()).decode('utf-8-sig'))))

def h(blob):
    return sha256(blob).hexdigest()

def n(value):
    return int(str(value).replace(',', ''))

def write_csv(path, header, values):
    b = io.StringIO(newline='')
    writer = csv.writer(b, lineterminator='\n')
    writer.writerow(header)
    writer.writerows(values)
    path.write_bytes(gzip.compress(b.getvalue().encode(), mtime=0))
    return {'path': path.name, 'rows': len(values), 'sha256': h(path.read_bytes())}

def archived_zs(roster):
    source, = (ROOT/'base/sources').rglob('2026-taipei-mayor-village-returns')
    index = read(source/'official-page-index.json.gz')
    stats = [x for x in read(source/'station-statistics.json.gz') if x['townCecId']=='040']
    assert len(stats)==158
    files = {x['station']:x['candidatePage'] for x in stats}
    originals = {}
    for archive in sorted(source.glob('bundle-*.tar.gz')):
        with tarfile.open(archive) as tf:
            for f in tf.getmembers():
                if f.isfile() and Path(f.name).name in files.values():
                    name = Path(f.name).name
                    assert name not in originals
                    originals[name] = (archive.name, f.name, tf.extractfile(f).read())
    assert len(originals)==158 and set(files.values())==originals.keys()
    out={}
    for row in stats:
        sid, name = row['station'], row['candidatePage']
        archive, member, b = originals[name]
        info = index[name]
        assert h(b)==info['sha256'] and info['url'].endswith('/TC/'+name[3:])
        page=html.fromstring(b.decode('utf-8-sig'))
        title=page.xpath('string(//*[@id="vote-table-header"]//b)').strip()
        assert all(x in title for x in ('臺北市','中山區','直轄市長選舉','候選人得票數')),title
        cells=[[td.text_content().strip() for td in tr.xpath('./td')] for tr in page.xpath('//tbody/tr')]
        assert len(cells)==len(roster) and all(len(x)==7 for x in cells)
        voted={n(c[1]): n(c[4]) for c in cells}
        assert voted.keys()==roster.keys()
        assert {roster[k]:v for k,v in voted.items()}==row['candidateVotes']
        out[sid]=(voted, row['statistics'], dict(url=info['url'],sha256=info['sha256'],archive=archive,member=member))
    return out

def main():
    assert h((ROOT/'all.zip').read_bytes())==ARCHIVE_SHA
    assert EXPECTED['officialZip']['sha256']==ARCHIVE_SHA
    data=read(ROOT/'base/assets/history-2026.json')
    before=read(ROOT/'shards/0929.json')
    current=read(ROOT/'base/reports/village-precinct-intake.json')
    other=read(ROOT/'shards/precincts.json')
    assert not any(d['id'].startswith('2026-mayor') for d in current['datasets'])
    assert not any(r['office']=='mayor' and r['code'] in CITIES for r in other['batches'])
    out={'status':'candidate_only','electionDate':DATE,'office':'mayor','ballot':'regional',
         'officialZip':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','sha256':ARCHIVE_SHA},
         'baseline':BASE, 'priorResearchHeads':EXPECTED['priorResearchHeads'],
         'cities':{},'exception':None,
         'remaining':['主 Chat 独立验收和正式逐所导入','不更新村里或上级正式数据','不认定准确历史边界、独立三源或任务结案']}
    OUT.mkdir(parents=True)
    with zipfile.ZipFile(ROOT/'all.zip') as z:
        for co,(station_n,unit_n) in CITIES.items():
            file=ROOT/'shards'/f'{co}.json'
            assert h(file.read_bytes())==EXPECTED['cities'][co]['villageBaselineSha256'],co
            shard=read(file)
            assert (shard['electionDate'],shard['office'],shard['ballot'],shard['countyCode'])==(DATE,'mayor','regional',co)
            roster={n(r['number']):r['id'] for r in shard['candidates']}
            units=shard['units']
            membership={sid:u for u in units for sid in u['stationIds']}
            assert len(units)==unit_n and sum(len(u['stationIds']) for u in units)==len(membership)==station_n
            frozen, controls, provenance={}, {}, []
            for pr,prefix,count in PARTS[co]:
                rdir=ROOT/f'p{pr}/sources'
                votes,=rdir.rglob(prefix+'-candidate-votes.csv.gz')
                ctrl,=rdir.rglob(prefix+'-station-controls.csv.gz')
                fixed,=[x for x in EXPECTED['cities'][co]['researchPackages'] if x['pr']==pr]
                assert (votes.name,ctrl.name,h(votes.read_bytes()),h(ctrl.read_bytes()))==(fixed['votes'],fixed['controls'],fixed['votesSha256'],fixed['controlsSha256'])
                provenance.append({'pr':pr,'votes':votes.name,'votesSha256':h(votes.read_bytes()),
                                  'controls':ctrl.name,'controlsSha256':h(ctrl.read_bytes()),'stations':count})
                newcontrols={r['station']:r for r in rows(ctrl)}
                assert len(newcontrols)==count and newcontrols.keys().isdisjoint(controls)
                controls.update(newcontrols)
                vr=rows(votes)
                assert len(vr)==count*len(roster) and {r['station'] for r in vr}==newcontrols.keys()
                for r in vr:
                    k=(r['station'],n(r['ballot_number']))
                    assert k not in frozen and r['candidate_id']==roster[k[1]]
                    assert (r['county_code'],r['election_date'],r['office'],r['ballot'],r['district_id'])==(co,DATE,'mayor','regional','00')
                    frozen[k]=(n(r['votes']),n(r['source_excel_row']))
            zs=archived_zs(roster) if co=='63000' else {}
            assert controls.keys().isdisjoint(zs) and controls.keys()|zs.keys()==membership.keys()
            member,=[x for x in z.namelist() if f'/縣表3-1-{co}' in x]
            blob=z.read(member)
            assert member==EXPECTED['cities'][co]['originalWorkbook']['member'] and h(blob)==EXPECTED['cities'][co]['originalWorkbook']['sha256'],co
            wb=xlrd.open_workbook(file_contents=blob)
            assert len(wb.sheet_names())==1
            sheet=wb.sheet_by_index(0)
            cols={n(m.group(1)):i for i,c in enumerate(sheet.row_values(2)) if (m:=re.match(r'^(\d+)\n[^\n]+\n[^\n]+$',str(c)))}
            assert roster.keys()==cols.keys()
            cols4={k:next(i for i,c in enumerate(sheet.row_values(1)) if str(c).startswith(letter+'\n'))
                   for k,letter in zip(FIELDS,('G','C','A','B'))}
            uv,us,tv,ts=[defaultdict(Counter) for _ in range(4)]
            covered=set(); diffs=[]; outv=[]; outs=[]; town=None
            for i in range(5,sheet.nrows):
                row=sheet.row_values(i)
                if row[0] and not row[2]:
                    town=row[0]
                if not re.fullmatch(r'\d+',str(row[2]).strip()):
                    continue
                sid=str(row[2]).strip().zfill(4)
                assert sid not in covered and sid in membership
                covered.add(sid)
                unit=membership[sid]
                assert town==unit['townOfficial'],(co,sid,town,unit['townOfficial'])
                four={k:n(row[c]) for k,c in cols4.items()}
                raw={k:n(row[c]) for k,c in cols.items()}
                chosen=raw
                ref={}
                if sid in zs:
                    chosen,stats,ref=zs[sid]
                    assert stats==four
                    if raw!=chosen:
                        diffs.append((sid,raw,chosen))
                        assert sid=='0929'
                        assert [raw[k] for k in sorted(roster)]==before['station_before']
                        assert [chosen[k] for k in sorted(roster)]==before['station_after']
                        out['exception']=dict(station=sid,originalRow=i+1,originalVotes=raw,adjudicatedVotes=chosen,officialPage=ref)
                else:
                    ctl=controls[sid]
                    assert {k:n(ctl[k]) for k in FIELDS}==four
                    assert n(ctl['source_excel_row'])==i+1 and ctl['baseline_village_unit_id']==unit['id']
                    assert all(frozen[sid,k]==(v,i+1) for k,v in raw.items())
                a,b,c,d=(four[k] for k in FIELDS)
                assert 0<=b<=a and b==c+d and sum(chosen.values())==c and all(v>=0 for v in chosen.values())
                keyed={roster[k]:v for k,v in chosen.items()}
                for k,v in sorted(chosen.items()):
                    outv.append([co,DATE,'mayor','regional','00',sid,k,roster[k],v,i+1,cols[k]+1,raw[k],ref.get('url',''),ref.get('sha256','')])
                outs.append([co,sid,unit['id'],town,row[1],*[four[k] for k in FIELDS],i+1])
                uv[unit['id']].update(keyed); us[unit['id']].update(four)
                tv[unit['town']].update(keyed); ts[unit['town']].update(four)
            assert covered==membership.keys()
            assert len(diffs)==(1 if co=='63000' else 0)
            for u in units:
                assert uv[u['id']]==Counter(dict(u['votes'])) and dict(us[u['id']])==u['statistics'],u['id']
            for t,votes in tv.items():
                official={r['candidateId']:r['votes'] for r in data['rows'] if r.get('candidateId') in roster.values()
                          and r['level']=='town' and r['town']==t}
                profile,=[r for r in data['townProfiles'] if r['office']=='mayor' and r['county']==shard['county'] and r['town']==t]
                assert dict(votes)==official and dict(ts[t])=={k:profile[k] for k in FIELDS},(co,t)
            county,=[r for r in data['contests'] if r['contest_id']=='mayor:'+co]
            cityvotes={r['candidacy_id']:r['votes'] for r in data['candidacies'] if r['contest_id']=='mayor:'+co}
            assert cityvotes==dict(sum(tv.values(),Counter())) and {k:county[k] for k in FIELDS}==dict(sum(ts.values(),Counter()))
            f1=write_csv(OUT/f'{co}-candidate.csv.gz',
              ['county_code','election_date','office','ballot','district_id','station','ballot_number','candidate_id','votes','source_excel_row','source_excel_column','raw_xls_votes','adjudication_url','adjudication_sha256'],outv)
            f2=write_csv(OUT/f'{co}-station-controls.csv.gz',
              ['county_code','station','baseline_village_unit_id','town_original','village_original',*FIELDS,'source_excel_row'],outs)
            out['cities'][co]=dict(stations=station_n,villagesReconciled=unit_n,townsReconciled=len(tv),votes=f1,controls=f2,
               originalWorkbook=dict(member=member,sha256=h(blob),sheet=sheet.name),villageBaselineSha256=h(file.read_bytes()),
               researchPackages=provenance,officialArchivedHtmlStations=len(zs))
    out['totals']={k:sum(r[k] for r in out['cities'].values()) for k in ('stations','villagesReconciled','townsReconciled')}
    out['totals']['candidateCells']=sum(x['votes']['rows'] for x in out['cities'].values())
    taipei = gzip.decompress((OUT/'63000-candidate.csv.gz').read_bytes()).splitlines(keepends=True)
    supplemental=[taipei[0],*(line for line in taipei[1:] if b'/TC/630000004' in line)]
    assert len(supplemental)==949
    b=gzip.compress(b''.join(supplemental),mtime=0)
    path=OUT/'taipei-zhongshan-canonical.csv.gz'
    path.write_bytes(b)
    out['taipeiSupplemental']={'path':path.name,'rows':948,'sha256':h(b)}
    assert out['totals']==EXPECTED['totals']
    # Ballot numbers are integer keys in memory and string keys in the JSON manifest.
    # Canonicalize only key representation, retaining every raw and adjudicated vote and source field.
    assert json.loads(json.dumps(out['exception'],ensure_ascii=False))==EXPECTED['exception'],out['exception']
    for co,v in out['cities'].items():
        assert v==EXPECTED['cities'][co],co
    assert out['taipeiSupplemental']==EXPECTED['taipeiSupplemental']
    out['independentReplayHead']=RESEARCH_HEAD
    out['productionWrites']=0
    out['scope']='candidate only; no new village votes, mappings or boundaries'
    (OUT/'five-mayor-replay.json').write_text(json.dumps(out,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(out['totals'])

def prepare():
    ROOT.mkdir(parents=True)
    prefix='sources/history-expansion/research'
    repo='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/'
    dirs={814:'2026-taipei-mayor-remaining-precinct-candidate-returns',815:'2026-taoyuan-mayor-precinct-candidate-returns',816:'2026-kaohsiung-mayor-precinct-candidate-returns-seven-districts',817:'2026-three-municipal-mayor-official-precinct-workbooks'}
    def copy(rel,dest):
        p=ROOT/dest
        p.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(CHECKOUT/rel,p)
    for rel in ['assets/history-2026.json','reports/village-precinct-intake.json']:
        copy(rel,'base/'+rel)
    for name in ['official-page-index.json.gz','station-statistics.json.gz',*(f'bundle-{i:02}.tar.gz' for i in range(8))]:
        rel=f'{prefix}/2026-taipei-mayor-village-returns/{name}'
        copy(rel,'base/'+rel)
    for rel,dest in [('reports/2026-taipei-mayor-0929-correction-20261202.json','0929.json'),('reports/village-2026-precincts.json','precincts.json')]:
        copy(rel,'shards/'+dest)
    tasks=[(EXPECTED['officialZip']['url'],ROOT/'all.zip',ARCHIVE_SHA)]
    for co,batch in EXPECTED['cities'].items():
        copy(f'assets/village-elections/2026-mayor-regional/{co}.json',f'shards/{co}.json')
        for part in batch['researchPackages']:
            pr=part['pr']
            for key in ('votes','controls'):
                name=part[key]
                rel=f'{prefix}/{dirs[pr]}/{name}'
                tasks.append((repo+EXPECTED['priorResearchHeads'][str(pr)]+'/'+rel,ROOT/f'p{pr}'/rel,part[key+'Sha256']))
    def fetch(job):
        url,path,digest=job
        with urlopen(Request(url,headers={'User-Agent':'island-palette-acceptance'}),timeout=180) as response:
            data=response.read()
        assert h(data)==digest,url
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(data)
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(fetch,tasks))

if __name__=='__main__':
    prepare()
    main()
