// 每週變化規則：每星期一早上（台灣時間）換一條，大家都一樣；只用在十次浪潮和屍潮
// 倍率：body 打一般部位、weak 打弱點、take 自己受傷、part 零件、spd 敵人速度、num 敵人數量、hp 敵人血量；fog 是加上去的霧濃度；z 是屍潮另外多出來的那一種
export const RULES = [
  { n: '弱點週', d: '打弱點傷害多六成，打別處只剩三成', body: .3, weak: 1.6, z: 'spitter' },
  { n: '大霧', d: '看不到遠方，零件多三成', fog: .03, part: 1.3, z: 'howler' },
  { n: '搶零件', d: '零件加倍，敵人快四分之一', part: 2, spd: 1.25, z: 'climber' },
  { n: '玻璃週', d: '您和敵人受的傷都多八成', body: 1.8, weak: 1.8, take: 1.8, z: 'bloater' },
  { n: '蜂擁', d: '敵人多一半，血少三分之一', num: 1.5, hp: .65, z: 'bloater' },
];
const NONE = { n: '', d: '', body: 1, weak: 1, take: 1, part: 1, spd: 1, num: 1, hp: 1, fog: 0 }; export const WXP = 1500;
export const weekNo = (t = Date.now()) => Math.floor((Math.floor((t + 288e5) / 864e5) + 3) / 7); // 1970/1/1 是星期四
export const ruleNo = () => weekNo() % RULES.length + 1;
export const rule = i => RULES[i - 1] ? { ...NONE, ...RULES[i - 1], i } : { ...NONE, i: 0 };
