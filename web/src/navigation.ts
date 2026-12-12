import { clamp, maps } from './data.ts'
import {
  frontiers,
  gates,
  districts,
  limit,
  pads,
  sector,
  stations,
  captureRadius,
  deckSize
} from './space.ts'
import type { Match } from './match.ts'

// World X and Z are SVG coordinates. The map, touch positions and markers share one transform.
const markers = {
  pilot: ['我的位置', '#fff', '<path d="M0 -2.3 1.58 1.64 0 .88 -1.58 1.64Z"/>'],
  enemy: ['敌机', '#ff6655', '<circle r="1.28"/>'],
  launch: [
    '弹射台',
    '#50edff',
    '<path d="M-1.55 0 0-1.3 1.55 0m-3.1 1.45L0 .15l1.55 1.3" stroke="currentColor" stroke-width=".68" fill="none"/>'
  ],
  health: [
    '修复装甲',
    '#62ffb7',
    '<path d="M-.56-1.65H.56V-.56H1.65V.56H.56V1.65H-.56V.56H-1.65V-.56H-.56Z"/>'
  ],
  boost: ['火力超载', '#ffcd54', '<path d="M.25 -1.94H1.5L.37 -.25H1.5L-.87 2.03-.34 .54H-1.5Z"/>'],
  gate: ['双向星门', '#e19cff', '<circle r="1.56" stroke="currentColor" stroke-width=".7" fill="none"/>'],
  core: ['星核', '#ffed99', '<path d="M0-2 1.6 0 0 2-1.6 0Z"/>'],
  pin: [
    '导航目标',
    '#ffce55',
    '<path d="M0 -2 2 0 0 2 -2 0Z" stroke="currentColor" stroke-width=".62" fill="none"/>'
  ]
} as const
type Marker = keyof typeof markers
const glyph = (kind: Marker) =>
  `<g style="color:${markers[kind][1]}" fill="currentColor">${markers[kind][2]}</g>`
function mark(kind: Marker, x: number, z: number, size = 1, rotation = 0) {
  return `<g transform="translate(${x} ${z}) rotate(${rotation}) scale(${size * 1.48})">
    <circle r="2.05" fill="#061221"/>${glyph(kind)}</g>`
}
function plan(g: Match) {
  const theme = maps[g.profile.map]
  const dest = g.destination
  const route = dest
    ? g.route
        .map((p, i) => {
          const start = i ? g.route[i - 1] : g.p
          return `<path d="M${start.x} ${start.z}L${p.x} ${p.z}" stroke="${p.warp ? '#e19cff' : '#ffda5b'}" stroke-dasharray="${p.warp ? '2 1.5' : 'none'}" stroke-width=".9"/>`
        })
        .join('') +
      `<circle cx="${dest.x}" cy="${dest.z}" r="${captureRadius}" fill="#ffce5526" stroke="#ffce55" stroke-width=".63"/>`
    : ''
  const border = deckSize / 2
  return `<svg id="chart" viewBox="-92 -92 184 184" role="img" aria-label="北向朝上的战场俯视图">
    <defs>
      <pattern id="grid" patternUnits="userSpaceOnUse" width="5" height="5"><path d="M5 0H0V5" fill="none" stroke="#679ec542" stroke-width=".16"/></pattern>
    </defs>
    <rect x="-${border}" y="-${border}" width="${deckSize}" height="${deckSize}" fill="#0c213b" stroke="#6185a2" stroke-width=".23"/>
    <rect x="-${border}" y="-${border}" width="${deckSize}" height="${deckSize}" fill="url(#grid)"/>
    <g fill="none" stroke="${theme.color}">
      <rect x="-20" y="-20" width="40" height="40" stroke-opacity=".1" stroke-width="4"/>
      <rect x="-20" y="-20" width="40" height="40" stroke-opacity=".55" stroke-width=".2" stroke-dasharray="1 1"/>
      <path d="M-79 0H79M0-79V79" stroke-width="4" opacity=".08"/>
      <circle r="4" stroke-width=".23" opacity=".5"/>
    </g>
    ${frontiers
      .map(
        f => `
      <rect x="${f.x > 0 ? 40 : -80}" y="${f.z > 0 ? 40 : -80}" width="40" height="40" fill="${f.color}33" stroke="${f.color}" stroke-width=".45"/>
      <text x="${f.x}" y="${f.z > 0 ? 88 : -84.2}" font-size="5.36" text-anchor="middle" fill="${f.color}">${f.name}</text>`
      )
      .join('')}
    ${districts.map((name, i) => `<text transform="rotate(${[0, 90, 0, -90][i]})" x="0" y="${i === 2 ? 88 : -84.2}" text-anchor="middle" fill="${g.objective === stations[i] ? '#ffca4e' : '#d0eaff'}" font-weight="700" font-size="5.56">${'NESW'[i]}　${name}</text>`).join('')}
    ${g.walls.map(b => `<rect x="${b.x - b.w / 2}" y="${b.z - b.d / 2}" width="${b.w}" height="${b.d}" rx=".3" fill="${b.h > 3 ? '#6886a6' : '#3a5877'}" stroke="#a3c4dd" stroke-width=".15"/>`).join('')}
    ${route}
    ${gates.map(g => mark('gate', g.inner.x, g.inner.z) + mark('gate', g.outer.x, g.outer.z)).join('')}
    ${g.expedition ? frontiers.map((f, i) => (g.collected.has(i) ? '' : mark('core', f.x, f.z, 1.28))).join('') : ''}
    ${pads.map(p => mark('launch', p.x, p.z)).join('')}
    ${stations.map((p, i) => `<circle cx="${p.x}" cy="${p.z}" r="2.42" fill="none" stroke="${i < g.captured ? '#66ffc4' : '#8fadc3'}" stroke-width=".33"/>`).join('')}
    ${g.drops.map(d => mark(d.kind, d.x, d.z, d.station != null ? 1 : 0.78)).join('')}
    ${g.enemies.map(d => mark('enemy', d.x, d.z, d.kind === 'titan' ? 1.43 : 0.78)).join('')}
    ${g.waypoint ? mark('pin', g.waypoint.x, g.waypoint.z) : ''}
    <g transform="translate(${g.p.x} ${g.p.z}) rotate(${(g.yaw * 180) / Math.PI})">
      <path d="M0 0L-6 -8Q0 -12 6 -8Z" fill="#7dedff55" />
      <circle r="2.8" fill="#52eaff"/>
    </g>
    ${mark('pilot', g.p.x, g.p.z, 1.16, (g.yaw * 180) / Math.PI)}
  </svg>`
}

