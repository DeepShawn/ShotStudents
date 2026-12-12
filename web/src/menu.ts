import {
  abilities,
  arsenal,
  difficulties,
  format,
  maps,
  medals,
  modes,
  expeditionMode,
  patrolMode,
  perks,
  purchase,
  rank,
  reward,
  save,
  upgradePrice,
  type Profile,
  type Stats
} from './data.ts'
import { icon } from './icons.ts'
import { deckSize } from './space.ts'
export const el = (id: string) => document.getElementById(id)!
const names: Record<string, string> = {
  mission: '战斗配置',
  gear: '装备库',
  store: '补给站',
  records: '荣誉殿堂',
  help: '操作指南',
  settings: '系统设置',
  pause: '已暂停',
  tactical: '战术地图',
  error: '无法启动战斗'
}
const dock = [
  ['gear', 'gear'],
  ['store', 'store'],
  ['records', 'trophy'],
  ['help', 'help']
]
const shade = el('shade'),
  panel = el('panel')
const select = (key: string, i: number, active: boolean, label: string) =>
  `<button data-go="${key}" data-i="${i}" class="option ${active ? 'selected' : ''}" aria-pressed="${active}">${label}</button>`
const button = (go: string, name: string, primary = false) =>
  `<button class="${primary ? 'primary' : 'secondary'}" data-go="${go}">${name}</button>`
