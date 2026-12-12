export const patrolMode = 4
export const expeditionMode = 5
export const modes = [
  { name: '经典生存', icon: 'layers', text: '击破五波敌机与泰坦。' },
  { name: '限时突袭', icon: 'timer', text: '在 90 秒内击破 25 架敌机。' },
  { name: '泰坦决战', icon: 'titan', text: '躲开弹幕，击破泰坦。' },
  { name: '无尽狂潮', icon: 'infinity', text: '敌群持续增强，每五波出现泰坦。' },
  { name: '据点巡防', icon: 'flag', text: '依次驻守四个据点，每处 4 秒。' },
  { name: '星核远征', icon: 'core', text: '穿越星门，集齐四枚星核并返回中央广场。' }
]
export const difficulties = [
  { name: '休闲', damage: 0.55, speed: 0.75, reward: 0.8 },
  { name: '标准', damage: 1, speed: 1, reward: 1 },
  { name: '极限', damage: 1.55, speed: 1.25, reward: 1.6 }
]
export const maps = [
  { name: '星环前哨', code: 'A-07', color: '#57deff', trim: '#ff792e', light: '#ffe4c4', sky: 0 },
  { name: '日落熔港', code: 'B-12', color: '#ffb357', trim: '#ff5824', light: '#ffac68', sky: 1 },
  { name: '极光枢纽', code: 'C-03', color: '#b799ff', trim: '#715bea', light: '#beaaff', sky: 2 }
]
export const arsenal = [
  {
    name: '极昼脉冲',
    code: 'PR–07',
    text: '稳定连发，适合持续追踪。',
    color: '#55e5ff',
    price: 0,
    damage: 22,
    interval: 0.115,
    capacity: 32,
    refill: 1.35,
    pellets: 1
  },
  {
    name: '赤焰星芒',
    code: 'SG–12',
    text: '七束光芒扩散，近距离爆发。',
    color: '#ff9741',
    price: 0,
    damage: 17,
    interval: 0.64,
    capacity: 8,
    refill: 1.75,
    pellets: 7
  },
  {
    name: '紫电裂隙',
    code: 'AR–03',
    text: '电弧链接命中点附近的敌机。',
    color: '#ce92ff',
    price: 350,
    damage: 41,
    interval: 0.255,
    capacity: 20,
    refill: 1.6,
    pellets: 1
  },
  {
    name: '天狼光矛',
    code: 'LX–01',
    text: '高能光束贯穿路径上的敌机。',
    color: '#7affc4',
    price: 650,
    damage: 175,
    interval: 0.85,
    capacity: 6,
    refill: 1.8,
    pellets: 1
  }
]
export const abilities = [
  { name: '冲刺', key: 'Shift', icon: 'dash', cd: 4, text: '沿移动方向快速位移，短暂无敌。' },
  { name: '护盾', key: 'Q', icon: 'shield', cd: 14, text: '展开屏障，4 秒内免疫伤害。' },
  { name: '时缓', key: 'E', icon: 'clock', cd: 19, text: '使敌机和敌方光弹减速 5 秒。' }
]
export const perks = [
  { name: '复合装甲', icon: 'shield', text: '每级增加 15 点最大生命。' },
  { name: '聚能核心', icon: 'bolt', text: '每级增加 8% 输出。' },
  { name: '冷却系统', icon: 'clock', text: '每级缩短 6% 技能冷却。' }
]
export const medals = [
  { name: '初次接触', text: '累计击破 1 架敌机', stat: 'kills', goal: 1 },
  { name: '星际猎手', text: '累计击破 100 架敌机', stat: 'kills', goal: 100 },
  { name: '破晓时刻', text: '赢得 1 场胜利', stat: 'wins', goal: 1 },
  { name: '巨像陨落', text: '累计击破 3 台泰坦', stat: 'bosses', goal: 3 },
  { name: '极限连击', text: '在一局内达成 10 连击', stat: 'combo', goal: 10 },
  { name: '星海征途', text: '单局得分达到 10,000', stat: 'score', goal: 10000 }
] as const

