export type RadicalStage = "一年级常用" | "二至三年级" | "四至六年级";

export type RadicalItem = {
  id: string;
  symbol: string;
  baseCharacter: string;
  name: string;
  pinyin: string;
  meaning: string;
  position: string;
  stage: RadicalStage;
  examples: string[];
  kangxiNumbers: number[];
  note?: string;
};

export const RADICALS: RadicalItem[] = [
  { id: "person", symbol: "亻", baseCharacter: "人", name: "单人旁", pinyin: "dān rén páng", meaning: "多与人、人的行为有关", position: "左侧", stage: "一年级常用", examples: ["你", "他", "们"], kangxiNumbers: [9] },
  { id: "mouth", symbol: "口", baseCharacter: "口", name: "口字旁", pinyin: "kǒu zì páng", meaning: "多与嘴、说话或声音有关", position: "左侧或外框", stage: "一年级常用", examples: ["吃", "叫", "唱"], kangxiNumbers: [30] },
  { id: "woman", symbol: "女", baseCharacter: "女", name: "女字旁", pinyin: "nǚ zì páng", meaning: "多与女性或家庭称谓有关", position: "左侧", stage: "一年级常用", examples: ["妈", "姐", "妹"], kangxiNumbers: [38] },
  { id: "wood", symbol: "木", baseCharacter: "木", name: "木字旁", pinyin: "mù zì páng", meaning: "多与树木、木材有关", position: "左侧或下方", stage: "一年级常用", examples: ["树", "林", "校"], kangxiNumbers: [75] },
  { id: "water", symbol: "氵", baseCharacter: "水", name: "三点水", pinyin: "sān diǎn shuǐ", meaning: "多与水、液体有关", position: "左侧", stage: "一年级常用", examples: ["河", "海", "湖"], kangxiNumbers: [85] },
  { id: "hand-side", symbol: "扌", baseCharacter: "手", name: "提手旁", pinyin: "tí shǒu páng", meaning: "多与手的动作有关", position: "左侧", stage: "一年级常用", examples: ["打", "拉", "提"], kangxiNumbers: [64] },
  { id: "grass", symbol: "艹", baseCharacter: "艸", name: "草字头", pinyin: "cǎo zì tóu", meaning: "多与花草、植物有关", position: "上方", stage: "一年级常用", examples: ["花", "草", "苗"], kangxiNumbers: [140] },
  { id: "speech", symbol: "讠", baseCharacter: "言", name: "言字旁", pinyin: "yán zì páng", meaning: "多与语言、说话有关", position: "左侧", stage: "一年级常用", examples: ["说", "话", "语"], kangxiNumbers: [149] },
  { id: "heart-side", symbol: "忄", baseCharacter: "心", name: "竖心旁", pinyin: "shù xīn páng", meaning: "多与心情、思想有关", position: "左侧", stage: "一年级常用", examples: ["快", "怕", "情"], kangxiNumbers: [61] },
  { id: "sun", symbol: "日", baseCharacter: "日", name: "日字旁", pinyin: "rì zì páng", meaning: "多与太阳、时间或光亮有关", position: "左侧或上方", stage: "一年级常用", examples: ["明", "晴", "时"], kangxiNumbers: [72] },
  { id: "moon", symbol: "月", baseCharacter: "月", name: "月字旁", pinyin: "yuè zì páng", meaning: "常与月亮、时间或身体有关", position: "左侧或右侧", stage: "一年级常用", examples: ["朋", "明", "脸"], kangxiNumbers: [74, 130] },
  { id: "roof", symbol: "宀", baseCharacter: "宀", name: "宝盖头", pinyin: "bǎo gài tóu", meaning: "多与房屋、居所有关", position: "上方", stage: "一年级常用", examples: ["家", "安", "室"], kangxiNumbers: [40] },
  { id: "earth", symbol: "⼟", baseCharacter: "土", name: "提土旁", pinyin: "tí tǔ páng", meaning: "多与土地、建筑有关", position: "左侧", stage: "一年级常用", examples: ["地", "场", "城"], kangxiNumbers: [32], note: "作左偏旁时末横变为提。" },
  { id: "mountain", symbol: "山", baseCharacter: "山", name: "山字旁", pinyin: "shān zì páng", meaning: "多与山地、地形有关", position: "左侧或上方", stage: "一年级常用", examples: ["岭", "峰", "岛"], kangxiNumbers: [46] },
  { id: "fire", symbol: "火", baseCharacter: "火", name: "火字旁", pinyin: "huǒ zì páng", meaning: "多与火、热或光有关", position: "左侧", stage: "一年级常用", examples: ["灯", "烧", "烟"], kangxiNumbers: [86] },
  { id: "ice", symbol: "冫", baseCharacter: "冰", name: "两点水", pinyin: "liǎng diǎn shuǐ", meaning: "多与寒冷、冰有关", position: "左侧", stage: "一年级常用", examples: ["冰", "冷", "冻"], kangxiNumbers: [15] },
  { id: "knife", symbol: "刂", baseCharacter: "刀", name: "立刀旁", pinyin: "lì dāo páng", meaning: "多与刀、切割有关", position: "右侧", stage: "一年级常用", examples: ["到", "别", "刚"], kangxiNumbers: [18] },
  { id: "power", symbol: "力", baseCharacter: "力", name: "力字旁", pinyin: "lì zì páng", meaning: "多与力量、动作有关", position: "右侧或下方", stage: "一年级常用", examples: ["动", "助", "劲"], kangxiNumbers: [19] },
  { id: "again", symbol: "又", baseCharacter: "又", name: "又字旁", pinyin: "yòu zì páng", meaning: "常与手的动作或重复有关", position: "左侧或右侧", stage: "一年级常用", examples: ["双", "对", "友"], kangxiNumbers: [29] },
  { id: "big", symbol: "大", baseCharacter: "大", name: "大字头", pinyin: "dà zì tóu", meaning: "常表示大、张开或人的形态", position: "上方或中间", stage: "一年级常用", examples: ["天", "太", "奇"], kangxiNumbers: [37] },
  { id: "small", symbol: "小", baseCharacter: "小", name: "小字头", pinyin: "xiǎo zì tóu", meaning: "常与细小、少有关", position: "上方或下方", stage: "一年级常用", examples: ["尖", "少", "尘"], kangxiNumbers: [42] },
  { id: "field", symbol: "田", baseCharacter: "田", name: "田字旁", pinyin: "tián zì páng", meaning: "多与田地、耕作有关", position: "左侧或上方", stage: "一年级常用", examples: ["男", "界", "留"], kangxiNumbers: [102] },
  { id: "eye", symbol: "目", baseCharacter: "目", name: "目字旁", pinyin: "mù zì páng", meaning: "多与眼睛、观看有关", position: "左侧", stage: "一年级常用", examples: ["眼", "睛", "看"], kangxiNumbers: [109] },
  { id: "insect", symbol: "虫", baseCharacter: "虫", name: "虫字旁", pinyin: "chóng zì páng", meaning: "多与昆虫、小动物有关", position: "左侧或下方", stage: "一年级常用", examples: ["蚂", "蚁", "蜂"], kangxiNumbers: [142] },
  { id: "shell", symbol: "贝", baseCharacter: "貝", name: "贝字旁", pinyin: "bèi zì páng", meaning: "多与钱财、买卖有关", position: "左侧或下方", stage: "一年级常用", examples: ["财", "购", "贵"], kangxiNumbers: [154] },
  { id: "foot", symbol: "足", baseCharacter: "足", name: "足字旁", pinyin: "zú zì páng", meaning: "多与脚或行走动作有关", position: "左侧", stage: "一年级常用", examples: ["跑", "跳", "路"], kangxiNumbers: [157] },
  { id: "door", symbol: "门", baseCharacter: "門", name: "门字框", pinyin: "mén zì kuàng", meaning: "多与门、房间或开关有关", position: "外框", stage: "一年级常用", examples: ["问", "间", "闻"], kangxiNumbers: [169] },
  { id: "horse", symbol: "马", baseCharacter: "馬", name: "马字旁", pinyin: "mǎ zì páng", meaning: "多与马或行动有关", position: "左侧或下方", stage: "一年级常用", examples: ["骑", "妈", "驾"], kangxiNumbers: [187] },
  { id: "bird", symbol: "鸟", baseCharacter: "鳥", name: "鸟字旁", pinyin: "niǎo zì páng", meaning: "多与鸟类有关", position: "右侧或下方", stage: "一年级常用", examples: ["鸡", "鸭", "鹅"], kangxiNumbers: [196] },
  { id: "jade", symbol: "王", baseCharacter: "玉", name: "王字旁", pinyin: "wáng zì páng", meaning: "作偏旁时多与玉石、珍宝有关", position: "左侧", stage: "一年级常用", examples: ["珠", "球", "玩"], kangxiNumbers: [96], note: "作偏旁时也叫斜玉旁。" },

  { id: "four-dots", symbol: "灬", baseCharacter: "火", name: "四点底", pinyin: "sì diǎn dǐ", meaning: "常与火、热有关", position: "下方", stage: "二至三年级", examples: ["热", "煮", "照"], kangxiNumbers: [86] },
  { id: "stone", symbol: "石", baseCharacter: "石", name: "石字旁", pinyin: "shí zì páng", meaning: "多与石头、坚硬物体有关", position: "左侧", stage: "二至三年级", examples: ["破", "砖", "矿"], kangxiNumbers: [112] },
  { id: "grain", symbol: "禾", baseCharacter: "禾", name: "禾木旁", pinyin: "hé mù páng", meaning: "多与庄稼、粮食有关", position: "左侧", stage: "二至三年级", examples: ["秋", "种", "稻"], kangxiNumbers: [115] },
  { id: "rice", symbol: "米", baseCharacter: "米", name: "米字旁", pinyin: "mǐ zì páng", meaning: "多与米、粮食有关", position: "左侧或下方", stage: "二至三年级", examples: ["粮", "粉", "粒"], kangxiNumbers: [119] },
  { id: "silk", symbol: "纟", baseCharacter: "糸", name: "绞丝旁", pinyin: "jiǎo sī páng", meaning: "多与丝线、纺织或连接有关", position: "左侧", stage: "二至三年级", examples: ["红", "纸", "线"], kangxiNumbers: [120] },
  { id: "metal", symbol: "钅", baseCharacter: "金", name: "金字旁", pinyin: "jīn zì páng", meaning: "多与金属、器具有关", position: "左侧", stage: "二至三年级", examples: ["铁", "银", "钟"], kangxiNumbers: [167] },
  { id: "food", symbol: "饣", baseCharacter: "食", name: "食字旁", pinyin: "shí zì páng", meaning: "多与食物、吃有关", position: "左侧", stage: "二至三年级", examples: ["饭", "饱", "饮"], kangxiNumbers: [184] },
  { id: "dog", symbol: "犭", baseCharacter: "犬", name: "反犬旁", pinyin: "fǎn quǎn páng", meaning: "多与兽类、动物有关", position: "左侧", stage: "二至三年级", examples: ["猫", "狗", "狼"], kangxiNumbers: [94] },
  { id: "spirit", symbol: "礻", baseCharacter: "示", name: "示字旁", pinyin: "shì zì páng", meaning: "多与礼仪、祝愿或祭祀有关", position: "左侧", stage: "二至三年级", examples: ["礼", "祝", "福"], kangxiNumbers: [113] },
  { id: "clothes", symbol: "衤", baseCharacter: "衣", name: "衣字旁", pinyin: "yī zì páng", meaning: "多与衣服、穿着有关", position: "左侧", stage: "二至三年级", examples: ["被", "裤", "裙"], kangxiNumbers: [145] },
  { id: "walk", symbol: "辶", baseCharacter: "辵", name: "走之底", pinyin: "zǒu zhī dǐ", meaning: "多与行走、道路或到达有关", position: "左下方", stage: "二至三年级", examples: ["这", "过", "远"], kangxiNumbers: [162] },
  { id: "ear-mound-city", symbol: "阝", baseCharacter: "阜邑", name: "双耳旁", pinyin: "shuāng ěr páng", meaning: "左边常与山地有关，右边常与城邑有关", position: "左侧或右侧", stage: "二至三年级", examples: ["队", "院", "都"], kangxiNumbers: [163, 170], note: "左阝来自“阜”，右阝来自“邑”，位置不同，含义也不同。" },
  { id: "turban", symbol: "巾", baseCharacter: "巾", name: "巾字旁", pinyin: "jīn zì páng", meaning: "多与布、衣物有关", position: "左侧或下方", stage: "二至三年级", examples: ["帽", "帆", "布"], kangxiNumbers: [50] },
  { id: "shelter", symbol: "广", baseCharacter: "广", name: "广字旁", pinyin: "guǎng zì páng", meaning: "多与房屋、场所有关", position: "左上方", stage: "二至三年级", examples: ["店", "床", "座"], kangxiNumbers: [53] },
  { id: "step", symbol: "彳", baseCharacter: "彳", name: "双人旁", pinyin: "shuāng rén páng", meaning: "多与行走、道路或行为有关", position: "左侧", stage: "二至三年级", examples: ["行", "很", "往"], kangxiNumbers: [60] },
  { id: "tap", symbol: "攵", baseCharacter: "攴", name: "反文旁", pinyin: "fǎn wén páng", meaning: "多与动作、敲击或做事有关", position: "右侧", stage: "二至三年级", examples: ["放", "教", "数"], kangxiNumbers: [66] },
  { id: "square", symbol: "方", baseCharacter: "方", name: "方字旁", pinyin: "fāng zì páng", meaning: "常与方向、方法有关", position: "左侧或右侧", stage: "二至三年级", examples: ["放", "旅", "旗"], kangxiNumbers: [70] },
  { id: "lack", symbol: "欠", baseCharacter: "欠", name: "欠字旁", pinyin: "qiàn zì páng", meaning: "多与张口、呼吸或不足有关", position: "右侧", stage: "二至三年级", examples: ["欢", "歌", "次"], kangxiNumbers: [76] },
  { id: "ear", symbol: "耳", baseCharacter: "耳", name: "耳字旁", pinyin: "ěr zì páng", meaning: "多与耳朵、听觉有关", position: "左侧", stage: "二至三年级", examples: ["聪", "联", "职"], kangxiNumbers: [128] },
  { id: "cart", symbol: "车", baseCharacter: "車", name: "车字旁", pinyin: "chē zì páng", meaning: "多与车辆、运输有关", position: "左侧", stage: "二至三年级", examples: ["轮", "辆", "轻"], kangxiNumbers: [159] },
  { id: "page", symbol: "页", baseCharacter: "頁", name: "页字旁", pinyin: "yè zì páng", meaning: "常与头、脸或页面有关", position: "右侧", stage: "二至三年级", examples: ["顶", "领", "题"], kangxiNumbers: [181] },
  { id: "fish", symbol: "鱼", baseCharacter: "魚", name: "鱼字旁", pinyin: "yú zì páng", meaning: "多与鱼、水生动物有关", position: "左侧或下方", stage: "二至三年级", examples: ["鲜", "鲤", "鲸"], kangxiNumbers: [195] },
  { id: "bamboo", symbol: "⺮", baseCharacter: "竹", name: "竹字头", pinyin: "zhú zì tóu", meaning: "多与竹子或竹制品有关", position: "上方", stage: "二至三年级", examples: ["笔", "笑", "篮"], kangxiNumbers: [118] },
  { id: "rain", symbol: "雨", baseCharacter: "雨", name: "雨字头", pinyin: "yǔ zì tóu", meaning: "多与天气、降水有关", position: "上方", stage: "二至三年级", examples: ["雪", "雷", "雾"], kangxiNumbers: [173] },
  { id: "cave", symbol: "穴", baseCharacter: "穴", name: "穴宝盖", pinyin: "xué bǎo gài", meaning: "多与洞穴、空间有关", position: "上方", stage: "二至三年级", examples: ["空", "窗", "穿"], kangxiNumbers: [116] },

  { id: "wind", symbol: "风", baseCharacter: "風", name: "风字框", pinyin: "fēng zì kuàng", meaning: "多与风、空气流动有关", position: "外框", stage: "四至六年级", examples: ["飘", "飓", "讽"], kangxiNumbers: [182] },
  { id: "heart-bottom", symbol: "心", baseCharacter: "心", name: "心字底", pinyin: "xīn zì dǐ", meaning: "多与心情、思想有关", position: "下方", stage: "四至六年级", examples: ["想", "念", "急"], kangxiNumbers: [61] },
  { id: "hand-bottom", symbol: "手", baseCharacter: "手", name: "手字底", pinyin: "shǒu zì dǐ", meaning: "多与手的动作有关", position: "下方", stage: "四至六年级", examples: ["拿", "掌", "拳"], kangxiNumbers: [64] },
  { id: "dish", symbol: "皿", baseCharacter: "皿", name: "皿字底", pinyin: "mǐn zì dǐ", meaning: "多与容器、器皿有关", position: "下方", stage: "四至六年级", examples: ["盘", "盆", "盖"], kangxiNumbers: [108] },
  { id: "run", symbol: "走", baseCharacter: "走", name: "走字旁", pinyin: "zǒu zì páng", meaning: "多与行走、奔跑有关", position: "左下方", stage: "四至六年级", examples: ["起", "赶", "超"], kangxiNumbers: [156] },
];

