"""Build 2026 New Taipei council plains and mountain precinct returns from official PDFs.
Usage: python verify.py s.pdf v.pdf history-2026.json town-profiles.json out [--check]
"""
import argparse,csv,hashlib,io,json,re,subprocess
from collections import Counter,defaultdict
from decimal import Decimal
from pathlib import Path
SOURCES={
 'precincts':('06d7e2a5-708a-461b-9c35-80338112d001','81a8d94c3a263ecd4c726cfd01deac0a910b7d40cad6918b6ffb916b0d104313',(293,694),'3-2'),
 'villages':('42a69eb4-8ea0-45c1-a0d3-46a7738b7747','fef62eb9b31db940b6957a047493c1f3918f0e9509de0f511f46a969b0b294ee',(119,282),'4-2')}
MAIN='d171abc65ddc3a3fe0cb1d971a6dc190b9a6c110'
STATS='valid_votes invalid_votes ballots_cast issued_not_cast issued_ballots unused_ballots registered_voters'.split()
CORE='registered_voters ballots_cast valid_votes invalid_votes'.split()
TOWNS=set('石門區 三芝區 淡水區 八里區 林口區 五股區 泰山區 新莊區 蘆洲區 三重區 板橋區 中和區 永和區 樹林區 鶯歌區 土城區 三峽區 新店區 深坑區 石碇區 坪林區 烏來區 平溪區 瑞芳區 雙溪區 貢寮區 金山區 萬里區 汐止區'.split())
NAMES='station_code contest_id town_raw reporting_scope_raw reporting_scope_status return_pdf_pages votes_in_ballot_order'.split()
ROW=re.compile(r'^\s*(\S+(?:區|里、?))\s+([\d,.]+(?:\s+[\d,.]+)*|[\d,.]+(?:\s+[\d,.]+)*\s+-)\s*$')
SKIP={str(x) for x in range(2460,2467)}

def vec(rows,n):
    return tuple(map(sum,zip(*rows,strict=True))) if rows else (0,)*n

def parse(path,kind):
    uid,digest,(lo,hi),table=SOURCES[kind]
    assert hashlib.sha256(path.read_bytes()).hexdigest()==digest
    pages=subprocess.check_output(['pdftotext','-layout','-f',str(lo),'-l',str(hi),str(path),'-'],text=True).split('\f')[:-1]
    assert len(pages)==hi-lo+1
    totals,rows,waiting,current={},{},{},{}
    for pn,p in enumerate(pages,lo):
        header=re.search(r'縣表'+table+r'.*第(\d+)選舉區',p)
        assert header and '115年11月28日' in p
        d=int(header[1]);assert d in (12,13)
        nums=tuple(map(int,re.findall(r'（(\d+)）',p)))
        has='C=A+B' in p
        lines=[]
        page_lines=p.splitlines()
        fragment=re.compile(r'^\s*(\S+里、?)\s*$')
        for index,line in enumerate(page_lines):
            m=ROW.fullmatch(line)
            if not m:
                assert not re.match(r'^\s*\S+[里區、]\s+\d',line), (kind,pn,line)
                continue
            label,raw=m.groups();raw=raw.split()
            j=index+1; extra=[]
            while label.endswith('、') and j<len(page_lines) and (f:=fragment.fullmatch(page_lines[j])):
                label+=f[1];j+=1
            if label.endswith('、'):
                assert not any(ROW.fullmatch(line) for line in page_lines[j:]),(pn,label)
                later=pages[pn-lo+2].splitlines()
                first=next(i for i,x in enumerate(later) if ROW.fullmatch(x))
                st=first
                while st>0 and fragment.fullmatch(later[st-1]):st-=1
                assert st<first,(pn,label)
                label+=''.join(fragment.fullmatch(x)[1] for x in later[st:first])
                assert label.endswith('里'),(pn,label)
                extra=[pn+2]
            if kind=='precincts' and label not in TOWNS:
                code=raw.pop(0);assert re.fullmatch(r'\d{4}',code)
            else:code=None
            assert len(raw)==len(nums)+8*has,(kind,pn,label,raw,nums)
            rate=raw.pop() if has else None
            vals=[int(x.replace(',','')) for x in raw]
            vote=dict(zip(nums,vals[:len(nums)],strict=True))
            lines.append(((label,code),vote,tuple(vals[-7:]) if has else (),rate,extra))
        assert lines
        if not has:
            assert d not in waiting
            waiting[d]=(pn,lines)
            continue
        refs=(pn,)
        if d in waiting:
            prev,other=waiting.pop(d)
            assert prev+1==pn and [x[0] for x in lines]==[x[0] for x in other],(kind,d,pn)
            refs=(prev,pn)
            joint=[]
            for ((label,code),vv,st,rate,extra),(_,w,_,_,other_refs) in zip(lines,other,strict=True):
                assert not vv.keys()&w.keys()
                joint.append(((label,code),w|vv,st,rate,extra+other_refs))
            lines=joint
        for (label,code),vv,st,rate,extra in lines:
            valid,inv,cast,notcast,issued,unused,reg=st
            assert sum(vv.values())==valid and valid+inv==cast and cast+notcast==issued and issued+unused==reg,(pn,label)
            assert (reg and abs(Decimal(cast)*100/reg-Decimal(rate))<=Decimal('0.005')) or (not reg and not cast and rate in ('0.00','-'))
            if label in TOWNS:
                assert (d,label) not in totals
                current[d]=label; totals[d,label]=(vv,st)
            else:
                key=(d,current[d],label,code)
                assert key not in rows
                rows[key]=(vv,st,rate,tuple(sorted(set(refs+tuple(extra)))))
    assert not waiting
    return totals,rows