export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
export const format = (n: number) => n.toLocaleString('en-US')
export const rank = (xp: number) => Math.floor(Math.sqrt(xp / 100)) + 1
export const upgradePrice = (level: number) => 100 + level * 90

export function defaults(touch: boolean) {
  return {
    xp: 0,
    coins: 200,
    kills: 0,
    wins: 0,
    games: 0,
    bosses: 0,
    score: 0,
    combo: 0,
    mode: 0,
    difficulty: 1,
    map: 0,
    weapon: 0,
    owned: [true, true, false, false],
    perks: [0, 0, 0],
    best: modes.map(() => 0),
    sound: true,
    music: true,
    assist: true,
    auto: touch,
    sensitivity: 100,
    quality: 1,
    shake: true
  }
}
export type Profile = ReturnType<typeof defaults>
const saveKey = 'astro.3d.profile.1'
export function load(touch: boolean): Profile {
  const player = defaults(touch)
  try {
    const raw = JSON.parse(localStorage.getItem(saveKey) || '{}')
    for (const key of Object.keys(player) as (keyof Profile)[]) {
      const val = raw[key],
        base = player[key]
      if (Array.isArray(base)) {
        if (Array.isArray(val))
          base.forEach((v, i) => {
            if (
              typeof v === typeof val[i] &&
              (typeof v === 'boolean' || (Number.isSafeInteger(val[i]) && val[i] >= 0))
            )
              base[i] = val[i]
          })
      } else if (
        typeof base === typeof val &&
        (typeof val === 'boolean' || (Number.isSafeInteger(val) && val >= 0))
      )
        Object.assign(player, { [key]: val })
    }
    player.owned[0] = player.owned[1] = true
    if (!player.owned[player.weapon]) player.weapon = 0
    player.perks = player.perks.map(lv => Math.min(lv, 5))
    player.mode %= modes.length
    player.difficulty %= difficulties.length
    player.map %= maps.length
    player.quality %= 3
    player.sensitivity = clamp(player.sensitivity, 30, 200)
  } catch {
    /* Storage is optional for a session. */
  }
  return player
}
export function save(p: Profile) {
  try {
    localStorage.setItem(saveKey, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}
export function purchase(p: Profile, type: 'gear' | 'perk', i: number) {
  if (type === 'gear') {
    if (!arsenal[i] || p.owned[i] || p.coins < arsenal[i].price) return false
    p.coins -= arsenal[i].price
    p.owned[i] = true
    p.weapon = i
  } else {
    if (!perks[i] || p.perks[i] >= 5 || p.coins < upgradePrice(p.perks[i])) return false
    p.coins -= upgradePrice(p.perks[i])
    p.perks[i]++
  }
  return true
}
export type Outcome = 'clear' | 'down' | 'timeout'
export interface Stats {
  result: Outcome
  score: number
  kills: number
  bosses: number
  bestCombo: number
  wave: number
  captured?: number
  time: number
}
export function reward(p: Profile, stats: Stats) {
  const unlocked = medals.filter(m => p[m.stat] < m.goal)
  const win = stats.result === 'clear'
  const bonus = difficulties[p.difficulty].reward
  const xp = Math.round((stats.kills * 12 + stats.bosses * 80 + (win ? 120 : 0)) * bonus)
  const record = stats.score > p.best[p.mode]
  p.games++
  p.wins += Number(win)
  p.kills += stats.kills
  p.bosses += stats.bosses
  p.combo = Math.max(stats.bestCombo, p.combo)
  p.score = Math.max(stats.score, p.score)
  p.best[p.mode] = Math.max(p.best[p.mode], stats.score)
  const earned = unlocked.filter(m => p[m.stat] >= m.goal)
  const coins =
    Math.round((stats.kills * 7 + stats.bosses * 50 + (win ? 80 : 0)) * bonus) + earned.length * 50
  p.coins += coins
  p.xp += xp
  return { earned, coins, xp, record }
}
