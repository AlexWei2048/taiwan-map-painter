"""Verify/reproduce Yunlin 2026 township-chief returns from local official PDF."""
import csv, hashlib, io, json, re, subprocess, sys
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

HERE=Path(__file__).resolve().parent
STAT='valid_votes invalid_votes ballots_cast issued_not_cast issued unused registered_voters'.split()
VOTES=[f'vote_{n}' for n in range(1,5)]
STATION=re.compile(r'^\s+(\S+)\s+(\d{4})\s+([\d,.\s]+)$')
TOWN=re.compile(r'^(\S+?[鄉鎮市])\s+([\d,.\s]+)$')
MAP=str.maketrans('鄉鎮臺東庫羅內勢崙長麥','乡镇台东库罗内势仑长麦')

def read_values(raw,k):
    *whole,rate=raw.split()
    assert len(whole)==k+7 and re.fullmatch(r'\d+\.\d{2}',rate)
    x=list(map(lambda n:int(n.replace(',','')),whole))
    valid,invalid,cast,unsubmitted,issued,unused,registered=x[k:]
    assert min(x)>=0 and sum(x[:k])==valid and valid+invalid==cast and cast+unsubmitted==issued and issued+unused==registered
    assert Decimal(rate)==(Decimal(cast)*100/registered).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
    return x[:k]+[None]*(4-k)+x[k:],rate

def main(pdf,baseline):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()=='2c8424c927872bcdcd7148b99321f9e6c46781652575c2a03ae254ed74c56a2f'
    pages=subprocess.check_output(['pdftotext','-f','129','-l','161','-layout',str(pdf),'-'],text=True).split('\f')
    assert len(pages)==34 and not pages[-1].strip()
    d=json.loads(baseline.read_text())
    contests={r['district_name']:r for r in d['contests'] if r['election_id']=='2026-township' and r['county_name']=='云林县'}
    assert len(contests)==20
    rows=[]; subtotals={}; groups=defaultdict(list); rosters={}; cur=None
    for page,content in enumerate(pages[:-1],129):
        assert '縣表3-3' in content
        lines=content.splitlines()
        ballots=[int(n) for n in re.findall(r'（(\d+)）',lines[5])]
        assert ballots==list(range(1,len(ballots)+1)) and 1<=len(ballots)<=4
        k=len(ballots)
        ending=next(i for i,l in enumerate(lines[7:],7) if re.match(r'^\s+開\s+',l))
        names=[l.strip() for l in lines[7:ending] if l.strip()]
        assert len(names)==k,(page,names)
        for line in lines:
            if m:=TOWN.fullmatch(line):
                cur=m[1]
                assert cur not in subtotals
                contest=contests[cur.translate(MAP)]
                cid=contest['contest_id']
                cands=sorted([c for c in d['candidacies'] if c['contest_id']==cid],key=lambda c:int(c['ballot_number']))
                assert [(int(c['ballot_number']),c['candidate_name_official']) for c in cands]==list(zip(ballots,names)),(cur,cands,names)
                rosters[cur]={'contest_id':cid,'page':page,'candidates':[{'ballot_number':n,'name_original':c['candidate_name_official'],'candidacy_id':c['candidacy_id']} for n,c in zip(ballots,cands)]}
                v,_=read_values(m[2],k)
                assert [c['votes'] for c in cands]==v[:k],cur
                assert all(contest[key]==v[4+STAT.index(key)] for key in ('valid_votes','invalid_votes','ballots_cast','registered_voters')),cur
                subtotals[cur]=v
            elif m:=STATION.fullmatch(line):
                assert cur and names==[x['name_original'] for x in rosters[cur]['candidates']]
                village,pid=m.group(1,2)
                assert village.endswith(('村','里')) and not any(c in village for c in '、／/＋+，,及')
                v,rate=read_values(m[3],k)
                cid=rosters[cur]['contest_id']
                rows.append([page,cid,cur,village,pid,*v,rate])
                groups[(cid,cur,village)].append((pid,v))
    assert [r[4] for r in rows]==[f'{n:04d}' for n in range(1,639)]
    assert len(subtotals)==20
    def add(vectors):
        return [None if all(n is None for n in col) else sum(col) for col in zip(*vectors)]
    villages=[[*key,'|'.join(pid for pid,_ in parts),*add([v for _,v in parts])] for key,parts in groups.items()]
    for t,v in subtotals.items():
        assert add([r[4:] for r in villages if r[1]==t])==v,t
    stats=add([v[4:] for v in subtotals.values()])
    cells=sum(sum(v is not None for v in row[5:9]) for row in rows)
    def output(name,value):
        path=HERE/name
        if '--write' in sys.argv: path.write_text(value,encoding='utf-8')
        else: assert path.read_text(encoding='utf-8')==value,name
    def csv_out(name,header,data):
        f=io.StringIO(newline='')
        w=csv.writer(f,lineterminator='\n'); w.writerow(header); w.writerows(data)
        output(name,f.getvalue())
    csv_out('precincts.csv',['page','contest_id','town_original','village_original','precinct',*VOTES,*STAT,'turnout_percent'],rows)
    csv_out('village-derived.csv',['contest_id','town_original','village_original','precincts',*VOTES,*STAT],villages)
    output('candidate-key.json',json.dumps(rosters,ensure_ascii=False,indent=2)+'\n')
    print(f'PASS {len(rows)} stations, {len(villages)} derived village units, {cells} precinct candidate cells, {len(rows)*4} core fields; {sum(len(x["candidates"]) for x in rosters.values())} candidate and 80 core town totals match main; county research totals {dict(zip(STAT,stats))}')

if __name__=='__main__':
    main(*map(Path,sys.argv[1:3]))
