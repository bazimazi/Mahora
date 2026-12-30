import { journalStore, journalKey as key } from './journal-store.js';
import { listenDateSwipes } from './date-swipe.js';
import { firstUse, firstSaveView, mountFirstSave } from './first-use.js';
import { mountToday, refreshAnswers } from './today.js';
import { shortcutsView, mountShortcuts } from './shortcuts.js';
import { mountWeek, weekAction, weekBack, reviewWeek, applyWeek } from './week-checkin.js';
import {
  add,
  analyze,
  preservesAnalysis,
  blank,
  contexts,
  editJournal,
  isUsual,
  setDay,
  todayKey,
  valid,
  validate,
} from './model.js';
import {
  useDates,
  monthStart,
  persian,
  solar,
  firstOfMonth,
  nextMonth,
  dateOptions,
  closeDatePickers,
  readParts,
} from './dates.js';
import { makeKey, openVault, readSession, seal } from './vault.js';
import { mergeEdits } from './merge.js';
import { checkinView, mountCheckin, restoreAnswer, updateReviewDay, switchReview } from './checkin.js';
import { captureEntry, pauseButton, pausedEntry } from './paused.js';
import { offerPastAnswers, pastView, mountPastAnswers, applyPastAnswers, topicHistoryView, useTopicAnswer } from './past-answers.js';
import { entryView, entryViewKey, mountEntry, updateEntry, entryAction, jumpEntry, updateEntryDay, updateSaveButton } from './entry.js';
import { advanceDate } from './entry-readings.js';
import { selectLength, lengthKey } from './insights.js';
import { initialMetric } from './comparison.js';
import { setSymptomScope } from './symptom-picker.js';
import { readEntry, draftChanges, draftView, movePlan, canUndoMove, setAnswer } from './draft.js';
import { journalChange, applyRevision, revisionView } from './undo.js';
import {
  version,
  configureOffline,
  startOffline,
  storageView,
  mountStorage,
  unmountStorage,
  syncUpdate,
} from './offline.js';
import { chooseRange } from './month.js';
import { mountDays, applyChanges, moveDate } from './periods.js';
import { periodCalendar, mountPeriodCalendar, periodChanged } from './period-picker.js';
import { flowDates, flowShortcut, flowDaysView, mountFlowDays } from './flow-days.js';
import {
  planPeriods, periodReview, historyEditor, addRange, renumberRanges, toggleLastDay, readRanges,
} from './history.js';
import { firstWeekday } from './year.js';
import { impactView } from './impact.js';
import { mountCycle } from './cycle.js';
import { estimateView, reviewHistory, mountEstimates } from './estimates.js';
import {
  startLocale,
  localize,
  t,
  isFa,
  number,
  changeLanguage,
  languageButton,
  languageKey,
  searchKey,
  setLocale,
} from './language.js';
import {
  brand,
  btn,
  care,
  esc,
  fmt,
  method,
  tool,
  view,
  revisionButton,
  chartPanel,
  homeMonth,
  periodHistory,
  patternView,
  comparisonView,
  conflictView,
} from './views.js';
import {
  journal, journalOptions, journalResults, matchingDates, readJournalOptions, resultCount,
  journalMonths, monthBrowser, journalDestination,
} from './journal.js';
import { reminderService, reminderKey, sameReminder } from './reminders.js';
import { reminderView, mountReminder } from './reminder-view.js';
import { icon } from './icons.js';
import { visitView, mountVisit, prepareVisit, visitPreview, mountPreview } from './visit-view.js';
import { readBackup, describeBackup } from './recovery.js';
import { exportView, openFileView, mountFilePicker, verifiedView, restoreView, mountRestore, confirmed } from './backup-view.js';
import {
  importPlan, importDetails, selectedChanges, selectionIntro, reviewIntro, mountTransfer,
} from './transfer.js';
import {
  screenKey,
  lockSignal,
  screenPolicy,
  readPolicy,
  screenForm,
  screenCover,
} from './screen.js';
import { settingsView, settingsChanged, refreshSettings, mountSettings, refreshPrivacy } from './settings.js';

// Missing styles can hide controls or the privacy cover. Leave startup
// recovery in charge before registering any journal or storage handlers.
const readable = link => {
  try { return !!link.sheet?.cssRules.length; } catch { return false; }
};
if (![...document.querySelectorAll('link[rel=stylesheet]')].every(readable) ||
    getComputedStyle(document.documentElement).getPropertyValue('--mahora-sections-ready').trim() !== '1' ||
    getComputedStyle(document.documentElement).getPropertyValue('--mahora-base-ready').trim() !== '1')
  throw new Error('Required Mahora stylesheet unavailable');
configureOffline({ t, isFa, icon });
startLocale();
const $ = (selector) => document.querySelector(selector);
const root = $('#root'),
  dialog = $('dialog');
const recordsStore = journalStore(location.hostname === 'appassets.androidplatform.net' ? window.MahoraJournal : null);
const paused = pausedEntry();
let policy = readPolicy(),
  lockPending = false;
const cover = screenCover({
  onLock: lockEverywhere,
  onResume: () => {
    if (lockPending) return;
    if (checkExpiry()) return;
    cover.dismiss();
    if (pendingFile?.outcome) finishFile(pendingFile.id, pendingFile.outcome);
    restartTimer();
    refreshDate();
  },
});
const alertBox = $('#checkinAlert');
const reminders = reminderService((message) => {
  alertBox.innerHTML =
    icon('bell') +
    `<span>${message}</span>` +
    btn('openCheckin', 'Open', 'link') +
    tool('dismiss', 'close', 'Dismiss reminder');
  localize(alertBox);
  alertBox.hidden = false;
});
let filters = { weeks: 8, focus: '', week: null };
let pendingSave, pendingRestore, report, revision;
let snapshot,
  data,
  secret,
  stats,
  toastTimer,
  idle,
  deadline,
  busy = false;
let today = todayKey(),
  selected = today,
  month = today,
  page = 'Today';
const state = () => ({ today, selected, month, page, data, stats, secret, filters,
  revisionAction: revision ? (revision.redo ? 'redo' : 'undo') : null });
const current = () => (page === 'Calendar' && !filters.year ? selected : today);
const go = (d) => {
  selected = d;
  month = d;
};
function forgetRevision() {
  revision = undefined;
  $('.revisionAction')?.remove();
  $('.saveConfirmation')?.remove();
  if ($('#toast [data-do=revision]')) $('#toast').replaceChildren();
}
// The confirmation takes the existing Undo button with it. Dismissing it
// should never discard the change or leave two competing review controls.
function confirmInPage(message) {
  const button = $('.entryActions .revisionAction');
  const heading = $('main .heading');
  if (!button || !heading || (scrollY > 0 && heading.getBoundingClientRect().top < 0)) return false;
  const panel = document.createElement('div');
  panel.className = 'saveConfirmation';
  panel.innerHTML = icon('check') + '<span role="status"></span>' +
    tool('dismissSave','close',t('Dismiss confirmation'));
  panel.querySelector('.tool').before(button);
  heading.after(panel);
  panel.querySelector('[role=status]').textContent = t(message);
  return true;
}
function dismissAfterFocus(event) {
  const toast = event.currentTarget;
  if (toast.contains(event.relatedTarget)) return;
  toast.removeEventListener('focusout', dismissAfterFocus);
  toast.replaceChildren();
}
const notify = (message, offerRevision = false, action = '') => {
  clearTimeout(toastTimer);
  const toast = $('#toast');
  toast.removeEventListener('focusout', dismissAfterFocus);
  // A page scrolled beyond its title still needs immediate feedback at
  // the current reading position. Keep the transient notice in that case.
  if (offerRevision && revision && confirmInPage(message)) {
    toast.replaceChildren();
    return;
  }
  toast.textContent = t(message);
  if (action) toast.insertAdjacentHTML('beforeend', action);
  if (offerRevision && revision)
    toast.insertAdjacentHTML('beforeend', btn('revision', t(revision.redo ? 'Redo' : 'Undo'), 'toastAction','aria-haspopup="dialog"') +
      tool('dismissSave','close',t('Dismiss confirmation')));
  toastTimer = setTimeout(() => {
    if (!toast.contains(document.activeElement)) return toast.replaceChildren();
    // Tabbing between Undo and Dismiss should keep both actions available.
    toast.addEventListener('focusout', dismissAfterFocus);
  }, action ? 10000 : offerRevision ? 5000 : 3200);
};
function storageNotice() {
  const issue = recordsStore.issue;
  const old = $('.storageAttention');
  if (!issue || !data) return old?.remove();
  if (old?.dataset.issue === issue) return;
  old?.remove();
  const message = issue === 'cleanup' && !snapshot
    ? 'The journal was erased, but an older copy may remain on this device. Retry cleanup before sharing it.'
    : issue === 'cleanup'
    ? 'Your journal is saved, but an older copy may remain in app storage. Retry cleanup before sharing this device.'
    : 'Your previous journal is readable, but the storage transfer is incomplete. Make a backup, free up space and retry. Don’t clear app data.';
  $('#root main .heading')?.insertAdjacentHTML('afterend',
    `<section class="storageAttention notice" data-issue="${issue}">
      <p role="alert">${t(message)}</p><div>
      ${snapshot ? btn('backup', t('Create encrypted backup'), 'secondary') : ''}
      ${btn('retryStorage', t('Try again'), 'primary')}</div></section>`);
}
// Only called after a verified edit against the displayed snapshot. The
// full render handles date changes, merges, open calendars and first use.
function refreshToday(previous) {
  if ($('#toast [data-do=revision]')) $('#toast').replaceChildren();
  $('.saveConfirmation')?.remove();
  $('.entryActions .revisionAction')?.remove();
  const actions = $('.entryActions');
  actions.insertAdjacentHTML('afterbegin',revisionButton(state().revisionAction));
  localize(actions);
  refreshAnswers(root,previous,data.days[today] || {},data.todayTopics);
  mountToday(root,()=>homeMonth(state()));
  storageNotice();
  syncUpdate();
}
const render = (reuseStats = false) => {
  if ($('#toast [data-do=revision]')) $('#toast').replaceChildren();
  useDates(data.calendar);
  if (reuseStats !== true) stats = analyze(data, today);
  // Keep the search in memory only for an explicit trip from a result to Calendar.
  if (page !== 'Calendar' || !stats.entries.length || filters.journal?.by?.to > today)
    delete filters.journalOrigin;
  if ((page !== 'Journal' && !filters.journalOrigin) || !stats.entries.length || filters.journal?.by?.to > today)
    delete filters.journal;
  // A Gregorian month has different boundaries from a Solar Hijri month.
  if (filters.journal?.month && firstOfMonth(filters.journal.month)!==filters.journal.month)
    delete filters.journal.month;
  const monthWasOpen=!!$('.homeDates details[open]');
  const quickWasOpen=!!$('.dashboard .quick[open]');
  const recordsOpen=!!$('.cycleRecords[open]');
  let selectedLength=$('.lengthBar[aria-pressed=true]')?.value;
  const emptyCharts=$('.emptyCharts');
  if (page!=='Insights') delete filters.chart;
  root.innerHTML = view(state());
  syncReminderBell();
  const records = $('.cycleRecords');
  if (records) {
    records.ontoggle = () => {
      if (!records.isConnected) return;
      const list = records.querySelector('.recordList');
      if (!records.open) {
        selectedLength=undefined;
        return list.replaceChildren();
      }
      list.innerHTML = periodHistory(state(),selectedLength);
      localize(list);
    };
    records.open = recordsOpen;
  }
  if (emptyCharts && $('.emptyCharts')) $('.emptyCharts').open=emptyCharts.open;
  if (monthWasOpen && page==='Today') $('.homeDates details').open=true;
  if (quickWasOpen && page==='Today') $('.dashboard .quick').open=true;
  if (page==='Today') mountToday(root,()=>homeMonth(state()));
  localize(root);
  storageNotice();
  syncUpdate();
};
function show(title, contents, save = '', id = '', prepare) {
  const editor = $('#entry');
  if (editor) {
    editor.returnTop = editor.querySelector('.body').scrollTop;
    editor.fieldTop = editor.querySelector('.entryContent').scrollTop;
    editor.dateTop = editor.querySelector('.entryWhen').scrollTop;
  }
  if ($('#toast [data-do=revision]')) $('#toast').replaceChildren();
  dialog.innerHTML = `<form id="${id}" autocomplete="off">
    <div class="row modalhead"><h2 id="title">${title}</h2>${tool('close', 'close', 'Close')}</div>
    <div class="body">${contents}<div role="alert" class="error"></div></div>
    ${save ? `<div class="end">${btn('close', 'Cancel', 'secondary')}<button class="primary">${save}</button></div>` : ''}</form>`;
  // Keep write errors in view even when a long entry is scrolled to Notes.
  if (id === 'entry' || id === 'weekCheckin')
    dialog.querySelector('.body').after(dialog.querySelector('.error'));
  localize(dialog);
  // Finish arranging the initial view before showModal measures and
  // focuses the dialog. Only move focus within a visible editor.
  prepare?.(dialog.querySelector('form'));
  if (incoming) showUpdateNotice();
  if (!dialog.open) {
    dialog.showModal();
    window.MahoraNavigation?.dialogOpen(true);
    if (cover.active) cover.raise();
  } else dialog.querySelector('.modalhead button').focus();
  dialog.scrollTop = 0;
  if (id === 'jump') readParts(dialog.querySelector('.dateParts'));
}
const field = (name, label, value) =>
  solar()
    ? `<div class="solarDate"><input type="hidden" name="${name}" value="${value}">
  ${btn('pickDate', `<span>${label}<bdi>${value ? fmt(value, 'day') : t('Choose date')}</bdi></span>${icon('pen')}`, 'dateButton', 'aria-expanded="false"')}
  <div class="picker" hidden><div class="dateParts"></div><div class="row"><small>${value} · ${t('Gregorian')}</small>${btn('applyDate', 'Use date', 'secondary')}</div></div></div>`
    : `<label>${label}<input type="date" name="${name}" required min="1900-01-01" max="${today}" value="${value}"></label>`;