export function renderMap(parent: HTMLElement, g: Match) {
  const theme = maps[g.profile.map]
  const dest = g.destination
  const legend = (Object.keys(markers) as Marker[])
    .filter(key => key !== 'core' || g.expedition)
    .map(
      key =>
        `<span><svg viewBox="-2.5 -2.5 5 5" aria-hidden="true">${glyph(key)}</svg>${markers[key][0]}</span>`
    )
    .join('')
  const hint = g.expedition
    ? g.collected.size === 4
      ? '返回中央广场完成远征。'
      : '沿金线前进，紫色虚线表示星门跃迁。'
    : g.objective
      ? '进入金色光圈，累计驻守 4 秒。'
      : g.waypoint
        ? '<button id="unmark">清除标记</button>'
        : '点按地图标记目的地。'
  parent.innerHTML = `${plan(g)}
    <aside>
      <div class="map-name"><em style="color:${theme.color}">${theme.code}</em> ${theme.name}</div>
      <small>${sector(g.p.x, g.p.z)}　·　${deckSize} × ${deckSize} m</small>
      <div class="legend">${legend}</div>
      <div class="destination">${dest ? (g.waypoint ? '已标记' : g.goalName) + '　' + Math.ceil(g.routeLength) + ' m' : '自由导航'}</div>
      <p>${hint}</p>
      <button class="primary" data-go="resume">返回战斗</button>
    </aside>`
  if (g.objective || g.expedition) return
  const chart = parent.querySelector<SVGSVGElement>('#chart')!
  chart.classList.add('markable')
  chart.onclick = e => {
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(chart.getScreenCTM()!.inverse())
    g.waypoint = { x: clamp(point.x, -limit, limit), z: clamp(point.y, -limit, limit) }
    g.navigate(0)
    renderMap(parent, g)
  }
  const clear = parent.querySelector<HTMLButtonElement>('#unmark')
  if (clear)
    clear.onclick = () => {
      g.waypoint = undefined
      g.navigate(0)
      renderMap(parent, g)
    }
}
