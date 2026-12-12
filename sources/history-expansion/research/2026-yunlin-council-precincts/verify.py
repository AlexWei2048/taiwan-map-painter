"""Reproduce Yunlin council's precinct research from local CEC PDF and main snapshot."""
import csv,hashlib,io,json,re,subprocess,sys
from collections import defaultdict
from decimal import Decimal,ROUND_HALF_UP
from pathlib import Path

HERE=Path(__file__).resolve().parent
STAT='valid_votes invalid_votes ballots_cast issued_not_cast issued unused registered_voters'.split()
MAP=str.maketrans('鄉鎮臺東庫羅內勢崙長麥','乡镇台东库罗内势仑长麦')
STAT_IDX=(0,1,2,6)
STATION=re.compile(r'^\s+(.+?)\s+(\d{4})\s+([\d,.\s]+)$')
TOWN=re.compile(r'^(\S+?[鄉鎮市])\s+([\d,.\s]+)$')

def add(rows):
    return list(map(sum,zip(*rows)))

def run(pdf,baseline):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()=='2c8424c927872bcdcd7148b99321f9e6c46781652575c2a03ae254ed74c56a2f'
    pages=subprocess.check_output(['pdftotext','-f','25','-l','128','-layout',str(pdf),'-'],text=True).split('\f')
    assert len(pages)==105 and not pages[-1].strip()
    d=json.loads(baseline.read_text())
    blocks={}; rosters={}; pending_wrap=None; chunks=[]
    for pg,content in enumerate(pages[:-1],25):
        l=content.splitlines()
        district=int(re.search(r'縣表3-2.*第(\d+)選舉區',l[0])[1]); cid=f'council:10009:{district:02d}'
        ballots=[int(n) for n in re.findall(r'（(\d+)）',l[5])]
        has_stats='A=1+2' in content
        end=next(i for i,x in enumerate(l[7:],7) if re.search(r'鄉\(鎮、市',x))
        names=[x.strip() for x in l[7:end] if re.fullmatch(r'\s*[\u3400-\u9fff]{2,10}\s*',x)]
        cs={int(r['ballot_number']):r for r in d['candidacies'] if r['contest_id']==cid}
        assert len(names)==len(ballots),(pg,names,ballots)
        for n,name in zip(ballots,names):
            r=cs[n]
            k=(district,n)
            assert name==r['candidate_name_official'].splitlines()[0],(district,n,name,r)
            footer=next(i for i,j in enumerate(l[7:end],7) if j.strip()==name)
            hparts=[]
            # Extraction emits wrapped Latin spelling bottom-to-top before its Chinese line.
            for j in reversed(l[7:footer]):
                if not j.strip(): break
                hparts.append(j.strip())
            ident={'ballot_number':n,'pdf_latin_fragments_top_to_bottom':list(reversed(hparts)),'name_original_pdf_cjk':name,'name_main':r['candidate_name_official'],'candidacy_id':r['candidacy_id']}
            if k in rosters: assert rosters[k]==ident,(pg,ident)
            rosters[k]=ident
        records=[]
        for line in l[end:]:
            if c:=re.fullmatch(r'\s+([^\s]+[村里][、]?)\s*',line):
                assert pending_wrap is not None,(pg,line)
                assert pending_wrap[0].endswith('、')
                pending_wrap[0]+=c[1]
                if not c[1].endswith('、'): pending_wrap=None
                continue
            if m:=TOWN.fullmatch(line):
                label,pid,vals=m[1],None,m[2]
            elif m:=STATION.fullmatch(line):
                label,pid,vals=m.group(1,2,3)
            else: continue
            assert pending_wrap is None,(pg,line,pending_wrap)
            tokens=vals.split()
            expected=len(ballots)+8*has_stats
            assert len(tokens)==expected,(pg,line)
            vals=[int(x.replace(',','')) for x in tokens[:len(ballots)+7*has_stats]]
            record=[label,pid,vals,tokens[-1] if has_stats else '']
            records.append(record)
            if label.endswith('、'): pending_wrap=record
        assert records
        if not has_stats:
            assert district not in blocks
            blocks[district]=(pg,ballots,records)
            continue
        p0=pg
        if district in blocks:
            p0,b0,rr=blocks.pop(district)
            assert p0+1==pg and [r[:2] for r in rr]==[r[:2] for r in records]
            ballots=b0+ballots
            records=[(r[0],r[1],s[2]+r[2],r[3]) for r,s in zip(records,rr)]
        k=len(cs)
        assert ballots==list(range(1,k+1))
        chunks.append((district,p0,pg,records,k,rosters))
    assert not blocks and pending_wrap is None
    yield from chunks