function syncDates() {
  for (const group of dialog.querySelectorAll('.solarDate')) {
    const input = group.querySelector('input');
    group.querySelector('bdi').textContent = input.value ? fmt(input.value, 'day') : t('Choose date');
  }
}
function changeField(value) {
  return `<label>Cycle change<select name="context"><option value="">No change recorded</option>${contexts.map((c) => `<option ${c === value ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
  <small>A change pauses estimates until you log “Restart estimates”. Only period starts on or after that restart count toward a new estimate. You can keep logging throughout.</small>`;
}
function changeDate(d) {
  const current = data.days[d]?.context;
  show(
    'Cycle changes',
    `${field('date', 'Effective date', d)}${changeField(current)}
  <p>One change per day. ${current ? 'Choose “No change recorded” to remove this change and recalculate estimates.' : 'Choose “Other change” to keep the reason private.'} Cycle changes stay out of visit summaries.</p>
  ${!data.estimates ? '<p>Estimates are also switched off in Settings.</p>' : ''}`,
    'Save change',
    'context',
  );
  const date = $('#context').elements.date;
  date.onchange = () => {
    if (date.validity.valid && date.value <= today && date.value !== d) {
      const chosen = $('#context').elements.context.value;
      changeDate(date.value);
      if (!current && !data.days[date.value]?.context) $('#context').elements.context.value = chosen;
    }
  };
}
function passwordField(name, label, creating = false) {
  // Some Android WebViews expose the visible label as separate text but omit
  // the native field's name. A matching localized hint keeps it identifiable.
  const hint = location.hostname === 'appassets.androidplatform.net' ? `placeholder="${label}"` : '';
  return `<label>${label}<input name="${name}" type="password" required ${hint} autocomplete="${creating ? 'new' : 'current'}-password" ${creating && name === 'password' ? 'minlength="12"' : ''}></label>`;
}
const pass = (newPass = false, label = 'Passphrase') =>
  passwordField('password', label, newPass) +
  (newPass
    ? passwordField('repeat', 'Repeat passphrase', true) +
      '<p>Use at least 12 characters. Keep it safe. There is no recovery if you forget it.</p>'
    : '');

function entry(d, focus, step, recovered) {
  if (d > today && !recovered) throw Error('Choose a date through today.');
  const current = state();
  show(data.days[d] ? 'Edit entry' : 'Log entry', entryView(current,d,field,changeField),'Save entry','entry',form => {
    form.entryDate = d;
    form.initialEntry = readEntry(form);
    offerPastAnswers(form, data.days);
    mountEntry(form, current, () => busy || cover.active, step);
  });
  const form = $('#entry');
  form.oninput = updateDraftWarning;
  form.addEventListener('focusin', event => {
    if (event.target.closest('.body') && !event.target.closest('.picker'))
      form.lastInput = event.target;
  });
  if (focus) jumpEntry(form,focus);
  const input = form.elements.date;
  input.onchange = () => {
    if (!input.validity.valid) return;
    const next = input.value;
    if (next === d || !valid(next) || next > today) return;
    input.value = d;
    syncDates();
    if (!reviewDraft(form, next)) entry(next, form.simpleSection, form.guideStep);
  };
  if (recovered) {
    for (const field of ['flow','mood','pain','symptoms','impact','context'])
      setAnswer(form,field,recovered.answers[field]);
    form.elements.note.value = recovered.answers.note || '';
    updateEntry(form);
    if (recovered.step) jumpEntry(form,recovered.step);
    if (d > today) updateEntryDay(form,state());
    updateDayNotice(form,form);
    reviewDraft(form,undefined,true);
  }
}

function reviewDraft(editor, destination, resumed = false) {
  const changes = draftChanges(editor);
  if (!changes.length) return false;
  const plan = destination && !incoming && movePlan(editor.initialEntry,readEntry(editor),data.days[destination]);
  show(resumed ? 'Unfinished entry' : 'Unsaved changes',
    draftView(editor.entryDate, changes, destination, resumed, plan ? plan.conflicts || [] : undefined), '', 'entryReview');
  const review = $('#entryReview');
  review.editor = editor;
  review.destination = destination;
  if (resumed) review.classList.add('resumed');
  else if (secret && !incoming)
    review.querySelector('.danger').insertAdjacentHTML('beforebegin',pauseButton());
  updateDayNotice(review,editor);
  review.querySelector(resumed ? '.primary' : '.secondary').focus({ preventScroll: true });
  return true;
}

function moveDraft(editor, destination, undo = false) {
  if (!valid(destination) || destination > today || editor.entryDate > today) throw Error('Choose a date through today.');
  const plan = movePlan(editor.initialEntry,readEntry(editor),data.days[destination]);
  // Storage events can arrive after a click. Never rely on the eligibility
  // check from when the user first opened the date switcher.
  if (!plan?.answers || incoming || recordsStore.read() !== snapshot ||
      (undo && !canUndoMove(editor)))
    throw Error('This draft can no longer move. Keep editing to review your answers.');
  entry(destination,editor.simpleSection,editor.guideStep);
  const next = $('#entry');
  for (const [field,value] of Object.entries(plan.answers)) {
    if (field === 'note') next.elements.note.value = editor.elements.note.value;
    else setAnswer(next,field,value);
  }
  updateEntry(next);
  if (undo) return next.querySelector('.editingDate').focus({preventScroll:true});
  next.moveOrigin = {date:editor.entryDate, answers:readEntry(next), note:next.elements.note.value};
  next.querySelector('.modalhead').insertAdjacentHTML('afterend',
    `<div class="moveNotice"><span role="status" tabindex="-1">${t('Draft moved from')} <bdi>${fmt(editor.entryDate,'dated')}</bdi></span>
      ${btn('undoMove',icon('undo')+t('Undo'),'link')}</div>`);
  next.querySelector('.moveNotice span').focus({preventScroll:true});
}

function restoreEditor(editor, focus) {
  dialog.replaceChildren(editor);
  if (incoming) showUpdateNotice();
  const body = editor.querySelector('.body');
  body.scrollTop = editor.returnTop || 0;
  editor.querySelector('.entryContent').scrollTop = editor.fieldTop || 0;
  editor.querySelector('.entryWhen').scrollTop = editor.dateTop || 0;
  const previous = focus ? editor.querySelector(focus) : editor.lastInput;
  const target = previous?.getClientRects().length && !previous.disabled ? previous :
    editor.querySelector('.editingDate');
  target.focus({ preventScroll: true });
  if (body.contains(target)) target.scrollIntoView({ block: 'nearest' });
}

function currentEditor() {
  if (!dialog.open) return;
  const active = dialog.querySelector('form');
  const form = active?.recovery?.previous || active;
  const previous = pendingSave?.previous || form?.resolution?.draft.previous || form;
  const editor = previous?.editor || previous;
  return editor?.id === 'entry' ? editor : undefined;
}

function unsavedEntry() {
  const form = dialog.open && dialog.querySelector('form');
  if (form?.recovery) return true;
  const prior = pendingSave?.previous || form?.resolution?.draft.previous || form;
  const periodDraft=prior?.periodDraft?.previous || prior;
  const parent=periodDraft?.previousPeriod || periodDraft;
  if (parent?.id==='period') {
    if (prior?.id==='flowDays' && (prior.amounts.size!==parent.amounts.size ||
      [...prior.amounts].some(([date,amount])=>parent.amounts.get(date)!==amount))) return true;
    return periodChanged(parent);
  }
  if (prior?.id==='weekCheckin') return prior.week.rows.some(row=>Object.keys(row.draft).length);
  const editor = currentEditor();
  return !!editor && draftChanges(editor).length > 0;
}

function warnBeforeUnload(event) {
  if (!unsavedEntry()) return;
  event.preventDefault();
  event.returnValue = true;
}
function updateDraftWarning() {
  if (unsavedEntry()) window.addEventListener('beforeunload', warnBeforeUnload);
  else window.removeEventListener('beforeunload', warnBeforeUnload);
}
function reloadJournal() {
  // A replaced journal or changed protection must end this session immediately.
  window.removeEventListener('beforeunload', warnBeforeUnload);
  location.reload();
}
function cycleLengthField(placeholder) {
  return `<label>Usual cycle length in days (optional)<input name="usual" ${isFa() ? 'type="text" inputmode="numeric"' : 'type="number" min="10" max="120"'} value="${number(data.usual || '')}" placeholder="${placeholder}"></label>`;
}
function readLength(value) {
  const raw = searchKey(value);
  if (!raw) return 0;
  if (!/^\d{2,3}$/.test(raw) || !isUsual(Number(raw)) || Number(raw) === 0)
    throw Error('Enter a cycle length of 10 to 120 days or leave it blank.');
  return Number(raw);
}
function reviewRanges(previous, plan, options = {}) {
  show('Review changes', periodReview(plan), 'Save changes', 'periodReview');
  const form = $('#periodReview');
  form.periodDraft = { previous, plan, ...options };
  form.querySelector('.end .secondary').textContent = t('Edit dates');
}
function period(d) {
  const p = stats.periods.find((p) => p.start <= d && p.end >= d);
  const starting = firstUse(state());
  show(
    p ? 'Edit period' : 'Log period',
    `${periodCalendar()}<div class="periodDetails">
    ${flowShortcut()}
    <details class="manualDates"><summary>Manual dates & cycle length</summary><div>
    ${field('start', 'First day', p?.start || d)}${field('end', 'Last day logged', p?.end || d)}
    ${cycleLengthField('If known, e.g. 29')}
    </div></details>
    ${p ? '<small>Changing these dates edits this period. Use Add past periods to keep it and record other dates.</small>' : ''}
    <div class="periodExtras">${btn('addPeriods', icon('plus') + 'Add past periods', 'link')}
    ${p ? btn('removePeriod', icon('trash') + 'Remove period', 'danger', `value="${p.start}"`) : ''}</div></div>`,
    'Save period',
    'period',
  );
  const form = $('#period');
  if (starting) form.classList.add('firstPeriod');
  const manual = form.querySelector('.manualDates');
  manual.addEventListener('invalid', () => { manual.open = true; }, true);
  manual.ontoggle = () => {
    if (manual.open && manual.isConnected) manual.scrollIntoView({block:'nearest'});
  };
  form.dataset.start = p?.start || '';
  form.initialDates = [form.elements.start.value, form.elements.end.value, form.elements.usual.value];
  form.addEventListener('periodchange',updateDraftWarning);
  form.addEventListener('input',updateDraftWarning);
  mountPeriodCalendar(form, state(), syncDates, () => busy || cover.active);
}
let reminderActive = !!reminders.read();
function syncReminderBell(refresh = false) {
  if (refresh) reminderActive = !!reminders.read();
  const bell = $('header [data-do=reminder]');
  if (!bell) return;
  bell.classList.toggle('scheduled',reminderActive);
  bell.setAttribute('aria-description',t(reminderActive ? 'Reminder enabled' : 'Off'));
}
function configureReminder() {
  const plan = reminders.read();
  show('Check-in reminder', reminderView(reminders,plan,firstWeekday(data)), 'Save reminder', 'reminder');
  mountReminder($('#reminder'),reminders,plan);
}
function settings() {
  const panel = settingsView({data, stats, policy, encrypted:!!secret, version}, cycleLengthField('Leave blank if unknown'));
  show('Settings', panel, 'Save settings', 'settings');
  mountSettings($('#settings'));
  syncUpdate();
}

function confirmSettingsExit(next) {
  const previous = $('#settings');
  show('Discard changes?', '<p>Changes to your cycle and calendar haven’t been saved.</p>'+
    `<div class="end">${btn('close','Keep editing','secondary')}${btn('discardSettings','Discard changes','danger')}</div>`,
    '', 'settingsExit');
  $('#settingsExit').previousSettings = previous;
  $('#settingsExit').nextAction = next;
  $('#settingsExit .secondary').focus();
}

function resumeSettings(panel, selector) {
  const form = panel.previousSettings;
  dialog.replaceChildren(form);
  refreshPrivacy(form,policy);
  refreshSettings(form);
  syncUpdate();
  if (incoming) showUpdateNotice();
  form.querySelector(selector).focus();
}
function openStorage() {
  const previous = $('#settings');
  const dirty = previous && settingsChanged(previous);
  show('App & storage', storageView(snapshot, !!secret), '', 'appStorage');
  const form = $('#appStorage');
  if (previous) form.previousSettings = previous;
  mountStorage(form, !!dirty);
}
const confirmAction = (title, message, action, value = '') =>
  show(
    title,
    `<p>${message}</p><div class="end">${btn('close', 'Cancel', 'secondary')}${btn(action, title, 'primary', `value="${value}"`)}</div>`,
    '',
    action,
  );
function locked() {
  pendingFile = null;
  forgetRevision();
  cover.dismiss();
  deadline = undefined;
  useDates();
  filters = { weeks: 8, focus: '', week: null };
  clearTimeout(idle);
  pendingSave = pendingRestore = report = null;
  $('#toast').textContent = '';
  secret = data = stats = null;
  dialog.close();
  dialog.innerHTML = '';
  page = 'Today';
  go(today);
  root.innerHTML = `<main class="gate card">${brand}<h1>Welcome back</h1><form id="unlock">${pass()}<div class="error" role="alert"></div><button class="primary">Unlock</button></form><div class="stack">${btn('restore', 'Check or restore backup', 'secondary')}${btn('erase', 'Erase local data', 'danger')}${languageButton()}</div></main>`;
  localize(root);
}
function expireSession() {
  clearTimeout(idle);
  deadline = undefined;
  if (secret) {
    if (policy.recover && !paused.pending && !incoming && !$('#resolve')) {
      try {
        const draft = captureEntry(currentEditor());
        if (draft && recordsStore.read() === snapshot) paused.keep(draft,secret.key);
      } catch {
        // A storage or capture failure must never delay the lock.
      }
    }
    return locked();
  }
  if (pendingRestore || $('#restore')) {
    pendingRestore = null;
    dialog.close();
    dialog.innerHTML = '';
    if (!data) cover.dismiss();
  }
}
function requestLock() {
  if (busy) {
    lockPending = true;
    cover.show(!!secret, true);
    return;
  }
  expireSession();
}
// A full origin can still send a content-free lock request to other open tabs.
let lockChannel;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    lockChannel = new BroadcastChannel(lockSignal);
    lockChannel.onmessage = event => {
      if (event.data === 'lock' && (secret || pendingRestore || busy)) requestLock();
    };
  }
} catch { /* Storage events remain available in browsers without channels. */ }
function lockEverywhere() {
  requestLock();
  // A short-lived, content-free signal reaches other windows on this origin.
  try {
    localStorage.setItem(lockSignal, '1');
    localStorage.removeItem(lockSignal);
  } catch {
    lockChannel?.postMessage('lock');
  }
}
function checkExpiry() {
  if (deadline === undefined || Date.now() < deadline) return false;
  requestLock();
  return true;
}
function restartTimer(keepActivity = false) {
  clearTimeout(idle);
  if (!secret && !pendingRestore) {
    deadline = undefined;
    return;
  }
  if (!keepActivity) lastActivity = Date.now();
  deadline = lastActivity + policy.minutes * 60000;
  idle = setTimeout(requestLock, Math.max(0, deadline - Date.now()));
}
let lastActivity = Date.now();
function away() {
  if (checkExpiry() || policy.away === 'off') return;
  if (policy.away === 'lock' && (secret || pendingRestore || busy)) {
    requestLock();
    return;
  }
  if (data || dialog.open || busy) cover.show(!!secret, lockPending, !!$('#unlock'));
  else if ($('#unlock input')) $('#unlock input').value = '';
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) away();
});
window.addEventListener('pagehide', () => {
  forgetRevision();
  if ($('#revision')) dialog.close();
  away();
  paused.clear();
});
window.addEventListener('pageshow', refreshDate);
window.addEventListener('mahora-background', away);
window.addEventListener('mahora-back', () => {
  if (checkExpiry() || busy || cover.active || !dialog.open) return;
  restartTimer();
  closeDialog();
});
window.addEventListener('mahora-window-close', event => {
  if (checkExpiry() && !busy) return;
  if (!unsavedEntry()) return;
  event.preventDefault();
  if (busy) return;
  if (!cover.active && $('#entry')) reviewDraft($('#entry'));
  const host = cover.active ? $('#screenCover .coverCard') : dialog.querySelector('.body');
  if (host && !host.querySelector('.exitHint')) {
    const hint = document.createElement('p');
    hint.className = 'notice exitHint';
    hint.setAttribute('role', 'status');
    hint.textContent = t(cover.active ? 'Return to Mahora before closing the window.'
      : 'Finish or discard this entry, then close the window again.');
    host.prepend(hint);
  }
});
window.chrome?.webview?.addEventListener('message', (e) => {
  if (typeof e.data === 'string' && e.data.startsWith('file:')) fileResult(e.data);
  if (e.data === 'background') away();
  if (e.data === 'clock' || e.data === 'foreground') refreshDate();
});
for (const event of ['pointerdown', 'keydown', 'wheel'])
  document.addEventListener(
    event,
    (e) => {
      if (cover.active && e.key === 'Escape') e.preventDefault();
      if (checkExpiry() || cover.active) return;
      if (e.key==='Escape' && !e.isComposing && e.target.matches?.('#symptoms .searchOpen input')) {
        e.preventDefault();
        if (!busy && !e.repeat) {
          restartTimer();
          const form=e.target.form;
          setSymptomScope(form,'all');
          form.querySelector('.symptomScopes [value=all]').focus();
        }
        return;
      }
      // Repeated native dialog dismissals can send a non-cancelable cancel
      // event. Handle Escape before that default action can drop the draft.
      if (e.key === 'Escape' && dialog.open && !e.isComposing &&
          (document.querySelector('#entry, #entryReview, #checkEntry, #pastAnswers, #topicHistory, #weekCheckin, #confirmedDelete, #period, #periodExit') || unsavedEntry())) {
        e.preventDefault();
        if (!busy && !e.repeat) {
          restartTimer();
          closeDialog();
        }
        return;
      }
      if (e.key === 'Escape' && !e.repeat && !dialog.open && data) {
        e.preventDefault();
        cover.show(!!secret);
        return;
      }
      restartTimer();
    },
    { passive: event !== 'keydown' },
  );

let incoming = false,
  refreshQueued = false;
const editors = new Set([
  'settings',
  'todaySetup',
  'entry',
  'entryReview',
  'checkEntry',
  'pastAnswers',
  'topicHistory',
  'weekCheckin',
  'period',
  'periodExit',
  'flowDays',
  'addPeriods',
  'periodReview',
  'periodDays',
  'context',
  'confirmedDelete',
  'confirmedRemove',
  'privacy',
  'resolve',
]);
function compatible(raw) {
  if (!data || !raw) return false;
  try {
    const record = JSON.parse(raw);
    return secret
      ? record?.format === 'mahora-1' && record.salt === secret.salt
      : record?.storage === 'plain' && !record.format;
  } catch {
    return false;
  }
}
async function readLatest(raw) {
  const record = JSON.parse(raw);
  return secret ? readSession(record, secret) : validate(record);
}
function showUpdateNotice(again = false) {
  const form = dialog.querySelector('form');
  if (form?.recovery) {
    form.querySelector('.end .primary').disabled = true;
    form.querySelector('.error').textContent = t('The journal changed. Go back and try saving your edit again.');
    return;
  }
  form?.querySelector('[data-do=recoverEdit]')?.remove();
  if (!form || !editors.has(form.id)) return;
  form.querySelector('.moveCard')?.classList.add('moveUnavailable');
  form.querySelector('.moveNotice')?.remove();
  delete form.moveOrigin;
  let note = form.querySelector('.updateNotice');
  if (!note) {
    note = document.createElement('p');
    note.className = 'updateNotice';
    note.tabIndex = 0;
    note.setAttribute('role', 'status');
    form.querySelector('.modalhead').after(note);
  }
  note.textContent = t(
    again
      ? 'The saved version changed again. Review the latest choices.'
      : 'Another window saved changes. You can keep editing. Any conflicts will appear before saving.',
  );
}
function refreshFromStorage() {
  if (busy) {
    refreshQueued = true;
    return;
  }
  let raw;
  try {
    raw = recordsStore.read();
    storageNotice();
  } catch {
    return reloadJournal();
  }
  const review = $('#resolve')?.resolution;
  if (raw === (review?.raw ?? snapshot)) return;
  paused.clear();
  forgetRevision();
  if ($('#revision')) {
    dialog.close();
    dialog.replaceChildren();
    notify('The journal changed. This action is no longer available.');
  }
  if (!compatible(raw)) {
    if (secret) locked();
    reloadJournal();
    return;
  }
  if (dialog.open) {
    if (pendingRestore) {
      pendingRestore = null;
      dialog.close();
      dialog.innerHTML = '';
      notify('The journal changed in another window. Check your backup again.');
      return;
    }
    // Read-only panels can pick up the latest snapshot on close. Keep the
    // current filter draft or update status while another window saves.
    if ($('#appStorage') || $('#journalFilters') || $('#monthBrowser') ||
        (!$('#todaySetup') && dialog.querySelector('form')?.previousSettings)) {
      incoming = true;
      return;
    }
    if (!editors.has(dialog.querySelector('form')?.id) && !$('#backup')?.recovery) return reloadJournal();
    if (review) {
      return run(async () => {
        const latest = await readLatest(raw);
        const { draft } = review;
        const result = mergeEdits(data, draft.next, latest, {
          deleteEntry: draft.previous?.id === 'confirmedDelete',
        });
        resolveEdits(result.conflicts, draft, raw, true);
      });
    }
    incoming = true;
    showUpdateNotice();
    return;
  }
  // Keep an unlocked session usable, without extending its inactivity timer.
  run(async () => {
    let latest;
    try {
      latest = await readLatest(raw);
    } catch {
      return reloadJournal();
    }
    snapshot = raw;
    data = latest;
    incoming = false;
    render();
  });
}
function resolveEdits(conflicts, draft, raw, again) {
  incoming = false;
  show(
    'Choose what to keep',
    conflicts.length
      ? conflictView(conflicts)
      : '<p>The edits no longer conflict. Save both sets of changes together?</p>',
    conflicts.length ? 'Save choices' : 'Save changes',
    'resolve',
  );
  const form = $('#resolve');
  form.resolution = { draft, raw, count: conflicts.length };
  if (draft.previous) form.querySelector('.secondary').textContent = t('Back to draft');
  if (again) showUpdateNotice(true);
  form.querySelector('input')?.focus({ preventScroll: true });
}
const saveEdit = (next, message, openDate) => commit(next, message, secret, undefined, 'edit', openDate);

// Associate the attempted journal only with the failed operation and its
// recovery button. Never put answers or file contents in HTML or storage.
const failedEdits = new WeakMap();
const recoverableForms = new Set(['entry','weekCheckin','period','periodReview','periodDays','context','privacy']);
function recoveryAvailable(copy) {
  if (!data || !copy || incoming || recordsStore.read() !== copy.raw) {
    refreshQueued = true;
    throw Error('The journal changed. Go back and try saving your edit again.');
  }
  const now = todayKey();
  if (Object.keys(copy.journal.days).some(date=>date>now))
    throw Error('This date is ahead of your device date. Check the date before saving.');
}

// Keep quick saves quiet. During a slower write the editor is inert, so
// the live announcement must be a sibling of the form inside the dialog.
function savingFeedback(form) {
  if (!form?.inert || !['entry','weekCheckin'].includes(form.id)) return;
  const button = form.querySelector('.end .primary');
  if (!button || button.hidden) return;
  const status = document.createElement('span');
  status.className = 'spoken';
  status.setAttribute('role','status');
  form.after(status);
  form.querySelector('.error').replaceChildren();
  const label = [...button.childNodes];
  const timer = setTimeout(() => {
    if (!form.isConnected || !dialog.open || cover.active) return;
    status.textContent = button.textContent = t('Saving…');
  }, 200);
  return () => {
    clearTimeout(timer);
    if (status.textContent) button.replaceChildren(...label);
    status.remove();
  };
}

async function commit(next, message, nextSecret = secret, resolution, operation, openDate) {
  // Keep the first edit in memory until a storage decision has been made.
  if (next && !nextSecret && next.storage !== 'plain' && (next.usual || Object.keys(next.days).length)) {
    pendingSave = { next, message, operation, openDate, previous: dialog.open ? dialog.querySelector('form') : null };
    show(
      'Protect your records',
      firstSaveView(next, passwordField),
      'Encrypt & save',
      'privacy',
    );
    mountFirstSave($('#privacy'));
    return;
  }
  const previous = dialog.open ? dialog.querySelector('form') : null;
  const draft = resolution?.draft || { next, message, nextSecret, previous, operation, openDate };
  const stale = 'Another window has made changes. Reload before editing.';
  const displayedDay = today;
  let reuseAnalysis = false;
  let offerRevision = false;
  const backgroundEdit = draft.operation === 'edit' && previous?.inert &&
    ['entry','weekCheckin'].includes(previous.id) && next && snapshot &&
    !incoming && !resolution && recordsStore.canWriteEdit();
  const write = async (optimistic = false) => {
    // Native replacement compares the entire expected file under its writer
    // lock. Only fetch the journal again if that comparison detected a race.
    const raw = optimistic ? snapshot : recordsStore.read();
    let source = data;
    // A reversal must apply to the exact snapshot the user reviewed. Never
    // merge an undo into another window's newer journal, even for disjoint days.
    if (draft.operation === 'reverse' && (!revision || raw !== snapshot)) {
      refreshQueued = true;
      throw Error('The journal changed. This action is no longer available.');
    }
    if (raw !== snapshot || resolution) {
      if (!next || !compatible(raw) || (previous && !editors.has(previous.id))) {
        refreshQueued = true;
        throw Error(stale);
      }
      const latest = await readLatest(raw);
      source = latest;
      const sameReview = resolution?.raw === raw;
      const result = mergeEdits(data, next, latest, {
        deleteEntry: draft.previous?.id === 'confirmedDelete',
        choices: sameReview ? resolution.choices : [],
      });
      if (!result.resolved || (resolution && !sameReview)) {
        resolveEdits(result.conflicts, draft, raw, !!resolution);
        return false;
      }
      next = result.merged;
      message = 'Changes saved together';
    }
    if (nextSecret) delete next.storage;
    const value = next
      ? JSON.stringify(nextSecret ? await seal(validate(next), nextSecret) : validate(next))
      : null;
    const change = draft.operation === 'edit' ? journalChange(source, next) : undefined;
    // The local date can move backwards during a storage prompt or an
    // asynchronous save. Existing later records must remain untouched.
    const localDay = todayKey();
    if (change?.changes.some(item=>item.date > localDay && item.after !== undefined))
      throw Error('This date is ahead of your device date. Check the date before saving.');
    // Another tab can lock this journal while a restore is waiting for the
    // writer or encrypting. Check again immediately before the only write.
    if (['applyImport','applyRestore','disable','change'].includes(previous?.id) &&
        (lockPending || checkExpiry())) return false;
    try {
      if (backgroundEdit) {
        if (!await recordsStore.writeEdit(raw,value)) {
          if (optimistic && !lockPending && !checkExpiry()) return write(false);
          throw Error(stale);
        }
      } else recordsStore.write(raw,value);
    } catch (error) {
      if (error.message === stale) refreshQueued = true;
      else if (error instanceof DOMException && next && draft.operation === 'edit' &&
          raw === snapshot && !incoming && recoverableForms.has(previous?.id)) {
        failedEdits.set(error,{raw,journal:next});
      }
      throw error;
    }
    // Saving an unchanged form should not lose a real, recoverable edit.
    if (draft.operation === 'reverse' && revision) revision = {...revision, redo:!revision.redo};
    else if (change || draft.operation !== 'edit' || raw !== snapshot) revision = change;
    offerRevision = !!change || draft.operation === 'reverse';
    reuseAnalysis = source === data && raw === snapshot && !resolution && !incoming &&
      preservesAnalysis(source,next,change);
    snapshot = value;
    incoming = false;
    return true;
  };
  const finishFeedback = savingFeedback(previous);
  let saved;
  try {
    const save = () => write(!!backgroundEdit);
    // Android's background writer compares the exact snapshot and replaces
    // it under one native lock, including on a merge retry. A second lock in
    // the WebView can stall the first edit. Keep coordinating browser stores,
    // migration, and other operations through the original Web Lock.
    saved = !backgroundEdit && navigator.locks ? await navigator.locks.request(key, save) : await save();
  } finally {
    finishFeedback?.();
  }
  if (!saved) return;
  if (previous?.id === 'applyRestore' || !next) {
    filters = { weeks: 8, focus: '', week: null };
    page = 'Today';
    go(today);
  }
  paused.clear();
  let incompleteErase = false;
  if (!next) {
    // A failed journal deletion must leave a working reminder and the
    // user's settings alone. After deletion, never leave old entries visible
    // just because a separate preference store refused a write.
    for (const pref of [screenKey,languageKey,entryViewKey]) {
      try { localStorage.removeItem(pref); } catch { incompleteErase = true; }
    }
    policy = readPolicy();
    alertBox.hidden = true;
    setLocale('en');
  }
  if (!nextSecret && next && (policy.away === 'lock' || policy.recover)) {
    policy = { away:policy.away === 'lock' ? 'cover' : policy.away, minutes:policy.minutes };
    try {
      localStorage.setItem(screenKey, JSON.stringify(policy));
    } catch {
      // The journal write has already succeeded. Do not leave an unlocked
      // journal displaying its old protection state if preferences fail.
      policy = screenPolicy(null);
      try { localStorage.removeItem(screenKey); } catch { /* Apply safe defaults in memory. */ }
    }
  }
  const priorAnswers = reuseAnalysis && today === displayedDay && page === 'Today' &&
    nextSecret === secret && next.todayTopics === data.todayTopics &&
    !cover.active && !lockPending && $('.dashboard.returning') &&
    !$('.homeDates details[open]') && (data.days[today] || {});
  data = next || blank();
  const savedEditor = draft.previous?.entryDate ? draft.previous : pendingSave?.previous;
  const savedDate = savedEditor?.entryDate;
  const savedRange = draft.previous?.periodDraft?.calendarRange || pendingSave?.previous?.periodDraft?.calendarRange;
  if (savedRange) delete filters.marking;
  const savedDays = draft.previous?.id === 'periodDays' || pendingSave?.previous?.id === 'periodDays';
  pendingSave = pendingRestore = report = null;
  secret = nextSecret;
  clearTimeout(idle);
  restartTimer();
  dialog.close();
  const previousRow = document.activeElement?.closest('.journal .entryrow');
  const dayControl = document.activeElement?.closest('.dayPanel button');
  const opener = document.activeElement?.closest('header button, .entryActions button, .checkin button, .quick button');
  const rowIndex = previousRow ? [...document.querySelectorAll('.entryrow')].indexOf(previousRow) : -1;
  dialog.innerHTML = '';
  const updatedHome = draft.previous?.id==='todaySetup' && page==='Today';
  if (updatedHome && $('details.quick')) $('details.quick').open=false;
  if (priorAnswers) refreshToday(priorAnswers);
  else render(reuseAnalysis && today === displayedDay);
  if (!next) {
    try { await reminders.save('',false); } catch { incompleteErase = true; }
    syncReminderBell(true);
    if (incompleteErase) {
      message = 'Journal erased. Check device settings.';
      $('main .heading')?.insertAdjacentHTML('afterend',
        `<p class="notice eraseWarning" role="alert">${t('Some device settings or reminders could not be cleared. Check them before sharing this device.')}</p>`);
    }
  }
  if (updatedHome) {
    window.scrollTo(0,0);
    $('main h1')?.focus({preventScroll:true});
  }
  if (rowIndex >= 0 && page === 'Journal') {
    const rows = document.querySelectorAll('.entryrow');
    const target = $(`.entryrow[value="${previousRow.value}"]`) ||
      rows[Math.min(rowIndex, rows.length - 1)] || $('#search') || $('.journal [data-do=log]');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({block:'nearest'});
  }
  if (savedRange) $('.monthGrid .selected')?.focus({ preventScroll: true });
  if (page==='Calendar' && dayControl && !draft.openDate && !savedRange && !savedDays) {
    const field = dayControl.dataset.do==='dayField' ? dayControl.value : null;
    const target = (field && $(`.dayPanel [data-do=dayField][value="${field}"]`)) ||
      $('.dayActions [data-do=entry]') || $('.monthGrid .selected');
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'nearest'});
  }
  if (savedDays) $('.batchOpen')?.focus({ preventScroll: true });
  if (cover.active && !lockPending) cover.show(!!secret);
  // Rendering replaces the control that dialog.close() returned focus to.
  // Use only an action and a fixed option value, never text or a note.
  if (!cover.active && !lockPending && !draft.openDate && document.activeElement === document.body) {
    const target = opener && [...root.querySelectorAll('header button, .entryActions button, .checkin button, .quick button')]
      .find(el=>el.dataset.do === opener.dataset.do && el.value === opener.value && !el.disabled && el.getClientRects().length);
    const focus = target || $('main h1');
    focus?.focus({preventScroll:true});
    if (focus?.matches(':focus-visible')) focus.scrollIntoView({block:'nearest'});
  }
  const savedLabel = savedDate && savedDate !== todayKey() && !draft.openDate
    ? t(message) + ' · ' + fmt(savedDate,'dated') : message;
  // Don't offer a previous undo for a no-op or a shortcut change.
  if (!draft.openDate) notify(savedLabel, offerRevision && draft.previous?.id!=='todaySetup');
  if (draft.operation === 'reverse') $('.revisionAction')?.focus({preventScroll:true});
  if (draft.openDate && draft.openDate <= todayKey() && !lockPending) {
    entry(draft.openDate, savedEditor?.simpleSection, savedEditor?.guideStep);
    if (savedDate) $('#entry .modalhead').insertAdjacentHTML('afterend',
      `<div class="priorEntrySaved" role="status">${icon('check')}${t(message)} · ${fmt(savedDate,'dated')}</div>`);
  }
}

function returnFromWeek(editor) {
  restoreEditor(editor,'.weekOpen');
  syncLocalDay();
}

function closeDialog(explicit=false) {
  const picker = dialog.querySelector('.picker:not([hidden])');
  if (picker && !explicit) {
    closeDatePickers(dialog);
    picker.previousElementSibling.focus();
    return;
  }
  const recovery = $('#backup')?.recovery;
  if (recovery) {
    const form = recovery.previous;
    if (pendingFile?.recovery) pendingFile = null;
    if (form.id === 'entry') restoreEditor(form,'[data-do=recoverEdit]');
    else {
      dialog.replaceChildren(form);
      if (incoming) showUpdateNotice();
      (form.querySelector('[data-do=recoverEdit]') || form.querySelector('.end .primary'))?.focus();
    }
    syncLocalDay();
    return;
  }
  const periodExit=$('#periodExit');
  if (periodExit) {
    const form=periodExit.previousPeriod;
    dialog.replaceChildren(form);
    if (incoming) showUpdateNotice();
    syncLocalDay();
    form.querySelector('.body').scrollTop=form.exitTop;
    form.querySelector('.end .secondary').focus({preventScroll:true});
    return;
  }
  const range=$('#period');
  if (!explicit && range && !range.querySelector('#periodLengths').hidden) {
    range.querySelector('.periodCount').click();
    range.querySelector('.periodCount').focus({preventScroll:true});
    return;
  }
  if (range && periodChanged(range)) {
    range.exitTop=range.querySelector('.body').scrollTop;
    show('Discard changes?', '<p>Your period changes haven’t been saved.</p>'+
      `<div class="end">${btn('close','Keep editing','secondary')}${btn('discardPeriod','Discard changes','danger')}</div>`,
      '', 'periodExit');
    $('#periodExit').previousPeriod=range;
    $('#periodExit .secondary').focus();
    return;
  }
  const prefs=$('#settings');
  if (prefs && settingsChanged(prefs)) return confirmSettingsExit();
  if ($('#settingsExit')) return resumeSettings($('#settingsExit'),'.cyclePrefs summary');
  if ($('#screen')?.previousSettings) return resumeSettings($('#screen'),'.screenRow');
  if ($('#todaySetup')?.previousSettings) return resumeSettings($('#todaySetup'),'.shortcutRow');
  const week = $('#weekCheckin');
  if (week) {
    const editor = weekBack(week);
    if (editor) returnFromWeek(editor);
    return;
  }
  const past = $('#pastAnswers');
  if (past) return restoreEditor(past.editor,'[data-do=pastAnswers]');
  const history = $('#topicHistory');
  if (history) return restoreEditor(history.editor,'.topicHistory');
  const check = $('#checkEntry');
  if (check) return restoreEditor(check.editor,'[data-do=checkEntry]');
  const step = $('#entryReview, #confirmedDelete');
  if (step?.editor) {
    if (step.id === 'confirmedDelete') return restoreEditor(step.editor,'[data-do=delete]');
    if (!step.destination) return restoreEditor(step.editor);
    const week = !step.editor.classList.contains('monthOpen') && matchMedia('(max-width:780px)').matches;
    return restoreEditor(step.editor,week ? '.entryStrip [tabindex="0"]' : '[name=date]:not([type=hidden]),.dateButton');
  }
  if ($('#entry') && reviewDraft($('#entry'))) return;
  const amounts = $('#flowDays');
  const returnTo = amounts?.previousPeriod || $('#periodReview')?.periodDraft.previous || $('#addPeriods')?.previousPeriod || $('#confirmedRemove')?.previousPeriod;
  if (returnTo) {
    dialog.replaceChildren(returnTo);
    if (incoming) showUpdateNotice();
    syncLocalDay();
    if (amounts) {
      returnTo.querySelector('.body').scrollTop = returnTo.amountScroll;
      const open = returnTo.querySelector('.flowDaysOpen');
      (open.disabled ? returnTo.querySelector('.bounds [aria-pressed=true]') : open).focus({preventScroll:true});
      return;
    }
    returnTo.querySelector(returnTo.id === 'period' ? '.bounds [aria-pressed=true]' : '.end .primary').focus();
    return;
  }
  if ($('#appStorage')?.previousSettings) {
    unmountStorage();
    return resumeSettings($('#appStorage'),'.storageRow');
  }
  const resolution = $('#resolve')?.resolution;
  if (resolution) {
    const form = resolution.draft.previous;
    if (!form) return dialog.close();
    incoming = true;
    if (form.id === 'entry') return restoreEditor(form);
    dialog.replaceChildren(form);
    showUpdateNotice();
    form.querySelector('button').focus();
    return;
  }
  if (pendingSave?.previous) {
    const form = pendingSave.previous;
    pendingSave = null;
    if (form.id === 'entry') return restoreEditor(form);
    dialog.replaceChildren(form);
    if (incoming) showUpdateNotice();
    form.querySelector('button').focus();
  } else dialog.close();
}

// Only the request ID and file type survive a trip to a native file picker.
let pendingFile;
function finishFile(id, outcome) {
  if (!pendingFile || pendingFile.id !== id || !data) return;
  if (cover.active) {
    pendingFile.outcome = outcome;
    return;
  }
  const { isReport, recovery } = pendingFile;
  pendingFile = null;
  const message = {
    saved: isReport ? 'Visit summary saved.' : 'Encrypted backup saved.',
      verified: isReport ? 'Visit summary saved and checked.' : 'Encrypted backup saved and checked.',
      unchecked: isReport ? 'Couldn’t check the saved summary. Open it before sharing.' : 'Couldn’t check the saved file. Open the backup to confirm.',
      mismatch: 'The file didn’t match. Save a new copy in another folder.',
    cancelled: 'Save cancelled.',
    failed: 'Couldn’t save. Check the location and free space.',
    browser: 'Download requested. Check your downloads.',
  }[outcome];
  if (recovery) {
    const status = $('#recoveryStatus');
    if (status?.dataset.request === id) {
      status.textContent = t(message);
      status.scrollIntoView({block:'center'});
    }
  } else if (isReport) {
    const status = $('#fileStatus');
    if (status?.dataset.request === id) status.textContent = t(message);
  } else if (!dialog.open) {
      const verify = ['saved','verified','unchecked','browser'].includes(outcome);
    notify(message, false, verify ? btn('restore', t('Check backup'), 'toastAction')
      : btn('backup', t('Try again'), 'toastAction'));
  }
}
function fileResult(value) {
    const match = /^file:([a-f0-9]{32}):(saved|verified|unchecked|mismatch|cancelled|failed)$/.exec(value);
  if (match) finishFile(match[1], match[2]);
}
window.addEventListener('mahora-file', e => fileResult(e.detail));
function download(text, isReport = false, recovery = false) {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
  pendingFile = { id, isReport, recovery };
  if (recovery) {
    const status = $('#recoveryStatus');
    status.dataset.request = id;
    status.textContent = t('Choose a private location and a new filename.');
  } else if (isReport) {
    $('#fileStatus').dataset.request = id;
    $('#fileStatus').textContent = '';
  } else dialog.close();
  try {
    if (location.hostname === 'mahora.local' && window.chrome?.webview)
      return window.chrome.webview.postMessage(id + (recovery ? '\nrecovery\n' : '\n') + text);
    if (window.MahoraFiles)
      return window.MahoraFiles[isReport ? 'saveReport' : recovery ? 'saveRecovery' : 'save'](id, text);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([text], { type: isReport ? 'text/plain;charset=utf-8' : 'application/json' }),
    );
      a.download = isReport ? 'Visit-summary-' + today + '.txt' : (recovery ? 'Mahora-recovery-' : 'Mahora-') + today + '.json';
    try { a.click(); }
    finally { setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
    finishFile(id, 'browser');
  } catch {
    finishFile(id, 'failed');
  }
}

function reviewBackup(result, returning = false) {
  pendingRestore = result;
  const canUnlock = !data && !!$('#unlock');
  if (!returning) {
    result.info = describeBackup(result.data, data);
    const plan = data && result.info.total ? importPlan(data, result.data) : [];
    result.draft = { plan, selected:new Set(), kind:'all', index:0 };
  }
  restartTimer();
  show('Review backup',verifiedView(result.info,canUnlock,result.draft.plan.length,!!snapshot),'','backupReview');
}

function confirmRestore() {
  const { info } = pendingRestore;
  show('Full restore',restoreView(info,!!snapshot),'Restore backup','applyRestore');
  const form = $('#applyRestore');
  const back = form.querySelector('.end .secondary');
  back.dataset.do = 'backToBackup';
  back.textContent = t('Back');
  mountRestore(form,info.changes);
}

function showImport(review = false) {
  const draft = pendingRestore.draft;
  const selection = review ? selectedChanges(draft.plan, draft.selected) : null;
  const protection = secret
    ? '<p>Your current app passphrase stays the same.</p>'
    : '<p>Set a passphrase to encrypt the combined journal on this device.</p>' + pass(true, 'New passphrase');
  show(
    review ? 'Review import' : 'Choose details',
    (review ? reviewIntro(selection) : selectionIntro()) +
      '<div class="importList"></div>' +
      (review
        ? protection + (selection.replace
          ? '<label class="option"><input type="checkbox" required name="replace">Replace the selected local values with the backup values.</label>'
          : '')
        : ''),
    review ? 'Import details' : 'Review changes',
    review ? 'applyImport' : 'selectImport',
  );
  const form = dialog.querySelector('form');
  const back = form.querySelector('.end .secondary');
  back.dataset.do = review ? 'editImport' : 'backToBackup';
  back.textContent = t(review ? 'Edit selection' : 'Back');
  if (!review) {
    const status = document.createElement('small');
    status.className = 'importStatus';
    status.setAttribute('role', 'status');
    form.querySelector('.end').prepend(status);
  }
  mountTransfer(form, draft, review, () => busy || cover.active);
}

function configureReport(previous) {
  report = null;
  show('Visit summary',visitView(previous,today,field),'Preview summary','summary');
  mountVisit($('#summary'),data,today,previous);
}

function previewReport(form,fields) {
  report = prepareVisit(form,fields,data,today);
  show('Review summary',visitPreview(report),'','preview');
  mountPreview($('#preview'),report.text);
}

const currentPass = passwordField('current', 'Current passphrase');
function toggle(button) {
  const on = button.getAttribute('aria-pressed') === 'true';
  if (['symptoms', 'impact'].includes(button.name)) {
    button.closest('section').querySelector('[data-do=none],[data-do=unaffected]').setAttribute('aria-pressed', 'false');
  } else {
    const group = button.closest('.chips,.moods');
    group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  }
  button.setAttribute('aria-pressed', String(!on));
  if (button.form?.id === 'entry') updateEntry(button.form);
}

function revealJournalStart() {
  const list = $('.journal');
  if (list.getBoundingClientRect().top < 0) list.scrollIntoView({block:'start'});
}
function changeJournal(patch, focus) {
  filters.journal = { ...filters.journal, limit: 30, ...patch };
  if (focus) {
    $('.journal').outerHTML = journal(state());
    localize($('.journal'));
    $(focus)?.focus({ preventScroll: true });
    revealJournalStart();
    return;
  }
  const result = journalResults(state());
  $('#journalCount').textContent = result.count;
  $('.journalNav').innerHTML = result.navigation;
  localize($('.journalNav'));
  $('[data-do=clearJournal]').hidden = !result.reset;
  $('#results').innerHTML = result.html;
  localize($('#results'));
}
function browseJournal(year,focus) {
  const form = $('#monthBrowser');
  const months = form?.months || journalMonths(state());
  const html = monthBrowser(state(),months,year);
  if (!form) {
    show('Jump to month',`<div class="monthBrowserBody">${html}</div>`,'','monthBrowser');
    $('#monthBrowser').months = months;
    const tile = $('.journalTile[aria-pressed=true]:enabled') || $('#journalYear') || $('.allMonths');
    tile?.focus();
    return;
  }
  const panel = form.querySelector('.monthBrowserBody');
  panel.innerHTML = html;
  localize(panel);
  const target = panel.querySelector(focus);
  (target?.disabled ? $('#journalYear') : target)?.focus({preventScroll:true});
}
function configureJournal() {
  show('Filter journal', journalOptions(state(), field), 'Apply filters', 'journalFilters');
  const form = $('#journalFilters');
  const range = form.querySelector('.dateRange');
  const update = () => {
    const custom = form.elements.period.value === 'custom';
    range.hidden = range.disabled = !custom;
    if (!custom) closeDatePickers(range);
    form.querySelector('.error').textContent = '';
    const apply = form.querySelector('.primary');
    try {
      const by = readJournalOptions(form, today);
      const month = form.elements.keepMonth?.checked ? filters.journal.month : undefined;
      const n = matchingDates(state(), { ...filters.journal, by, month }).length;
      apply.textContent = t('Show results') + ' · ' + resultCount(n);
    } catch {
      apply.textContent = t('Apply filters');
    }
  };
  form.onchange = update;
  form.querySelector('[data-do=resetFilters]').onclick = (e) => {
    e.stopPropagation();
    for (const select of form.querySelectorAll('select[name]')) select.value = '';
    form.elements.notes.checked = false;
    if (form.elements.keepMonth) form.elements.keepMonth.checked=false;
    update();
  };
  update();
}
function updateImpact(patch, focus) {
  Object.assign(filters,patch);
  const card = $('#dailyImpact');
  card.innerHTML = impactView(state());
  localize(card);
  const target = card.querySelector(focus) || card.querySelector('.dateMove:enabled') || $('#impactDays');
  target.focus({preventScroll:true});
  target.scrollIntoView({block:target.matches('[aria-expanded=true]') ? 'center' : 'nearest'});
}
function updatePatterns(patch, focus) {
  Object.assign(filters,patch);
  const card = $('#patterns');
  card.innerHTML = patternView(state());
  localize(card);
  const target = card.querySelector(focus);
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:target.matches('.weekBar[aria-expanded=true]') ? 'center' : 'nearest'});
}
function updateComparison(patch, focus) {
  filters.comparison = { ...filters.comparison, ...patch };
  const card = $('#comparison');
  card.innerHTML = comparisonView(state());
  localize(card);
  const target = card.querySelector(focus);
  target?.focus({preventScroll:true});
  if (target?.matches('.compareTab[aria-expanded=true]')) target.scrollIntoView({block:'center'});
}
function drawYear(anchor, focus) {
  filters.year = { anchor, metric: filters.yearMetric };
  render();
  $(focus)?.focus({ preventScroll: true });
}
function chooseYear(year, focus) {
  const start = monthStart(year, 1);
  drawYear(start < '1900-01-01' ? '1900-01-01' : start, focus);
  if (document.activeElement === document.body) $('#calendarYear').focus({ preventScroll: true });
}
function drawHomeMonth(target) {
  const panel = $('.homeDates details[open] .calendar');
  if (!panel) return;
  panel.innerHTML = homeMonth(state());
  localize(panel);
  const control = target && panel.querySelector(target);
  (control && !control.disabled ? control : panel.querySelector('.date[tabindex="0"]'))?.focus({preventScroll:true});
}

function drawCalendar(target = '.monthGrid .selected') {
  render(true);
  const control = $(target);
  (control && !control.disabled ? control : $('.monthGrid .selected'))?.focus({ preventScroll: true });
}

function openJournalResults() {
  const {options,target} = journalDestination(state());
  filters.journal = options;
  delete filters.weekView;
  delete filters.year;
  delete filters.marking;
  page = 'Journal';
  go(today);
  render(true);
  const row = target && $(`.openCalendar[value="${target}"]`);
  const control = row || $('#search') || $('.journal [data-do=log]');
  control?.focus({preventScroll:true});
  if (row) row.closest('.journalLine').scrollIntoView({block:'center'});
  else window.scrollTo(0,0);
}

function showRecordedDay(date, dir) {
  go(date);
  render(true);
  const step = dir && $(`.recordStep[data-dir="${dir}"]:enabled`);
  const control = step || $('.recordListLink') || $('.monthGrid .selected');
  control?.focus({preventScroll:true});
  // Keep the date, navigation and edit controls together on a short screen.
  const panel = $('.dayPanel');
  if (panel) {
    const top = panel.getBoundingClientRect().top;
    const bottom = Math.max(...[...panel.querySelectorAll('.dayHead,.dayActions,.recordNav')]
      .map(el=>el.getBoundingClientRect().bottom));
    if (!dir || top < 0 || bottom > innerHeight - 80)
      window.scrollTo(0,Math.max(0,window.scrollY + bottom - innerHeight + 112));
  }
}

function navigateTo(destination) {
  if (destination==='Journal' && filters.journalOrigin) return openJournalResults();
  // Reselecting a page is a shortcut to its top. Keep its controls and draft intact.
  if (page !== destination) {
    delete filters.chart;
    delete filters.marking;
    delete filters.weekView;
    delete filters.year;
    page = destination;
    go(today);
    // Navigation changes neither the journal nor the local day. Changes
    // to either have their own render that refreshes the analysis.
    render(true);
  }
  window.scrollTo(0,0);
  $('main h1')?.focus({preventScroll:true});
}

async function act(button, keyboard = false) {
  const action = button.dataset.do,
    value = button.value;
  const changedDay = syncLocalDay();
  if (changedDay && action === 'mood' && !dialog.open) {
    ($('.savedMood summary') || $('.checkin .mood[value="'+value+'"]'))?.focus({preventScroll:true});
    return notify('The date changed. Check today’s mood and tap again to save.');
  }
  // Date controls may have been replaced while resuming a suspended window.
  if (changedDay && dialog.open && !button.isConnected) return;
  if (incoming && $('#settings') && !['close', 'language', 'storage','resetSettings'].includes(action))
    throw Error('Save or close Settings to load the latest journal first.');
  if (button.form?.id==='settings' && ['backup','restore','erase','enable','change','disable','todaySetup'].includes(action) &&
      settingsChanged(button.form)) return confirmSettingsExit(button);
  switch (action) {
    case 'skipMain':
      window.scrollTo(0,0);
      return $('main h1')?.focus({preventScroll:true});
    case 'backToDates': {
      const cell = $('.monthGrid .selected');
      cell?.focus({preventScroll:true});
      // Some engines return a promise while scrolling. Let the next key
      // activate its target immediately instead of blocking the action loop.
      cell?.scrollIntoView({block:'center'});
      return;
    }
    case 'retryStorage': {
      if (!data || !recordsStore.issue) return;
      if (recordsStore.read() !== snapshot) return refreshFromStorage();
      storageNotice();
      if (recordsStore.issue) return notify('Storage still needs attention. Keep your backup.');
      $('main h1')?.focus({preventScroll:true});
      return notify('Storage check complete.');
    }
    case 'resetSettings':
      button.form.reset();
      refreshSettings(button.form);
      button.form.querySelector('.cyclePrefs summary').focus();
      return;
    case 'discardSettings': {
      const {nextAction,previousSettings}=$('#settingsExit');
      if (!nextAction || incoming) return dialog.close();
      previousSettings.reset();
      dialog.replaceChildren(previousSettings);
      return act(nextAction);
    }
    case 'dismissSave': {
      if (button.closest('#toast')) {
        const restoreFocus = keyboard && $('#toast').contains(document.activeElement);
        $('#toast').replaceChildren();
        if (restoreFocus) $('.revisionAction')?.focus();
        return;
      }
      const panel = button.closest('.saveConfirmation');
      const review = panel?.querySelector('.revisionAction');
      if (!review) return;
      $('.entryActions').prepend(review);
      panel.remove();
      review.focus({preventScroll:true});
      return;
    }
    case 'revision': {
      if (!revision || dialog.open) return;
      return show(revision.redo ? 'Redo last change' : 'Undo last change',
        revisionView(revision), revision.redo ? 'Redo' : 'Undo', 'revision');
    }
    case 'forgetRevision':
      forgetRevision();
      dialog.close();
      $('[data-do=log]')?.focus({preventScroll:true});
      return notify('Recovery cleared. Saved records are unchanged.');
    case 'language': {
      const draft = $('#settings') ? new FormData($('#settings')) : null;
      const opened = [...document.querySelectorAll('#settings details[open]')].map(el=>el.classList[0]);
      changeLanguage();
      alertBox.hidden = true;
      $('#toast').textContent = '';
      if (!data) return init();
      render();
      if (draft) {
        settings();
        const inputs = $('#settings').elements;
        for (const key of ['calendar', 'weekStart']) inputs[key].value = draft.get(key);
        inputs.usual.value = number(searchKey(draft.get('usual')));
        inputs.estimates.checked = draft.has('estimates');
        for (const name of opened) $('#settings .'+name).open = true;
        refreshSettings($('#settings'));
        $('#settings .language').focus();
      }
      return;
    }
    case 'chart': {
      const previous = filters.chart;
      filters.week = null;
      delete filters.impactFilter;
      delete filters.impactOffset;
      delete filters.allActivities;
      if (filters.comparison) delete filters.comparison.side;
      if (value==='comparison' && stats.currentCycles.length && filters.comparison?.metric==null) {
        filters.comparison = {...filters.comparison,metric:initialMetric(data,stats,filters.comparison?.limit)};
      }
      filters.chart = value;
      const panel = $('.chartPanel');
      panel.innerHTML = chartPanel(state());
      localize(panel);
      const target = value ? panel.querySelector('.chartBack') : panel.querySelector(`[value="${previous}"]`);
      target?.focus({preventScroll:true});
      panel.scrollIntoView({block:'start'});
      if (!value) target?.scrollIntoView({block:'nearest'});
      return;
    }
    case 'context':
      return changeDate(today);
    case 'reviewChanges':
      page = 'Insights';
      render();
      $('.context').scrollIntoView({ block: 'center' });
      $('.context [data-do=context]').focus({ preventScroll: true });
      return;
    case 'changeDate':
      return changeDate(value);
    case 'jump':
      return show('Jump to date', dateOptions(selected, filters.marking ? today : add(today, 366)), 'Go to date', 'jump');
    case 'pickDate': {
      const panel = button.nextElementSibling;
      const open = panel.hidden;
      closeDatePickers(dialog);
      if (open) {
        // Keep the open picker visible if a wide editor rotates to a phone layout.
        if (button.form.id === 'entry' && !button.form.classList.contains('monthOpen'))
          entryAction(button.form.querySelector('.expandDates'),state());
        const d = button.previousElementSibling.value ||
          button.closest('.historyRange')?.querySelector('.rangeStart input').value || today;
        panel.querySelector('.dateParts').outerHTML = dateOptions(d, today);
        readParts(panel);
        localize(panel);
        panel.querySelector('small').textContent = d + ' · ' + t('Gregorian');
        panel.hidden = false;
        button.setAttribute('aria-expanded','true');
        panel.querySelector('select').focus();
      }
      return;
    }
    case 'applyDate': {
      const group = button.closest('.solarDate'),
        input = group.querySelector('input');
      const d = readParts(group);
      if (!valid(d) || d > today) throw Error('Choose a date through today.');
      if (input.name === 'end' && d < input.form.elements.start.value)
        throw Error('Choose a last day on or after the first day.');
      input.value = d;
      closeDatePickers(group);
      group.querySelector('.dateButton').focus({preventScroll:true});
      dialog.querySelector('.error').textContent = '';
      input.dispatchEvent(new Event('change', { bubbles: true }));
      syncDates();
      return;
    }
    case 'reminder':
      return configureReminder();
    case 'dismiss':
      alertBox.hidden = true;
      return;
    case 'openCheckin':
      alertBox.hidden = true;
      if (data) return entry(todayKey());
      $('#unlock input')?.focus();
      return;
    case 'openToday': {
      const editor = button.form;
      if (!reviewDraft(editor,today)) entry(today,editor.simpleSection,editor.guideStep);
      return;
    }
    case 'advanceDay': {
      const editor = button.form;
      const next = advanceDate(editor.guideStep || editor.simpleSection,editor.entryDate,today,editor.initialEntry,readEntry(editor));
      if (!next || next !== value || !editor.reportValidity()) return;
      return submit(editor,next);
    }
    case 'weekSection':
    case 'weekMark':
    case 'weekSelect':
    case 'weekStep':
    case 'weekAnswer':
      return weekAction(button);
    case 'useTopicAnswer': {
      const editor=button.form.editor;
      if (useTopicAnswer(editor,value)) {
        restoreEditor(editor,'.topicUndo');
        updateDraftWarning();
      }
      return;
    }
    case 'topicHistory':
    case 'openWeek':
    case 'pastAnswers':
    case 'checkEntry': {
      const editor = button.form;
      if (editor.querySelector('.picker:not([hidden])')) throw Error('Choose “Use date” or close the date picker first.');
      if (!editor.reportValidity()) return;
      if (editor.elements.date.value !== editor.entryDate) throw Error('Check the entry date.');
      if (action === 'checkEntry') return reviewEntry(editor,editor.classList.contains('simpleEntry'));
      if (action === 'topicHistory') {
        const content=topicHistoryView(editor);
        if (!content || editor.entryDate>today) return;
        show('Past answers',content,'','topicHistory');
        const panel=$('#topicHistory');
        panel.editor=editor;
        updateDayNotice(panel,editor);
        return;
      }
      if (action === 'openWeek') {
        if (draftChanges(editor).length) {
          editor.querySelector('.weekBlocked').hidden=false;
          return;
        }
        show('Log several days','<div class="weekPanel"></div>','Review','weekCheckin');
        return mountWeek($('#weekCheckin'),editor,data.days,today);
      }
      show('Use past answers',pastView(editor.entryDate),'Review draft','pastAnswers');
      mountPastAnswers($('#pastAnswers'),editor,data.days,() => busy || cover.active);
      return updateDayNotice($('#pastAnswers'),editor);
    }
    case 'editAnswer': {
      const editor = button.form.editor;
      restoreEditor(editor,'[data-do=checkEntry]');
      if (value === 'symptoms') setSymptomScope(editor,'all');
      return jumpEntry(editor,value);
    }
    case 'reviewScope':
      return switchReview(button);
    case 'restoreAnswer':
      return restoreAnswer(button.form,value);
    case 'reverseChoice':
    case 'entryMode':
    case 'guideMove':
    case 'entryDate':
    case 'entryReturn':
    case 'entryWeek':
    case 'weekReturn':
    case 'entryStep':
    case 'expandDates':
    case 'entryJump':
    case 'restoreSymptoms':
    case 'removeSymptom':
    case 'symptomBatch':
    case 'symptomScope':
    case 'clearSymptomSearch':
      return entryAction(button,state());
    case 'unaffected':
    case 'none': {
      const on = button.getAttribute('aria-pressed') === 'true';
      if (action === 'none') {
        const selected = readEntry(button.form).symptoms;
        if (selected?.length) button.form.replacedSymptoms = selected;
      }
      for (const b of button.closest('section').querySelectorAll('[data-do=choose]'))
        b.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', String(!on));
      return updateEntry(button.form);
    }
    case 'compareDay': {
      const metric = filters.comparison?.metric;
      entry(value, ['pain', 'impact'].includes(metric) ? metric : 'symptoms');
      const stamp = document.createElement('small');
      stamp.className = 'comparisonDate';
      stamp.textContent =
        fmt(value, 'day') + ' · ' + t('Cycle day') + ' ' + number(button.dataset.cycleDay);
      $('#title').append(stamp);
      return;
    }
    case 'compareSide':
      return updateComparison({side: filters.comparison?.side===value ? null : value}, `.compareTab[value="${value}"]`);
    case 'week':
      return updatePatterns({week:filters.week===Number(value)?null:Number(value)}, `.weekBar[value="${value}"]`);
    case 'patternSymptom':
      updatePatterns({focus:value,week:null},'#patternFocus');
      $('#patterns').scrollIntoView({block:'start'});
      return;
    case 'patternDay':
      entry(value,'symptoms');
      $('#entry').dataset.patternDay=value;
      return;
    case 'yearView':
      if (filters.year) return;
      return drawYear(selected > today ? today : selected, '[data-do=yearView]');
    case 'yearStep':
      return chooseYear(Number($('#calendarYear').value) + Number(value), `[data-do=yearStep][value="${value}"]`);
    case 'weekView':
    case 'monthView':
      if (filters.year) go(filters.year.anchor);
      delete filters.year;
      filters.weekView = action === 'weekView';
      return drawCalendar(`[data-do=${action}]`);
    case 'resetMark':
    case 'markPeriod':
      if (selected > today) go(today);
      filters.marking = {};
      return drawCalendar();
    case 'cancelMark':
      delete filters.marking;
      return drawCalendar('[data-do=markPeriod]');
    case 'markEdge': {
      const range = filters.marking;
      range.edge = range.edge === value ? undefined : value;
      const target = range[value] || range.start;
      go(target > today ? today : target);
      drawCalendar();
      $('.monthGrid .selected')?.scrollIntoView({block:'nearest'});
      return;
    }
    case 'markThrough':
      filters.marking = chooseRange({...filters.marking,edge:'end'},today,today);
      go(today);
      drawCalendar('.rangeBar [data-do=markEdge][value=end]');
      $('.rangeBar')?.scrollIntoView({block:'nearest'});
      return;
    case 'reviewMark': {
      const plan = planPeriods(data, [filters.marking], today, undefined, filters.marking.amounts);
      if (!plan.changes.length) throw Error('All of these dates already have period flow.');
      return reviewRanges(null, plan, { date: filters.marking.start, calendarRange: true });
    }
    case 'dayField':
      return entry(current(), value);
    case 'yearDay':
      delete filters.weekView;
      delete filters.year;
      go(value);
      render();
      window.scrollTo(0, 0);
      $('.date.selected').focus({ preventScroll: true });
      return;
    case 'page':
      if (page==='Calendar' && value!==page && filters.marking?.start) {
        show('Leave Calendar?', `<p>Your selected period dates and flow amounts haven’t been saved.</p>
          <div class="end">${btn('close','Keep marking','secondary')}
          ${btn('discardMark','Discard and leave','danger',`value="${value}"`)}</div>`,'','leaveMark');
        return $('#leaveMark .secondary').focus();
      }
      return navigateTo(value);
    case 'discardMark':
      dialog.close();
      return navigateTo(value);
    case 'date':
      if (filters.marking) filters.marking = chooseRange(filters.marking, value, today);
      if (page === 'Calendar') {
        go(value);
        drawCalendar();
        if (keyboard && !filters.marking) {
          const heading = $('#recordDate');
          heading.focus({preventScroll:true});
          heading.scrollIntoView({block:'start'});
          return;
        }
        if (filters.marking) {
          // Leave the grid in reach for the second tap. A keyboard user
          // must also be able to see the cell that keeps focus.
          const cell = $('.monthGrid .selected');
          if (!filters.marking.end || cell.matches(':focus-visible')) {
            if (matchMedia('(max-height:740px)').matches)
              $('.monthTools').scrollIntoView({block:'start'});
            cell.scrollIntoView({block:'nearest'});
            return;
          }
        }
        const target = filters.marking ? '.rangeBar' : value <= today ? '.dayActions' : '.dayHead';
        if (matchMedia('(max-width: 940px)').matches || !button.closest('.monthGrid'))
          $(target)?.scrollIntoView({ block: 'nearest' });
        return;
      }
      // Keep the destination in sight when the larger grid replaces Today.
      if (button.closest('.homeGrid')) {
        page = 'Calendar';
        go(value);
        drawCalendar();
        $('.monthGrid .selected').scrollIntoView({block:'nearest'});
        return;
      }
      // Other links open the full calendar.
    case 'pastPeriod':
      delete filters.year;
      page = 'Calendar';
      go(value);
      break;
    case 'prev':
    case 'next': {
      if (page === 'Calendar' && filters.weekView) {
        const next = add(selected, action === 'prev' ? -7 : 7);
        const max = filters.marking ? today : '9998-12-31';
        go(next < '1900-01-01' ? '1900-01-01' : next > max ? max : next);
        return drawCalendar(`.monthCard [data-do=${action}]`);
      }
      const d = firstOfMonth(month);
      if (action === 'prev' && d > '1900-01-01') {
        const prev = firstOfMonth(add(d, -1));
        go(prev < '1900-01-01' ? '1900-01-01' : prev);
      }
      if (action === 'next' && d < '9998-12-01') go(nextMonth(d));
      if (page === 'Calendar') return drawCalendar(`.monthCard [data-do=${action}]`);
      break;
    }
    case 'now':
      go(today);
      if (page === 'Calendar') return drawCalendar();
      break;
    case 'history':
      return entry(value);
    case 'journalDate':
      filters.journalOrigin = value;
      page = 'Calendar';
      return showRecordedDay(value);
    case 'stepEntry':
      return showRecordedDay(value,button.dataset.dir);
    case 'returnJournal':
      return openJournalResults();
    case 'allActivities': {
      const allActivities = button.getAttribute('aria-expanded')!=='true';
      return updateImpact({allActivities,impactFilter:'',impactOffset:0},'.allActivities');
    }
    case 'impactFilter':
      return updateImpact({impactFilter:filters.impactFilter===value ? '' : value,impactOffset:0},
        `[data-do=impactFilter][value="${value}"]`);
    case 'impactPage': {
      const offset = Number(button.dataset.offset);
      const direction = button === $('.dateMove:last-child') ? 'last' : 'first';
      return updateImpact({impactOffset:offset},`.dateMove:${direction}-child:enabled`);
    }
    case 'impactDay':
      entry(value,'impact');
      $('#entry').dataset.impactDay=value;
      return;
    case 'impactJournal':
      filters.journal = { by: { impact: value, period: String(filters.impactDays || 90) } };
      page = 'Journal';
      go(today);
      render();
      window.scrollTo(0, 0);
      $('[data-do=filterJournal]')?.focus({ preventScroll: true });
      return;
    case 'browseJournal':
      return browseJournal();
    case 'journalYear':
      return browseJournal(Number(value),`[data-step="${button.dataset.step}"]`);
    case 'journalMonth': {
      if (dialog.open) dialog.close();
      const step = button.dataset.step;
      changeJournal({month:value || undefined},'.monthJump');
      const target = step && $(`.jumpStep[data-step="${step}"]:enabled`);
      if (target) target.focus({preventScroll:true});
      return;
    }
    case 'filterJournal':
      return configureJournal();
    case 'clearJournal':
      return changeJournal({ q: '', by: {} }, '#search');
    case 'unfilter': {
      const by = { ...filters.journal.by };
      delete by[value];
      if (value === 'period') {
        delete by.from;
        delete by.to;
      }
      return changeJournal({ by }, '[data-do=filterJournal]');
    }
    case 'log':
      return entry(current() > today ? today : current());
    case 'entry':
      return entry(current());
    case 'openMood':
      return entry(today,'mood');
    case 'symptoms':
    case 'impact':
    case 'pain':
    case 'notes':
    case 'flow':
      return entry(today, action);
    case 'startPeriod': {
      // Re-rendered shortcuts from a previous local day must never log the wrong date.
      if (!button.isConnected || changedDay || !firstUse(state()) ||
          ![today,add(today,-1)].includes(value)) return notify('The date changed. Choose a start date again.');
      const next = editJournal(data);
      const plan = planPeriods(data, [{start:value,end:value}], today);
      applyChanges(next, plan.changes);
      return saveEdit(next, 'Period saved');
    }
    case 'period':
      return period(current());
    case 'flowDays': {
      const previous = button.form;
      const range = previous ? null : filters.marking;
      if (previous?.querySelector('.picker:not([hidden])')) throw Error('Choose “Use date” or close the date picker first.');
      const dates = previous ? previous.amountDates : flowDates(range.start,range.end || range.start,today);
      if (!dates.length) throw Error('Choose up to 366 days, ending today or earlier.');
      if (previous) previous.amountScroll = previous.querySelector('.body').scrollTop;
      show('Flow by day',flowDaysView(dates,!!range),'Apply amounts','flowDays');
      $('#flowDays').addEventListener('click',()=>queueMicrotask(updateDraftWarning));
      return mountFlowDays($('#flowDays'),previous,data.days,dates,()=>busy || cover.active,range);
    }
    case 'addPeriods': {
      const previous = $('#period');
      const dirty = previous && periodChanged(previous);
      const notice = dirty ? '<small class="notice">Only the dates entered here will be saved. Cancel to return to your earlier draft.</small>' : '';
      show('Add past periods', notice + historyEditor(), 'Review changes', 'addPeriods');
      const form = $('#addPeriods');
      form.previousPeriod = previous;
      return addRange(form, field);
    }
    case 'morePeriods':
      return addRange(button.form, field);
    case 'rangeEnd':
      return toggleLastDay(button, field);
    case 'removeRange': {
      const row = button.closest('fieldset');
      const list = row.parentElement;
      const target = row.nextElementSibling || row.previousElementSibling;
      if (!target) return;
      row.remove();
      renumberRanges(list);
      target.querySelector('.rangeStart :is(input:not([type=hidden]),button)').focus();
      return;
    }
    case 'periodDays':
      show('Edit period days', '', 'Review changes', 'periodDays');
      return mountDays($('#periodDays'), state(), () => busy || cover.active);
    case 'length':
      return selectLength(button,stats);
    case 'cycleView':
      show('Cycle details', '<div class="cyclePanel"></div>', '', 'cycleView');
      return mountCycle($('#cycleView'), state(), value, () => busy || cover.active);
    case 'estimateReview':
      show('Estimate review', estimateView(state()), '', 'estimateReview');
      return mountEstimates($('#estimateReview'),state());
    case 'estimateSettings':
      settings();
      $('#settings .cyclePrefs').open = true;
      $('#settings [name=usual]').focus();
      return;
    case 'reviewDate':
      dialog.close();
      delete filters.year;
      page = 'Calendar';
      go(value);
      render();
      $('.date.selected')?.focus();
      return;
    case 'method':
      return show('Tracking guide', `<div class="prose">${method}
        ${data.estimates && !stats.paused && stats.last ? btn('estimateReview', icon('Insights') + 'Review estimates' + icon('right'), 'link reviewLink') : ''}
        ${care}</div>`);
    case 'settings':
      return settings();
    case 'todaySetup': {
      const parent=$('#settings');
      show('Today shortcuts',shortcutsView(data),'Save shortcuts','todaySetup');
      const form=$('#todaySetup');
      if (parent) form.previousSettings=parent;
      mountShortcuts(form,data);
      return;
    }
    case 'topicPreset':
      return button.form.usePreset(value);
    case 'storage':
      return openStorage();
    case 'more': {
      const limit = filters.journal?.limit || 30;
      changeJournal({ limit: limit + 30 });
      document.querySelectorAll('.entryrow')[limit]?.focus({ preventScroll: true });
      return;
    }
    case 'close':
      return closeDialog(true);
    case 'discardPeriod':
      if (button.form.id==='periodExit') dialog.close();
      return;
    case 'pauseEntry': {
      const draft = captureEntry(currentEditor());
      if (!draft || !secret) return;
      if (incoming || recordsStore.read() !== snapshot)
        throw Error('Finish reviewing the other window’s changes before pausing.');
      if (!await paused.keep(draft,secret.key)) {
        paused.clear();
        throw Error('Could not pause this entry. Your draft is still open.');
      }
      if (refreshQueued) {
        paused.clear();
        throw Error('Finish reviewing the other window’s changes before pausing.');
      }
      return requestLock();
    }
    case 'moveDraft':
      return moveDraft(button.form.editor,button.form.destination);
    case 'undoMove':
      return moveDraft(button.form,button.form.moveOrigin.date,true);
    case 'saveDraft': {
      const { editor, destination } = $('#entryReview');
      if (destination > today) throw Error('Choose a date through today.');
      restoreEditor(editor, '.end .primary');
      editor.elements.date.value = editor.entryDate;
      syncDates();
      return submit(editor, destination);
    }
    case 'discardDraft': {
      const { destination, editor } = $('#entryReview');
      if (destination) return entry(destination, editor.simpleSection, editor.guideStep);
      return dialog.close();
    }
    case 'plain':
      return commit({ ...pendingSave.next, storage: 'plain' }, pendingSave.message, null, undefined, pendingSave.operation, pendingSave.openDate);
    case 'report':
      return configureReport();
    case 'revise':
      return configureReport(report);
    case 'preset': {
      const { from, to } = $('#summary').elements;
      from.value = add(today, 1 - Number(value));
      to.value = today;
      closeDatePickers(button.form);
      syncDates();
      return button.form.refreshVisit();
    }
    case 'saveReport':
      return download(report.text, true);
    case 'choose':
      return toggle(button);
    case 'mood': {
      if (dialog.open) return toggle(button);
      const next = editJournal(data),
        day = next.days[today] || {};
      setDay(next, today, { ...day, mood: day.mood === value ? null : value });
      await saveEdit(next, day.mood === value ? 'Mood cleared' : 'Mood saved');
      if (!dialog.open && !cover.active)
        ($('.savedMood summary') || $('.checkin .mood[value="'+value+'"]'))?.focus({preventScroll:true});
      return;
    }
    case 'delete': {
      const editor = $('#entry');
      confirmAction(
        'Delete entry',
        isFa()
          ? `همه اطلاعات ${fmt(value, 'day')} حذف شود؟ ممکن است یک قاعدگی به دو بخش تقسیم شود.${data.days[value]?.context ? ' حذف این تغییر چرخه باعث محاسبه دوباره تخمین‌ها می‌شود.' : ''}`
          : 'Remove all data for ' +
              fmt(value, 'day') +
              '? This can split a period.' +
              (data.days[value]?.context
                ? ' Removing this cycle change will recalculate estimates.'
                : ''),
        'confirmedDelete',
        value,
      );
      $('#confirmedDelete').editor = editor;
      if (draftChanges(editor).length) {
        const warning = document.createElement('p');
        warning.className = 'notice';
        warning.textContent = t('Deleting this entry also discards your unsaved changes.');
        $('#confirmedDelete .body .end').before(warning);
      }
      $('#confirmedDelete .secondary').focus({ preventScroll: true });
      return;
    }
    case 'confirmedDelete': {
      const next = editJournal(data);
      delete next.days[value];
      return saveEdit(next, 'Entry deleted');
    }
    case 'removePeriod': {
      const previousPeriod=button.form;
      confirmAction(
        'Remove period',
        'Remove flow from this period? Other daily details will stay.',
        'confirmedRemove',
        value,
      );
      $('#confirmedRemove').previousPeriod=previousPeriod;
      return;
    }
    case 'confirmedRemove': {
      const next = editJournal(data);
      const end = stats.periods.find((p) => p.start === value).end;
      for (let d = value; d <= end; d = add(d, 1)) setDay(next, d, { ...next.days[d], flow: null });
      return saveEdit(next, 'Period removed');
    }
    case 'hide':
      return cover.show(!!secret);
    case 'screen': {
      const parent=$('#settings');
      show('Screen privacy', screenForm(policy, !!secret), 'Save privacy settings', 'screen');
      if (parent && settingsChanged(parent)) $('#screen').previousSettings=parent;
      return;
    }
    case 'lock':
      return lockEverywhere();
    case 'enable':
      return show('Protect your records', pass(true), 'Enable protection', 'enable');
    case 'change':
      return show(
        'Change passphrase',
        currentPass +
          '<p>Existing backups will keep their original passphrases.</p>' +
          pass(true, 'New passphrase'),
        'Change passphrase',
        'change',
      );
    case 'disable':
      return show(
        'Turn off protection',
        '<p>Anyone with access to this profile could read your records. Enter your current passphrase to confirm.</p>' +
          currentPass,
        'Turn off protection',
        'disable',
      );
    case 'erase': {
      show(
        'Erase all data',
        `<p>This permanently removes all records and settings in this profile. Separate backups will remain. Type ERASE to continue.</p>
        ${snapshot ? `<div class="eraseOptions">
          ${data ? btn('backupCurrent','Create encrypted backup','secondary') : ''}
          ${btn('checkBeforeErase','Check backup','secondary')}</div>` : ''}
        <label>Confirmation<input required name="confirm" pattern="ERASE" dir="ltr" spellcheck="false" autocapitalize="characters"></label>`,
        'Erase everything',
        'erase',
      );
      const form = $('#erase');
      form.oninput = () => { form.querySelector('.primary').disabled = form.elements.confirm.value !== 'ERASE'; };
      return form.oninput();
    }
    case 'recoverEdit': {
      const copy = failedEdits.get(button);
      recoveryAvailable(copy);
      const previous = button.form;
      if (previous.id === 'privacy')
        for (const input of previous.querySelectorAll('input[type=password]')) input.value = '';
      show('Save a recovery copy',exportView(describeBackup(copy.journal),passwordField,
        {lock:!!secret && policy.away==='lock'}),'Save copy','backup');
      const form = $('#backup');
      form.recovery = {...copy,previous};
      form.querySelector('.body').after(form.querySelector('#recoveryStatus'));
      form.querySelector('.end .secondary').textContent = t('Back to draft');
      form.elements.password.setAttribute('aria-describedby','backupHint');
      return;
    }
    case 'backupCurrent':
      if (!data || recordsStore.read() !== snapshot) return refreshFromStorage();
      pendingRestore = null;
      // Leaving comparison discards its draft. Only the local journal is exported.
    case 'backup':
      $('#toast').replaceChildren();
      show('Encrypted backup',exportView(describeBackup(data),passwordField),'Save backup','backup');
      $('#backup [name=password]').setAttribute('aria-describedby','backupHint');
      return;
    case 'checkBeforeErase':
    case 'restore':
      $('#toast').replaceChildren();
      // Start locked when opening a native file picker would lock this session.
      if (secret && policy.away === 'lock') locked();
      show('Check or restore backup',openFileView(pass),'Check backup','restore');
      return mountFilePicker($('#restore'));
    case 'reviewRestore':
      return confirmRestore();
    case 'compareLocked':
      return show('Unlock to compare',
        '<p>Enter the app passphrase for this device to unlock your journal.</p>' +
        pass(false, 'Current passphrase'), 'Unlock', 'compareLocked');
    case 'selectImport':
    case 'editImport':
      return showImport();
    case 'backToBackup':
      return reviewBackup(pendingRestore,true);
  }
  if (page === 'Today' && ['prev','next','now'].includes(action)) {
    return drawHomeMonth(action === 'now' ? '.monthTitle' : `[data-do=${action}]`);
  }
  render();
}

function reviewEntry(editor,focusChanges=false) {
  show('Review entry',checkinView(editor.entryDate,today,data),'Save entry','checkEntry');
  if (secret && !incoming) $('#checkEntry .checkinStatus').insertAdjacentHTML('afterend',pauseButton());
  mountCheckin($('#checkEntry'),editor,focusChanges);
  updateDayNotice($('#checkEntry'),editor);
}

async function submit(form, openDate) {
  syncLocalDay();
  if (form.querySelector('.picker:not([hidden])'))
    throw Error('Choose “Use date” or close the date picker first.');
  const f = new FormData(form);
  if (form.id === 'weekCheckin') {
    const result = reviewWeek(form,todayKey());
    if (result !== true) return result && returnFromWeek(result);
    const next = editJournal(data);
    applyWeek(next,form.week.rows,todayKey());
    form.inert = true;
    try { return await saveEdit(next,'Weekly entries saved'); }
    finally { form.inert = false; }
  }
  if (form.id === 'pastAnswers') {
    const { editor } = form;
    if (editor.entryDate > today) throw Error('Choose a date through today.');
    if (!applyPastAnswers(form, data.days)) return;
    return reviewEntry(editor);
  }
  if (form.id === 'checkEntry') {
    const { editor } = form;
    const date = editor.entryDate;
    const destination = f.has('continueEntry') && date < today ? add(date,1) : undefined;
    restoreEditor(editor,'.end .primary');
    return submit(editor,destination);
  }
  if (form.id === 'summary') return previewReport(form,f);
  if (form.id === 'revision') {
    if (!revision) throw Error('The journal changed. This action is no longer available.');
    return commit(applyRevision(data, revision), revision.redo ? 'Change redone' : 'Change undone',
      secret, undefined, 'reverse');
  }
  if (form.id === 'addPeriods') {
    const plan = planPeriods(data, readRanges(form), today);
    if (!plan.changes.length) throw Error('All of these dates already have period flow.');
    return reviewRanges(form, plan);
  }
  if (form.id === 'flowDays') {
    if (form.calendarRange) {
      if (filters.marking !== form.calendarRange) return dialog.close();
      filters.marking.amounts = form.amounts;
      dialog.close();
      drawCalendar('.rangeBar .flowDaysOpen');
      $('.rangeBar .flowDaysOpen')?.scrollIntoView({block:'nearest'});
      return;
    }
    const previous = form.previousPeriod;
    previous.amounts = form.amounts;
    previous.refreshAmounts();
    previous.redrawPeriod();
    return closeDialog();
  }
  if (form.id === 'periodReview') {
    const {plan, usual, date} = form.periodDraft;
    const localDay = todayKey();
    if (plan.changes.some(change => change.after && change.date > localDay))
      throw Error('This date is ahead of your device date. Check the date before saving.');
    if (plan.replacing && !f.has('confirmFlow')) throw Error('Confirm the flow changes before saving.');
    const next = editJournal(data);
    applyChanges(next, plan.changes);
    if (usual !== undefined) next.usual = usual;
    if (date && page === 'Calendar') go(date);
    return saveEdit(next, 'Period days saved');
  }
  if (form.id === 'journalFilters') {
    const by = readJournalOptions(form, today);
    const month = form.elements.keepMonth?.checked ? filters.journal.month : undefined;
    dialog.close();
    return changeJournal({ by, month }, '[data-do=filterJournal]');
  }
  if (form.id === 'resolve') {
    const { draft, raw, count } = form.resolution;
    const choices = Array.from({ length: count }, (_, i) => f.get('pick' + i));
    return commit(draft.next, draft.message, draft.nextSecret, { draft, raw, choices });
  }
  if (form.id === 'screen') {
    const next = screenPolicy(
        JSON.stringify({ away: f.get('away'), minutes: Number(f.get('minutes') || policy.minutes),
          recover:!!secret && f.has('recover') }),
    );
    localStorage.setItem(screenKey, JSON.stringify(next));
    policy = next;
    restartTimer();
    if (form.previousSettings) resumeSettings(form,'.screenRow');
    else dialog.close();
    notify('Screen privacy saved');
    return;
  }
  if (form.id === 'jump') {
    const d = readParts(form);
    if (!valid(d)) throw Error('Choose a date from January 1900 onward.');
    if (filters.marking && d > today) throw Error('Choose up to 366 days, ending today or earlier.');
    go(d);
    page = 'Calendar';
    dialog.close();
    drawCalendar();
    return;
  }
  if (form.id === 'reminder') {
    const plan = form.readReminder();
    if (sameReminder(form.originalReminder,plan)) return dialog.close();
    if (plan && !plan.time) throw Error('Choose a valid local time.');
    form.inert = true;
    try {
      await reminders.save(plan?.time || '', !!plan?.system, plan?.days, form.originalReminder);
    } finally {
      form.inert = false;
    }
    syncReminderBell(true);
    alertBox.hidden = true;
    dialog.close();
    notify(plan ? 'Reminder saved' : 'Reminder off');
    return;
  }
  const password = f.get('password');
  if (f.has('repeat') && password !== f.get('repeat')) throw Error('The passphrases do not match.');
  if (form.id === 'compareLocked') {
    let result;
    try {
      result = await openVault(JSON.parse(snapshot), password);
    } catch {
      throw Error('The current passphrase is incorrect.');
    }
    if (lockPending || !pendingRestore) return;
    paused.clear();
    data = result.data;
    secret = result.secret;
    render();
    if (cover.active) cover.show(true);
    return reviewBackup(pendingRestore);
  }
  if (form.id === 'selectImport') return showImport(true);
  if (form.id === 'applyImport') {
    const { plan, selected } = pendingRestore.draft;
    const { items, replace } = selectedChanges(plan, selected);
    if (replace && !f.has('replace')) throw Error('Confirm the replacements first.');
    const appKey = secret || await makeKey(password);
    if (lockPending) return;
    return commit(importDetails(data, items), 'Selected details imported', appKey);
  }
  if (f.has('current')) {
    try {
      await openVault(JSON.parse(snapshot), f.get('current'));
    } catch {
      throw Error('The current passphrase is incorrect.');
    }
  }
  const next = data && editJournal(data);
  switch (form.id) {
    case 'periodDays': {
      const changes = form.reviewedDays();
      if (!changes) return;
      applyChanges(next, changes);
      return saveEdit(next, 'Period days saved');
    }
    case 'context': {
      const d = f.get('date'),
        context = f.get('context');
      if (!valid(d) || d > today) throw Error('Check the change date.');
      if (!context && !next.days[d]?.context) throw Error('Choose a change to record.');
      setDay(next, d, { ...next.days[d], context });
      return saveEdit(next, context ? 'Cycle change saved' : 'Cycle change removed');
    }
    case 'privacy':
      return commit(pendingSave.next, pendingSave.message, await makeKey(password), undefined, pendingSave.operation, pendingSave.openDate);
    case 'change':
      return commit(next, 'Passphrase changed', await makeKey(password));
    case 'disable':
      return commit({ ...next, storage: 'plain' }, 'Protection disabled', null);
    case 'entry': {
      const d = f.get('date');
      if (!valid(d) || d > today || d !== form.entryDate) throw Error('Check the entry date.');
      setDay(next, d, readEntry(form));
      if (!next.days[d] && !data.days[d]?.context)
        throw Error('Add a detail to save, or delete an existing entry.');
      if (page === 'Calendar') go(d);
      const fromComparison = !!form.querySelector('.comparisonDate');
      const fromPattern = form.dataset.patternDay;
      const fromImpact = form.dataset.impactDay;
      // The write may wait for another tab. Don't accept edits that would
      // disappear when the already captured snapshot finishes saving.
      form.inert = true;
      try {
        await saveEdit(next, 'Entry saved', openDate);
      } finally {
        form.inert = false;
      }
      if (fromComparison && !dialog.open) {
        const cell = $(`#comparison .compareDay[value="${d}"]`);
        (cell || $('#cycleMetric'))?.focus({ preventScroll: true });
      } else if (fromPattern && !dialog.open) {
        ($(`#patterns .dayLink[value="${fromPattern}"]`) || $('#patternWeeks'))?.focus({preventScroll:true});
      } else if (fromImpact && !dialog.open) {
        const active = $('#dailyImpact [aria-expanded=true]');
        if (!active) delete filters.impactFilter;
        ($(`#dailyImpact .impactDate[value="${fromImpact}"]`) || active || $('#impactDays'))?.focus();
      }
      return;
    }
    case 'period': {
      const a = f.get('start'),
        b = f.get('end');
      const original = stats.periods.find((p) => p.start === form.dataset.start);
      const usual = readLength(f.get('usual'));
      const plan = planPeriods(data, [{start:a, end:b}], today, original, form.amounts);
      if (plan.changes.length && (original || plan.replacing || plan.joined || plan.kept))
        return reviewRanges(form, plan, { usual, date:a });
      applyChanges(next, plan.changes);
      next.usual = usual;
      if (page === 'Calendar') go(a);
      return saveEdit(next, 'Period saved');
    }
    case 'todaySetup':
      if (!form.applyTo(next)) return;
      return saveEdit(next,'Shortcuts saved');
    case 'settings':
      if (!settingsChanged(form)) return dialog.close();
      next.estimates = f.has('estimates');
      next.monday = f.get('weekStart') === 'Monday';
      if (f.get('weekStart') === 'Saturday') next.saturday = true;
      else delete next.saturday;
      if (f.get('calendar') === 'us') delete next.calendar;
      else next.calendar = f.get('calendar');
      next.usual = readLength(f.get('usual'));
      return commit(next, 'Settings saved');
    case 'erase':
      if (f.get('confirm') !== 'ERASE') return;
      return commit(null, 'Local data erased', null);
    case 'enable':
      return commit(next, 'Protection enabled', await makeKey(password));
    case 'unlock': {
      let result;
      try {
        result = await openVault(JSON.parse(snapshot), password);
      } catch {
        throw Error('Cannot unlock. Check the passphrase or backup.');
      }
      if (lockPending) return;
      let recovered, recoveryFailed = false;
      if (paused.pending) {
        try {
          if (recordsStore.read() === snapshot) recovered = await paused.take(result.secret.key);
          else paused.clear();
        } catch {
          paused.clear();
          recoveryFailed = true;
        }
      }
      data = result.data;
      secret = result.secret;
      restartTimer();
      render();
      if (recovered) entry(recovered.date,undefined,recovered.step,recovered);
      else if (!cover.active) $('main h1')?.focus();
      if (recoveryFailed) notify('The draft could not be recovered. Saved records are unchanged.');
      if (cover.active && !lockPending) cover.show(true);
      return;
    }
    case 'backup': {
      const copy = form.recovery;
      if (copy) recoveryAvailable(copy);
      const text = JSON.stringify(await seal(copy?.journal || data, await makeKey(password)));
      if (lockPending || checkExpiry() || !form.isConnected) return;
      if (text.length > 10000000) throw Error('This backup exceeds the 10 MB limit. Your journal is unchanged.');
      if (copy) {
        recoveryAvailable(copy);
        form.elements.password.value = form.elements.repeat.value = '';
        form.querySelector('.error').replaceChildren();
      }
      download(text,false,!!copy);
      return;
    }
    case 'restore': {
      form.inert = true;
      try {
        const result = await readBackup(f.get('file'), password, today);
        // A restored journal starts a new session even if this same file was restored before.
        result.secret = await makeKey(password);
        if (!lockPending) reviewBackup(result);
      } finally {
        form.inert = false;
      }
      return;
    }
    case 'applyRestore': {
      if (!pendingRestore || !confirmed(form)) return;
      return commit(pendingRestore.data, 'Restored with the backup passphrase', pendingRestore.secret);
    }
  }
}
async function run(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (e) {
    const full = e instanceof DOMException && e.name === 'QuotaExceededError';
    const importing = full && !!$('#applyRestore, #applyImport');
    const message = importing ? 'There isn’t enough room to import these records. Your journal is unchanged. Keep your backup and don’t clear app data.'
      : full ? 'Unable to save. Local storage is full. Don’t clear app data. Keep a backup before removing records.'
      : e instanceof DOMException ? 'Unable to save. Check storage space and permissions.' : e.message;
    const alert = dialog.open ? $('dialog .error') : $('#root .error');
    if (alert) {
      alert.textContent = t(message);
      const copy = failedEdits.get(e);
      if (copy && !lockPending && dialog.open) {
        if (full) alert.textContent = t('Storage full. Your edit wasn’t saved. Don’t clear app data.');
        alert.insertAdjacentHTML('beforeend',btn('recoverEdit',t('Save a recovery copy'),'recoveryAction'));
        failedEdits.set(alert.lastElementChild,copy);
      }
      if (importing && pendingRestore?.draft.plan.length) {
        const label = $('#applyRestore') ? 'Choose details to import' : 'Choose fewer details';
        alert.insertAdjacentHTML('beforeend', btn('editImport', t(label), 'secondary smallerImport'));
      }
      alert.scrollIntoView({ block: 'center' });
    } else notify(message);
  } finally {
    busy = false;
    if (lockPending) {
      lockPending = false;
      expireSession();
      if (cover.active) {
        if (data || dialog.open) cover.show(!!secret);
        else cover.dismiss();
      }
    }
    if (refreshQueued) {
      refreshQueued = false;
      refreshFromStorage();
    }
    if (!cover.active) syncLocalDay();
    updateDraftWarning();
  }
}
listenDateSwipes(root,'.monthGrid,.homeGrid',()=>cover.active || busy || dialog.open,(grid,direction)=>{
  const panel = grid.closest('.monthCard,.homeDates');
  panel.querySelector(direction > 0 ? '[data-do=next]' : '[data-do=prev]').click();
});
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-do]');
  if (target && !cover.active) run(() => act(target, e.detail === 0));
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!cover.active) run(() => submit(e.target));
});
document.addEventListener('keydown', (e) => {
  if (e.key==='Escape' && !dialog.open && !busy && !cover.active && $('#toast [data-do=dismissSave]')) {
    $('#toast [data-do=dismissSave]').click();
    return;
  }
  if (e.target.matches('.lengthBar') && !e.ctrlKey && !e.metaKey && !e.altKey && !cover.active && !busy)
    return lengthKey(e,stats);
  if (e.target.matches('nav .navitem') && !e.ctrlKey && !e.metaKey && !e.altKey && !cover.active && !busy) {
    const tabs = [...document.querySelectorAll('nav .navitem')];
    const step = isFa() ? -1 : 1;
    const index = tabs.indexOf(e.target);
    const next = {ArrowLeft:index-step,ArrowRight:index+step,Home:0,End:tabs.length-1}[e.key];
    if (Number.isInteger(next)) {
      e.preventDefault();
      tabs[(next+tabs.length)%tabs.length].focus({preventScroll:true});
      return;
    }
  }
  if (!e.repeat && !e.isComposing && !e.altKey && (e.ctrlKey || e.metaKey) &&
      revision && !busy && !dialog.open && !cover.active &&
      !e.target.closest('input,textarea,select,[contenteditable]')) {
    const key = e.key.toLowerCase();
    const redo = (key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey);
    if ((redo || key === 'z') && redo === revision.redo) {
      e.preventDefault();
      $('.revisionAction')?.click();
      return;
    }
  }
  if (e.target.matches('.homeGrid .date') && !e.ctrlKey && !e.metaKey && !e.altKey && !cover.active && !busy) {
    const next = moveDate(e.target.value, e.key, '9998-12-31', firstWeekday(data), persian());
    if (!next) return;
    e.preventDefault();
    const sameMonth = firstOfMonth(next) === firstOfMonth(month);
    go(next);
    if (sameMonth) {
      $('.homeGrid [tabindex="0"]').tabIndex = -1;
      const cell = $(`.homeGrid .date[value="${next}"]`);
      cell.tabIndex = 0;
      cell.focus({preventScroll:true});
    } else drawHomeMonth();
    $('.homeGrid [tabindex="0"]').scrollIntoView({block:'nearest'});
    return;
  }
  if (e.target.matches('.monthGrid .date') && !e.ctrlKey && !e.metaKey && !e.altKey && !cover.active && !busy) {
    const next = moveDate(e.target.value, e.key, filters.marking ? today : '9998-12-31', firstWeekday(data), persian());
    if (!next) return;
    e.preventDefault();
    go(next);
    drawCalendar();
    $('.monthGrid .selected').scrollIntoView({ block: 'nearest' });
    return;
  }
  if (!e.target.matches('.yearDay') || e.ctrlKey || e.metaKey || e.altKey || cover.active || busy) return;
  const next = moveDate(e.target.value, e.key, today, firstWeekday(data), persian());
  if (!next) return;
  e.preventDefault();
  const selector = `.yearDay[value="${next}"]`;
  if (!$(selector)) drawYear(next, selector);
  const cell = $(selector);
  cell.closest('.yearGrid').querySelector('[tabindex="0"]').tabIndex = -1;
  cell.tabIndex = 0;
  cell.focus();
  cell.scrollIntoView({ block: 'nearest' });
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.part) {
    const group = e.target.closest('.dateParts');
    const date = readParts(group);
    const caption = group.parentElement.querySelector('small');
    if (caption) caption.textContent = date + ' · ' + t('Gregorian');
    return;
  }
  const { id, value } = e.target;
  if (id === 'journalSort') {
    changeJournal({ oldest: value === 'old' });
    revealJournalStart();
    return;
  }
  if (id === 'journalYear') return browseJournal(Number(value),'#journalYear');
  if (id === 'reviewLimit') {
    const history = $('#reviewHistory');
    history.innerHTML = reviewHistory(state(), Number(value));
    localize(history);
    return $('#reviewLimit').focus({ preventScroll: true });
  }
  if (id === 'impactDays')
    return updateImpact({impactDays:Number(value),impactFilter:'',impactOffset:0,allActivities:false},'#impactDays');
  if (id === 'monthLayer' && !cover.active && !busy) {
    filters.layer = value;
    return drawCalendar('#monthLayer');
  }
  if (id === 'calendarYear') return chooseYear(Number(value), '#calendarYear');
  if (id === 'yearMetric') {
    filters.yearMetric = value;
    return drawYear(filters.year.anchor, '#yearMetric');
  }
  if (id === 'yearJump' && value) {
    const card = $(`.yearMonth[data-first="${value}"]`);
    e.target.value = '';
    card.scrollIntoView({ block: 'center' });
    card.querySelector('[tabindex="0"]').focus({ preventScroll: true });
    return;
  }
  if (id === 'cycleLimit') return updateComparison({ limit: Number(value) }, '#cycleLimit');
  if (id === 'cycleMetric') return updateComparison({ metric: value }, '#cycleMetric');
  if (id !== 'patternWeeks' && id !== 'patternFocus') return;
  updatePatterns(id === 'patternWeeks' ? {weeks:Number(value),week:null} : {focus:value,week:null},'#'+id);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') changeJournal({ q: e.target.value });
});
// A recovery file must never silently omit a newer edit. Invalidate the
// action on input and on controls that change an answer without an input.
function invalidateCopy(event) {
  const button = event.target.closest('form')?.querySelector('[data-do=recoverEdit]');
  if (button && !button.contains(event.target)) button.remove();
}
dialog.addEventListener('input',invalidateCopy,true);
dialog.addEventListener('change',invalidateCopy,true);
dialog.addEventListener('click',event=>{
  if (event.target.closest('button')) invalidateCopy(event);
},true);
dialog.addEventListener('cancel', (e) => {
  // File inputs also dispatch a bubbling cancel when a picker is dismissed
  // or the same file is selected again. Only the dialog should close itself.
  if (e.target !== dialog) return;
  e.preventDefault();
  if (!busy) closeDialog();
});
dialog.addEventListener('close', () => {
  if (!dialog.open) {
    window.MahoraNavigation?.dialogOpen(false);
    window.removeEventListener('beforeunload', warnBeforeUnload);
    unmountStorage();
    pendingSave = pendingRestore = report = null;
    dialog.innerHTML = '';
    refreshFromStorage();
    refreshDate();
  }
});
window.addEventListener('storage', (e) => {
  if (e.key === lockSignal && e.newValue && (secret || pendingRestore || busy)) requestLock();
  if (e.key === screenKey) {
    policy = readPolicy();
    if ($('#settings')) refreshPrivacy($('#settings'),policy);
    restartTimer(true);
    checkExpiry();
  }
  if (e.key === reminderKey || e.key === null) {
    syncReminderBell(true);
    if (!e.newValue) alertBox.hidden = true;
    $('#reminder')?.refreshReminder?.();
  }
  if (e.key === key || e.key === null) refreshFromStorage();
});
function updateDayNotice(form, editor) {
  form.querySelector('.dayChange')?.remove();
  const date = editor.entryDate;
  const future = date > today;
  if (form.id === 'entry') {
    updateSaveButton(editor);
    const undoMove = form.querySelector('[data-do=undoMove]');
    if (undoMove) undoMove.disabled = future || editor.moveOrigin.date > today;
    form.querySelector('[data-do=checkEntry]').disabled = future;
    const past = form.querySelector('[data-do=pastAnswers]');
    if (past) past.disabled = future;
    form.querySelector('.topicHistory').disabled = future;
  } else if (form.id === 'topicHistory') {
    for (const choice of form.querySelectorAll('.reuseAnswer')) choice.disabled=future;
  } else if (form.id === 'pastAnswers') {
    form.future = future;
    form.querySelector('.end .primary').disabled = future || !form.querySelector('[name=pastChoice]:checked');
  } else if (form.id === 'entryReview') {
    const save = form.querySelector('[data-do=saveDraft]');
    if (save) save.disabled = future || form.destination > today;
    const move = form.querySelector('[data-do=moveDraft]');
    if (move) move.disabled = future || form.destination > today;
    form.querySelector('[data-do=discardDraft]').disabled = form.destination > today;
  }
  if (editor.openedOn === today && !future && !(form.destination > today)) return;
  const status = future || form.destination > today
    ? t('This date is ahead of your device date. Check the date before saving.')
    : isFa() ? `امروز ${fmt(today,'dated')} است. تاریخ این ثبت ${fmt(date,'dated')} می‌ماند.`
      : `Today is ${fmt(today,'dated')}. This entry stays on ${fmt(date,'dated')}.`;
  const shortcut = form.id === 'entry' && date !== today ?
    btn('openToday',t('Open today')+icon('right'),'link') : '';
  form.querySelector('.modalhead').insertAdjacentHTML('afterend',
    `<div class="dayChange">${icon('Calendar')}<span role="status">${esc(status)}</span>${shortcut}</div>`);
}