const currency = (n: number) => icon('coin') + '<b>' + format(n) + '</b>'
const pad = (n: number) => String(n).padStart(2, '0')
export const mobile = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
export const native = location.hostname === 'appassets.androidplatform.net'
export class Menu {
  p: Profile
  page = ''
  private playing = false
  private msg = 0
  private stats?: Stats
  private gains?: ReturnType<typeof reward>
  action: (key: string) => void = () => {}
  constructor(p: Profile) {
    this.p = p
    document.querySelector('[data-go=settings]')!.innerHTML = icon('settings')
    el('dock').innerHTML = dock
      .map(([go, svg]) => `<button data-go="${go}">${icon(svg)}${names[go]}</button>`)
      .join('')
    el('release').innerHTML =
      (native || !document.querySelector('meta[name=apk]')
        ? ''
        : `<a href="./astro.apk" download="AstroShooter.apk">${icon('android')}安卓下载</a>`) +
      '<b>V1.2.0</b>'
    el('embers').innerHTML = Array.from(
      { length: 34 },
      () =>
        `<i style="left:${Math.random() * 96}%;top:${Math.random() * 47 + 63}%;animation-delay:-${Math.random() * 12}s;animation-duration:${6 + Math.random() * 8}s"></i>`
    ).join('')
    document.addEventListener('click', e => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')
      if (target && !(target as HTMLButtonElement).disabled)
        this.handle(target.dataset.go!, Number(target.dataset.i))
      else if (e.target === shade && !['result', 'pause'].includes(this.page)) this.back()
    })
    document.addEventListener('fullscreenchange', () => this.update())
    panel.addEventListener('input', ev => {
      const elt = ev.target as HTMLInputElement
      if (elt.id === 'sensitivity') {
        p.sensitivity = Number(elt.value)
        el('sval').textContent = elt.value + '%'
        this.persist()
      }
    })
    this.update()
  }
  private update() {
    const p = this.p,
      lv = rank(p.xp),
      mode = modes[p.mode]
    const part = ((p.xp - 100 * (lv - 1) ** 2) / (100 * (2 * lv - 1))) * 100
    el('pilot').innerHTML =
      icon('badge') +
      `<span class="profile"><strong>${lv < 5 ? '星际新兵' : lv < 12 ? '星际先锋' : '星际指挥官'}<b>LV. ${pad(lv)}</b></strong><span class="level"><i style="width:${part}%"></i></span></span>`
    document.querySelector('.credit')!.innerHTML = currency(p.coins) + icon('plus')
    document.querySelector('[data-go=sound]')!.innerHTML = icon(p.sound ? 'sound' : 'mute')
    const fs = document.querySelector<HTMLButtonElement>('[data-go=fullscreen]')!
    fs.hidden = native || !document.fullscreenEnabled
    fs.innerHTML = icon(document.fullscreenElement ? 'minimize' : 'fullscreen')
    el('mission').innerHTML =
      icon(mode.icon) +
      `<span>${mode.name}<small>${maps[p.map].name}<b>/</b>${difficulties[p.difficulty].name}难度</small></span>` +
      icon('right')
  }
  private persist() {
    if (!save(this.p)) this.toast('本次进度仅在当前会话有效')
  }
  toast(text: string) {
    const msg = el('toast')
    msg.textContent = text
    msg.hidden = false
    clearTimeout(this.msg)
    this.msg = window.setTimeout(() => (msg.hidden = true), 2100)
  }
  private mission() {
    const p = this.p
    return `<div class="mission-options"><section><h3>对战模式</h3><div class="grid two">${modes.map((m, i) => select('mode', i, p.mode === i, icon(m.icon) + `<span>${m.name}<small>${m.text}</small></span>`)).join('')}</div>
      </section><section><h3>战场<small>${deckSize} × ${deckSize} m　·　9 个区域</small></h3><div class="grid three maps">${maps.map((m, i) => select('map', i, p.map === i, `<img src="./card-${i}.webp" alt=""><span style="color:${m.color}">${m.code}</span><b>${m.name}</b>`)).join('')}</div>
      <h3>难度</h3><div class="grid three">${difficulties.map((d, i) => select('difficulty', i, p.difficulty === i, `${d.name} <em>×${d.reward.toFixed(1)}</em>`)).join('')}</div>
      <div class="bottom"><small>难度倍率影响得分与奖励</small>${button('back', '确认配置', true)}</div></section></div>`
  }
  private gear() {
    const p = this.p
    return `<h3>初始装备 <small>已拥有的装备可在战斗中随时切换</small></h3><div class="grid two">${arsenal
      .map((w, i) =>
        select(
          'weapon',
          i,
          p.weapon === i,
          `<span class="item"><strong style="color:${w.color}">${w.code}</strong> ${w.name}
      <small>${w.text}</small><small>能量 ${w.capacity} ｜ 强度 ${w.damage}${w.pellets > 1 ? ' × 7' : ''}</small>
      <b>${!p.owned[i] ? icon('lock') + ' 解锁 ' + currency(w.price) : p.weapon === i ? '已装备 ' + icon('check') : '装备'}</b></span>`
        )
      )
      .join('')}</div>
      <h3>主动技能</h3><div class="grid three">${abilities.map(a => `<div class="tile">${icon(a.icon)} ${a.name}<small>${a.text}</small></div>`).join('')}</div>`
  }
  private store() {
    return `<h3>永久强化 <small>在战斗中赚取星币</small></h3>${perks
      .map((v, i) => {
        const lv = this.p.perks[i]
        return `<div class="row upgrade">${icon(v.icon)}<span>${v.name} <em>Lv. ${lv} / 5</em><small>${v.text}</small></span>
      <button class="secondary" data-go="perk" data-i="${i}" ${lv >= 5 ? 'disabled' : ''}>${lv >= 5 ? '已满级' : '升级 ' + currency(upgradePrice(lv))}</button></div>`
      })
      .join(
        ''
      )}<div class="bottom"><small>解锁新装备可前往装备库</small>${button('gear', '前往装备库')}</div>`
  }
  private records() {
    const p = this.p
    return `<div class="stats">${[
      ['等级', rank(p.xp)],
      ['经验', p.xp],
      ['胜利', p.wins],
      ['总场次', p.games]
    ]
      .map(([l, v]) => `<span>${l}<b>${v}</b></span>`)
      .join('')}</div>
      <h3>模式最高分</h3><div class="stats">${modes.map((m, i) => `<span>${m.name}<b>${format(p.best[i])}</b></span>`).join('')}</div>
      <h3>成就 <small>首次达成每项自动奖励 50 星币</small></h3><div class="grid two">${medals
        .map(m => {
          const ok = p[m.stat] >= m.goal
          return `<div class="tile medal ${ok ? 'earned' : ''}">${icon('trophy')}<span>${m.name}<small>${m.text}</small></span><em>${ok ? '达成' : format(p[m.stat]) + ' / ' + format(m.goal)}</em></div>`
        })
        .join('')}</div>`
  }
  private settings() {
    const p = this.p
    return `<div class="row">画面质量<div class="quality">${['流畅', '均衡 · 自动', '精细'].map((m, i) => select('quality', i, p.quality === i, m)).join('')}</div></div>
    <label class="row">视角灵敏度<input id="sensitivity" type="range" min="30" max="200" value="${p.sensitivity}"><em id="sval">${p.sensitivity}%</em></label>
    ${(
      [
        ['assist', '辅助瞄准'],
        ['auto', '瞄准后自动开火'],
        ['shake', '镜头震动'],
        ['sound', '游戏声音'],
        ['music', '背景音乐']
      ] as const
    )
      .map(
        ([k, v]) =>
          `<button class="row" data-go="${k}">${v}<span class="switch ${p[k] ? 'on' : ''}">${p[k] ? '开' : '关'}</span></button>`
      )
      .join('')}`
  }
  private help() {
    return `<h3>任务简报</h3><p>${modes[this.p.mode].text} 雷达红点代表敌机，躲开敌方光弹，靠近绿色十字恢复装甲，金色能量可短时强化火力。连续击破提升分数。</p>
    <h3>战场导航</h3><p>${mobile ? '点击左上角雷达' : '按 M'}暂停并打开全图。普通模式可以标记目的地，据点巡防和星核远征自动导航。金线指示路线，紫色虚线连接双向星门。步行进入星门，离开光圈后可反向穿越。</p><h3>星核远征</h3><p>探索四角，按任意顺序收集四枚星核，回到中央广场。每枚星核恢复 40 点装甲并刷新技能。</p><h3>战场设施</h3><p>踏上青色双箭头弹射台，空中移动控制落点。普通跳跃也能登上低矮货箱。东西两侧修复装甲，南北两侧强化火力，拾取后 30 秒补充。</p>
    <h3>${mobile ? '触屏操作' : '键鼠操作'}</h3>
    <div class="grid two">${(mobile
      ? [
          ['移动 / 跳跃', '左侧摇杆 / 上箭头'],
          ['瞄准', '滑动右侧空白区'],
          ['开火', '按住准星键并滑动'],
          ['切换装备', '点击装备名称'],
          ['技能', '点击冲刺、护盾或时缓'],
          ['暂停', '右上角暂停键'],
          ['战术地图', '点击雷达'],
          ['充能', '右侧环形箭头']
        ]
      : [
          ['移动 / 跳跃', 'W A S D  /  空格'],
          ['瞄准', '鼠标  /  方向键'],
          ['开火 / 放大', '左键  /  右键'],
          ['切换装备', '滚轮  /  1 – 4'],
          ['充能 / 冲刺', 'R  /  Shift'],
          ['护盾 / 时缓', 'Q  /  E'],
          ['暂停 / 继续', 'Esc  /  P'],
          ['战术地图', 'M'],
          ['无鼠标锁定时', '拖动瞄准  /  F 开火']
        ]
    )
      .map(([k, v]) => `<div class="row">${k}<em>${v}</em></div>`)
      .join('')}</div>
    <h3>战斗技巧</h3><p>${mobile ? '建议横屏游玩，可在设置中关闭自动开火。' : '首次进入战场请允许锁定鼠标。'}技能和装备说明可在装备库查看。存档保存在本机，网页与安卓应用的进度独立。</p>`
  }
  private result() {
    const s = this.stats!,
      g = this.gains!
    return `<div class="points"><small>${modes[this.p.mode].name}　/　${maps[this.p.map].name}</small><b>${format(s.score)}</b>${g.record ? '个人新纪录' : '本局得分'}</div>
      <div class="stats">${[
        ['击破', s.kills],
        ['最高连击', s.bestCombo],
        this.p.mode === expeditionMode
          ? ['星核', s.captured + ' / 4']
          : this.p.mode === patrolMode
            ? ['据点', s.captured + ' / 4']
            : ['波次', s.wave],
        ['用时', Math.floor(s.time) + 's']
      ]
        .map(([k, v]) => `<span>${k}<b>${v}</b></span>`)
        .join('')}</div>
      <div class="gains">${currency(g.coins)} 星币　 +${g.xp} XP</div>
      ${g.earned.length ? `<p>新成就　${g.earned.map(m => m.name).join(' · ')}</p>` : ''}
      <div class="bottom">${button('quit', '返回大厅')}${button('start', '再来一局', true)}</div>`
  }
  finish(stats: Stats) {
    this.stats = stats
    this.gains = reward(this.p, stats)
    this.persist()
    this.show('result')
  }
  show(page: string) {
    this.page = page
    shade.hidden = !page
    if (!page) return
    const scroll = panel.scrollTop
    const result = this.stats?.result
    const title =
      page === 'result'
        ? result === 'clear'
          ? '任务完成'
          : result === 'timeout'
            ? '时间耗尽'
            : this.p.mode === 3
              ? '生存结束'
              : '任务失败'
        : names[page]
    const content =
      page === 'tactical'
        ? '<div id="tactical-map"></div>'
        : page === 'mission'
          ? this.mission()
          : page === 'store'
            ? this.store()
            : page === 'gear'
              ? this.gear()
              : page === 'records'
                ? this.records()
                : page === 'help'
                  ? this.help()
                  : page === 'settings'
                    ? this.settings()
                    : page === 'result'
                      ? this.result()
                      : page === 'pause'
                        ? `<p>${maps[this.p.map].name}　/　${modes[this.p.mode].name}　/　${difficulties[this.p.difficulty].name}</p>
        <div class="stack">${button('resume', '继续战斗', true)}${button('settings', '系统设置')}${button('help', '操作指南')}${button('quit', '退出到大厅')}</div>`
                        : '<p>需要支持 WebGL 2 的浏览器。请开启硬件加速或更新 Android 系统 WebView 后重试。</p>'
    panel.className = page
    panel.innerHTML = `<div class="panel-head"><h2 id="heading">${title}</h2>
      ${['store', 'gear'].includes(page) ? '<span class="funds">' + currency(this.p.coins) + '</span>' : ''}
      ${page === 'result' ? '' : `<button data-go="back" aria-label="返回">${icon('close')}</button>`}</div>${content}`
    panel.scrollTop = scroll
  }
  game(on: boolean) {
    this.playing = on
    el('lobby').hidden = on
    el('arena').hidden = !on
    this.update()
    this.show('')
  }
  back() {
    if (!this.page) {
      if (this.playing) this.action('pause')
      return
    }
    if (this.page === 'pause' || this.page === 'tactical') this.action('resume')
    else if (this.page === 'result') this.action('quit')
    else this.show(this.playing ? 'pause' : '')
  }
  private handle(key: string, i: number) {
    const p = this.p
    this.action('click')
    if (key === 'back') return this.back()
    if (key in names) {
      panel.scrollTop = 0
      return this.show(key)
    }
    if (key === 'fullscreen') {
      const task = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      task.catch(() => this.toast('当前环境不支持全屏'))
      return
    }
    if (key === 'mode' || key === 'difficulty' || key === 'map' || key === 'quality') p[key] = i
    else if (key === 'assist' || key === 'auto' || key === 'shake' || key === 'sound' || key === 'music')
      p[key] = !p[key]
    else if (key === 'weapon' && p.owned[i]) p.weapon = i
    else if (key === 'weapon' || key === 'perk') {
      if (!purchase(p, key === 'weapon' ? 'gear' : 'perk', i))
        return this.toast('星币不足，完成战斗可获取星币')
      this.toast(key === 'weapon' ? '装备已解锁并装配' : '强化完成')
    } else return this.action(key)
    this.persist()
    this.update()
    this.action('settings')
    if (this.page) this.show(this.page)
  }
}
