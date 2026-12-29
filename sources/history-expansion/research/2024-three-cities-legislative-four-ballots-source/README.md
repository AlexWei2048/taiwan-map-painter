# 2024-01-13 基隆、新竹、嘉义市立委四票种来源复验（只认证现有数据）
官方 CEC 数据开放平台 13119 直接目录下载 votedata.zip，HTTP range 90860318–97373126 作为指定四票种原包范围；ZIP central directory 110060302–110316469，逐条解压、核 CRC32 和长度，再以 SHA256 固定每个原 CSV。完整 ZIP 110316470 bytes；未下载无关历史文件，未声明全 ZIP SHA。详见 evidence.json。区域19名候选人 CEC 原明列性别/现任 Y/N 及推荐、当选标记，政大原网页逐行完全相符；三席 CEC 1133150030 用印原件第三、四页逐行目视核验。台湾Votes 12 CSV 基于CEC原档，非独立采集，不作三源独立误述。后续罢免投票不混作2024选举，未找到本地区第11届重新审定变动。
官方 839 所 x 四票种 = 3356 组，34755逐所票格；县乡15行 x 四票种619票格与240四项投票统计逐键吻合，未借用其他票种统计。原投开票所归属不用于新地图/村里分摊。只升三县市 source，保留原地理/边界状态、其他任务和地图、正式原结果不变。

复放：在独立临时目录按 evidence.json 记录的官方URL获取已指定两个 HTTP-range 响应，保存 central.bin / fourballots.bin；实际原始来源的候选、统计网页和签印PDF保存 nccu3.html / nccu421.html / signed.pdf；下载各台湾Votes文件原名、实际正式 assets/history-legislative-2024.json 和 turnover 对应 assets/history-legislative-turnout-2024.json 的 basename。运行 python extract-official.py 检查原包CRC并准确解压四票种成员，再运行 python replay.py 对账并生成 proof.json，与 evidence.json SHA256和字节完全一致。该离线复放实测一致，不改主库。
