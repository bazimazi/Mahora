import {defaultTopics, todayTopics} from './model.js';
import {t, isFa, number} from './language.js';
import {icon} from './icons.js';
import {btn} from './controls.js';

export const topicInfo = {
  mood:['Mood','heart'], symptoms:['Symptoms','leaf'], pain:['Pain','pulse'],
  flow:['Flow','drop'], impact:['Impact','Insights'], notes:['Notes','Journal'],
};

export function topicNames(keys) {
  return keys.length ? keys.map(key=>t(topicInfo[key][0])).join(' · ') : t('Periods only');
}

export function shortcutsView({todayTopics:keys=defaultTopics}) {
  const tiles = todayTopics.map(key=>{
    const [label,art]=topicInfo[key];
    return `<label class="shortcutTile" data-topic="${key}">
      <input type="checkbox" name="shortcut" value="${key}" ${keys.includes(key)?'checked':''}>
      ${icon(art)}<span>${t(label)}</span><i>${icon('check')}</i>
    </label>`;
  }).join('');
  return `<p>${t('Choose what to show on Today. Other topics stay in Quick log.')}</p>
    <div class="shortcutTiles" role="group" aria-label="${t('Today shortcuts')}">${tiles}</div>
    <div class="shortcutPresets">
      ${btn('topicPreset',t('Periods only'),'link','value="periods"')}
      ${btn('topicPreset',icon('undo')+t('Restore defaults'),'link','value="default"')}
    </div>
    <div class="shortcutStatus" role="status">${icon('Today')}<span></span></div>
    <small>${t('Chosen topics appear first in Simple view. Your period card and saved entries stay in place.')}</small>`;
}

export function mountShortcuts(form,data) {
  const checks=[...form.querySelectorAll('[name=shortcut]')];
  const initial=(data.todayTopics ?? defaultTopics).join(',');
  const read=()=>checks.filter(box=>box.checked).map(box=>box.value);
  const refresh=()=>{
    const chosen=read();
    const status=form.querySelector('.shortcutStatus span');
    const n=chosen.length;
    status.textContent=n===0 ? t('Periods only') :
      isFa()?`${number(n)} میان‌بر در صفحهٔ امروز` : `${n} ${n===1?'shortcut':'shortcuts'} on Today`;
    form.querySelector('[value=periods]').disabled=!n;
    form.querySelector('[value=default]').disabled=chosen.join(',')===defaultTopics.join(',');
    form.querySelector('.end .primary').disabled=chosen.join(',')===initial;
  };
  form.addEventListener('change',refresh);
  form.usePreset=preset=>{
    for(const input of checks) input.checked=preset==='default' && defaultTopics.includes(input.value);
    refresh();
    checks[0].focus({preventScroll:true});
  };
  form.applyTo=next=>{
    const chosen=read();
    if (chosen.join(',')===initial) return false;
    if (chosen.join(',')===defaultTopics.join(',')) delete next.todayTopics;
    else next.todayTopics=chosen;
    return true;
  };
  refresh();
}
