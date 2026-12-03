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

if __name__ == '__main__':
    # Keep already connected whole-town Tainan profiles on their original source.
    pairs = [('10007', i) for i in range(1, 11)]
    pairs += [('67000', i) for i in range(1, 14) if i not in {6, 7, 10}]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        records = list(pool.map(lambda args: parse(*args), pairs))
    doc = dict(schemaVersion=1, year=2026, publication='provisional',
               fields=['registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes'],
               source_index=BASE.split('/zh-TW')[0]+'/assets/def/tree-compiled.2026-local.min.json',
               records=records)
    pathlib.Path(sys.argv[1]).write_text(json.dumps(doc, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(len(records), sum(len(r['towns']) for r in records))
