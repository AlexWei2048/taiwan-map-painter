"""Replay the county's one-page table with pdftotext -layout returns.pdf -."""
import collections, hashlib, json, pathlib, re, subprocess, sys
p=pathlib.Path(sys.argv[1])
assert hashlib.sha256(p.read_bytes()).hexdigest() == '8b1eaba977c5ecc4931fd0aced1101121b08099b426d10cbee530c1a31a4a2b0'
rows=[]
for l in subprocess.check_output(['pdftotext','-layout',str(p),'-'],text=True).splitlines():
    m=re.match(r'^\s*(?:[白沙鄉]\s+)?(\d+)\s+(\S+村)\s+([0-9,\s]+?)\s+\d+\.\d+%\s+ok\s*$',l)
    if not m: continue
    n,v,s=m.groups()
    values=list(map(int,s.replace(',','').split()))
    assert len(values)==10
    a,b,c,valid,invalid,ballots,issued_not_cast,issued,remaining,electorate=values
    assert a+b+c==valid and valid+invalid==ballots and ballots+issued_not_cast==issued and issued+remaining==electorate
    rows.append([int(n),v,a,b,c,electorate,ballots,valid,invalid])
assert [x[0] for x in rows] == list(range(1,17))
assert list(map(sum,zip(*(x[2:] for x in rows)))) == [643,801,1881,8393,3376,3325,51]
assert {k:v for k,v in collections.Counter(x[1] for x in rows).items() if v>1} == {'赤崁村':2}
print(json.dumps(rows,ensure_ascii=False))
