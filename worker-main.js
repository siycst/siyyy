/* SIYYY 主站 Worker 完整代码（静态站点 + API 共存）
 * 直接全选粘贴到 siyyy Worker 的 Edit code → Save and deploy
 * 非 /api/ 请求自动交给静态资源绑定（自动识别 ASSETS 等任意 binding 名）
 */
var CN_ISOS = { CN: 1, HK: 1, MO: 1, TW: 1 }; // 中国境内（含中国香港、中国澳门、中国台湾）
// 20 个 ADS-B 采样点，覆盖全国主要枢纽与国际出港航路（半径单位 nm，上限 250）
var ADsbPoints = [
  [40.08, 116.58, 250], // 北京
  [40.86, 111.82, 200], // 呼和浩特
  [41.64, 123.48, 250], // 沈阳
  [45.62, 126.25, 250], // 哈尔滨
  [38.97, 121.54, 200], // 大连
  [31.14, 121.81, 250], // 上海
  [36.36, 120.09, 200], // 青岛
  [26.08, 119.66, 220], // 福州
  [30.78, 114.21, 220], // 武汉
  [28.19, 113.22, 200], // 长沙
  [23.39, 113.30, 250], // 广州
  [22.31, 113.92, 180], // 中国香港
  [22.61, 108.17, 220], // 南宁
  [19.93, 110.46, 200], // 海口
  [24.54, 118.13, 200], // 厦门
  [30.57, 103.95, 250], // 成都
  [29.72, 106.64, 200], // 重庆
  [25.10, 102.73, 220], // 昆明
  [34.45, 108.75, 220], // 西安
  [43.91, 87.47, 250]   // 乌鲁木齐
];
/* 34 个省级行政中心（直辖市、省会、自治区首府，含中国香港、中国澳门、中国台湾）
 * 航班国内出发端仅允许这些城市：[中文名, 纬度, 经度, 常用机场 IATA, 英文/拼音别名] */
