import json, re
from pathlib import Path
from collections import defaultdict
import pdfplumber

expected=json.loads(Path('fixed-source.json').read_text())
orig=defaultdict(list)
for fn in sorted(Path('.').glob('linkou-*.pdf')):
    with pdfplumber.open(fn) as doc:
        for page_no,page in enumerate(doc.pages,1):
            tables=page.find_tables()
            assert len(tables)==1,(fn.name,page_no,len(tables))
            table=tables[0]; anchor=None
            for j,row in enumerate(table.rows,1):
                if j<=2: continue
                assert len(row.cells)==5,(fn.name,page_no,j)
                def label(cell):
                    return '' if cell is None else (page.crop(cell).extract_text() or '').strip()
                old,old_n,new,new_n=[label(c) for c in row.cells[:4]]
                assert re.fullmatch(r'[\u4e00-\u9fff]+里',new) and new_n.isdecimal(),(fn.name,page_no,j)
                if old or old_n:
                    assert re.fullmatch(r'[\u4e00-\u9fff]+里',old) and old_n.isdecimal(),(fn.name,page_no,j)
                    anchor=(old,int(old_n),j)
                assert anchor is not None,(fn.name,page_no,j)
                orig[anchor[0],anchor[1],new,int(new_n)].append((fn.name,page_no,j,anchor[2]))
wanted={(row['oldVillage'],row['oldNeighborhood'],row['newVillage'],row['newNeighborhood']):[(p['file'],p['physicalPage'],p['tableRowIncludingHeaders'],p['oldCellAnchorRow']) for p in row['officialTableLocations']] for row in expected}
assert dict(orig)==wanted,(len(orig),len(wanted),len(set(orig)^set(wanted)))
assert len(orig)==155
print(json.dumps({'originals':6,'physicalPages':13,'exactScopedRelationsAndRowAnchors':len(orig),'nonAllocating':True}))
