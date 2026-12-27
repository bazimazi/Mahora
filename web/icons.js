const paths = {
  unlock: 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM8 10V7a4 4 0 0 1 7.8-1M12 14v3',
  backup: 'M4 13v6q0 2 2 2h12q2 0 2-2v-6M12 16V3m-5 5 5-5 5 5',
  globe: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
  clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20M12 6v6l4 2',
  steps: 'M3 5h4v4H3zM11 7h10M3 15h4v4H3zM11 17h10',
  layers: 'M12 3 2 8l10 5 10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  undo: 'M9 5 3 11l6 6M3 11h11a7 7 0 0 1 7 7v1',
  redo: 'M15 5l6 6-6 6m6-6H10a7 7 0 0 0-7 7v1',
  filter: 'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  device: 'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2M2 13h20M6 15.5h.2M9 21h6m-3-3v3',
  refresh: 'M20 11a8 8 0 0 0-14-4L3 10m0-5v5h5M4 13a8 8 0 0 0 14 4l3-3m0 5v-5h-5',
  eye: 'M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  hide: 'M3 3l18 18M10 5q6-1 12 7l-3 4M6 6q-2 2-4 6 7 10 15 5M9 9a4 4 0 0 0 6 6',
  bell: 'M5 10a7 7 0 0 1 14 0q0 4 2 6v1H3v-1q2-2 2-6ZM10 20q2 3 4 0M12 2v1',
  Today: 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2Z',
  Calendar:
    'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3M7 3v4m10-4v4M3 10h18M8 14h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1',
  Insights: 'M5 20v-7m7 7V4m7 16V9',
  Journal: 'M6 3h12a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-3 15q0-3 3-3h14M8 7h7M8 10h4',
  settings:
    'M10 2h4l.6 2.6 2 .9 2.4-1.1 2.3 3.4-1.8 2.1.3 2.1-.3 2.1 1.8 2.1-2.3 3.4-2.4-1.1-2 .9L14 22h-4l-.6-2.6-2-.9L5 19.6l-2.3-3.4 1.8-2.1-.3-2.1.3-2.1-1.8-2.1L5 4.4l2.4 1.1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  drop: 'M12 2C10 6 4.5 11 4.5 15a7.5 7.5 0 0 0 15 0C19.5 11 14 6 12 2ZM8 15q.35 2.6 3 3.2',
  plus: 'M12 5v14M5 12h14',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  close: 'M6 6l12 12M6 18 18 6',
  lock: 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3m-5 5v2',
  heart: 'M12 21S2 15 2 8.5A5.4 5.4 0 0 1 12 6a5.4 5.4 0 0 1 10 2.5C22 15 12 21 12 21Z',
  pulse: 'M2 12h5l3-9 4 18 3-9h5',
  pen: 'm15 5 4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z',
  leaf: 'M5 18C-2 4 14 7 20 2c3 12-2 22-15 16Zm-2 3 12-11',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v5m0-9v.2',
  check: 'm4 12 5 5L20 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  sun: 'M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0M12 2v1m0 18v1M2 12h1m18 0h1M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
};
export const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;

export function face(i, prefix = '') {
  const [color, shade, ink] = [
    ['#ffe9a1', '#ffd15b', '#79451a'],
    ['#ffd3a8', '#ffa876', '#833b25'],
    ['#d6e8c8', '#a4cd9a', '#35563c'],
    ['#cde4fb', '#99bced', '#364c78'],
    ['#e6d6ff', '#be9ae8', '#624179'],
  ][i];
  const eyes =
    i === 0
      ? 'M15 25q4-8 8 0m10 0q4-8 8 0'
      : i === 4
        ? 'm14 21 8 4-8 3m28-7-8 4 8 3'
        : 'M19 23v3m18-3v3' + (i === 3 ? 'M14 19q5 0 7-4m14 0q2 4 7 4' : '');
  const mouth = [
    'M19 31Q28 49 37 31Z',
    'M20 32q8 10 16 0',
    'M23 34h10',
    'M21 36q7-7 14 0',
    'M20 37q8-11 16 0',
  ][i];
  return `<svg class="face" aria-hidden="true" viewBox="0 0 56 56">
    <defs><radialGradient id="f${prefix}${i}" cx=".4" cy=".25" r=".77"><stop stop-color="${color}"/><stop offset="1" stop-color="${shade}"/></radialGradient></defs>
    <circle cx="28" cy="28" r="26" fill="url(#f${prefix}${i})"/>
    <g fill="#f17177" opacity=".4"><ellipse cx="13" cy="31" rx="5" ry="3"/><ellipse cx="43" cy="31" rx="5" ry="3"/></g>
    <g stroke="${ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="${eyes}" fill="none"/><path d="${mouth}" fill="${i === 0 ? ink : 'none'}"/></g>
    ${i === 4 ? '<path fill="#f2faff" d="M13 30q-7 10 0 10t0-10"/>' : ''}</svg>`;
}