var CN_CAPITALS = [
  ['北京',39.90,116.41,['PEK','PKX'],'beijing peking'],
  ['天津',39.08,117.20,['TSN'],'tianjin'],
  ['石家庄',38.04,114.51,['SJW'],'shijiazhuang'],
  ['太原',37.87,112.55,['TYN'],'taiyuan'],
  ['呼和浩特',40.84,111.75,['HET'],'hohhot huhehaote'],
  ['沈阳',41.80,123.43,['SHE'],'shenyang'],
  ['长春',43.82,125.32,['CGQ'],'changchun'],
  ['哈尔滨',45.80,126.53,['HRB'],'harbin'],
  ['上海',31.23,121.47,['PVG','SHA'],'shanghai'],
  ['南京',32.06,118.80,['NKG'],'nanjing'],
  ['杭州',30.27,120.15,['HGH'],'hangzhou'],
  ['合肥',31.82,117.23,['HFE'],'hefei'],
  ['福州',26.07,119.30,['FOC'],'fuzhou'],
  ['南昌',28.68,115.86,['KHN'],'nanchang'],
  ['济南',36.65,117.12,['TNA'],'jinan'],
  ['郑州',34.75,113.62,['CGO'],'zhengzhou'],
  ['武汉',30.59,114.31,['WUH'],'wuhan'],
  ['长沙',28.23,112.94,['CSX'],'changsha'],
  ['广州',23.13,113.26,['CAN'],'guangzhou canton'],
  ['南宁',22.82,108.37,['NNG'],'nanning'],
  ['海口',20.03,110.35,['HAK'],'haikou'],
  ['重庆',29.56,106.55,['CKG'],'chongqing'],
  ['成都',30.57,104.07,['CTU','TFU'],'chengdu'],
  ['贵阳',26.65,106.63,['KWE'],'guiyang'],
  ['昆明',25.04,102.71,['KMG'],'kunming'],
  ['拉萨',29.65,91.13,['LXA'],'lhasa lasa'],
  ['西安',34.34,108.94,['XIY','SIA'],'xian'],
  ['兰州',36.06,103.83,['LHW'],'lanzhou'],
  ['西宁',36.62,101.78,['XNN'],'xining'],
  ['银川',38.49,106.23,['INC'],'yinchuan'],
  ['乌鲁木齐',43.83,87.62,['URC'],'urumqi wulumuqi'],
  ['中国香港',22.32,114.17,['HKG'],'hongkong'],
  ['中国澳门',22.20,113.54,['MFM'],'macau macao'],
  ['中国台北',25.03,121.57,['TPE','TSA'],'taipei']
];
/* 常见境外城市中文名（航班到达端展示用） */
var INTL_CN = {
  london:'伦敦', paris:'巴黎', 'new york':'纽约', 'los angeles':'洛杉矶',
  'san francisco':'旧金山', chicago:'芝加哥', seattle:'西雅图', miami:'迈阿密',
  tokyo:'东京', osaka:'大阪', seoul:'首尔', singapore:'新加坡', dubai:'迪拜',
  doha:'多哈', 'abu dhabi':'阿布扎比', sydney:'悉尼', melbourne:'墨尔本',
  amsterdam:'阿姆斯特丹', frankfurt:'法兰克福', berlin:'柏林', madrid:'马德里',
  rome:'罗马', vienna:'维也纳', zurich:'苏黎世', istanbul:'伊斯坦布尔',
  moscow:'莫斯科', bangkok:'曼谷', 'kuala lumpur':'吉隆坡', jakarta:'雅加达',
  manila:'马尼拉', hanoi:'河内', 'ho chi minh city':'胡志明市', delhi:'新德里',
  mumbai:'孟买', toronto:'多伦多', vancouver:'温哥华', montreal:'蒙特利尔',
  'sao paulo':'圣保罗', 'buenos aires':'布宜诺斯艾利斯', johannesburg:'约翰内斯堡',
  cairo:'开罗', nairobi:'内罗毕', auckland:'奥克兰', brussels:'布鲁塞尔',
  copenhagen:'哥本哈根', stockholm:'斯德哥尔摩', oslo:'奥斯陆', helsinki:'赫尔辛基',
  dublin:'都柏林', lisbon:'里斯本', athens:'雅典', budapest:'布达佩斯',
  prague:'布拉格', warsaw:'华沙', colombo:'科伦坡', dhaka:'达卡',
  riyadh:'利雅得', jeddah:'吉达', almaty:'阿拉木图', tashkent:'塔什干'
};
/* 国内其余地级市与主要城市（与上面 34 个省级行政中心合并即为国内天气全量城市） */
var CN_CITIES = [
  // 华北
  ['唐山',39.63,118.18],['秦皇岛',39.94,119.60],['邯郸',36.62,114.49],['保定',38.87,115.46],
  ['张家口',40.77,114.89],['承德',40.95,117.96],['沧州',38.30,116.84],['廊坊',39.52,116.68],
  ['衡水',37.74,115.67],['邢台',37.07,114.50],['大同',40.08,113.30],['阳泉',37.86,113.58],
  ['长治',36.20,113.12],['晋城',35.49,112.85],['朔州',39.33,112.43],['晋中',37.69,112.75],
  ['运城',35.02,111.00],['忻州',38.42,112.73],['临汾',36.09,111.52],['吕梁',37.52,111.14],
  ['包头',40.66,109.84],['乌海',39.70,106.83],['赤峰',42.26,118.89],['通辽',43.65,122.24],
  ['鄂尔多斯',39.82,109.99],['呼伦贝尔',49.21,119.77],['巴彦淖尔',40.74,107.39],['乌兰察布',41.03,113.11],
  // 东北
  ['大连',38.91,121.61],['鞍山',41.11,123.00],['抚顺',41.88,124.08],['本溪',41.31,123.77],
  ['丹东',40.13,124.35],['锦州',41.10,121.13],['营口',40.67,122.24],['阜新',42.02,121.67],
  ['辽阳',41.11,123.18],['盘锦',41.12,122.07],['铁岭',42.29,123.84],['朝阳',41.57,120.45],
  ['葫芦岛',40.71,120.86],['吉林',43.84,126.55],['四平',43.17,124.35],['辽源',42.90,125.14],
  ['通化',41.73,125.94],['白山',41.94,127.67],['松原',45.14,124.82],['白城',45.62,122.84],
  ['延吉',42.90,129.51],['齐齐哈尔',47.35,123.92],['鸡西',45.30,130.98],['鹤岗',47.30,130.28],
  ['双鸭山',46.65,131.16],['大庆',46.59,125.10],['伊春',47.73,128.90],['佳木斯',46.80,130.32],
  ['七台河',45.80,131.00],['牡丹江',44.55,129.63],['黑河',50.25,127.53],['绥化',46.63,126.99],
  ['加格达奇',50.42,124.12],
  // 华东
  ['无锡',31.49,120.31],['徐州',34.26,117.18],['常州',31.81,119.97],['苏州',31.30,120.59],
  ['南通',31.98,120.89],['连云港',34.60,119.16],['淮安',33.60,119.02],['盐城',33.35,120.16],
  ['扬州',32.39,119.41],['镇江',32.19,119.43],['泰州',32.46,119.92],['宿迁',33.96,118.28],
  ['宁波',29.87,121.55],['温州',28.00,120.70],['嘉兴',30.75,120.75],['湖州',30.89,120.09],
  ['绍兴',30.00,120.58],['金华',29.08,119.65],['衢州',28.97,118.86],['舟山',30.02,122.21],
  ['台州',28.66,121.42],['丽水',28.47,119.92],['芜湖',31.33,118.38],['蚌埠',32.92,117.39],
  ['淮南',32.63,117.00],['马鞍山',31.67,118.51],['淮北',33.95,116.80],['铜陵',30.95,117.81],
  ['安庆',30.54,117.05],['黄山',29.72,118.34],['滁州',32.30,118.32],['阜阳',32.89,115.81],
  ['宿州',33.65,116.98],['六安',31.75,116.50],['亳州',33.85,115.78],['池州',30.66,117.49],
  ['宣城',30.95,118.76],['厦门',24.48,118.09],['莆田',25.43,119.00],['三明',26.27,117.62],
  ['泉州',24.87,118.68],['漳州',24.51,117.65],['南平',26.64,118.18],['龙岩',25.10,117.02],
  ['宁德',26.65,119.55],['景德镇',29.27,117.18],['萍乡',27.62,113.85],['九江',29.71,116.00],
  ['新余',27.81,114.92],['鹰潭',28.24,117.07],['赣州',25.83,114.94],['吉安',27.11,114.99],
  ['宜春',27.82,114.42],['抚州',27.98,116.36],['上饶',28.45,117.97],['青岛',36.07,120.38],
  ['淄博',36.81,118.06],['枣庄',34.81,117.32],['东营',37.43,118.67],['烟台',37.47,121.45],
  ['潍坊',36.71,119.16],['济宁',35.41,116.59],['泰安',36.20,117.09],['威海',37.51,122.12],
  ['日照',35.42,119.53],['临沂',35.10,118.35],['德州',37.45,116.36],['聊城',36.46,115.98],
  ['滨州',37.38,117.97],['菏泽',35.24,115.48],
  // 华中
  ['开封',34.80,114.31],['洛阳',34.62,112.45],['平顶山',33.77,113.19],['安阳',36.10,114.39],
  ['鹤壁',35.54,114.30],['新乡',35.30,113.93],['焦作',35.22,113.24],['濮阳',35.76,115.03],
  ['许昌',34.04,113.85],['漯河',33.58,113.91],['三门峡',34.78,111.20],['南阳',32.99,112.53],
  ['商丘',34.41,115.65],['信阳',32.15,114.09],['周口',33.63,114.65],['驻马店',32.98,114.02],
  ['黄石',30.20,115.00],['十堰',32.63,110.79],['宜昌',30.69,111.29],['襄阳',32.01,112.12],
  ['鄂州',30.40,114.89],['荆门',31.04,112.20],['孝感',30.93,113.92],['荆州',30.34,112.24],
  ['黄冈',30.45,114.87],['咸宁',29.84,114.32],['随州',31.69,113.38],['恩施',30.27,109.49],
  ['株洲',27.83,113.13],['湘潭',27.83,112.94],['衡阳',26.89,112.57],['邵阳',27.12,111.47],
  ['岳阳',29.37,113.13],['常德',29.03,111.70],['张家界',29.12,110.48],['益阳',28.58,112.35],
  ['郴州',25.77,113.01],['永州',26.42,111.61],['怀化',27.57,109.96],['娄底',27.69,112.17],
  ['吉首',28.31,109.74],
  // 华南
  ['深圳',22.54,114.06],['珠海',22.27,113.58],['汕头',23.35,116.68],['佛山',23.02,113.12],
  ['韶关',24.81,113.60],['湛江',21.27,110.36],['肇庆',23.05,112.47],['江门',22.58,113.08],
  ['茂名',21.66,110.92],['惠州',23.11,114.42],['梅州',24.29,116.12],['汕尾',22.79,115.38],
  ['河源',23.74,114.70],['阳江',21.86,111.98],['清远',23.68,113.06],['东莞',23.02,113.75],
  ['中山',22.52,113.38],['潮州',23.66,116.62],['揭阳',23.55,116.37],['云浮',22.92,112.04],
  ['柳州',24.33,109.42],['桂林',25.27,110.29],['梧州',23.48,111.28],['北海',21.48,109.12],
  ['防城港',21.61,108.35],['钦州',21.98,108.65],['贵港',23.11,109.60],['玉林',22.63,110.15],
  ['百色',23.90,106.62],['贺州',24.40,111.57],['河池',24.69,108.08],['来宾',23.75,109.22],
  ['崇左',22.40,107.36],['三亚',18.25,109.51],['三沙',16.83,112.34],['儋州',19.52,109.58],
  ['琼海',19.26,110.47],['文昌',19.54,110.80],
  // 西南
  ['自贡',29.34,104.78],['攀枝花',26.58,101.72],['泸州',28.87,105.44],['德阳',31.13,104.40],
  ['绵阳',31.47,104.68],['广元',32.44,105.84],['遂宁',30.53,105.59],['内江',29.58,105.06],
  ['乐山',29.55,103.77],['南充',30.84,106.11],['眉山',30.08,103.85],['宜宾',28.77,104.62],
  ['广安',30.48,106.63],['达州',31.21,107.50],['雅安',29.98,103.01],['巴中',31.87,106.59],
  ['资阳',30.13,104.89],['马尔康',31.90,102.22],['康定',30.05,101.96],['西昌',27.89,102.26],
  ['六盘水',26.59,104.83],['遵义',27.73,106.93],['安顺',26.25,105.95],['毕节',27.30,105.29],
  ['铜仁',27.71,109.20],['兴义',25.09,104.90],['凯里',26.58,107.98],['都匀',26.26,107.52],
  ['曲靖',25.49,103.80],['玉溪',24.35,102.54],['保山',25.11,99.16],['昭通',27.34,103.72],
  ['丽江',26.87,100.23],['普洱',22.79,100.97],['临沧',23.88,100.09],['楚雄',25.03,101.55],
  ['蒙自',23.37,103.38],['文山',23.37,104.24],['景洪',22.01,100.80],['大理',25.59,100.27],
  ['芒市',24.43,98.58],['六库',25.82,98.85],['香格里拉',27.83,99.71],['日喀则',29.27,88.88],
  ['昌都',31.14,97.17],['林芝',29.65,94.36],['山南',29.24,91.77],['那曲',31.48,92.05],
  ['狮泉河',32.50,80.10],
  // 西北
  ['铜川',34.90,108.94],['宝鸡',34.36,107.24],['咸阳',34.33,108.71],['渭南',34.50,109.51],
  ['延安',36.59,109.49],['汉中',33.07,107.02],['榆林',38.29,109.73],['安康',32.68,109.03],
  ['商洛',33.87,109.94],['嘉峪关',39.77,98.29],['金昌',38.52,102.19],['白银',36.55,104.14],
  ['天水',34.58,105.72],['武威',37.93,102.64],['张掖',38.93,100.45],['平凉',35.54,106.71],
  ['酒泉',39.73,98.50],['庆阳',35.73,107.64],['定西',35.58,104.63],['陇南',33.40,104.92],
  ['临夏',35.60,103.21],['合作',35.18,102.91],['海东',36.50,102.18],['海晏',36.88,100.90],
  ['同仁',35.52,102.02],['共和',36.28,100.62],['玛沁',34.92,99.99],['玉树',32.99,97.01],
  ['德令哈',37.37,97.37],['石嘴山',39.02,106.39],['吴忠',37.99,106.20],['固原',36.01,106.28],
  ['中卫',37.51,105.19],['克拉玛依',45.60,84.87],['吐鲁番',42.95,89.19],['哈密',42.82,93.51],
  ['昌吉',44.01,87.30],['博乐',44.90,82.07],['库尔勒',41.76,86.14],['阿克苏',41.17,80.26],
  ['阿图什',39.72,76.17],['喀什',39.47,75.99],['和田',37.11,79.92],['伊宁',43.92,81.32],
  ['塔城',46.75,82.98],['阿勒泰',47.85,88.14],['石河子',44.31,86.06],['阿拉尔',40.55,81.28],
  ['图木舒克',39.86,79.89],['五家渠',44.33,87.32],
  // 中国台湾
  ['新北',25.01,121.46],['桃园',24.99,121.30],['台中',24.15,120.68],['台南',22.99,120.21],
  ['高雄',22.63,120.30],['基隆',25.13,121.74],['新竹',24.81,120.97],['嘉义',23.48,120.45],
  ['宜兰',24.75,121.75],['花莲',23.99,121.61],['台东',22.76,121.14],['屏东',22.68,120.49],
  ['南投',23.91,120.69],['云林',23.71,120.43],['苗栗',24.56,120.82],['澎湖',23.57,119.58],
  ['金门',24.43,118.32],['马祖',26.15,119.95]
];
/* 国际天气：各国首都（不含中国及中国香港、中国澳门、中国台湾，均归入国内城市） */
var WORLD_CAPITALS = [
  // 亚洲
  ['东京',35.69,139.69],['首尔',37.57,126.98],['新加坡',1.35,103.82],['曼谷',13.76,100.50],
  ['吉隆坡',3.14,101.69],['雅加达',-6.21,106.85],['马尼拉',14.60,120.98],['河内',21.03,105.85],
  ['金边',11.56,104.92],['万象',17.97,102.60],['仰光',16.87,96.17],['内比都',19.76,96.08],
  ['新德里',28.61,77.21],['伊斯兰堡',33.68,73.05],['达卡',23.81,90.41],['科伦坡',6.93,79.86],
  ['加德满都',27.72,85.32],['廷布',27.47,89.64],['马累',4.17,73.51],['乌兰巴托',47.92,106.92],
  ['阿斯塔纳',51.17,71.43],['比什凯克',42.87,74.59],['杜尚别',38.56,68.79],['塔什干',41.30,69.24],
  ['阿什哈巴德',37.96,58.38],['巴库',40.38,49.89],['第比利斯',41.72,44.79],['埃里温',40.18,44.51],
  ['利雅得',24.71,46.68],['多哈',25.29,51.53],['阿布扎比',24.45,54.38],['马斯喀特',23.59,58.41],
  ['麦纳麦',26.23,50.59],['科威特城',29.38,47.98],['安曼',31.95,35.93],['耶路撒冷',31.77,35.21],
  ['贝鲁特',33.89,35.50],['大马士革',33.51,36.29],['巴格达',33.31,44.36],['德黑兰',35.69,51.39],
  ['喀布尔',34.53,69.17],['安卡拉',39.93,32.86],['尼科西亚',35.17,33.36],
  // 欧洲
  ['伦敦',51.51,-0.13],['巴黎',48.86,2.35],['柏林',52.52,13.40],['马德里',40.42,-3.70],
  ['罗马',41.90,12.50],['维也纳',48.21,16.37],['阿姆斯特丹',52.37,4.90],['布鲁塞尔',50.85,4.35],
  ['苏黎世',47.38,8.54],['日内瓦',46.20,6.14],['里斯本',38.72,-9.14],['都柏林',53.35,-6.26],
  ['哥本哈根',55.68,12.57],['斯德哥尔摩',59.33,18.07],['奥斯陆',59.91,10.75],['赫尔辛基',60.17,24.94],
  ['雷克雅未克',64.15,-21.94],['华沙',52.23,21.01],['布拉格',50.08,14.44],['布达佩斯',47.50,19.04],
  ['布加勒斯特',44.43,26.10],['索非亚',42.70,23.32],['雅典',37.98,23.73],['贝尔格莱德',44.79,20.45],
  ['萨格勒布',45.81,15.98],['卢布尔雅那',46.06,14.51],['布拉迪斯拉发',48.15,17.11],
  ['维尔纽斯',54.69,25.28],['里加',56.95,24.11],['塔林',59.44,24.75],['基辅',50.45,30.52],
  ['明斯克',53.90,27.57],['莫斯科',55.76,37.62],['伊斯坦布尔',41.01,28.98],['卢森堡',49.61,6.13],
  ['瓦杜兹',47.14,9.52],['圣马力诺',43.94,12.45],['摩纳哥',43.73,7.42],['安道尔',42.51,1.52],
  ['瓦莱塔',35.90,14.51],['波德戈里察',42.44,19.26],['斯科普里',41.99,21.43],['地拉那',41.33,19.82],
  // 非洲
  ['开罗',30.04,31.24],['阿尔及尔',36.75,3.06],['突尼斯',36.81,10.18],['的黎波里',32.89,13.19],
  ['拉巴特',34.02,-6.84],['达喀尔',14.72,-17.47],['巴马科',12.64,-8.00],['亚穆苏克罗',6.82,-5.28],
  ['阿克拉',5.60,-0.19],['洛美',6.13,1.22],['波多诺伏',6.50,2.62],['阿布贾',9.06,7.49],
  ['恩贾梅纳',12.11,15.05],['喀土穆',15.50,32.56],['亚的斯亚贝巴',9.03,38.74],['内罗毕',-1.29,36.82],
  ['坎帕拉',0.35,32.58],['基加利',-1.95,30.06],['布琼布拉',-3.38,29.36],['金沙萨',-4.32,15.31],
  ['布拉柴维尔',-4.27,15.28],['罗安达',-8.84,13.23],['温得和克',-22.56,17.08],['哈博罗内',-24.65,25.91],
  ['哈拉雷',-17.83,31.05],['比勒陀利亚',-25.75,28.19],['马普托',-25.97,32.57],['安塔那那利佛',-18.88,47.51],
  ['路易港',-20.16,57.50],['维多利亚',-4.62,55.45],['朱巴',4.85,31.60],['摩加迪沙',2.04,45.34],
  ['阿斯马拉',15.34,38.93],['吉布提',11.59,43.15],['班吉',4.37,18.56],['利伯维尔',0.39,9.45],
  ['马拉博',3.75,8.78],['圣多美',0.34,6.73],['马塞卢',-29.31,27.48],['姆巴巴内',-26.32,31.14],
  // 美洲
  ['华盛顿',38.90,-77.04],['渥太华',45.42,-75.70],['墨西哥城',19.43,-99.13],['危地马拉城',14.63,-90.51],
  ['伯利兹城',17.25,-88.77],['特古西加尔巴',14.07,-87.19],['马那瓜',12.11,-86.24],['圣何塞',9.93,-84.09],
  ['巴拿马城',8.98,-79.52],['哈瓦那',23.11,-82.37],['金斯敦',17.97,-76.79],['圣多明各',18.49,-69.93],
  ['圣胡安',18.47,-66.11],['巴斯特尔',17.30,-62.72],['卡斯特里',14.01,-61.00],['圣乔治',12.05,-61.75],
  ['布里奇顿',13.10,-59.62],['波哥大',4.71,-74.07],['加拉加斯',10.48,-66.90],['基多',-0.18,-78.47],
  ['利马',-12.05,-77.04],['拉巴斯',-16.49,-68.15],['圣地亚哥',-33.45,-70.67],['布宜诺斯艾利斯',-34.60,-58.38],
  ['蒙得维的亚',-34.90,-56.16],['亚松森',-25.26,-57.58],['巴西利亚',-15.79,-47.88],['乔治敦',6.80,-58.16],
  ['帕拉马里博',5.87,-55.17],['卡耶恩',4.94,-52.33],
  // 大洋洲
  ['堪培拉',-35.28,149.13],['惠灵顿',-41.29,174.78],['莫尔兹比港',-9.44,147.18],['苏瓦',-18.14,178.44],
  ['努库阿洛法',-21.14,-175.20],['阿皮亚',-13.85,-171.76],['帕利基尔',6.92,158.16],['霍尼亚拉',-9.43,159.95],
  ['维拉港',-17.73,168.32],['努美阿',-22.28,166.46],['帕果帕果',-14.28,-170.70],['塔拉瓦',1.45,173.00],
  ['马朱罗',7.09,171.38],['恩吉鲁穆德',7.50,134.62],['富纳富提',-8.52,179.20],['阿瓦鲁阿',-21.21,-159.78]
];
// 配额：adsb.lol 匿名 500 次/天 → 20 点 × 24 轮/天 = 480；OpenSky 匿名 400 credits/天，大 bbox 4 credits/次 → 96 次/天
var TTL_FLIGHTS = 3600;
var TTL_OPENSKY = 900;
var TTL_ROUTES = 86400;
var TTL_WEATHER = 600;

