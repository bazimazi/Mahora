import { icon } from './icons.js';
import { t, number, isFa } from './language.js';

// Both date lists are newest first. Clamp the page if an edit removed its last item.
export function dateList(dates, offset, row, action='') {
  const size = 5;
  const last = Math.max(0,Math.floor((dates.length-1)/size)*size);
  const start = Math.max(0,Math.min(last,offset || 0));
  const end = Math.min(dates.length,start+size);
  const items = dates.slice(start,end).map(row).join('');
  if (dates.length <= size) return items;
  const move = (delta,label,arrow) =>
    `<button type="button" class="dateMove" ${action ? `data-do="${action}"` : ''} data-offset="${start+delta}" aria-label="${t(label)}"
      ${start+delta<0 || start+delta>last ? 'disabled':''}>${icon(arrow)}</button>`;
  const position = isFa() ? `${number(start+1)} تا ${number(end)} از ${number(dates.length)}` :
    `${start+1}–${end} of ${dates.length}`;
  return `<div class="datePages">${move(-size,'Newer dates','left')}<span role="status">${position}</span>
    ${move(size,'Older dates','right')}</div>${items}`;
}