def main(pdf,baseline):
    d=json.loads(baseline.read_text())
    indexed={c['contest_id']:c for c in d['contests']}
    townbase=defaultdict(dict)
    for x in d['rows']:
        if x['type']=='council' and x['county']=='云林县' and x['level']=='town':
            townbase[(x['district'],x['town'])][x['number']]=x['votes']

    rows=defaultdict(list); groups=defaultdict(lambda:defaultdict(list)); totals={}; cur={}; rosters=None
    for district,p0,pg,records,k,rosters in run(pdf,baseline):
        for label,pid,v,rate in records:
            valid,invalid,cast,notcast,issued,unused,registered=v[k:]
            assert sum(v[:k])==valid and valid+invalid==cast and cast+notcast==issued and issued+unused==registered
            assert Decimal(rate)==((Decimal(cast)*100/registered).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP) if registered else 0)
            if pid is None:
                assert (district,label) not in totals
                totals[district,label]=v
                cur[district]=label
                continue
            t=cur[district]
            rows[district].append([p0,pg,t,label,pid,*v,rate])
            groups[district][t,label].append((pid,v))
    assert set(rows)==set(range(1,9)) and len(totals)==60
    region=sorted(r[4] for district in range(1,7) for r in rows[district])
    stations=[f'{n:04d}' for n in range(1,639)]
    assert region==stations and all(sorted(r[4] for r in rows[k])==stations for k in (7,8))
    def output(name,value):
        path=HERE/name
        if '--write' in sys.argv: path.write_text(value,encoding='utf-8')
        else: assert path.read_text(encoding='utf-8')==value,name
    def csv_out(name,header,data):
        f=io.StringIO(newline=''); w=csv.writer(f,lineterminator='\n'); w.writerow(header); w.writerows(data)
        output(name,f.getvalue())
    combined=[]; cells=0; nvil=0; counts=[]; town_votes_matched=0
    for district,rs in rows.items():
        cid=f'council:10009:{district:02d}'
        k=len(rs[0])-13
        cols=[f'vote_{n}' for n in range(1,k+1)]
        cells+=len(rs)*k
        vgroups=groups[district]
        vil=[[*key,'|'.join(pid for pid,_ in p),*add([v for _,v in p])] for key,p in vgroups.items()]
        subt={t:v for (di,t),v in totals.items() if di==district}
        for town,total in subt.items():
            assert add([r[3:] for r in vil if r[0]==town])==total,(district,town)
            tv=townbase.get((f'云林县第{district}选举区',town.translate(MAP)),{})
            for n,val in tv.items():
                assert total[int(n)-1]==val,(district,town,n)
                town_votes_matched+=1
        combined.extend((district,*r[:5]) for r in rs if re.search(r'[、／/＋+，,及]|\s',r[3]))
        total=add(subt.values())
        c=indexed[cid]
        keys=('valid_votes','invalid_votes','ballots_cast','registered_voters')
        assert [c[x] for x in keys]==[total[k+i] for i in STAT_IDX],(district,c,total)
        cc={int(x['ballot_number']):x['votes'] for x in d['candidacies'] if x['contest_id']==cid}
        assert [cc[n] for n in range(1,k+1)]==total[:k]
        csv_out(f'd{district}-precincts.csv',['pdf_first_page','pdf_page_with_statistics','town_original','source_village_scope','precinct',*cols,*STAT,'turnout_percent'],rs)
        csv_out(f'd{district}-village-derived.csv',['town_original','source_village_scope','precincts',*cols,*STAT],vil)
        nvil+=len(vil)
        counts.append([district,len(rs),len(vil),k,len(subt),sum(1 for r in rs if r[-2]==0),*total[k:]])
    assert town_votes_matched==sum(map(len,townbase.values()))==356
    assert len(combined)==97 and all(x[4].count('、')>=1 and x[4].endswith(('村','里')) for x in combined)
    assert len(rosters)==72
    town_export=[{'contest_id':f'council:10009:{di:02d}','town_original':town,
                  'votes_by_ballot_number':v[:-7],'statistics':dict(zip(STAT,v[-7:]))} for (di,town),v in totals.items()]
    output('town-subtotals.json',json.dumps(town_export,ensure_ascii=False,indent=2)+'\n')
    output('candidate-key.json',json.dumps({f'{d}:{n}':r for (d,n),r in rosters.items()},ensure_ascii=False,indent=2)+'\n')
    output('scope-flags.json',json.dumps({'counts_header':['district','precincts','village_scope_units','candidates','town_subtotals','zero_registered',*STAT],'counts':counts,'combined_station_scopes':combined},ensure_ascii=False,indent=2)+'\n')
    print('PASS',sum(map(len,rows.values())),cells,nvil,len(totals),'town subtotals',town_votes_matched,'main town vote cells',len(rosters),'main candidate totals')
    print('counts',counts)
    print('name variants',[(key,r['name_original_pdf_cjk'],r['name_main']) for key,r in rosters.items() if r['name_original_pdf_cjk']!=r['name_main']])
    print('combined labels',len(combined),combined[:3])

if __name__=='__main__':
    main(*map(Path,sys.argv[1:3]))
