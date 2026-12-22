from pathlib import Path
import json,os,re
root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent
pin=json.load(open(src/'registry-pins.json'));ver='atlas-segis-201101-2009-township-corroborated'
p=root/'history-village-core.js';s=p.read_text()
a=s.index('const county2009MayorReference=');b=s.index('const metro2010MayorReference=',a)
part=s[a:b];end=part.index('function checkedCounty2009MayorReference');part='const county2009MayorReference=Object.freeze('+json.dumps(pin['scopes'],ensure_ascii=False,separators=(',',':'))+');\n'+part[end:]
part=part.replace('county2009Mayor','county2009Township').replace('County2009Mayor','County2009Township').replace("s.office!=='mayor'","s.office!=='township'").replace("'2009-mayor:'+s.county+':regional:'+s.county","'2009-township:'+s.county+':regional:'+u.town").replace('atlas-segis-201101-2009-county-mayor-corroborated',ver)
part=re.sub(r"v.sha256!=='[0-9a-f]{64}'","v.sha256!=='"+pin['combinedHash']+"'",part)
part=part.replace("x.originalReportingKey===u.originalReportingKey","x.originalReportingKey===u.referenceMayorReportingKey")
s=s[:a]+part+s[a:]
s=s.replace(" if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-county-mayor-corroborated')return county2009MayorPlan",f" if(s?.historicalReferenceScope?.version==='{ver}')return county2009TownshipPlan(registry,s);\n if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-county-mayor-corroborated')return county2009MayorPlan").replace(" if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-county-mayor-corroborated')return county2009MayorMatches",f" if(s?.historicalReferenceScope?.version==='{ver}')return county2009TownshipMatches(s,features);\n if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-county-mayor-corroborated')return county2009MayorMatches");p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text()
a=s.index(" if(s.year===2014&&s.office==='township'&&s.ballot==='regional')");print(s[a:a+1800])
