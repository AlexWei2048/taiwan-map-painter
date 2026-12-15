import csv, io, hashlib, json, re, sys
from pathlib import Path
from urllib.request import urlopen
import pdfplumber

root=Path(__file__).resolve().parent
indir=Path(sys.argv[1]) if len(sys.argv)>1 else root/'inputs'
indir.mkdir(exist_ok=True)
manifest=json.loads((root/'sources.json').read_text())
for key, obj in manifest.items():
    file=indir/key
    if not file.exists():
        with urlopen(obj['url'],timeout=45) as response: file.write_bytes(response.read())
    assert hashlib.sha256(file.read_bytes()).hexdigest()==obj['sha256'], key
tables={}
for ballot in ('plains','mountain'):
    with (indir/(ballot+'.csv')).open() as f:
        tables[ballot]={r['station']:r for r in csv.DictReader(f)}
    assert len(tables[ballot])==740
pending=None
groups=[]
header_count=0
with pdfplumber.open(indir/'roster.pdf') as pdf:
    assert len(pdf.pages)==60
    for p in pdf.pages:
        for tab in p.extract_tables():
            for rn,r in enumerate(tab,1):
                if len(r)!=9:continue
                if r[0] and '投開票所編號' in r[0]:
                    header_count+=1
                    continue
                note=r[8] or ''
                st=re.search(r'第\s*(\d{4})\s*投開票所',r[0] or '')
                if note or (pending and not st):
                    cells={'station':st[1] if st else None,'village_column':r[5] or '', 'neighborhood_column':r[6] or '', 'ballot_column':r[7] or '', 'note':note,'page':p.page_number,'table_row':rn}
                    if not st and pending and pending['station'] and note.lstrip().startswith(('(','（')):
                        pending['note']+='\n'+note
                        pending['continuation']=[p.page_number,rn]
                        pending=None
                    elif st:
                        if pending and pending['station'] is None and note.lstrip().startswith(('(','（')):
                            for k in ('note','village_column','neighborhood_column','ballot_column'):
                                cells[k]=pending[k]+'\n'+cells[k]
                            cells['continuation']=[pending['page'],pending['table_row']]
                        groups.append(cells)
                        pending=cells
                    elif note:
                        pending=cells
                elif st:
                    pending=None
assert header_count
moves=[]
for g in groups:
    if not g['note'].strip():continue
    desc=re.sub(r'\s+', '',g['note']).replace('（','(').replace('）',')')
    prev=0
    for m in re.finditer(r'\((\d{4})(平|山)\)',desc):
        words=desc[prev:m.start()]
        prev=m.end()
        source,kind=m.groups()
        n={'平':'plains','山':'mountain'}[kind]
        # Only adopt the explicit original note name, not a roadside name or a guessed label.
        village_match=re.fullmatch(r'([^()]+[里村])(平原|山原)',words)
        village=village_match[1] if village_match else None
        ref=tables[n].get(g['station']); old=tables[n].get(source)
        assert ref and old
        valid=int(ref['valid_votes']); electors=int(ref['registered_voters'])
        assert valid+int(ref['invalid_votes'])==int(ref['ballots_cast'])<=electors
        final=ref['reported_scope']
        if village is None: decision='missing_explicit_note_label'
        elif not village_match[2].startswith(kind): decision='contradictory_ballot_note'
        elif village not in re.split(r'[、,，\s]+',final):
            decision='spelling_variant_pending' if village=='崎峯村' and '崎峰村' in final else 'not_in_final_reporting_label'
        else: decision='corroborated_label_not_allocation'
        moves.append({'source_station':source,'receiving_station':g['station'],'ballot_code_from_parentheses':n,'original_note_phrase':words,'village_from_note':village,'historical_town_of_receiving_station':ref['historical_town'],'election_date':'2026-11-28','notice_page':g['page'],'notice_table_row':g['table_row'],'split_pdf_row':g.get('continuation'),'final_report_label':final,'final_report_pdf_pages':ref['source_pdf_pages'],'station_valid_votes_not_allocated':valid,'station_registered_voters_not_allocated':electors,'source_station_valid_votes_not_allocated':int(old['valid_votes']),'assessment':decision})
    if prev!=len(desc):
        moves.append({'notice_page':g['page'],'notice_table_row':g['table_row'],'receiving_station':g['station'],'unparsed_original_note':desc[prev:],'assessment':'unparsed_note_observation'})
assert len(moves)==150
assert len({(m.get('source_station'),m.get('receiving_station'),m.get('ballot_code_from_parentheses'),m.get('village_from_note')) for m in moves})==150
out=io.StringIO(newline='')
table=csv.DictWriter(out,fieldnames=list(moves[0]),delimiter='\t',lineterminator='\n')
table.writeheader(); table.writerows(moves)
encoded=out.getvalue()
expected=root/'moves.tsv' 
if '--generate' in sys.argv: expected.write_text(encoded)
else: assert expected.read_text()==encoded
from collections import Counter
print(len(groups), len(moves), Counter(x['assessment'] for x in moves), Counter(x.get('ballot_code_from_parentheses') for x in moves))
