'use strict';
const legacySpec={
 file:'assets/historical-by-election-returns/2023-taipei-d3-village-tabulation.json',
 official:['吳怡農','王鴻薇','蕭赫麟'],formal:['吴怡农','王鸿薇','萧赫麟'],
 counts:{'中山區':42,'松山區':20},sourceUrl:'https://web.cec.gov.tw/api/file/18f5a2a2-8cda-4785-8606-699b4f9bf117.pdf',fingerprint:'e468f7f015d4d1f9d0e96d163683709df4d6b91ad62a59c170e3e931527b8686',minPage:1,maxPage:3
};
const contestId='by:legislative:2023-01-08:台北市:3',file=legacySpec.file;
const additionalSpecs={
  "by:legislative:2013-01-26:台中市:2": {
    "file": "assets/historical-by-election-returns/2013-taichung-d2-village-results.json",
    "official": [
      "顏寬恒",
      "余思家",
      "陳世凱"
    ],
    "formal": [
      "顏寬恒",
      "余思家",
      "陳世凱"
    ],
    "counts": {
      "沙鹿區": 21,
      "龍井區": 16,
      "大肚區": 17,
      "烏日區": 16,
      "霧峰區": 20,
      "大里區": 2
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/260ffc89-32c0-4d45-b905-f2bfcddcfbd2.pdf",
    "fingerprint": "f4ce203254ae7f35a4e27a3d6e30debf5cf96771b6b374384f94a2f475fdd393",
    "minPage": 1,
    "maxPage": 10
  },
  "by:legislative:2010-02-27:嘉義县:2": {
    "file": "assets/historical-by-election-returns/2010-chiayi-d2-village-results.json",
    "official": [
      "陳明文",
      "林德瑞"
    ],
    "formal": [
      "陳明文",
      "林德瑞"
    ],
    "counts": {
      "溪口鄉": 14,
      "大林鎮": 21,
      "梅山鄉": 18,
      "新港鄉": 23,
      "民雄鄉": 28,
      "竹崎鄉": 24,
      "中埔鄉": 22,
      "番路鄉": 11,
      "阿里山鄉": 12,
      "大埔鄉": 5
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/f226f535-3dff-42c7-a035-41303e38c7aa.pdf",
    "fingerprint": "164911d4a103555b6463dd407fe76334499b08bb966f1ecd05a363ce7ff2474f",
    "minPage": 1,
    "maxPage": 11
  },
  "by:legislative:2015-02-07:南投县:2": {
    "file": "assets/historical-by-election-returns/2015-nantou-d2-village-results.json",
    "official": [
      "湯火聖",
      "石晉方",
      "許淑華"
    ],
    "formal": [
      "湯火聖",
      "石晉方",
      "許淑華"
    ],
    "counts": {
      "南投市": 34,
      "竹山鎮": 28,
      "集集鎮": 11,
      "名間鄉": 23,
      "鹿谷鄉": 13,
      "水里鄉": 19,
      "信義鄉": 14
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/24fb58d7-b527-47ad-ba89-77aa051729d0.pdf",
    "fingerprint": "50831295e1a7f03218856562701ab78d39030f3e23a68947b69550a3b118f19d",
    "minPage": 4,
    "maxPage": 12
  },
  "by:legislative:2015-02-07:台中市:6": {
    "file": "assets/historical-by-election-returns/2015-taichung-d6-village-results.json",
    "official": [
      "黃國書",
      "蕭家淇"
    ],
    "formal": [
      "黃國書",
      "蕭家淇"
    ],
    "counts": {
      "西區": 25,
      "中區": 8,
      "東區": 17,
      "南區": 22
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/7002c994-c9d7-439c-b9bd-d62577510d5e.pdf",
    "fingerprint": "11b116c91fe34f0daec57117f89b14acb0ac49bad5255f7606a1ff48f5081045",
    "minPage": 4,
    "maxPage": 10
  },
  "by:legislative:2015-02-07:彰化县:4": {
    "file": "assets/historical-by-election-returns/2015-changhua-d4-village-results.json",
    "official": [
      "陳素月",
      "洪麗娜",
      "卓伯源",
      "張春男"
    ],
    "formal": [
      "陳素月",
      "洪麗娜",
      "卓伯源",
      "張春男"
    ],
    "counts": {
      "員林鎮": 41,
      "大村鄉": 16,
      "永靖鄉": 24,
      "田中鎮": 22,
      "社頭鄉": 24,
      "二水鄉": 17,
      "田尾鄉": 20
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/0f640e7c-8668-4ab0-b43a-dd78d460bf93.pdf",
    "fingerprint": "17f9625e1a249d10304f103f3a44e8be7d278596cbdceb8692c1591ba4ece1a3",
    "minPage": 4,
    "maxPage": 14
  }
};
Object.assign(additionalSpecs,{
  "by:legislative:2019-03-16:新北市:3": {
    "file": "assets/historical-by-election-returns/2019-new-taipei-d3-village-results.json",
    "counts": {
      "三重區": 103
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/efccc6d5-b5c6-4a54-a86c-601a73ed9fcd.zip",
    "fingerprint": "3094ec27f609c8b49b6128b5913abfe29299897cbdf5ace500a460cd0312b496",
    "official": [
      "蘇卿彥",
      "鄭世維",
      "余天"
    ],
    "formal": [
      "蘇卿彥",
      "鄭世維",
      "余天"
    ],
    "archive": "assets/historical-by-election-returns/2019-new-taipei-d3-legislative.json",
    "stationCount": 195,
    "referenceKind": "workbookRow",
    "referenceFingerprint": "86350cb0e8a919058cd85aba43477ddf394b395b5158ec4e3b66dd928e35975c"
  },
  "by:legislative:2019-03-16:彰化县:1": {
    "file": "assets/historical-by-election-returns/2019-changhua-d1-village-results.json",
    "counts": {
      "伸港鄉": 14,
      "線西鄉": 8,
      "和美鎮": 32,
      "鹿港鎮": 29,
      "福興鄉": 22,
      "秀水鄉": 14
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/efccc6d5-b5c6-4a54-a86c-601a73ed9fcd.zip",
    "fingerprint": "3094ec27f609c8b49b6128b5913abfe29299897cbdf5ace500a460cd0312b496",
    "official": [
      "柯呈枋",
      "紀慶堂",
      "黃振彥"
    ],
    "formal": [
      "柯呈枋",
      "紀慶堂",
      "黃振彥"
    ],
    "archive": "assets/historical-by-election-returns/2019-changhua-d1-legislative.json",
    "stationCount": 238,
    "referenceKind": "workbookRow",
    "referenceFingerprint": "6b520d7f6b63173bf8a330887f6d5e21171a16dc06f2b3cf3afb28247a42812a"
  },
  "by:legislative:2019-03-16:台南市:2": {
    "file": "assets/historical-by-election-returns/2019-tainan-d2-village-results.json",
    "counts": {
      "七股區": 18,
      "佳里區": 16,
      "麻豆區": 20,
      "善化區": 20,
      "大內區": 10,
      "玉井區": 10,
      "楠西區": 7,
      "西港區": 12,
      "安定區": 13,
      "新市區": 11,
      "山上區": 7,
      "新化區": 16,
      "左鎮區": 10,
      "南化區": 9
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/efccc6d5-b5c6-4a54-a86c-601a73ed9fcd.zip",
    "fingerprint": "3094ec27f609c8b49b6128b5913abfe29299897cbdf5ace500a460cd0312b496",
    "official": [
      "楊筱如",
      "郭國文",
      "吳炳輝",
      "謝龍介",
      "陳筱諭",
      "徐國棟"
    ],
    "formal": [
      "楊筱如",
      "郭國文",
      "吳炳輝",
      "謝龍介",
      "陳筱諭",
      "徐國棟"
    ],
    "archive": "assets/historical-by-election-returns/2019-tainan-d2-legislative.json",
    "stationCount": 301,
    "referenceKind": "workbookRow",
    "referenceFingerprint": "b82738050f2f5457d91bff64555f9896354b11f04d551f58e942e7040ead437e",
    "printedBookSha256": "5ac5b7196da0f5ee13e2f7c23e2faa1056b7580c35a742c00db9233c3c523971",
    "normalization": {
      "0176": "檨林里",
      "0177": "檨林里"
    }
  },
  "by:legislative:2019-03-16:金门县:all": {
    "file": "assets/historical-by-election-returns/2019-kinmen-village-results.json",
    "counts": {
      "金城鎮": 8,
      "金寧鄉": 6,
      "烈嶼鄉": 5,
      "烏坵鄉": 2,
      "金湖鎮": 8,
      "金沙鎮": 8
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/efccc6d5-b5c6-4a54-a86c-601a73ed9fcd.zip",
    "fingerprint": "3094ec27f609c8b49b6128b5913abfe29299897cbdf5ace500a460cd0312b496",
    "official": [
      "洪麗萍",
      "陳滄江",
      "蔡西湖",
      "盧冠宇",
      "洪志恒",
      "陳玉珍"
    ],
    "formal": [
      "洪麗萍",
      "陳滄江",
      "蔡西湖",
      "盧冠宇",
      "洪志恒",
      "陳玉珍"
    ],
    "archive": "assets/historical-by-election-returns/2019-kinmen-legislative.json",
    "stationCount": 82,
    "referenceKind": "workbookRow",
    "referenceFingerprint": "56ba64a94574ca5da8c7f6bf4389d25f207571ac8a64c3222270af3a6367b897"
  },
  "by:legislative:2019-01-27:台北市:2": {
    "file": "assets/historical-by-election-returns/2019-taipei-d2-village-results.json",
    "counts": {
      "大同區": 25,
      "士林區": 38
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/3bc24a52-0d29-49d3-bf87-959f5437c222.pdf",
    "fingerprint": "6ead00b8213798ff8012c4be7f1c59f409234dd88624bd2f23d651d0bd51954a",
    "official": [
      "陳源奇",
      "何志偉",
      "王奕凱",
      "陳炳甫",
      "陳思宇"
    ],
    "formal": [
      "陳源奇",
      "何志偉",
      "王奕凱",
      "陳炳甫",
      "陳思宇"
    ],
    "archive": "assets/historical-by-election-returns/2019-taipei-d2-legislative.json",
    "stationCount": 197,
    "referenceKind": "pdfPage",
    "referenceFingerprint": null
  }
});
Object.assign(additionalSpecs,{
  "by:legislative:2009-09-26:云林县:2": {
    "file": "assets/historical-by-election-returns/2009-yunlin-d2-village-results.json",
    "counts": {
      "崙背鄉": 14,
      "二崙鄉": 18,
      "西螺鎮": 27,
      "莿桐鄉": 14,
      "林內鄉": 10,
      "斗六市": 38,
      "大埤鄉": 15,
      "斗南鎮": 22,
      "古坑鄉": 20
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/4c7e8830-90b2-4559-82dc-99bf2f8ec3ff.pdf",
    "fingerprint": "855801457ace51b6edfe2be6b4543d40dbffe13e1183a2e0bbe359a2434f21c5",
    "official": [
      "張輝元",
      "張艮輝",
      "劉建國"
    ],
    "formal": [
      "張輝元",
      "張艮輝",
      "劉建國"
    ],
    "archive": "assets/historical-by-election-returns/2009-yunlin-d2-legislative.json",
    "stationCount": 258,
    "referenceKind": "pdfPage"
  },
  "by:legislative:2022-01-09:台中市:2": {
    "file": "assets/historical-by-election-returns/2022-taichung-d2-village-results.json",
    "counts": {
      "沙鹿區": 21,
      "龍井區": 16,
      "大肚區": 17,
      "烏日區": 16,
      "霧峰區": 20
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/6c58cafe-9622-4d33-a1c6-793a61bc19d2.pdf",
    "fingerprint": "9bec95a0967e437d5ea4556c83d0bd1850b3dbe67981cc843d8e4446e78dfdfe",
    "official": [
      "張烱春",
      "林金連",
      "李昇翰",
      "林靜儀",
      "顏寬恒"
    ],
    "formal": [
      "張烱春",
      "林金連",
      "李昇翰",
      "林靜儀",
      "顏寬恒"
    ],
    "archive": "assets/historical-by-election-returns/2022-taichung-d2-legislative.json",
    "stationCount": 258,
    "referenceKind": "pdfPage"
  },
  "by:legislative:2023-03-04:南投县:2": {
    "file": "assets/historical-by-election-returns/2023-nantou-d2-village-results.json",
    "counts": {
      "南投市": 34,
      "竹山鎮": 28,
      "集集鎮": 11,
      "名間鄉": 23,
      "鹿谷鄉": 13,
      "水里鄉": 19,
      "信義鄉": 15
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/90ad464c-121c-4827-8ebc-7df3cc055135.pdf",
    "fingerprint": "794925729414f0a9df72b7012a084f86cb309307006f4e4768e9e4cca988a19f",
    "official": [
      "蔡培慧",
      "林明溱",
      "魯昱君",
      "陳聰鑑"
    ],
    "formal": [
      "蔡培慧",
      "林明溱",
      "鲁昱君",
      "陈聪鉴"
    ],
    "archive": "assets/historical-by-election-returns/2023-nantou-d2-legislative.json",
    "stationCount": 253,
    "referenceKind": "pdfPage",
    "confirmedException": {
      "town": "信義鄉",
      "village": "卡里布安村",
      "established": "2022-07-01",
      "from": "望美村",
      "notAGeometryVerification": true
    }
  }
});
Object.assign(additionalSpecs,{
  "by:legislative:2009-12-05:南投县:1": {
    "file": "assets/historical-by-election-returns/2009-nantou-d1-village-results.json",
    "counts": {
      "埔里鎮": 33,
      "草屯鎮": 27,
      "中寮鄉": 18,
      "魚池鄉": 11,
      "國姓鄉": 13,
      "仁愛鄉": 15
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/a1722429-0ff2-46d3-ac5e-352df199f886.pdf",
    "fingerprint": "7da93354f4e0fb2c640f85b0fc9f1adc9195c5a8ed0b2f2a039e143382ac0cfc",
    "official": [
      "馬文君",
      "林耘生"
    ],
    "formal": [
      "馬文君",
      "林耘生"
    ],
    "archive": "assets/historical-by-election-returns/2009-nantou-d1-legislative.json",
    "stationCount": 212,
    "referenceKind": "pdfPage",
    "excluded": [
      "325",
      "326",
      "327",
      "328",
      "329",
      "330"
    ]
  },
  "by:legislative:2010-02-27:花蓮县:all": {
    "file": "assets/historical-by-election-returns/2010-hualien-village-results.json",
    "counts": {
      "花蓮市": 39,
      "新城鄉": 8,
      "秀林鄉": 9,
      "吉安鄉": 18,
      "壽豐鄉": 15,
      "鳳林鎮": 12,
      "光復鄉": 14,
      "豐濱鄉": 5,
      "萬榮鄉": 6,
      "瑞穗鄉": 11,
      "玉里鎮": 15,
      "富里鄉": 13,
      "卓溪鄉": 6
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/e18f85ef-6b25-44c9-9939-b5a36d54dd51.pdf",
    "fingerprint": "d84ad029c3413bc114735e918aa9aa7845f75aa735fe584d176925ce27f6938f",
    "official": [
      "施勝郎",
      "蕭美琴",
      "王廷升"
    ],
    "formal": [
      "施勝郎",
      "蕭美琴",
      "王廷升"
    ],
    "archive": "assets/historical-by-election-returns/2010-hualien-legislative.json",
    "stationCount": 277,
    "referenceKind": "pdfPage",
    "excluded": [
      "022",
      "023",
      "029"
    ]
  }
});
Object.assign(additionalSpecs,{
  "by:legislative:2015-02-07:苗栗县:2": {
    "file": "assets/historical-by-election-returns/2015-miaoli-d2-village-results.json",
    "counts": {
      "頭份鎮": 32,
      "三灣鄉": 8,
      "南庄鄉": 9,
      "苗栗市": 28,
      "頭屋鄉": 8,
      "獅潭鄉": 7,
      "公館鄉": 19,
      "大湖鄉": 12,
      "泰安鄉": 8,
      "卓蘭鎮": 9
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/cd85decd-4598-42de-ac2c-9807501aee27.pdf",
    "fingerprint": "f8bb1f99f6a8bf8f6ca089cd32cd067d93b12dfcae0b838e76863bd328f95a62",
    "official": [
      "吳宜臻",
      "徐志榮",
      "陳淑芬"
    ],
    "formal": [
      "吳宜臻",
      "徐志榮",
      "陳淑芬"
    ],
    "archive": "assets/historical-by-election-returns/2015-miaoli-d2-legislative.json",
    "stationCount": 244,
    "referenceKind": "pdfPage",
    "excluded": [
      "234",
      "242",
      "243"
    ],
    "groupEvidence": {
      "url": "https://web.cec.gov.tw/api/file/d9414eb6-ecea-4ff9-b618-8f0ddf8f8b9f.pdf",
      "pages": [
        2
      ],
      "stationIds": [
        "243"
      ],
      "heldVillagesByTown": {
        "卓蘭鎮": [
          "坪林里",
          "西坪里"
        ]
      }
    }
  },
  "by:legislative:2015-02-07:屏东县:3": {
    "file": "assets/historical-by-election-returns/2015-pingtung-d3-village-results.json",
    "counts": {
      "新園鄉": 15,
      "崁頂鄉": 8,
      "南州鄉": 10,
      "新埤鄉": 7,
      "來義鄉": 0,
      "東港鎮": 23,
      "林邊鄉": 10,
      "佳冬鄉": 12,
      "枋寮鄉": 15,
      "春日鄉": 0,
      "枋山鄉": 4,
      "獅子鄉": 0,
      "牡丹鄉": 0,
      "車城鄉": 11,
      "滿州鄉": 8,
      "恆春鎮": 17,
      "琉球鄉": 8
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/3d94dbea-2f42-42f6-8b7b-2692c07d3d55.pdf",
    "fingerprint": "933a25e7924895c185770c1f5c59d68ff7bee4be40a4cc9688e5da00fd22a0ee",
    "official": [
      "蔡宗融",
      "吳甲第",
      "廖婉汝",
      "莊瑞雄"
    ],
    "formal": [
      "蔡宗融",
      "吳甲第",
      "廖婉汝",
      "莊瑞雄"
    ],
    "archive": "assets/historical-by-election-returns/2015-pingtung-d3-legislative.json",
    "stationCount": 217,
    "referenceKind": "pdfPage",
    "excluded": [
      "063",
      "064",
      "153",
      "160",
      "161",
      "162"
    ],
    "groupEvidence": {
      "url": "https://web.cec.gov.tw/api/file/6f3cb7f9-28fd-4f3f-889c-bb587c46f0da.pdf",
      "pages": [
        23,
        27,
        28
      ],
      "stationIds": [
        "063",
        "064",
        "153",
        "160",
        "161",
        "162"
      ],
      "heldTowns": [
        "來義鄉",
        "春日鄉",
        "獅子鄉",
        "牡丹鄉"
      ]
    }
  }
});
Object.assign(additionalSpecs,{
  "by:legislative:2010-02-27:新竹县:all": {
    "file": "assets/historical-by-election-returns/2010-hsinchu-county-village-results.json",
    "counts": {
      "竹北市": 26,
      "竹東鎮": 0,
      "新埔鎮": 19,
      "關西鎮": 21,
      "湖口鄉": 20,
      "新豐鄉": 17,
      "芎林鄉": 12,
      "橫山鄉": 11,
      "北埔鄉": 0,
      "寶山鄉": 10,
      "峨眉鄉": 6,
      "尖石鄉": 7,
      "五峰鄉": 4
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/23dce3e8-bf89-446c-b96d-637d40d3d44f.pdf",
    "fingerprint": "40754d78a777425adea5f245594260dd2030aa9c0dc1348dbcb1cd518d6abbe9",
    "formal": [
      "彭紹瑾",
      "鄭永堂"
    ],
    "official": [
      "彭紹瑾",
      "鄭永堂"
    ],
    "archive": "assets/historical-by-election-returns/2010-hsinchu-county-legislative.json",
    "stationCount": 345,
    "referenceKind": "pdfPage",
    "excluded": [
      "078",
      "079",
      "080",
      "081",
      "082",
      "083",
      "084",
      "085",
      "086",
      "087",
      "088",
      "089",
      "090",
      "091",
      "092",
      "093",
      "094",
      "095",
      "096",
      "097",
      "098",
      "099",
      "100",
      "101",
      "102",
      "103",
      "104",
      "105",
      "106",
      "107",
      "108",
      "109",
      "110",
      "111",
      "112",
      "113",
      "114",
      "115",
      "116",
      "117",
      "118",
      "119",
      "120",
      "121",
      "122",
      "123",
      "124",
      "125",
      "126",
      "127",
      "128",
      "129",
      "130",
      "131",
      "132",
      "133",
      "134",
      "135",
      "136",
      "137",
      "138",
      "139",
      "140",
      "141",
      "305",
      "306",
      "307",
      "308",
      "309",
      "310",
      "311",
      "312",
      "313",
      "314"
    ],
    "groupEvidence": {
      "classification": "unresolved_original_village_labels",
      "url": "https://web.cec.gov.tw/api/file/23dce3e8-bf89-446c-b96d-637d40d3d44f.pdf",
      "pages": [
        4,
        5,
        14
      ],
      "stationIds": [
        "083",
        "084",
        "085",
        "086",
        "087",
        "088",
        "103",
        "104",
        "105",
        "310"
      ],
      "heldTowns": [
        "竹東鎮",
        "北埔鄉"
      ]
    }
  }
});
const fieldKeys=['electorate','ballots','valid','invalid'],acceptedFields=['original_returns','statistics'];
const check=(ok,msg)=>{if(!ok)throw Error('补选村里验收: '+msg)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b), nn=n=>Number.isSafeInteger(n)&&n>=0;
function verify(c,d,archive){
 const id=c?.id, legacy=id===contestId, s=legacy?legacySpec:additionalSpecs[id];
 check(s&&c.office==='legislative'&&c.nature==='by-election'&&c.electorate==='regional','正式场次');
 const partial=!!s.excluded;
 const num=s.official.length, count=Object.values(s.counts).reduce((a,b)=>a+b,0);
 check(d?.schemaVersion===1&&d.contestId===id&&d.date===c.date&&d.office===c.office&&d.nature===c.nature&&d.ballot===c.electorate&&d.mapRenderable===false,'当届原表层级');
 check(d.source?.url===s.sourceUrl&&(legacy?d.source.replayedBinarySha256===s.fingerprint&&d.source.pinnedResearchSha256===s.fingerprint:d.source.sha256===s.fingerprint),'原件指纹');
 check(legacy?d.publicationStatus==='official-printed-village-download-only'&&d.precinctVotes===null:d.publicationStatus===(partial?'official-form8-partial-village-results':'official-form8-village-results')&&d.scope===(partial?'official-form8-partial-single-village-reporting-unit-sum':'official-form8-village-reporting-unit-sum'),'统计口径');
 check(eq(d.ballotOrder?.map(x=>[x.number,x.name]),s.official.map((n,i)=>[i+1,n]))&&eq(c.candidates.map(x=>[x.number,x.name]),s.formal.map((n,i)=>[i+1,n])),'候选次序');
 check(Array.isArray(d.units)&&d.units.length===count,'村里行数');
 const seen=new Set(), seenRefs=new Set();
 const stationRows=s.archive?new Map(archive?.rows?.map(r=>[r.station,r])):null;
 if(s.archive)check(archive?.contestId===id&&archive.source?.sha256===s.fingerprint&&archive.source?.url===s.sourceUrl&&(!s.referenceFingerprint||archive.source?.workbookSha256===s.referenceFingerprint)&&archive.rows.length===s.stationCount&&stationRows.size===s.stationCount,'逐所原件覆盖');
 if(s.confirmedException)check(eq(d.confirmedException,s.confirmedException),'当届新增村生效证据');
 if(s.printedBookSha256)check(d.printedBook?.sha256===s.printedBookSha256,'造字及所属里别公告指纹');
 const heldKeys=new Set(), heldRows=[];
 if(partial){
  const split=r=>r.villageLabelAsPrinted.split('／');
  const rowKey=(r,label)=>JSON.stringify([r.townAsPrinted,label]);
  const g=s.groupEvidence;
  if(g){
   check(eq(d.groupEvidence,g),'当届合报证据');
   for(const [town,names] of Object.entries(g.heldVillagesByTown||{}))for(const name of names)heldKeys.add(JSON.stringify([town,name]));
  }
  for(const r of archive.rows)if(split(r).length>1)for(const name of split(r))heldKeys.add(rowKey(r,name));
  heldRows.push(...archive.rows.filter(r=>g?.heldTowns?.includes(r.townAsPrinted)||split(r).some(name=>heldKeys.has(rowKey(r,name)))));
  if(g)check(g.stationIds.every(id=>heldRows.some(r=>r.station===id)),'公报中的合报投开票所隔离');
  check(eq(heldRows.map(r=>r.station),s.excluded),'跨村里及受影响的单村里行完整隔离');
 }
 for(const r of d.units){
  const key=JSON.stringify([r.townNameAsPrinted,r.villageNameAsPrinted]), pages=legacy?[r.pdfPage]:r.pdfPages;
  check(Object.hasOwn(s.counts,r.townNameAsPrinted)&&typeof r.villageNameAsPrinted==='string'&&/[村里]$/.test(r.villageNameAsPrinted.trim())&&!/[、／□]/.test(r.villageNameAsPrinted)&&!seen.has(key),'村里原表主键');
  seen.add(key);
  check(r.station===undefined&&r.villageOfficialCode===undefined&&(s.archive||Array.isArray(pages)&&pages.length&&pages.every(p=>Number.isInteger(p)&&p>=s.minPage&&p<=s.maxPage)&&(!legacy||(Number.isInteger(r.sourceTextLine)&&r.sourceTextLine>0))),'原表页及独立村里口径');
  const t=r.turnout;
  check(Array.isArray(r.ballotVotes)&&r.ballotVotes.length===num&&r.ballotVotes.every(nn)&&t&&Object.keys(t).length===4&&fieldKeys.every(k=>nn(t[k])),'票格与四项统计');
  check(r.ballotVotes.reduce((a,b)=>a+b)===t.valid&&t.valid+t.invalid===t.ballots&&t.ballots<=t.electorate,'逐行闭合');
  if(stationRows){
   check(/^\p{Script=Han}+[村里]$/u.test(r.villageNameAsPrinted)&&Array.isArray(r.originalRowReferences)&&r.originalRowReferences.length>0,'当届原印单里');
   const selected=r.originalRowReferences.map(ref=>{
    const source=stationRows.get(ref.id);
    check(source&&(!partial||!s.excluded.includes(ref.id))&&!seenRefs.has(ref.id)&&Number.isSafeInteger(ref[s.referenceKind])&&ref[s.referenceKind]===source[s.referenceKind]&&source.townAsPrinted===r.townNameAsPrinted&&(s.normalization?.[ref.id]??source.villageLabelAsPrinted)===r.villageNameAsPrinted,'固定原表行、所属里及唯一引用');
    seenRefs.add(ref.id);return source;
   });
   check(eq(r.ballotVotes,Array.from({length:num},(_,i)=>selected.reduce((n,v)=>n+v.ballotVotes[i],0)))&&fieldKeys.every(k=>selected.reduce((n,v)=>n+v[k],0)===t[k]),'逐所重算村里各字段');
  }
 }
 if(stationRows)check(seenRefs.size+heldRows.length===stationRows.size,'覆盖全部固定原表行');
 const heldForParent=heldRows.map(r=>({townNameAsPrinted:r.townAsPrinted,ballotVotes:r.ballotVotes,turnout:Object.fromEntries(fieldKeys.map(k=>[k,r[k]]))}));
 function compare(rows,parent){
  check(eq(Array.from({length:num},(_,i)=>rows.reduce((n,r)=>n+r.ballotVotes[i],0)),parent.candidates.map(v=>v.votes)),'上级候选票闭合');
  check(fieldKeys.every(k=>rows.reduce((n,r)=>n+r.turnout[k],0)===parent.turnout[k]),'上级统计闭合');
 }
 check(c.town_results?.length===Object.keys(s.counts).length,'正式行政区小计');
 for(const [town,n] of Object.entries(s.counts)){
  const rows=d.units.filter(x=>x.townNameAsPrinted===town), parent=c.town_results.find(x=>x.name===town);
  check(rows.length===n&&parent,'正式行政区覆盖');compare([...rows,...heldForParent.filter(r=>r.townNameAsPrinted===town)],parent);
 }
 if(id==='by:legislative:2013-01-26:台中市:2')check(eq(d.units.filter(x=>x.townNameAsPrinted==='大里區').map(x=>x.villageNameAsPrinted).sort(),['東湖里','西湖里'].sort()),'大里两里正式范围');
 compare([...d.units,...heldForParent],c);
 return {file:s.file,units:count,voteCells:count*num,statisticsFields:count*4,fields:partial?[]:acceptedFields.slice(),...(partial?{partialCoverage:true}:{}),grain:legacy?'official_printed_village':'official_form8_village_scope',mapRenderable:false};
}
function applyOne(read,by,special,id,path){
 const c=by.contests.find(c=>c.id===id), row=special.find(r=>r.id==='village:'+id);
 check(c&&row,'现有稳定任务键');
 const result=verify(c,read(path),additionalSpecs[id]?.archive?read(additionalSpecs[id].archive):undefined);
 Object.assign(row,{state:'partial',verifiedVillageReturns:result});
 if(!result.partialCoverage)row.status.votes=row.status.statistics='recorded';
 return result;
}
function apply(read,by,special){return applyOne(read,by,special,contestId,file)}
function applyAll(read,by,special){return [apply(read,by,special),...Object.entries(additionalSpecs).map(([id,s])=>applyOne(read,by,special,id,s.file))]}
module.exports={verify,apply,applyAll,contestId,file,additionalSpecs};
