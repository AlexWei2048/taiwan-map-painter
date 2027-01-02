"""Compose exactly reviewed four metropolitan 2016 source helpers; caller must pin actual base and reviewed output."""
from pathlib import Path
import hashlib,sys,json
root=Path(__file__).resolve().parents[4]
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
assert len(sys.argv)==5,'usage: replay.py input output exact_input_git_blob exact_output_git_blob'
src,out=map(Path,sys.argv[1:3]);assert src.resolve()!=out.resolve(),'use an independent output file';raw=src.read_bytes();assert gh(raw)==sys.argv[3]
groups=[["taipei-city","TaipeiCity","taipeiCity","290bf3e94db1914672de63f2c9c3c71e172979a5","f33432882bf229b409e719079f3f0b5accc72d88"],["new-taipei-city","NewTaipeiCity","newTaipeiCity","8953a382ccb99c77272baa032abc92d1e595501f","42deabf08369d30eb305f2eb6a7146e2b5197628"],["taichung-city","TaichungCity","taichungCity","0431d4a01a7f6e0228c0907d8c7eca8f1c4859fc","ace467af302c70cf5a934cd0308cb4bef35161cd"],["kaohsiung-city","KaohsiungCity","kaohsiungCity","d7a246c33ea79c8aa33e9d1156e0e604d4234fdf","15f854a99bc956f214c0968c16e358f4918c446d"]]
s=raw.decode();anchor=' const islands2024LegislativeSourcePath=';line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l);token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,';assert all(s.count(x)==1 for x in [anchor,line,token]);helpers=[];lines=[];exports=[];counties=set()
for directory,upper,lower,hsha,esha in groups:
 p=root/f'sources/history-expansion/research/2016-{directory}-legislative-four-ballots-source';h=(p/'coverage-helper.txt').read_bytes();e=(p/'evidence.json').read_bytes();assert gh(h)==hsha and gh(e)==esha and h.count(e)==1
 parsed=json.loads(e);assert parsed['year']==2016 and parsed['office']=='legislative' and not counties&set(parsed['counties']);counties.update(parsed['counties'])
 assert 'append'+upper+'2016LegislativeSource' not in s
 helpers.append(h.decode());lines.append(line.replace('islands2020LegislativeSourcePath',lower+'2016LegislativeSourcePath').replace('appendIslands2020LegislativeSource','append'+upper+'2016LegislativeSource').replace('===2020','===2016'));exports.append('append'+upper+'2016LegislativeSource,')
assert len(counties)==4
new=s.replace(anchor,''.join(helpers)+anchor,1).replace(line,line+''.join(lines),1).replace(token,token+''.join(exports),1)
assert new.replace(''.join(helpers),'',1).replace(''.join(lines),'',1).replace(token+''.join(exports),token,1)==s
# Bound the three original CEC/NCCU/TaiwanVotes personal-glyph repairs to the exact reviewed preimage.
assert gh(new.encode())=='ebe4b978b35dad8e586f93b4914a3e0fadc79cfb'
prior_glyphs=new
glyph_anchor="     if(year===2024&&office==='legislative'&&c.candidacy_id==='legislative:2024:regional:台南市:台南市第01选区:1:魏耀乾'){"
glyph_guard="\n     // Three exact original CEC/NCCU/TaiwanVotes personal glyphs in the reviewed\n     // 2016/2020 metropolitan source proofs. Never apply a general name rewrite.\n     if(office==='legislative'&&kind==='candidate_records'){\n      const witness=year===2020&&county==='台北市'&&e.report===taipeiCity2020LegislativeSourcePath&&c.candidacy_id==='legislative:2020:regional:台北市:台北市第02选区:4:陈民乾'?{contest:'legislative:2020:regional:台北市:台北市第02选区',ballot:4,stored:'陈民乾',official:'陳民乾',votes:1192}:year===2016&&county==='台北市'&&e.report===taipeiCity2016LegislativeSourcePath&&c.candidacy_id==='legislative:2016:regional:台北市:台北市第02选区:2:陈民乾'?{contest:'legislative:2016:regional:台北市:台北市第02选区',ballot:2,stored:'陈民乾',official:'陳民乾',votes:865}:year===2016&&county==='新北市／台北县'&&e.report===newTaipeiCity2016LegislativeSourcePath&&c.candidacy_id==='legislative:2016:regional:新北市:新北市第03选区:3:李乾龙'?{contest:'legislative:2016:regional:新北市:新北市第03选区',ballot:3,stored:'李乾龙',official:'李乾龍',votes:62723}:null;\n      if(witness){\n       const names=root.CandidateNameNormalization||(typeof module!=='undefined'&&module.exports?require('./candidate-name-normalization.js'):null);\n       return c.contest_id===witness.contest&&Number(c.ballot_number)===witness.ballot&&c.candidate_name===witness.stored&&(c.candidate_name_official==null||c.candidate_name_official===witness.official)&&c.votes===witness.votes&&names?.convert(witness.official,norm)===witness.stored&&names?.convert(c.candidate_name,norm)===witness.stored?witness.stored:null;\n      }\n     }\n"
assert new.count(glyph_anchor)==1 and glyph_guard not in new
new=new.replace(glyph_anchor,glyph_guard+glyph_anchor,1)
assert new.replace(glyph_guard,'',1)==prior_glyphs
result=gh(new.encode());print('input',gh(raw),'output',result,'counties',len(counties));assert result==sys.argv[4],'unexpected output; no write';out.write_bytes(new.encode())

