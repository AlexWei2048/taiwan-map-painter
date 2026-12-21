import collections, hashlib, json, pathlib, re, subprocess
SPECS={
 'penghu': ('penghu-2018-4.pdf','3f3308cc846ca232da9bff1bd7bb23fcb2b0d753cba37a3491cde32c5aa89586',4,7,['馬公市','湖西鄉','白沙鄉','西嶼鄉','望安鄉','七美鄉']),
 'kinmen': ('kinmen-2018-3.pdf','4a86e2849e8beeb8ea2cf971eb2ded945af8333ae2a00feaca639c8707f40468',3,6,['金城鎮','金寧鄉','金湖鎮','金沙鎮','烈嶼鄉','烏坵鄉'])
}
for region,(path,fingerprint,last,n,towns) in SPECS.items():
    p=pathlib.Path(path)
    assert hashlib.sha256(p.read_bytes()).hexdigest()==fingerprint
    pages=subprocess.check_output(['pdftotext','-f','1','-l',str(last),'-layout',path,'-'],text=True).split('\f')
    village=collections.defaultdict(list)
    town=None
    parents={}
    for page,part in enumerate(pages,1):
        for line in part.splitlines():
            cols=re.split(r' {2,}',line.strip())
            if len(cols)<n+8: continue
            label=cols[0]
            if label not in towns and not label.endswith(('村','里')):continue
            fields=cols[1:]
            station=None
            if region=='kinmen' and label not in towns:
                station=fields.pop(0)
                if not re.fullmatch(r'\d{4}',station): raise ValueError((page,cols))
            try:
                assert len(fields)==n+8,(page,label,len(fields),fields)
                pct=float(fields.pop())
                v=[int(re.sub(r'[, ]','',x)) for x in fields]
            except Exception as exc:raise ValueError((label, fields)) from exc
            votes=v[:n];valid,invalid,ballots,issued_not_cast,issued,unused,electors=v[n:]
            assert sum(votes)==valid and valid+invalid==ballots and ballots+issued_not_cast==issued and issued+unused==electors
            assert abs((100*ballots/electors if electors else 0)-pct)<.011
            row=[*votes,electors,ballots,valid,invalid]
            if label in towns:
                assert label not in parents
                town=label;parents[town]=row
            else:
                assert town
                village[town,label].append(dict(page=page,station=station,values=row))
    assert set(parents)==set(towns),(region,parents.keys())
    for town,parent in parents.items():
        assert list(map(sum,zip(*(r['values'] for (t,v),rs in village.items() if t==town for r in rs))))==parent,(region,town)
    totals=list(map(sum,zip(*parents.values())))
    units=[dict(town=t,village=v,values=list(map(sum,zip(*(r['values'] for r in rs)))),witnesses=rs) for (t,v),rs in village.items()]
    assert len(units)=={'penghu':96,'kinmen':37}[region],list(village)
    if region=='kinmen':
        ids=[r['station'] for rs in village.values() for r in rs]
        assert ids==[str(i).zfill(4) for i in range(1,len(ids)+1)],ids
        assert totals==[23520,832,403,22719,1389,366,117913,50419,49229,1190]
    json.dump(dict(region=region,originalSha256=fingerprint,parents=parents,totals=totals,units=units),open(region+'.json','w'),ensure_ascii=False,indent=2)
    print(region, len(units),sum(len(rs) for rs in village.values()),totals)
