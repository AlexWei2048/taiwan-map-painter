"""Rebuild 2026 New Taipei council village returns from county Table 4-2."""
import argparse,csv,hashlib,io,json,re,subprocess
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

SHA='fef62eb9b31db940b6957a047493c1f3918f0e9509de0f511f46a969b0b294ee'
STATS='valid_votes invalid_votes ballots_cast issued_not_cast issued_ballots unused_ballots registered_voters'.split()
CORE='registered_voters ballots_cast valid_votes invalid_votes'.split()
TOWNS=set('石門區 三芝區 淡水區 八里區 林口區 五股區 泰山區 新莊區 蘆洲區 三重區 板橋區 中和區 永和區 樹林區 鶯歌區 土城區 三峽區 新店區 深坑區 石碇區 坪林區 烏來區 平溪區 瑞芳區 雙溪區 貢寮區 金山區 萬里區 汐止區'.split())
def add(rows):
    return list(map(sum,zip(*rows,strict=True)))

def parse(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==SHA
    raw=subprocess.check_output(['pdftotext','-layout','-f','40','-l','283',str(pdf),'-'],text=True)
    pages=raw.split('\f')[:-1]
    result={}
    waiting={}
    current_town={}
    for pn,p in enumerate(pages,40):
        m=re.search(r'縣表4-2.*第(\d+)選舉區',p)
        if not m:
            assert pn==283
            continue
        d=int(m[1])
        ballots=[int(x) for x in re.findall(r'（(\d+)）',p)]
        has_stats='C=A+B' in p
        lines=[]
        page_lines=p.splitlines()
        row_label=re.compile(r'^\s*([^\s\d]+(?:里、?|區))\s+([0-9,.\s%-]+)$')
        label_fragment=re.compile(r'^\s*([^\s\d]+里、?)\s*$')
        for i,line in enumerate(page_lines):
            m=row_label.match(line)
            if not m: continue
            name=m[1]
            j=i+1
            continuation_pages=[]
            while name.endswith('、') and j<len(page_lines) and (fragment:=label_fragment.fullmatch(page_lines[j])):
                name+=fragment[1]
                j+=1
            if name.endswith('、'):
                assert d in (12,13) and not any(row_label.match(z) for z in page_lines[j:]),(pn,name)
                after=pages[pn-40+2].splitlines()
                first=next(i for i,z in enumerate(after) if row_label.match(z))
                end=start=first
                while start>0 and label_fragment.fullmatch(after[start-1]):
                    start-=1
                assert start<end,(pn,name,after[first-4:first+1])
                name+=''.join(label_fragment.fullmatch(z)[1] for z in after[start:end])
                assert name.endswith('里'),(pn,name)
                continuation_pages=[pn+2]
            nums=m[2].split()
            assert len(nums)==len(ballots)+8*has_stats,(pn,name,nums,ballots)
            ints=[int(x.replace(',','')) for x in (nums[:-1] if has_stats else nums)]
            vs=dict(zip(ballots,ints[:len(ballots)],strict=True))
            stats=ints[-7:] if has_stats else None
            lines.append((name,vs,stats,nums[-1] if has_stats else None,continuation_pages))
        assert lines, pn
        if has_stats and d in waiting:
            first_page,first=waiting.pop(d)
            assert first_page+1==pn and [r[0] for r in first]==[r[0] for r in lines],(d,pn)
            batch=[]
            for (name,v0,_,_,p0),(name2,v1,stats,rate,p1) in zip(first,lines,strict=True):
                assert not v0.keys()&v1.keys()
                batch.append((name,v0|v1,stats,rate,p0+p1))
            refs=[first_page,pn]
        elif not has_stats:
            assert d not in waiting
            waiting[d]=(pn,lines)
            continue
        else:
            batch=lines
            refs=[pn]
        for name,votes,stats,rate,label_refs in batch:
            if name in TOWNS:
                current_town[d]=name
                village=None
            else:
                assert name.endswith('里'),(pn,name)
                village=name
            key=(d,current_town[d],village)
            assert key not in result,(pn,key)
            v,inv,cast,not_cast,issued,unused,reg=stats
            assert sum(votes.values())==v and v+inv==cast and cast+not_cast==issued and issued+unused==reg,(pn,key)
            assert (reg>0 and abs(Decimal(cast)*100/reg-Decimal(rate))<=Decimal('0.005')) or (reg==0 and cast==0 and rate in ['0.00','-']), (pn,key,reg,rate)
            result[key]=(votes,stats,rate,refs+label_refs)
    assert not waiting
    return result

def calculate(args):
    result=parse(args.pdf)
    profile_doc=json.loads(args.profiles.read_text())
    profiles={(int(c['contest_id'][-2:]),t['town']):t for c in profile_doc['contests'] for t in c['town_profiles']}
    archive=json.loads(args.main.read_text())
    same=[r for r in archive['rows'] if r['type']=='council' and r['county']=='新北市' and r['level']=='district']
    candidates=defaultdict(dict)
    for r in same:
        d=int(re.search(r'第(\d+)选举区',r['district'])[1])
        n=int(r['number'])
        assert n not in candidates[d]
        candidates[d][n]={'id':r['candidateId'],'name':r['name'],'votes':r['votes']}
    contests={int(c['contest_id'][-2:]):c for c in archive['contests'] if c['county_name']=='新北市' and c['election_id']=='2026-council'}
    stats_summary={}
    output=io.StringIO()
    w=csv.writer(output,lineterminator='\n')
    w.writerow(['contest_id','electorate','town_raw','reporting_unit_raw','reporting_unit_type','pdf_pages','candidate_votes_in_ballot_order',*STATS,'turnout_percent'])
    for d in sorted(set(k[0] for k in result)):
        contest=contests[d]
        ballot_order=sorted(candidates[d])
        towns=[]
        district_votes,district_stats=[],[]
        village_count=0
        merged_count=0
        vote_count=0
        for _,t,_ in (k for k in result if k[0]==d and k[2] is None):
            townrow=result[d,t,None]
            rows=[(v,r) for (dd,tt,v),r in result.items() if (dd,tt)==(d,t) and v is not None]
            votes,stats,_,pages=townrow
            assert sorted(votes)==ballot_order,(d,t,ballot_order,votes)
            assert all(sorted(r[0])==ballot_order for _,r in rows)
            assert (add([r[1] for _,r in rows]) if rows else [0]*len(STATS))==stats,(d,t)
            assert (add([[r[0][b] for b in ballot_order] for _,r in rows]) if rows else [0]*len(votes))==[votes[b] for b in ballot_order],(d,t)
            expected=profiles[d,t]
            assert all(stats[STATS.index(k)]==expected[k] for k in CORE),(d,t,stats,expected)
            assert [list(k) for k in sorted(votes.items())]==expected['numbered_votes'],(d,t,votes,expected)
            district_votes.append([votes[b] for b in ballot_order]); district_stats.append(stats)
            towns.append({'town':t,'row_count':len(rows)})
            village_count+=len(rows)
            vote_count+=len(rows)*len(ballot_order)
            merged_count+=sum('、' in v for v,_ in rows)
            shared={v for name,_ in rows if '、' in name for v in name.split('、')}
            for v,(vv,st,rate,refs) in rows:
                w.writerow([contest['contest_id'],contest['electorate'],t,v,'merged_areas' if '、' in v else ('single_village_line_with_known_shared_scope' if v in shared else 'single_village_as_printed'),'+'.join(map(str,refs)),';'.join(str(vv[b]) for b in ballot_order),*st,rate])
        assert not ({k[1] for k in profiles if k[0]==d}-{t['town'] for t in towns}),(d,towns)
        ds=add(district_stats); dv=add(district_votes)
        assert all(ds[STATS.index(k)]==contest[k] for k in CORE),(d,ds,contest)
        assert dv==[candidates[d][n]['votes'] for n in ballot_order],(d,dv,candidates[d])
        stats_summary[contest['contest_id']]=dict(electorate=contest['electorate'], ballot_order=ballot_order,candidates=candidates[d],
                    towns=towns, row_count=village_count, merged_row_count=merged_count, vote_count=vote_count, stats_count=village_count*4,
                    district_statistics=dict(zip(STATS,ds,strict=True)))
    assert len(stats_summary)==13
    assert sum(v['row_count'] for v in stats_summary.values() if v['electorate']=='regional')==1039
    assert sum(v['merged_row_count'] for v in stats_summary.values())==72
    return output.getvalue(),stats_summary

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ('pdf','main','profiles','csv','report'):p.add_argument(arg,type=Path)
    p.add_argument('--check',action='store_true')
    a=p.parse_args()
    data,summary=calculate(a)
    header,*lines=data.splitlines(keepends=True)
    chunks={f'rows-{1+i//300:02}.csv':header+''.join(lines[i:i+300]) for i in range(0,len(lines),300)}
    if a.check:
        assert {p.name:p.read_text() for p in a.csv.glob('rows-*.csv')}==chunks
        assert json.loads(a.report.read_text())['districts']==json.loads(json.dumps(summary))
        print('Verified 13 contests, 3,160 printed units including 72 combined units, and all main district/town totals.')
    else:
        a.csv.mkdir(exist_ok=True)
        for name,contents in chunks.items(): (a.csv/name).write_text(contents)
        a.report.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