function syncLocalDay() {
  const now = todayKey();
  if (today === now) return false;
  const panel = dialog.open && dialog.querySelector('#entry, #entryReview, #checkEntry, #pastAnswers, #topicHistory, #period, #estimateReview');
  // Other dialogs have their own date ranges. Refresh them on returning
  // to the main view without replacing a partially filled form.
  if (dialog.open && !panel) return false;
  if (page !== 'Calendar' && selected === today) go(now);
  today = now;
  if (!data) return true;
  render();
  if (panel?.id === 'estimateReview') mountEstimates(panel,state(),true);
  else if (panel?.id === 'period') panel.refreshPeriod(today);
  else if (panel) {
    const editor = panel.editor || panel;
    updateEntryDay(editor,state());
    updateDayNotice(editor,editor);
    if (panel.id === 'checkEntry') updateReviewDay(panel,today,data);
    if (panel !== editor) updateDayNotice(panel,editor);
  }
  return true;
}

function refreshDate() {
  $('#reminder')?.refreshReminder?.();
  if (!checkExpiry() && !busy && !cover.active) syncLocalDay();
}
function scheduleDateCheck() {
  const now = new Date();
  const midnight = new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  setTimeout(()=>{
    refreshDate();
    scheduleDateCheck();
  },Math.min(30000,Math.max(1,midnight-now)));
}
scheduleDateCheck();
document.addEventListener('visibilitychange', refreshDate);
window.addEventListener('focus', refreshDate);
function init() {
  try {
    snapshot = recordsStore.read();
    const stored = JSON.parse(snapshot);
    if (stored?.format === 'mahora-1') return locked();
    data = snapshot ? validate(stored) : blank();
  } catch {
    root.innerHTML = `<main class="gate card">${brand}<h2>Records unavailable</h2><p>Check storage permissions or restore an encrypted backup. Existing data hasn’t been overwritten.</p>${btn('restore', 'Restore from backup', 'secondary')}${languageButton()}</main>`;
    localize(root);
    return;
  }
  render();
}
init();
performance.mark('mahora-controls');
startOffline().catch(() => notify('Offline access unavailable'));
