"""Extract official provisional council ST turnout tables; never extract candidate votes."""
import concurrent.futures, hashlib, html, json, pathlib, re, sys, urllib.request
BASE="https://vote.cec.gov.tw/2026-local/zh-TW/ST"
def parse(code, num):
    url=f'{BASE}/{code}{num:02}0000000000.html'
    with urllib.request.urlopen(url,timeout=18) as f: data=f.read()
    content=data.decode('utf-8-sig')
    title=[re.sub(r'<[^>]*>','',x).strip() for x in re.findall(r'<b>(.+?)</b>',content,re.S)]
    assert len(title)==1 and re.search(fr'第0?{num}選舉區(?:\([^)]*\))?\s+選舉概況',title[0]),(url,title)
    def clean(v):return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]*>',' ',v))).strip()
    rows=[[clean(v) for v in re.findall(r'<t[hd]\b[^>]*>(.*?)</t[hd]>',row,re.S|re.I)] for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>',content,re.S|re.I)]
    assert rows[0]==['行政區','選舉人數','投票數','有效票數','無效票數','投票率%'] and rows[1][0]=='總計', (url,rows[:2])
    def counts(r):
        assert len(r)==6 and all(re.fullmatch(r'[0-9,]+',t) for t in r[1:5]),(url,r)
        a,b,c,d=(int(t.replace(',','')) for t in r[1:5])
        assert 0<=c<=b<=a and c+d==b,(url,r)
        return [a,b,c,d]
    totals=counts(rows[1])
    out={r[0]:counts(r) for r in rows[2:]}
    assert len(out)==len(rows)-2 and out and list(map(sum,zip(*out.values())))==totals,(url,totals,out)
    return dict(contest_id=f'council:{code}:{num:02}', title=title[0], url=url, sha256=hashlib.sha256(data).hexdigest(), district=totals, towns=out)

def county_overview(code, records):
    url = f'{BASE}/{code}000000000000.html'
    with urllib.request.urlopen(url, timeout=18) as f:
        data = f.read()
    content = data.decode('utf-8-sig')
    title, = re.findall(r'<b>(.+?)</b>', content, re.S)
    assert title.endswith(' 選舉概況')
    def clean(v):
        return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]*>', ' ', v))).strip()
    rows = [[clean(v) for v in re.findall(r'<t[hd]\b[^>]*>(.*?)</t[hd]>', row, re.S | re.I)]
            for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', content, re.S | re.I)]
    assert rows[0] == ['選舉區', '選舉人數', '投票數', '有效票數', '無效票數', '投票率%']
    prefix = title.removesuffix(' 選舉概況')
    expected = {r['contest_id'][-2:]: r for r in records}
    districts = {}
    for row in rows[1:]:
        m = re.fullmatch(r'第([0-9]+)選舉區(?:\((?:平地|山地)原住民\))?', row[0])
        assert m and len(row) == 6 and all(re.fullmatch(r'[0-9,]+', x) for x in row[1:5])
        num = f'{int(m.group(1)):02}'
        assert num not in districts
        proof = expected[num]
        counts = [int(v.replace(',', '')) for v in row[1:5]]
        assert proof['title'] == f'{prefix} {row[0]} 選舉概況' and counts == proof['district']
        districts[num] = counts
    assert districts.keys() == expected.keys()
    return dict(code=code, title=title, url=url, sha256=hashlib.sha256(data).hexdigest(), districts=districts)


if __name__ == '__main__':
    # By default replay the initial twenty districts. The optional wider replay
    # reads only the other 18 jurisdictions, not those already proven separately.
    remaining = len(sys.argv) == 3 and sys.argv[2] == '--remaining'
    if remaining:
        counts = {'09007':4,'09020':3,'10002':13,'10004':14,'10005':8,'10008':8,'10009':8,
                  '10010':7,'10013':16,'10014':16,'10015':10,'10016':6,'10017':9,'10018':7,
                  '10020':2,'63000':8,'66000':17,'68000':14}
        pairs = [(code, i) for code, end in counts.items() for i in range(1, end+1)]
    else:
        pairs = [('10007', i) for i in range(1, 11)]
        pairs += [('67000', i) for i in range(1, 14) if i not in {6, 7, 10}]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        records = list(pool.map(lambda args: parse(*args), pairs))
        if remaining:
            by_code = {code: [r for r in records if r['contest_id'].split(':')[1] == code] for code in counts}
            overviews = list(pool.map(lambda code: county_overview(code, by_code[code]), counts))
    doc = dict(schemaVersion=2 if remaining else 1, year=2026, publication='provisional',
               fields=['registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes'],
               source_index=BASE.split('/zh-TW')[0]+'/assets/def/tree-compiled.2026-local.min.json')
    if remaining:
        proof_path = pathlib.Path(__file__).resolve().parents[1] / 'sources/election-2026/results-staging/single-town-council-derived-20261129.json'
        whole_candidates = {r['district_id']: r['town'] for r in json.loads(proof_path.read_text(encoding='utf8'))['records']}
        doc.update(county_overviews=overviews,
                   boundary_source='https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032154/ch02/type3/gov15/num2/Eg.htm',
                   whole_towns={r['contest_id']: whole_candidates[r['contest_id']] for r in records
                                if r['contest_id'] in whole_candidates and len(r['towns']) == 1})
    doc['records'] = records
    options = {'separators': (',', ':')} if remaining else {'indent': 2}
    pathlib.Path(sys.argv[1]).write_text(json.dumps(doc, ensure_ascii=False, **options)+'\n', encoding='utf-8')
    print(len(records), sum(len(r['towns']) for r in records))
