"""Compose exactly reviewed eight additional 2012 source helpers; caller must pin actual base and reviewed output."""
from pathlib import Path
import hashlib,sys,json
root=Path(__file__).resolve().parents[4]
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
assert len(sys.argv)==5,'usage: replay.py input output exact_input_git_blob exact_output_git_blob'
src,out=map(Path,sys.argv[1:3]);assert src.resolve()!=out.resolve(),'use an independent output file';raw=src.read_bytes();assert gh(raw)==sys.argv[3]
groups=[["southcentral-three","SouthcentralThree","southcentralThree","cc52475bae124ce520f1f57903de034ef042a139","ff612f72eb1b4b978a4455def5c3754e6b3e7cbd"],["tainan-city","TainanCity","tainanCity","5f769f63499d2ac4145fcdd9757a3e37c8a4dccb","dd44561bf272d9d242c5fea35c197bc051d49b6b"],["taichung-city","TaichungCity","taichungCity","d2b99c542e0b1e5b6e882bf8dc0ec10fae69358e","feef56763e8c3280e44d49156696ed82b60513d9"],["kaohsiung-city","KaohsiungCity","kaohsiungCity","b268c6afc39d50f062af7949728a0e97616d55be","a9a8edb5397e0ede4a11f0403356008cef0394d3"],["taipei-city","TaipeiCity","taipeiCity","0db14ed1a0ffb6aeba3f647e2d5dc1cd7acbcccf","ce0904347ec6a03a1071754998302ce86a0f70a1"],["new-taipei-city","NewTaipeiCity","newTaipeiCity","37d4330966c2d3f8512d236ad976b92c71358987","483d3f7ff5bfe909825a1e986d7293326340158c"]]
s=raw.decode();anchor=' const islands2024LegislativeSourcePath=';line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l);token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,';assert all(s.count(x)==1 for x in [anchor,line,token]);helpers=[];lines=[];exports=[];counties=set()
for directory,upper,lower,hsha,esha in groups:
 p=root/f'sources/history-expansion/research/2012-{directory}-legislative-four-ballots-source';h=(p/'coverage-helper.txt').read_bytes();e=(p/'evidence.json').read_bytes();assert gh(h)==hsha and gh(e)==esha and h.count(e)==1
 parsed=json.loads(e);assert parsed['year']==2012 and parsed['office']=='legislative' and not counties&set(parsed['counties']);counties.update(parsed['counties'])
 assert 'append'+upper+'2012LegislativeSource' not in s
 helpers.append(h.decode());lines.append(line.replace('islands2020LegislativeSourcePath',lower+'2012LegislativeSourcePath').replace('appendIslands2020LegislativeSource','append'+upper+'2012LegislativeSource').replace('===2020','===2012'));exports.append('append'+upper+'2012LegislativeSource,')
assert len(counties)==8
new=s.replace(anchor,''.join(helpers)+anchor,1).replace(line,line+''.join(lines),1).replace(token,token+''.join(exports),1)
assert new.replace(''.join(helpers),'',1).replace(''.join(lines),'',1).replace(token+''.join(exports),token,1)==s
# Authenticate the unchanged reviewed eight-source replay before the one exact audit glyph guard.
assert gh(new.encode())=='f996f9764568cd1ae30778a4844124b4b4574e9b'
old_coverage=new
glyph_anchor="     if(year===2024&&office==='legislative'&&c.candidacy_id==='legislative:2024:regional:台南市:台南市第01选区:1:魏耀乾'){"
glyph_guard="     // 2012 New Taipei D03 ballot 1: the archived CEC roster, NCCU row and\n     // TaiwanVotes original all print 李乾龍; the formal snapshot already keeps\n     // 李乾龙 and the immutable candidate ID. Bare OpenCC would erase 乾.\n     if(year===2012&&office==='legislative'&&county==='新北市／台北县'&&kind==='candidate_records'&&e.report===newTaipeiCity2012LegislativeSourcePath&&c.candidacy_id==='legislative:2012:regional:新北市:新北市第03选区:1:李乾龙'){\n      const names=root.CandidateNameNormalization||(typeof module!=='undefined'&&module.exports?require('./candidate-name-normalization.js'):null);\n      return c.contest_id==='legislative:2012:regional:新北市:新北市第03选区'&&Number(c.ballot_number)===1&&c.candidate_name==='李乾龙'&&(c.candidate_name_official==null||c.candidate_name_official==='李乾龍')&&c.votes===94634&&names?.convert('李乾龍',norm)==='李乾龙'&&names?.correct(sourceText(c.candidate_name))==='李乾龙'?'李乾龙':null;\n     }\n"
assert new.count(glyph_anchor)==1 and glyph_guard not in new
new=new.replace(glyph_anchor,glyph_guard+glyph_anchor,1)
assert new.replace(glyph_guard,'',1)==old_coverage
result=gh(new.encode());print('input',gh(raw),'output',result,'counties',len(counties));assert result==sys.argv[4],'unexpected output; no write';out.write_bytes(new.encode())