export const RADICAL_BY_ID = new Map(RADICALS.map((item) => [item.id, item]));
export const RADICAL_BY_KANGXI_NUMBER = new Map<number, RadicalItem>();

for (const radical of RADICALS) {
  for (const number of radical.kangxiNumbers) {
    if (!RADICAL_BY_KANGXI_NUMBER.has(number)) {
      RADICAL_BY_KANGXI_NUMBER.set(number, radical);
    }
  }
}

export const RADICAL_STAGES: RadicalStage[] = [
  "一年级常用",
  "二至三年级",
  "四至六年级",
];

const EXAMPLE_RADICAL_OVERRIDES = new Map<string, RadicalItem>();
for (const radical of RADICALS) {
  for (const example of radical.examples) {
    EXAMPLE_RADICAL_OVERRIDES.set(example, radical);
  }
}

export function radicalForCharacter(character: string) {
  const exampleOverride = EXAMPLE_RADICAL_OVERRIDES.get(character);
  if (exampleOverride) return exampleOverride;
  const radicalNumber = (
    characterRadicalNumbers as Record<string, number | undefined>
  )[character];
  return radicalNumber
    ? RADICAL_BY_KANGXI_NUMBER.get(radicalNumber) ?? null
    : null;
}
import characterRadicalNumbers from "./character-radical-numbers.generated.json" with { type: "json" };
