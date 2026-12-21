import collections, hashlib, json, pathlib, re, subprocess
SPECS={'pingtung':('pingtung-2018-3.pdf','094bd18e20482eeb8a017b98952efa69e2cd88ebe109866981bc79dbdb19b46d',25,3,['屏東市', '潮州鎮', '東港鎮', '恆春鎮', '萬丹鄉', '長治鄉', '麟洛鄉', '九如鄉', '里港鄉', '鹽埔鄉', '高樹鄉', '萬巒鄉', '內埔鄉', '竹田鄉', '新埤鄉', '枋寮鄉', '新園鄉', '崁頂鄉', '林邊鄉', '南州鄉', '佳冬鄉', '琉球鄉', '車城鄉', '滿州鄉', '枋山鄉', '三地門鄉', '霧臺鄉', '瑪家鄉', '泰武鄉', '來義鄉', '春日鄉', '獅子鄉', '牡丹鄉'])}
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
            if region=='pingtung' and label not in towns:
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
    assert len(units)==463,list(village)
    if region=='pingtung':
        ids=[r['station'] for rs in village.values() for r in rs]
        assert ids==[str(i).zfill(4) for i in range(1,len(ids)+1)],ids
        assert len(ids)==689
    json.dump(dict(region=region,originalSha256=fingerprint,parents=parents,totals=totals,units=units),open(region+'.json','w'),ensure_ascii=False,indent=2)
    print(region, len(units),sum(len(rs) for rs in village.values()),totals)