function json(data, status, ttl) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': '*',
      'access-control-max-age': '86400',
      'cache-control': 'public, max-age=' + (ttl || 60)
    }
  });
}

/* 边缘缓存优先，本地环境回退内存缓存 */
var mem = new Map();
async function cached(origin, key, ttl, fn) {
  var now = Date.now();
  var m = mem.get(key);
  if (m && now - m.t < ttl * 1000) return m.v;
  var cache = typeof caches !== 'undefined' ? caches.default : null;
  var ck = null;
  if (cache) {
    ck = new Request(origin + '/__cache__/' + key);
    var hit = await cache.match(ck);
    if (hit) {
      try { var hv = await hit.json(); mem.set(key, { t: now, v: hv }); return hv; } catch (e) {}
    }
  }
  var val = await fn();
  mem.set(key, { t: now, v: val });
  if (cache && ck) {
    var res = json(val, 200, ttl);
    try { await cache.put(ck, res); } catch (e) {}
  }
  return val;
}

async function getJson(url, timeoutMs) {
  // 不依赖 AbortSignal.timeout，兼容较旧的 compatibility_date
  var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 8000) : null;
  try {
    var res = await fetch(url, {
      headers: {
        'user-agent': 'SIYYY-GLOBE/1.0',
        'accept': 'application/json'
      },
      signal: ctrl ? ctrl.signal : undefined
    });
    if (!res.ok) {
      var detail = '';
      try { detail = (await res.text()).slice(0, 200); } catch (e) {}
      throw new Error('upstream ' + res.status + (detail ? ' ' + detail : ''));
    }
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function distKm(lat1, lng1, lat2, lng2) {
  var r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/* 判断航班出发地是否属于省级行政中心：IATA → 英文/拼音 → 机场坐标 100km 内 */
function capitalMatch(r) {
  if (!CN_ISOS[r.fromIso]) return null;
  var from = String(r.from || '').toUpperCase().replace(/[^A-Z]/g, '');
  var en = String(r.fromCity || '').toLowerCase().replace(/[^a-z]/g, '');
  var i, c;
  for (i = 0; i < CN_CAPITALS.length; i++) {
    c = CN_CAPITALS[i];
    if (from && c[3].indexOf(from) >= 0) return c[0];
  }
  if (en.length >= 4) {
    for (i = 0; i < CN_CAPITALS.length; i++) {
      c = CN_CAPITALS[i];
      var alias = c[4].replace(/[^a-z]/g, '');
      if (alias.indexOf(en) >= 0 || en.indexOf(alias) >= 0) return c[0];
    }
  }
  if (typeof r.fromLat === 'number' && typeof r.fromLng === 'number') {
    var best = null, bestD = 100;
    for (i = 0; i < CN_CAPITALS.length; i++) {
      c = CN_CAPITALS[i];
      var d = distKm(r.fromLat, r.fromLng, c[1], c[2]);
      if (d < bestD) { bestD = d; best = c[0]; }
    }
    return best;
  }
  return null;
}
function intlCityCn(name, code) {
  var k = String(name || '').toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ').trim();
  return INTL_CN[k] || name || code || '';
}

/* 并发受限地查 adsbdb 航线库 */
async function mapLimit(list, limit, fn) {
  var out = new Array(list.length), idx = 0;
  async function worker() {
    while (idx < list.length) {
      var i = idx++;
      try { out[i] = await fn(list[i]); } catch (e) { out[i] = null; }
    }
  }
  var ps = [];
  for (var k = 0; k < Math.min(limit, list.length); k++) ps.push(worker());
  await Promise.all(ps);
  return out;
}

/* 航线结果做两级缓存：isolate 内存 + Cloudflare 边缘缓存，减少子请求 */
var routeMem = new Map();
async function lookupRoute(callsign, origin, quota) {
  if (routeMem.has(callsign)) return routeMem.get(callsign);
  if (quota.n >= 28) return undefined; // 免费版单请求 50 子请求上限，本轮让出预算
  quota.n++;
  var r = await cached(origin, 'route:' + callsign, TTL_ROUTES, async function () {
    try {
      var d = await getJson('https://api.adsbdb.com/v0/callsign/' + encodeURIComponent(callsign), 6000);
      var fr = d && d.response && d.response.flightroute;
      if (!fr || !fr.origin || !fr.destination) return null;
      var o = fr.origin, t = fr.destination;
      if (!o.country_iso_name || !t.country_iso_name) return null;
      return {
        no: fr.callsign_iata || callsign,
        airline: (fr.airline && fr.airline.name) || '',
        from: o.iata_code || o.icao_code || o.municipality || '',
        to: t.iata_code || t.icao_code || t.municipality || '',
        fromCity: o.municipality || o.name || '',
        toCity: t.municipality || t.name || '',
        fromLat: o.latitude, fromLng: o.longitude,
        toLat: t.latitude, toLng: t.longitude,
        fromIso: o.country_iso_name, toIso: t.country_iso_name
      };
    } catch (e) { return null; }
  });
  routeMem.set(callsign, r);
  return r;
}

/* 20 个 adsb.lol 区域快照（每小时刷新一次，控制在 500 次/天免费额度内） */
async function adsbPointsData(origin) {
  return cached(origin, 'adsb20:v1', TTL_FLIGHTS, async function () {
    var sets = await Promise.allSettled(ADsbPoints.map(function (p) {
      return getJson('https://api.adsb.lol/v2/point/' + p[0] + '/' + p[1] + '/' + p[2], 9000);
    }));
    var byCallsign = {}, now = Date.now() / 1000;
    sets.forEach(function (s) {
      if (s.status !== 'fulfilled') return;
      var ac = s.value && s.value.ac;
      if (!Array.isArray(ac)) return;
      ac.forEach(function (a) {
        var cs = String(a.flight || '').trim().replace(/\s+/g, '');
        if (!cs || typeof a.lat !== 'number' || typeof a.lon !== 'number') return;
        if (a.alt_baro === 'ground') return;
        var alt = typeof a.alt_baro === 'number' ? Math.round(a.alt_baro * 0.3048) : null;
        var spd = typeof a.gs === 'number' ? Math.round(a.gs * 1.852) : null;
        var prev = byCallsign[cs];
        if (!prev || (alt || 0) > (prev.alt || 0)) {
          byCallsign[cs] = {
            callsign: cs, hex: a.hex || '', lat: a.lat, lng: a.lon,
            alt: alt, gs: spd, track: typeof a.track === 'number' ? a.track : null,
            type: a.t || a.r || '', ts: now - (typeof a.seen_pos === 'number' ? a.seen_pos : 0)
          };
        }
      });
    });
    return { updated: Math.floor(now), ac: byCallsign };
  });
}

/* OpenSky 全国范围快照（每 15 分钟一次，按最后接触时间取较新的位置） */
async function openSkyData(origin) {
  return cached(origin, 'opensky:v1', TTL_OPENSKY, async function () {
    try {
      var d = await getJson(
        'https://opensky-network.org/api/states/all?lamin=15&lomin=70&lamax=55&lomax=135', 12000
      );
      var states = (d && d.states) || [], map = {};
      states.forEach(function (s) {
        var cs = String(s[1] || '').trim().replace(/\s+/g, '');
        if (!cs || typeof s[5] !== 'number' || typeof s[6] !== 'number') return;
        map[cs] = {
          callsign: cs, hex: s[0] || '', lat: s[6], lng: s[5],
          alt: typeof s[13] === 'number' ? Math.round(s[13])
            : (typeof s[8] === 'number' ? Math.round(s[8]) : null),
          gs: typeof s[9] === 'number' ? Math.round(s[9] * 3.6) : null,
          track: typeof s[10] === 'number' ? Math.round(s[10] * 10) / 10 : null,
          type: '', ts: typeof s[4] === 'number' ? s[4] : (d.time || 0)
        };
      });
      return { updated: d.time || 0, ac: map };
    } catch (e) { return { updated: 0, ac: {} }; }
  });
}

async function flightsData(origin) {
  return cached(origin, 'flights:v2', 300, async function () {
    var results = await Promise.allSettled([adsbPointsData(origin), openSkyData(origin)]);
    var byCallsign = {};
    function put(a) {
      if (!a || !a.callsign) return;
      var prev = byCallsign[a.callsign];
      if (!prev || (a.ts || 0) > (prev.ts || 0)) byCallsign[a.callsign] = a;
    }
    results.forEach(function (r) {
      if (r.status !== 'fulfilled') return;
      var ac = (r.value && r.value.ac) || {};
      Object.keys(ac).forEach(function (k) { put(ac[k]); });
    });
    var all = Object.keys(byCallsign).map(function (k) { return byCallsign[k]; });
    all.sort(function (a, b) { return (b.alt || 0) - (a.alt || 0); });
    // 免费版单请求最多 50 个子请求：20 点 + 1 OpenSky + 本轮最多 28 条新航线查询
    var quota = { n: 0 };
    var routes = await mapLimit(all, 8, function (a) { return lookupRoute(a.callsign, origin, quota); });
    var out = [];
    all.forEach(function (a, i) {
      var r = routes[i];
      if (!r) return;
      // 只要省级行政中心出发 → 境外到达
      var fromName = capitalMatch(r);
      if (!fromName || CN_ISOS[r.toIso]) return;
      if (typeof r.fromLat !== 'number' || typeof r.toLat !== 'number') return;
      out.push({
        id: a.callsign,
        no: r.no,
        callsign: a.callsign,
        airline: r.airline,
        from: r.from, to: r.to,
        fromCity: r.fromCity, toCity: r.toCity,
        fromName: fromName,
        toName: intlCityCn(r.toCity, r.to),
        fromLat: r.fromLat, fromLng: r.fromLng,
        toLat: r.toLat, toLng: r.toLng,
        lat: a.lat, lng: a.lng,
        alt: a.alt, gs: a.gs, track: a.track,
        type: a.type
      });
    });
    out.sort(function (a, b) { return (b.alt || 0) - (a.alt || 0); });
    return {
      source: 'ADS-B (adsb.lol 20点 + OpenSky) + adsbdb',
      updated: Math.floor(Date.now() / 1000),
      flights: out.slice(0, 60)
    };
  });
}

var WMO = [
  [0, '晴', '☀'], [1, '大体晴朗', '☀'], [2, '局部多云', '⛅'], [3, '阴', '☁'],
  [45, '雾', '🌫'], [48, '冻雾', '🌫'], [51, '轻毛毛雨', '🌦'], [53, '毛毛雨', '🌦'],
  [55, '浓毛毛雨', '🌦'], [56, '冻毛毛雨', '🌦'], [57, '强冻毛毛雨', '🌦'],
  [61, '小雨', '🌧'], [63, '中雨', '🌧'], [65, '大雨', '🌧'],
  [66, '冻雨', '🌧'], [67, '强冻雨', '🌧'], [71, '小雪', '❄'], [73, '中雪', '❄'],
  [75, '大雪', '❄'], [77, '雪粒', '❄'], [80, '小阵雨', '🌦'], [81, '阵雨', '🌦'],
  [82, '强阵雨', '🌦'], [85, '阵雪', '❄'], [86, '强阵雪', '❄'],
  [95, '雷阵雨', '⛈'], [96, '雷阵雨伴冰雹', '⛈'], [99, '强雷暴伴冰雹', '⛈']
];
function wmo(code) {
  for (var i = 0; i < WMO.length; i++) if (WMO[i][0] === code) return { cond: WMO[i][1], icon: WMO[i][2] };
  return { cond: '多云', icon: '⛅' };
}
function windDesc(deg, ms) {
  var dirs = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
  var d = dirs[Math.round(((deg || 0) % 360) / 45) % 8];
  var lv = ms < 0.3 ? 0 : ms < 1.6 ? 1 : ms < 3.4 ? 2 : ms < 5.5 ? 3 : ms < 8 ? 4
    : ms < 10.8 ? 5 : ms < 13.9 ? 6 : ms < 17.2 ? 7 : ms < 20.8 ? 8 : ms < 24.5 ? 9 : 10;
  return d + ' ' + lv + ' 级';
}

/* 国内全量城市 + 国际各国首都 */
var WEATHER_LIST = (function () {
  var out = [];
  CN_CAPITALS.forEach(function (c) { out.push({ name: c[0], lat: c[1], lng: c[2], region: '国内' }); });
  CN_CITIES.forEach(function (c) { out.push({ name: c[0], lat: c[1], lng: c[2], region: '国内' }); });
  WORLD_CAPITALS.forEach(function (c) { out.push({ name: c[0], lat: c[1], lng: c[2], region: '国际' }); });
  return out;
})();

/* 每批 30 城短请求（URL 约 500 字符）+ 边缘缓存按批累积
 * 每次 /api/weather 只刷新最旧的 4 批，约 5 轮（10 分钟）覆盖全部城市 */
var W_BATCH = 30, W_REFRESH = 4;
var W_N = Math.ceil(WEATHER_LIST.length / W_BATCH);
var wPartMem = {};
function wPartCacheKey(idx) {
  return new Request('https://siyyy-cache.local/__wpart__/v1/' + idx);
}
async function getWeatherPart(idx) {
  var m = wPartMem[idx];
  if (m && Date.now() - m.t < 21600000) return m;
  var cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    var hit = await cache.match(wPartCacheKey(idx));
    if (hit) {
      try { var v = await hit.json(); wPartMem[idx] = v; return v; } catch (e) {}
    }
  }
  return null;
}
async function fetchWeatherPart(idx) {
  var batch = WEATHER_LIST.slice(idx * W_BATCH, (idx + 1) * W_BATCH);
  var lat = batch.map(function (c) { return c.lat; }).join(',');
  var lng = batch.map(function (c) { return c.lng; }).join(',');
  var d = await getJson(
    'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lng +
    '&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m&timezone=auto', 12000
  );
  var arr = Array.isArray(d) ? d : [d];
  var list = [];
  arr.forEach(function (item, i) {
    var meta = batch[i];
    var cur = item && item.current || {};
    if (!meta || typeof cur.temperature_2m !== 'number') return;
    var w = wmo(cur.weather_code);
    list.push({
      id: 'w' + (idx * W_BATCH + i),
      city: meta.name, name: meta.name, region: meta.region,
      lat: meta.lat, lng: meta.lng,
      t: Math.round(cur.temperature_2m) + '°',
      cond: w.cond, icon: w.icon,
      wind: windDesc(cur.wind_direction_10m, cur.wind_speed_10m),
      updated: cur.time || ''
    });
  });
  if (!list.length) throw new Error('empty weather batch ' + idx);
  var val = { t: Date.now(), list: list };
  wPartMem[idx] = val;
  var cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    try { await cache.put(wPartCacheKey(idx), json(val, 200, 21600)); } catch (e) {}
  }
  return val;
}
async function weatherData(origin) {
  var parts = [];
  for (var i = 0; i < W_N; i++) parts.push(await getWeatherPart(i));
  // 优先刷新没有缓存的批次，其余按更新时间从旧到新
  var order = [];
  for (var j = 0; j < W_N; j++) order.push({ i: j, t: parts[j] ? parts[j].t : 0 });
  order.sort(function (a, b) { return a.t - b.t; });
  var refreshed = [], errors = [];
  for (var k = 0; k < Math.min(W_REFRESH, order.length); k++) {
    var idx = order[k].i;
    try {
      parts[idx] = await fetchWeatherPart(idx);
      refreshed.push(idx);
    } catch (e) { errors.push(String(e && e.message || e).slice(0, 160)); }
  }
  var list = [];
  parts.forEach(function (p) { if (p && p.list) list = list.concat(p.list); });
  list.sort(function (a, b) { return Number(a.id.slice(1)) - Number(b.id.slice(1)); });
  return {
    source: 'Open-Meteo',
    updated: Math.floor(Date.now() / 1000),
    weather: list,
    _debug: { batchSize: W_BATCH, batches: W_N, refreshed: refreshed, count: list.length, total: WEATHER_LIST.length, errors: errors.length ? errors : undefined }
  };
}

