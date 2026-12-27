export const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export const btn = (action, label, cls = '', attrs = '') =>
  `<button type="button" class="${cls}" data-do="${action}" ${attrs}>${label}</button>`;