def build(s,v,h,t):
    sd,ss=parse(s,'precincts');vd,vs=parse(v,'villages')
    assert sd==vd
    assert len(vs)==2121 and set(d for d,_ in sd)=={12,13}
    for d in (12,13):
        assert {k[-1] for k in ss if k[0]==d}=={f'{i:04d}' for i in range(1,2729)}
    assert len(ss)==5456
    history=json.loads(h.read_text());profiles=json.loads(t.read_text())
    profiles={(int(c['contest_id'][-2:]),r['town']):r for c in profiles['contests'] for r in c['town_profiles'] if int(c['contest_id'][-2:]) in (12,13)}
    assert set(sd)==set(profiles)
    contests={c['contest_id']:c for c in history['contests'] if c['county_name']=='新北市' and c['election_id']=='2026-council'}
    candidates=defaultdict(dict)
    for r in history['candidacies']:
        if r['contest_id'] in contests:
            b=int(r['ballot_number']); assert b not in candidates[r['contest_id']]
            candidates[r['contest_id']][b]={'id':r['candidacy_id'],'name':r['candidate_name_official'],'votes':r['votes']}
    members=defaultdict(set)
    for d,town,scope,_ in vs:
        if '、' in scope: members[d,town].update(scope.split('、'))
    byv=defaultdict(list);byt=defaultdict(list);byd=defaultdict(list);output=[];stats={}
    for (d,town,village,code),(vv,st,rate,refs) in ss.items():
        cid=f'council:65000:{d:02}'
        keys=sorted(candidates[cid])
        assert sorted(vv)==keys and contests[cid]['electorate']=={12:'plains',13:'mountain'}[d]
        x=tuple(vv[b] for b in keys)+st
        byv[d,town,village,None].append(x);byt[d,town].append(x);byd[d].append(x)
        if code in SKIP:
            assert town=='烏來區'
            continue
        scope='merged_keep_intact' if '、' in village else 'single_line_for_village_in_shared_scope' if village in members[d,town] else 'single_as_printed'
        output.append((code,cid,town,village,scope,'+'.join(map(str,refs)),';'.join(str(vv[b]) for b in keys),*st,rate))
    assert set(byv)==set(vs) and set(byt)==set(sd),(list(set(byv)-set(vs))[:20],list(set(vs)-set(byv))[:20])
    for k,(vv,st,_,_) in vs.items():
        v0=tuple(vv[i] for i in sorted(vv))+st
        assert vec(byv[k],len(v0))==v0, k
    for (d,town),(vv,st) in sd.items():
        x=tuple(vv[b] for b in sorted(vv))+st
        assert vec(byt[d,town],len(x))==x
        r=profiles[d,town]
        assert [[b,vv[b]] for b in sorted(vv)]==r['numbered_votes']
        assert all(st[STATS.index(f)]==r[f] for f in CORE)
    for d,rr in sorted(byd.items()):
        cid=f'council:65000:{d:02}'; ca=candidates[cid];n=len(ca)
        values=vec(rr,n+7)
        assert values[:n]==tuple(ca[b]['votes'] for b in sorted(ca))
        assert all(values[n+STATS.index(f)]==contests[cid][f] for f in CORE)
        stats[cid]={'ballot_order':sorted(ca),'candidates':ca,'official_rows':len(rr),'new_rows':len(rr)-7,
          'district_original_stats':dict(zip(STATS,values[n:],strict=True))}
    assert len(output)==5442 and all(r[0] not in SKIP for r in output)
    assert sum(r[4]=='merged_keep_intact' for r in output)==71
    for d,no,label,refs in [(12,'2572','美田里、重和里',(479,480,481,482)),(13,'1171','龍翠里、嵐翠里、松柏里',(577,578,579,580)),(13,'2134','三峽里、永舘里',(647,648,649,650))]:
        found=[(k,r) for k,r in ss.items() if k[0]==d and k[-1]==no]
        assert len(found)==1 and found[0][0][2]==label and found[0][1][-1]==refs

    summary={'election_date':'2026-11-28','county_raw':'新北市','office':'council','electorate':['plains','mountain'],'nature':'regular','base_main':MAIN,
      'sources':{k:{'url':'https://web.cec.gov.tw/api/file/'+uid+'.pdf','sha256':dig,'physical_pages':pp} for k,(uid,dig,pp,tab) in SOURCES.items()},
      'previous_pr_675_station_codes':sorted(SKIP),'new_rows':len(output),'new_candidate_cells':sum(len(r[6].split(';')) for r in output),
      'new_core_statistics_cells':4*len(output),'new_combined_precinct_rows':sum(r[4]=='merged_keep_intact' for r in output),'official_reporting_units_verified':len(vs),'official_town_totals_verified':len(sd),
      'districts':stats,'scope_note':'Original ballot reporting scopes. Keep combinations intact; adjacent single rows are not whole-village returns where the same village is also in a merged scope. Do not allocate by venue or geography.',
      'source_review':{'cec':'record; local official Table 3 and Table 4 reconciled','nccu':'unchecked for this fine grain','taiwanvotes':'unchecked for this fine grain'}}
    files={'evidence.json':json.dumps(summary,ensure_ascii=False,indent=2)+'\n'}
    for i in range(0,len(output),215):
        b=io.StringIO();w=csv.writer(b,lineterminator='\n')
        w.writerow([*NAMES,*STATS,'turnout_percent']);w.writerows(output[i:i+215])
        files[f'precincts-{i//215+1:02d}.csv']=b.getvalue()
    return files,summary

p=argparse.ArgumentParser(description=__doc__)
for k in ['station','village','main','profiles','out']:p.add_argument(k,type=Path)
p.add_argument('--check',action='store_true');a=p.parse_args()
files,z=build(a.station,a.village,a.main,a.profiles)
a.out.mkdir(exist_ok=True,parents=True)
for k,v in files.items():
    f=a.out/k
    if a.check: assert f.read_text()==v,k
    else: f.write_text(v)
print({k:z[k] for k in ('new_rows','new_candidate_cells','new_core_statistics_cells','official_reporting_units_verified','official_town_totals_verified')})
