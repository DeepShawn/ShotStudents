import { clamp, maps } from './data.ts'
import { districts, limit, pads, sector, stations, captureRadius, deckSize } from './space.ts'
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
  return `<g transform="translate(${x} ${z}) rotate(${rotation}) scale(${size})">
    <circle r="2.05" fill="#061221"/>${glyph(kind)}</g>`
}
function plan(g: Match) {
  const theme = maps[g.profile.map]
  const dest = g.destination
  const route = dest
    ? `<path d="M${g.p.x} ${g.p.z}L${dest.x} ${dest.z}" stroke="#ffce55" stroke-dasharray="1.4 1" stroke-width=".38"/>
      <circle cx="${dest.x}" cy="${dest.z}" r="${captureRadius}" fill="#ffce5526" stroke="#ffce55" stroke-width=".47"/>`
    : ''
  const border = deckSize / 2
  return `<svg id="chart" viewBox="-46 -46 92 92" role="img" aria-label="北向朝上的战场俯视图">
    <defs>
      <pattern id="grid" patternUnits="userSpaceOnUse" width="5" height="5"><path d="M5 0H0V5" fill="none" stroke="#679ec542" stroke-width=".16"/></pattern>
    </defs>
    <rect x="-${border}" y="-${border}" width="${deckSize}" height="${deckSize}" fill="#0c213b" stroke="#6185a2" stroke-width=".23"/>
    <rect x="-${border}" y="-${border}" width="${deckSize}" height="${deckSize}" fill="url(#grid)"/>
    <g fill="none" stroke="${theme.color}">
      <rect x="-20" y="-20" width="40" height="40" stroke-opacity=".1" stroke-width="4"/>
      <rect x="-20" y="-20" width="40" height="40" stroke-opacity=".55" stroke-width=".2" stroke-dasharray="1 1"/>
      <path d="M-39 0H39M0-39V39" stroke-width="4" opacity=".08"/>
      <circle r="4" stroke-width=".23" opacity=".5"/>
    </g>
    ${districts.map((name, i) => `<text transform="rotate(${[0, 90, 0, -90][i]})" x="0" y="${i === 2 ? 44 : -42.1}" text-anchor="middle" fill="${g.objective === stations[i] ? '#ffca4e' : '#d0eaff'}" font-weight="700" font-size="2.83">${'NESW'[i]}　${name}</text>`).join('')}
    ${g.walls.map(b => `<rect x="${b.x - b.w / 2}" y="${b.z - b.d / 2}" width="${b.w}" height="${b.d}" rx=".3" fill="${b.h > 3 ? '#6886a6' : '#3a5877'}" stroke="#a3c4dd" stroke-width=".15"/>`).join('')}
    ${route}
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
    .map(
      key =>
        `<span><svg viewBox="-2.5 -2.5 5 5" aria-hidden="true">${glyph(key)}</svg>${markers[key][0]}</span>`
    )
    .join('')
  const hint = g.objective
    ? '进入金色光圈，累计驻守 4 秒。'
    : g.waypoint
      ? '<button id="unmark">清除标记</button>'
      : '点按地图标记目的地。'
  parent.innerHTML = `${plan(g)}
    <aside>
      <div class="map-name"><em style="color:${theme.color}">${theme.code}</em> ${theme.name}</div>
      <small>${sector(g.p.x, g.p.z)}　·　${deckSize} × ${deckSize} m</small>
      <div class="legend">${legend}</div>
      <div class="destination">${dest ? (g.objective ? districts[g.captured] : '已标记') + '　' + Math.round(Math.hypot(dest.x - g.p.x, dest.z - g.p.z)) + ' m' : '自由导航'}</div>
      <p>${hint}</p>
      <button class="primary" data-go="resume">返回战斗</button>
    </aside>`
  if (g.objective) return
  const chart = parent.querySelector<SVGSVGElement>('#chart')!
  chart.classList.add('markable')
  chart.onclick = e => {
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(chart.getScreenCTM()!.inverse())
    g.waypoint = { x: clamp(point.x, -limit, limit), z: clamp(point.y, -limit, limit) }
    renderMap(parent, g)
  }
  const clear = parent.querySelector<HTMLButtonElement>('#unmark')
  if (clear)
    clear.onclick = () => {
      g.waypoint = undefined
      renderMap(parent, g)
    }
}
