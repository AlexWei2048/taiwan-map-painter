# 2009-03-14 苗栗县第1选区补选：七乡镇村里参考地图

[苗栗县选委会当届工作原册 PDF6](https://web.cec.gov.tw/api/file/aed94a27-7b9b-4f11-aef7-95613f457c6d.pdf#page=6)列竹南、造桥、后龙、西湖、通霄、铜锣、苑里、三义八乡镇；[98年乡镇统计 PDF57](https://cloud.hakka.gov.tw/Attachment/1/1121916163471.pdf#page=57)与原票表的八乡镇名录数量一致。中选会已在库的130单位全数保留；全选区及8乡镇候选人票数、四项投票统计逐项与正式上级数据对账。

地图只连接其中七乡镇的107村里，色彩只表示对应单元领先，非正式当选；底图为2011-12参考形状，非法定投票日边界。竹南23个原票表单位与参考底图25个单位不共口径；底图多天文、龙山两里，客委会的[地方史料](https://hch.hakka.gov.tw/reportdetail.asp?ArID=1495&MenuID=1&Rank=&SubID=28&pageNums=2)提及析置。[内政部异动清单 PDF2](https://ws.moi.gov.tw/Download.ashx?n=MzMyMDMyNy5wZGY%3D&u=LzAwMS9VcGxvYWQvT2xkRmlsZV9OTFNDL3VwbG9hZGZpbGUvMzMyMDMyNy5wZGY%3D#page=2)不证明当届分票范围，故不拆旧龙凤票，也不为竹南任何一里着色。竹南23行仍可独立查询。

参考源为[Kaz9487/tw-election-atlas固定版10012](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012)。三笔显示异体不推定辖区改变：[内政部异动清单 PDF1、3](https://ws.moi.gov.tw/Download.ashx?n=MzMyMDMyNy5wZGY%3D&u=LzAwMS9VcGxvYWQvT2xkRmlsZV9OTFNDL3VwbG9hZGZpbGUvMzMyMDMyNy5wZGY%3D#page=3)给出山脚里 1000502-014、双湖村 1000513-002、双潭村 1000513-003；县府[标准地名 PDF13](https://webws.miaoli.gov.tw/Download.ashx?n=5qiZ5rqW5Zyw5ZCNLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvNDU5L3JlbGZpbGUvMTA1OTkvMTMwMDM0LzFkODQ5ZGYzLTJkYzAtNDZlNy05NTI2LWYyMDZmMGNkMGI4NS5wZGY%3D#page=13)及苑里镇公所[山腳沿革](https://www.yuanli.gov.tw/News_Content.aspx?n=7512&s=366455)分列名称印法。地图用户看到票表原印名称，两者按镇及稳定参考标识链接。

复放在同目录提供 `build_seven_townships.py`，在独立工作目录置入指纹锁定的 `ref.json`（10012/villages/10005.json）、`towns.json`、`scope.pdf` 后用系统 Python/GDAL 运行 `python3 build_seven_townships.py REPO_ROOT`。输出只包括七乡镇，所有107形状有正面积、有效拓扑和内部标签锚点，无原始/四舍五入修补或亚像素部件舍弃。地图小计不是全选区统计。本批为地图接入，不新增原始票值或统计值，不解除竹南或法定边界任务。
