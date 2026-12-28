import { btn } from './controls.js';
import { icon } from './icons.js';
import { calendarNames } from './dates.js';
import { t, languageButton } from './language.js';
import { idleLabel } from './screen.js';

const row = (art,title,hint) =>
  `${icon(art)}<span><b>${t(title)}</b><small>${hint}</small></span>${icon('right')}`;

export function privacyHint(policy, encrypted) {
  const away = policy.away==='lock' && encrypted ? 'Lock immediately'
    : policy.away==='off' ? 'Leave the screen as it is' : 'Cover the screen';
  return t(away) + (encrypted ? ' · ' + t('Idle lock') + ' ' + idleLabel(policy.minutes) : '');
}

function recoveryHint(policy) {
  return t(policy.recover ? 'Passphrase encryption is on. Draft recovery is on for daily entries.' : 'Passphrase encryption is on. Locking discards unsaved edits.');
}

export function refreshPrivacy(form,policy) {
  const recovery=form.querySelector('.secure .settingOptions > small');
  if (recovery) recovery.textContent=recoveryHint(policy);
  form.querySelector('.screenRow small').textContent=privacyHint(policy,!!recovery);
}

export function settingsView({data,stats,policy,encrypted,version}, lengthField) {
  const protection = encrypted
    ? `<details class="protection secure">
        <summary>${row('lock','Journal encrypted',t('Manage passphrase'))}</summary>
        <div class="settingOptions">
          <small>${recoveryHint(policy)}</small>
          ${btn('change','Change passphrase','secondary')}
          ${btn('disable','Turn off protection','danger')}
        </div></details>`
    : `<section class="protection unprotected">
        <h3>${icon('unlock')}${t('Journal not encrypted')}</h3>
        <small>${t('Anyone with access to this profile can read your saved entries.')}</small>
        ${btn('enable',icon('lock')+'Protect with a passphrase','secondary')}
      </section>`;
  return `${protection}
    <div class="settingsList">
      ${btn('screen',row('hide','Screen privacy',privacyHint(policy,encrypted)),'screenRow preference','aria-haspopup="dialog"')}
      <details class="cyclePrefs">
        <summary class="preference">${row('Calendar','Cycle & calendar','')}</summary>
        <div class="settingOptions">
          ${lengthField}
          <label class="option"><input name="estimates" type="checkbox" ${data.estimates?'checked':''}>Show next period estimates</label>
          ${stats.boundary ? '<small>Cycle changes in Insights also control when estimates appear. Your previous usual length won’t be reused after a restart.</small>' : ''}
          <label>Calendar & date labels<select name="calendar">${Object.entries(calendarNames).map(([id,name])=>
            `<option value="${id}" ${id===(data.calendar || 'us')?'selected':''}>${name}</option>`).join('')}</select></label>
          <label>First day of the week<select name="weekStart">${['Sunday','Monday','Saturday'].map(name=>
            `<option value="${name}" ${name===(data.saturday?'Saturday':data.monday?'Monday':'Sunday')?'selected':''}>${name}</option>`).join('')}</select></label>
          <small>Saved files use Gregorian dates.</small>
        </div>
      </details>
      ${btn('todaySetup',row('Today','Today shortcuts',t('Choose your daily check-ins')),'shortcutRow preference','aria-haspopup="dialog"')}
      <details class="dataPrefs">
        <summary class="preference">${row('backup','Backups & data',t('Create, check or restore a backup'))}</summary>
        <div class="settingOptions">
          <small>Records stay in this app or browser profile. No account, sync or analytics. Clearing site data or uninstalling can erase your records.</small>
          ${btn('backup','Create encrypted backup','secondary')}
          ${btn('restore','Check or restore backup','secondary')}
          <div class="eraseZone">${btn('erase',icon('trash')+'Erase all data','danger')}</div>
        </div>
      </details>
      ${btn('storage',row('device','App & storage','Mahora '+version),'storageRow preference','aria-haspopup="dialog"')}
      <div class="languageRow">${icon('globe')}<b>Language</b>${languageButton()}</div>
    </div>`;
}

export function settingsChanged(form) {
  return ['usual','calendar','weekStart','estimates'].some(name=>{
    const input=form.elements[name];
    if (input.type==='checkbox') return input.checked!==input.defaultChecked;
    if (input.tagName==='SELECT') return !input.selectedOptions[0].defaultSelected;
    return input.value!==input.defaultValue || input.validity.badInput;
  });
}

export function refreshSettings(form) {
  const {calendar,weekStart}=form.elements;
  const dirty=settingsChanged(form);
  const title=t(calendarNames[calendar.value])+' · '+t(weekStart.value);
  form.querySelector('.cyclePrefs summary small').textContent=dirty ? t('Unsaved changes') : title;
  const actions=form.querySelector('.end');
  const opening=dirty && actions.hidden;
  actions.hidden=!dirty;
  // Making room for Save can leave the focused preference behind the footer.
  if (opening) form.querySelector('.settingOptions :focus')?.scrollIntoView({block:'nearest'});
}

export function mountSettings(form) {
  form.oninput=form.onchange=()=>refreshSettings(form);
  form.addEventListener('invalid',()=>{form.querySelector('.cyclePrefs').open=true;},true);
  form.querySelector('.end .secondary').dataset.do='resetSettings';
  form.querySelector('.end .secondary').textContent=t('Discard changes');
  for(const block of form.querySelectorAll('details')) {
    block.ontoggle=()=>{
      if (!block.open || !block.isConnected) return;
      // A queued toggle can arrive after Tab has moved inside the section.
      // Keep that field in view instead of scrolling back to the heading.
      const focused=block.querySelector('.settingOptions :focus');
      if (focused) return focused.scrollIntoView({block:'nearest'});
      const body=form.querySelector('.body');
      if (block.getBoundingClientRect().bottom>body.getBoundingClientRect().bottom)
        block.scrollIntoView({block:'start'});
    };
  }
  refreshSettings(form);
}