async function handleApi(request, env) {
  var url = new URL(request.url), origin = url.origin;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': '*',
    'access-control-max-age': '86400'
  } });
  try {
    if (url.pathname === '/api/flights' || url.pathname === '/flights') {
      return json(await flightsData(origin));
    }
    if (url.pathname === '/api/weather' || url.pathname === '/weather') {
      return json(await weatherData(origin));
    }
    return json({ error: 'not found' }, 404, 30);
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 502, 15);
  }
}

/* 静态资源绑定自动识别（Cloudflare Static Assets 默认名为 ASSETS） */
function assetBinding(env) {
  if (!env) return null;
  if (env.ASSETS && typeof env.ASSETS.fetch === 'function') return env.ASSETS;
  var keys = Object.keys(env);
  for (var i = 0; i < keys.length; i++) {
    var v = env[keys[i]];
    if (v && typeof v.fetch === 'function') return v;
  }
  return null;
}

export default {
  async fetch(request, env) {
    var url = new URL(request.url);
    if (url.pathname.startsWith('/api/') || url.pathname === '/flights' || url.pathname === '/weather') {
      return handleApi(request, env);
    }
    var assets = assetBinding(env);
    if (assets) return assets.fetch(request);
    return new Response('Static assets binding not found. Check Settings > Bindings.', { status: 500 });
  }
};
