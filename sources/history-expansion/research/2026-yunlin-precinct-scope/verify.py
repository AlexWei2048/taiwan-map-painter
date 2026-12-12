"""Re-run: python verify.py notice.ods amendment.pdf mayor.csv township.csv COUNCIL_DIR"""
import csv,hashlib,io,re,sys,zipfile
from collections import defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET

HERE=Path(__file__).resolve().parent

def checksum(p,sha): assert hashlib.sha256(p.read_bytes()).hexdigest()==sha

def ods_rows(ods):
    xml=ET.fromstring(zipfile.ZipFile(ods).read('content.xml'))
    rows={}
    for x in xml.findall('.//{*}table-row'):
        cells=[''.join(c.itertext()) for c in list(x)[:5]]
        if not cells: continue
        m=re.fullmatch(r'雲林縣(.+?)第(\d{4})投開票所',cells[0])
        if not m: continue
        town,pid=m.groups()
        assert len(cells)==5 and pid not in rows and cells[3].endswith(('村','里'))
        rows[pid]={'precinct':pid,'town_original':town,'village_original':cells[3],
                   'venue_baseline':cells[1],'address_baseline':cells[2],'note_baseline':cells[4]}
    assert list(rows)==[f'{i:04d}' for i in range(1,639)]
    return rows

def vote_labels(paths,village_field):
    labels={}
    for p in paths:
        with p.open(encoding='utf-8') as f:
            for r in csv.DictReader(f):
                pid=r['precinct']
                assert pid not in labels
                labels[pid]=(r['town_original'],r[village_field])
    return labels

def main(ods,amend,mayor,township,council):
    checksum(ods,'163f40c24e0854eab678323af3f4f720006d23b6e0d15583be73fe8b446101c3')
    checksum(amend,'5a5f9f3a7aaa3724dd00c5477f7d5839ef9067f57dbcec13ad4dc8a62252a792')
    rows=ods_rows(ods)
    expected={k:(v['town_original'],v['village_original']) for k,v in rows.items()}
    assert len({a[0] for a in expected.values()})==20 and len(set(expected.values()))==392
    assert vote_labels([mayor],'village_original')==expected
    assert vote_labels([township],'village_original')==expected
    assert vote_labels([council/f'd{i}-precincts.csv' for i in range(1,7)],'source_village_scope')==expected
    scopes=defaultdict(set); whole=set()
    with (HERE/'amended-0001-0063.tsv').open(encoding='utf-8') as f:
        extra=list(csv.DictReader(f,delimiter='\t'))
    assert [r['precinct'] for r in extra]==[f'{i:04d}' for i in range(1,64)]
    for r in extra:
        pid=r['precinct']; area=expected[pid]; group=r['general_neighbors_original']
        assert r['indigenous_class_original'] in {'平地原住民','山地原住民','平地/山地原住民','無'}
        if group=='全村':
            assert area not in scopes and area not in whole
            whole.add(area)
            continue
        assert area not in whole
        for item in group.split(','):
            if item=='32-':
                assert pid=='0061'
                continue  # printed open-ended range, never infer the upper endpoint
            nums=list(map(int,item.split('-')))
            area_nums=set(range(nums[0],nums[-1]+1))
            assert nums[0]>0 and area_nums and area_nums.isdisjoint(scopes[area])
            scopes[area].update(area_nums)
    buf=io.StringIO(newline='')
    writer=csv.DictWriter(buf,fieldnames=list(next(iter(rows.values()))),lineterminator='\n')
    writer.writeheader();writer.writerows(rows.values())
    if '--write' in sys.argv: (HERE/'general-village-reference.csv').write_text(buf.getvalue(),encoding='utf-8')
    else: assert (HERE/'general-village-reference.csv').read_text(encoding='utf-8')==buf.getvalue()
    print('PASS: 638 ODS scopes exactly match all three regular-return tables; 63 amendment rows,',sum(map(len,scopes.values())),'explicit neighbor values (unknown end excluded),',len(whole),'whole villages')
if __name__=='__main__': main(*map(Path,sys.argv[1:6]))
