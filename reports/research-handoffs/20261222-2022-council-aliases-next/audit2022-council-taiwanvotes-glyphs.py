import json,sys
from pathlib import Path
src,out=map(Path,sys.argv[1:3])
data=json.loads(src.read_text())
table={'\ue02d':'廍','\ue008':'磘','\ue001':'𥕢','\ue006':'塭','\ue012':'檨','\ue000':'𦰡'}
exact=verified=0; checks={}
for name,raw in data.items():
    assert 'unavailable' not in raw and not raw['diff'],name
    left={}; matched={}
    for (t,v,d,n,c),votes in raw['missing']:
        label=v.translate(str.maketrans(table)); assert label!=v,(name,v)
        k=(t,label,d,n,c); assert k not in left
        left[k]=votes
        alias=(t,v,label); matched[alias]=matched.get(alias,0)+1
    right={tuple(k):v for k,v in raw['extra']}
    assert len(right)==len(raw['extra']) and left==right,name
    exact+=raw['exact'];verified+=len(left)
    checks[name]={'url':raw['url'],'sha256':raw['sha256'],'literal':raw['exact'],'matchesAfterVillageGlyphTranscription':len(left),'villageGlyphs':[list(k)+[v] for k,v in sorted(matched.items())]}
assert (len(checks),exact,verified)==(37,118534,508)
out.write_text(json.dumps({'checkingLimit':'TaiwanVotes is derived from CEC; exact labels or one-to-one township, constituency, candidate number/name and village glyph transcript equal in this comparison. This does not change records or establish map boundaries.','checked':37,'literal':exact,'glyphOnly':verified,'numericDifferences':0,'files':checks},ensure_ascii=False,separators=(',',':'))+'\n')
print(exact,verified)
