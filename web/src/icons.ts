// Icons share a 24-unit grid so that the lobby and touch controls use the same shapes.
const shapes: Record<string, string> = {
  sound: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8q4 4 0 8M19 4q8 8 0 16"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  fullscreen: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  minimize: '<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
  settings:
    '<path d="m10 2-.6 2.3-2.3 1.4-2.4-.6-2 3.5 1.7 1.8v3.2l-1.7 1.8 2 3.5 2.4-.6 2.3 1.4L10 22h4l.6-2.3 2.3-1.4 2.4.6 2-3.5-1.7-1.8v-3.2l1.7-1.8-2-3.5-2.4.6-2.3-1.4L14 2Z"/><circle cx="12" cy="12" r="3.4"/>',
  layers:
    '<path d="M2 8 12 2l10 6-10 6z" fill="currentColor" stroke="none"/><path d="m2.5 12 9.5 5.5 9.5-5.5m-19 4.5 9.5 5.4 9.5-5.4"/>',
  timer: '<circle cx="12" cy="13.5" r="8.5"/><path d="M12 5V2m-3 0h6m-3 12 4-4m3-3 2-2"/>',
  titan: '<path d="m12 2 9 5-2 12-7 3-7-3L3 7zM4 13l6 2m10-2-6 2m-2-3V6"/>',
  infinity: '<path d="M12 12C-1-6-1 30 12 12s13 18 0 0Z" stroke-width="3"/>',
  gear: '<path d="m3 17 11-11 3 1 4-5 1 1-2 6-8 8-3-1-4 5-3-1 4-5M12 9l3 3M9 5 7 3 3 4l4 4M16 16l4 4m-1-6-4 5"/>',
  store: '<path d="m2 7 3-3h14l3 3v12l-2 2H4l-2-2zm0 2h20m-12 0v5h4V9m-8 5v4m12-4v4"/>',
  trophy:
    '<path d="M6 3h12v5c0 4-3 8-6 8s-6-4-6-8zM6 5H2v2q0 5 6 5M18 5h4v2q0 5-6 5m-4 4v4m-4 1h8"/><path d="m12 5 1 2 2 .4-1.5 1.5.3 2.1-1.8-1-1.8 1 .3-2.1L9 7.4l2-.4Z" fill="currentColor" stroke="none"/>',
  help: '<path d="M12 6C9 4 6 4 2 4v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2Zm0 0v15M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  shield:
    '<path d="M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5z"/><path d="M12 6 7 8v3q0 4 5 7z" fill="currentColor" stroke="none"/>',
  dash: '<path d="m4 5 7 7-7 7m9-14 7 7-7 7" stroke-width="3"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>',
  bolt: '<path d="M14 2 4 14h7l-1 8 10-12h-7z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  aim: '<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>',
  refresh: '<path d="M20 7A9.5 9.5 0 1 0 21 16M20 2v6h-6"/>',
  jump: '<path d="M5 20h14M12 16V4m-7 7 7-7 7 7"/>',
  core: '<path d="M12 1 20 9 12 23 4 9 12 1zm0 0 3 8-3 14L9 9l3-8M4 9h16M2 2v4m-2-2h4M21 16v5m-2.5-2.5h5"/>',
  flag: '<path d="M5 22V3m0 1q4-3 8 0t7 0v10q-3 3-7 0t-8 0Z"/><path d="M2 22h6"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  android:
    '<path d="m5 4 3 5m11-5-3 5"/><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M1 18a11 11 0 0 1 22 0zm6-4.5a1 1 0 1 0 0-.1zm10 0a1 1 0 1 0 0-.1z"/>',
  coin: '<path d="m12 1 10 5.6v10.8L12 23 2 17.4V6.6z" fill="#ffb928" stroke="none"/><path d="M12 3 20.3 7.5v9L12 21l-8.3-4.5v-9z" fill="#ac6309" stroke="#ffe293" stroke-width="1.5"/><path d="m13 5 1.1 5 4.2 2-5.1 2-2.4 5-.8-5-4.5-2 5-2z" stroke="none" fill="#ffe597"/>',
  badge:
    '<path d="M12 1 22 6.5V17L12 23 2 17V6.5Z" fill="#121f32" stroke="#ffda82" stroke-width=".9"/><path d="M12 3 21 16 12 12 3 16ZM5 17l7-3 7 3-7 4Z" stroke="none" fill="#ffbc40"/><path d="M12 3v9l-9 4ZM5 17l7-3v7z" fill="#fff2c4" stroke="none"/>'
}
export const icon = (key: string) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">' +
  shapes[key] +
  '</svg>'
