"""Compose exactly reviewed six metropolitan 2020 source helpers; caller must pin actual base and reviewed output."""
from pathlib import Path
import hashlib,sys,json
root=Path(__file__).resolve().parents[4]
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
assert len(sys.argv)==5,'usage: replay.py input output exact_input_git_blob exact_output_git_blob'
src,out=map(Path,sys.argv[1:3]);assert src.resolve()!=out.resolve(),'use an independent output file';raw=src.read_bytes();assert gh(raw)==sys.argv[3]
groups=[["taipei-city","TaipeiCity","taipeiCity","61a2dd716d63662cf08fff8ecee07d6a64dea991","ce434beed6d331f31ef47c52ba7bb03b4512fb90"],["new-taipei-city","NewTaipeiCity","newTaipeiCity","7d53141bf158a6117ba629a9312145b7ab2ade12","439fde7768f482f8d13701d95bd7ccbcbf0c360e"],["taoyuan-city","TaoyuanCity","taoyuanCity","6d229e729b80116ec0740417ea91c699c83a2587","ab5548c40b0a1bb3e9eeb5b1559a141fea0303c0"],["taichung-city","TaichungCity","taichungCity","ec889abba8595ba468cbba16a345326d13990e29","7975e0bda8d8e2ceaa5c817647713f1ed21257c3"],["tainan-city","TainanCity","tainanCity","129d3b84cb0a533f64e462f69ce8b9b9b5180f7a","2ba5a149eb40650c813572720278b5bbdd6e0572"],["kaohsiung-city","KaohsiungCity","kaohsiungCity","ce57e7b7cd30a47afbf808d1d24641fb41b273d6","e229e904f70a0ee90d88d5e5d22dd90d20ffe216"]]
s=raw.decode();anchor=' const islands2024LegislativeSourcePath=';line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l);token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,';assert all(s.count(x)==1 for x in [anchor,line,token]);helpers=[];lines=[];exports=[];counties=set()
for directory,upper,lower,hsha,esha in groups:
 p=root/f'sources/history-expansion/research/2020-{directory}-legislative-four-ballots-source';h=(p/'coverage-helper.txt').read_bytes();e=(p/'evidence.json').read_bytes();assert gh(h)==hsha and gh(e)==esha and h.count(e)==1
 parsed=json.loads(e);assert parsed['year']==2020 and parsed['office']=='legislative' and not counties&set(parsed['counties']);counties.update(parsed['counties'])
 assert 'append'+upper+'2020LegislativeSource' not in s
 helpers.append(h.decode());lines.append(line.replace('islands2020LegislativeSourcePath',lower+'2020LegislativeSourcePath').replace('appendIslands2020LegislativeSource','append'+upper+'2020LegislativeSource'));exports.append('append'+upper+'2020LegislativeSource,')
assert len(counties)==6
new=s.replace(anchor,''.join(helpers)+anchor,1).replace(line,line+''.join(lines),1).replace(token,token+''.join(exports),1)
assert new.replace(''.join(helpers),'',1).replace(''.join(lines),'',1).replace(token+''.join(exports),token,1)==s
result=gh(new.encode());print('input',gh(raw),'output',result,'counties',len(counties));assert result==sys.argv[4],'unexpected output; no write';out.write_bytes(new.encode())

