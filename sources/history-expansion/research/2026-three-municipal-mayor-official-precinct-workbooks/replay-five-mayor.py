"""Reconcile pinned research CSVs, official workbooks and main. No production writes."""
import csv
import gzip
import io
import json
import re
import sys
import tarfile
import zipfile
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path

import xlrd
from lxml import html

ROOT, OUT = map(Path, sys.argv[1:3])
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
    data=read(ROOT/'base/assets/history-2026.json')
    before=read(ROOT/'shards/0929.json')
    current=read(ROOT/'base/reports/village-precinct-intake.json')
    other=read(ROOT/'shards/precincts.json')
    assert not any(d['id'].startswith('2026-mayor') for d in current['datasets'])
    assert not any(r['office']=='mayor' and r['code'] in CITIES for r in other['batches'])
    out={'status':'candidate_only','electionDate':DATE,'office':'mayor','ballot':'regional',
         'officialZip':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','sha256':ARCHIVE_SHA},
         'baseline':sys.argv[3], 'priorResearchHeads':{p:sys.argv[4+i] for i,p in enumerate(('814','815','816','817'))},
         'cities':{},'exception':None,
         'remaining':['主 Chat 独立验收和正式逐所导入','不更新村里或上级正式数据','不认定准确历史边界、独立三源或任务结案']}
    OUT.mkdir()
    with zipfile.ZipFile(ROOT/'all.zip') as z:
        for co,(station_n,unit_n) in CITIES.items():
            file=ROOT/'shards'/f'{co}.json'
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
    (OUT/'five-mayor-replay.json').write_text(json.dumps(out,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(out['totals'])

if __name__=='__main__':
    main()
