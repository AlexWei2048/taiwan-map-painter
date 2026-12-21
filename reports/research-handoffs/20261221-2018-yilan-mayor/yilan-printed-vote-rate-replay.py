import json,hashlib,pathlib
p=pathlib.Path('yilan-county-longitudinal.pdf')
assert hashlib.sha256(p.read_bytes()).hexdigest()=='272c7d8df940677bdcc89aa5676b4e6daa2ef75e66bee7f88ee2850df913c1a2'
# Form 5-1 physical page 1: candidate ballot order, then valid.
A={'總計':[27399,123767,95609,1922,1424,250121],
'宜蘭市':[6736,23891,18033,379,270,49309],
'羅東鎮':[3872,18457,12395,163,128,35015],
'蘇澳鎮':[2266,11341,8995,185,154,22941],
'頭城鎮':[1415,9405,5973,167,171,17131],
'礁溪鄉':[2314,9698,8797,194,120,21123],
'壯圍鄉':[1581,6978,6509,125,90,15283],
'員山鄉':[1974,7844,8154,264,101,18337],
'冬山鄉':[3138,13141,12023,206,168,28676],
'五結鄉':[2605,10354,8782,142,112,21995],
'三星鄉':[1235,6053,5314,74,72,12748],
'大同鄉':[149,3360,374,9,14,3906],
'南澳鄉':[114,3245,260,14,24,3657]}
d=json.load(open('yilan-verified.json'))
p2={**d['parents'],'總計':d['totals']}
assert set(A)==set(p2)
for k,uv in A.items():
 assert p2[k][:5]+[p2[k][7]]==uv,(k,p2[k],uv)
 assert sum(uv[:5])==uv[5],k
print('78 printed county and township vote/valid cells identical to previous replay.')
