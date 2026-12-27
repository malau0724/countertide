// 地圖清單：十次浪潮和屍潮共用同一份。每張地圖的差別都寫在這裡，其他程式只看這些欄位
// at 地名、low 低處叫什麼、quiet 清場的說法、dawn 天亮的說法；start 起點、pad 撤離艇降落點（最後一格是方位說明）
// sides 出怪方向 [名稱, x, z, [x0, z0, x1, z1, y]]，沒寫就是四邊；near 地圖太大時改在玩家附近的低處出現；floors 打撈箱可以放的地面高度；boards 門窗能不能釘木板
// tide 漲潮 { hi 水位, on 淹多久, off 退多久, lo 兩次之間的水位 }，沒有 on 就一直淹著；low0 平常的水位；flood 屍潮每一波的水位、marks 淹到哪裡時的提示、boots 絕緣靴在屍潮也會出現；bake 室內燈光隨天黑變亮的係數
// sky 十次浪潮的天色 [夜, 暴風]，沒寫就是甲板的黃昏；cam 結算畫面的鏡頭半徑；swap 這張地圖不適合的機械換成哪一種
import LW from './layout.js';
import LP from './layout_port.js';
import LV from './layout_vill.js';
import LF from './layout_ferry.js';
import LG from './layout_wind.js';
import LT from './layout_tunnel.js';
export const SIDE = [['東', 1, 0], ['西', -1, 0], ['南', 0, 1], ['北', 0, -1]];
// 沉港原本是搜刮用的大地圖：屍潮和十次浪潮把鎖住的門打開，另外擺上機台與補給
const LH = { ...LP, door: [],
  station: [['ev', .4, 3, 39.6, 3.1416], ['rack', -14.6, 3, 32, 1.5708], ['forge', 11, 3, 33.8, -1.5708], ['mod', -14.6, 3, 40.4, 1.5708], ['salt', -35, 1.5, -8.8, 0], ['ginger', -2.5, 0, -22.9, 3.1416], ['rush', 43, 3, 0, -1.5708], ['float', 43, 3, -19, -1.5708]],
  pump: [[6, 3, 31, 0], [-29, 1.5, 10.6, .8], [30, 3, 12.6, 0], [34, 4.5, -38.6, 0]] };
// 遠潮號：每一波的水位。0 車輛甲板、1.5 餐廳、3 客艙；兩波之間會退一些，讓人下去補給
const RISE = [-.7, -.7, -.3, .3, .75, 1.1, 1.5, 1.95, 2.3], FLOOD = (w, on) => RISE[Math.min(8, w)] - (on || w < 4 ? 0 : .7);
export const MAPS = [
  { id: 'deck', n: '甲板', name: '', at: '甲板', low: '下層甲板', quiet: '甲板安靜下來了', dawn: '甲板', L: LW, start: [0, 4, 5, Math.PI], pad: [22, 0, 26, '東南角'], tide: { hi: 1.15 }, cam: [47, 15] },
  { id: 'port', n: '沉港', name: '沉港', at: '港口', low: '泥灘', quiet: '港口安靜下來了', dawn: '碼頭', L: LH, start: [3, 3, 34.5, 0], pad: [38, 3, 36, '東南碼頭'], tide: { hi: 1.15 }, near: 1, swap: { dredger: 'b_strad' }, sky: [.42, .1], cam: [64, 24], file: 'port.bin', size: 2909243, bake: [5.5, 1.5, 5.5, -4.73], tex: ['port', 'mud_d', 'mud_n', 'mud_r'] },
  { id: 'vill', n: '燈下村', name: '燈下村', at: '村子', low: '街上', quiet: '村子安靜下來了', dawn: '村子的屋頂', L: LV, start: LV.start, pad: [-24.7, 0, 6.5, '廟前廣場'], boards: 1, tide: { hi: .95, lo: -.4, on: 15, off: 17, tip: '跳上櫃台、木箱或曬網台' }, swap: { dredger: 'b_stilt' }, sky: [.62, .12], cam: [47, 15], file: 'vill.bin', size: 3354749, bake: [2.2, 3.6, 1.6, 3.4], tex: ['vill', 'plank_d', 'plank_n', 'plank_r'] },
  { id: 'ferry', n: '遠潮號', name: '遠潮號', at: '船上', low: '車輛甲板', quiet: '船艙安靜下來了', dawn: '船首甲板', L: LF, start: LF.start, pad: [-20.8, 4.5, 1, '船首甲板'], boards: 1, tide: { hi: 1.05, lo: -.5, on: 15, off: 17, tip: '往餐廳或客艙走，那裡比較高' }, swap: { dredger: 'b_serp' }, low0: -.7, flood: FLOOD, boots: 1, marks: [[.2, '車輛甲板淹水了', '往餐廳走，那裡比較高'], [1.6, '餐廳淹水了', '往客艙走'], [2.1, '海水快到客艙了', '守住上面的門']], floors: [0, 1.5, 3, 4.5], sky: [.7, .3], cam: [50, 19], file: 'ferry.bin', size: 1998594, bake: [1.6, 2.3, 1.3, 2.4], tex: ['ferry', 'plank_d', 'plank_n', 'plank_r', 'mud_d', 'mud_n', 'mud_r'] },
  { id: 'wind', n: '風場', name: '海上風場', at: '風場', low: '工作船', quiet: '風場安靜下來了', dawn: '變電平台', L: LG, start: LG.start, pad: [25.4, 4.5, .5, '東側的直升機平台'], boards: 1, tide: { hi: 2.7, lo: 1, on: 16, off: 16, tip: '工作船會淹水，往平台上走' }, swap: { dredger: 'b_ray' }, low0: 1, boots: 1, floors: [2, 3, 4.5], fly: 10, sky: [.5, .35], cam: [58, 24], file: 'wind.bin', size: 1763303, bake: [2, 3, 2, 3], tex: ['wind', 'plank_d', 'plank_n', 'plank_r', 'mud_d', 'mud_n', 'mud_r'] },
  { id: 'tunnel', n: '海底隧道', name: '海底隧道', at: '隧道', low: '車道', quiet: '隧道安靜下來了', dawn: '通風井', L: LT, start: LT.start, pad: [0, 1.5, 25, '南側的通風井'], boards: 1, tide: { hi: .95, lo: -.4, on: 15, off: 17, tip: '進維修廊道，或站上車頂' }, sides: [['東口', 1, 0, [37, -14, 39, 14, 0]], ['西口', -1, 0, [-39, -14, -37, 14, 0]]], gates: 1, swap: { dredger: 'b_bore', spotter: 'hook' }, floors: [0, 1.5], sky: [.95, .3], cam: [46, 30], file: 'tunnel.bin', size: 1523063, bake: [2, 3, 2, 3], tex: ['tunnel'] },
];
export const mapId = id => MAPS.find(m => m.id === id) || MAPS[0];
