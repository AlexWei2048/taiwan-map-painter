"""Extract published 2026 Yilan precinct geography (not ballot returns)."""
from collections import Counter, defaultdict
import hashlib, json, re, subprocess, sys
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

ODS='84723cc8ed17fab4fb2b131d77bf4c2627ede65ca40aeef611ef4f231afed7ac'
PDF='93b8f813bccd01738bf9bdc466069167b2ced93088c91929b8c2b2fe4388eb6f'
N={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','p':'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
AFFECTED={'0018','0074','0257','0348','0349'}
TRANSLATION=str.maketrans('蘭鄉羅東鎮蘇頭壯圍員結','兰乡罗东镇苏头壮围员结')
SRC='https://web.cec.gov.tw/api/file/'

def unpack(note):
    if note in ('全村','全里'):
        return None
    values=[]
    for n in note.replace(' ','').split(','):
        bounds=list(map(int,n.split('-')))
        assert 0<bounds[0]<=bounds[-1] and len(bounds)<=2
        values.extend(range(bounds[0],bounds[-1]+1))
    return values

def main(ods,pdf,baseline,out):
    assert hashlib.sha256(ods.read_bytes()).hexdigest()==ODS
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==PDF
    pages=subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True).split('\f')
    locator=defaultdict(list)
    for i,p in enumerate(pages,1):
        for key in re.findall(r'(?m)^\s*([0-9]{4})投開票所',p):
            locator[key].append(i)
    root=ElementTree.fromstring(ZipFile(ods).read('content.xml'))
    records=[]
    membership=defaultdict(list)
    checked=Counter()
    for rownum, row in enumerate(root.findall('.//t:table/t:table-row',N),1):
        vals=['\n'.join(''.join(z.itertext()) for z in c.findall('p:p',N)) for c in row]
        m=re.fullmatch(r'宜蘭縣(.+?)第(\d{4})投開票所', vals[0])
        if not m:
            continue
        town,number=m.groups()
        assert len(locator[number])==1 and number==f'{len(records)+1:04}'
        _,venue,address,village,raw,note,*_=vals
        n=unpack(raw)
        for key in n if n is not None else [None]:
            membership[town,village,key].append(number)
        checked[town.translate(TRANSLATION)]+=1
        records.append([number,town,venue,address,village,raw,n,note or None,
                        'superseded_values_not_recovered' if number in AFFECTED else 'august31_as_printed_no_later_verification',
                        rownum,locator[number][0]])
    assert len(records)==436 and len(checked)==12
    expected=json.loads(baseline.read_text())
    assert len(expected['precincts'])==436
    for r, b in zip(records,expected['precincts']):
        assert int(r[0])==b[0] and r[1]==b[1]
    overlaps=[dict(town=t,village=v,neighbor=n,stations=s) for (t,v,n),s in membership.items() if len(s)>1]
    mixed=[dict(town=t,village=v,neighbor=n) for t,v,n in membership if n is not None and (t,v,None) in membership]
    assert sum(r[6] is None for r in records)==105
    assert sum(r[7] is not None for r in records)==106
    data=dict(schemaVersion=1,electionDate='2026-11-28',countyCode='10002',scope='august31_as_published_not_actual_ballot_scope',
              basicNotice='https://web.cec.gov.tw/ilec/article/64288',
              sources={'ods':{'url':SRC+'9b59fe90-0265-4006-8214-af4e2d205811.ods','sha256':ODS},
                       'pdf':{'url':SRC+'e6ee94b0-cb4f-4a20-ab0e-8a278fed777a.pdf','sha256':PDF}},
              columns=['precinct','townOfficial','venue','venueAddress','generalVillage','generalNeighborhoodAsPrinted',
                       'generalNeighborhoods','indigenousNoteAug31','indigenousNoteStatus','odsRow','pdfPage'],
              villages=len({(r[1],r[4]) for r in records}), generalNeighborMentions=sum(len(r[6] or []) for r in records),
              generalOverlaps=overlaps, generalWholeAndPartialWarnings=mixed, precincts=records,
              amendment={'publishedDate':'2026-11-13','status':'listed_exact_new_values_unavailable',
                         'listing':'https://web.cec.gov.tw/ilec/article/list/8578','localMirror':'https://www.yuanshan.gov.tw/News_Content.aspx?n=5320&s=412803',
                         'affectedPrecincts':sorted(AFFECTED),'referendumPrecincts':['0018','0074','0257','0348'],
                         'referendumDifferentProcedure':True})
    content=json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n'
    if out.exists():
        assert out.read_text()==content
    else:
        out.write_text(content)
    print('PASS: 436 precinct IDs and town names match #695; 105 whole units, 106 baseline Indigenous notes')
    print('Village labels / neighborhood mentions / overlaps / whole-partial:',data['villages'],data['generalNeighborMentions'],overlaps,mixed)
if __name__=='__main__':
    main(*map(Path,sys.argv[1:5]))
