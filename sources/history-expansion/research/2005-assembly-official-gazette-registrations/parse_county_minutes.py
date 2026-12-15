"""Reproduce research TSV from local copy of Miaoli EC minutes PDF (see handoff)."""
import csv
import io
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

EXPECTED = [50,22,4,31,83,26,1,150,3,147,149,20]
PATTERN = re.compile(r'(\d+)\s*號([^\n]+?)登記之候選人計\s*(\d+)\s*人,名單如下:')

def rows(pdf):
    text = subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True)
    pages=unicodedata.normalize('NFKC',text).split('\f')
    clean='\f'.join(re.sub(r'^[ \t]*(?:苗栗縣選舉委員會|\d+)[ \t]*$', '', p, flags=re.M) for p in pages)
    matches=list(PATTERN.finditer(clean))
    assert [int(m.group(1)) for m in matches] == list(range(1,13))
    for m,count in zip(matches,EXPECTED,strict=True):
        number,party,expected=m.groups()
        block=clean[m.end():].split('。',1)[0]
        start=clean[:m.end()].count('\f')+1
        tokens=re.split(r'、(?![^()]*\))',re.sub(r'\s+','',block))
        assert len(tokens)==int(expected)==count
        names=set()
        for i,t in enumerate(tokens,1):
            parts=re.fullmatch(r'([^()]+)(?:\(([^()]*)\))?',t)
            assert parts is not None, t
            name,mark=parts.groups()
            assert name not in names and len(name)<30
            names.add(name)
            yield [int(number),re.sub(r'\s+','',party),i,name,mark or '',start,start+block.count('\f')]

if __name__=='__main__':
    target=sys.argv[2] if len(sys.argv)>2 else '-'
    cols=['list_number','list_name','rank_in_county_minutes','name','markers_as_printed','list_pdf_page_start','list_pdf_page_end']
    out=io.StringIO()
    w=csv.writer(out,delimiter='\t',lineterminator='\n')
    w.writerow(cols)
    w.writerows(rows(Path(sys.argv[1])))
    if target=='-':
        sys.stdout.write(out.getvalue())
    else:
        Path(target).write_text(out.getvalue())
