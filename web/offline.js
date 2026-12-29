export const version = '0.72.0';
const platform =
  location.hostname === 'mahora.local'
    ? 'Windows'
    : location.hostname === 'appassets.androidplatform.net'
      ? 'Android'
      : 'Web';
const packaged = platform !== 'Web';
let service;
try { if (!packaged) service = navigator.serviceWorker; } catch {}

// Keep startup and offline repair usable even if a translation or icon module fails.
let t, isFa, icon;
export function configureOffline(views) {
  ({ t, isFa, icon } = views);
}

let registration, panel, starting;

export function syncUpdate() {
  const ready = !!registration?.waiting;
  const banner = document.querySelector('.releaseAlert');
  if (banner) banner.hidden = !ready;
  const hint = document.querySelector('.storageRow small');
  if (hint) hint.textContent = ready ? t('Update ready') : 'Mahora ' + version;
  if (panel?.isConnected) panel.updateActions();
}

function observe(worker) {
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    syncUpdate();
    if (worker.state === 'activated' && panel?.isConnected) panel.inspect();
  });
}

export function startOffline() {
  if (!service) return Promise.resolve();
  if (starting) return starting;
  starting = (async () => {
    const reg = await service.register('./sw.js', { updateViaCache: 'none' });
    if (registration !== reg) {
      registration = reg;
      reg.addEventListener('updatefound', () => {
        observe(reg.installing);
        syncUpdate();
      });
      observe(reg.installing);
      observe(reg.waiting);
    }
    syncUpdate();
  })().finally(() => {
    starting = null;
  });
  return starting;
}

function query(worker, action) {
  if (!worker) return Promise.resolve('failed');
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const finish = (value) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(value);
    };
    const timer = setTimeout(() => finish('failed'), action === 'repair' ? 30000 : 8000);
    channel.port1.onmessage = (e) => finish(e.data);
    try {
      worker.postMessage(action, [channel.port2]);
    } catch {
      finish('failed');
    }
  });
}

function settled(worker, activate = false) {
  if (!worker) return Promise.resolve(true);
  return new Promise((resolve) => {
    function done(ok) {
      worker.removeEventListener('statechange', changed);
      clearTimeout(timer);
      resolve(ok);
    }
    function changed() {
      if (worker.state === 'activated' || (!activate && worker.state === 'installed')) done(true);
      else if (worker.state === 'redundant') done(false);
    }
    const timer = setTimeout(() => done(false), 30000);
    worker.addEventListener('statechange', changed);
    changed();
  });
}

// Runs independently of the journal modules, including when a module is missing.
function showStartup() {
  const screen = document.getElementById('startup');
  if (!screen) return;
  const status = screen.querySelector('[role=status]');
  const retry = screen.querySelector('a');
  const repair = screen.querySelector('button');
  let fa = false;
  try { fa = localStorage.getItem('mahora-language') === 'fa'; } catch {}
  const say = (en, persian) => { status.textContent = fa ? persian : en; };
  if (fa) {
    screen.dir = 'rtl';
    screen.lang = 'fa';
    screen.querySelector('h1').textContent = 'ماهورا';
    status.textContent = 'در حال باز کردن ماهورا…';
    screen.querySelector('#startActions p').textContent = 'داده‌های برنامه را پاک نکنید. ممکن است دفترچه‌تان از دست برود.';
    retry.textContent = 'تلاش دوباره';
  }
  retry.onclick = (event) => {
    event.preventDefault();
    location.reload();
  };
  const slow = setTimeout(() => {
    if (!screen.isConnected) return;
    screen.classList.add('delayed');
    say('Still opening. You can wait or try again.', 'باز شدن برنامه طول کشیده است. می‌توانید صبر کنید یا دوباره تلاش کنید.');
  }, 6000);

  function check() {
    clearTimeout(slow);
    if (!screen.isConnected) return;
    screen.classList.add('delayed');
    if (packaged) {
      say('Mahora couldn’t open. Try again or restart your device.',
        'ماهورا باز نشد. دوباره تلاش کنید یا دستگاه را راه‌اندازی مجدد کنید.');
      return;
    }
    say('Mahora couldn’t open. Check your connection and try again.',
      'ماهورا باز نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.');
    if (!service?.controller) return;
    repair.hidden = false;
    repair.textContent = fa ? 'ترمیم فایل‌های برنامه' : 'Repair app files';
    let update;
    repair.onclick = async () => {
      // Keep keyboard focus here so Enter can retry after an offline failure.
      if (repair.hasAttribute('aria-disabled')) return;
      repair.setAttribute('aria-disabled', 'true');
      say('Checking app files…', 'در حال بررسی فایل‌های برنامه…');
      try {
        if (update) {
          const result = await query(update, 'apply');
          if (result === 'otherTabs') {
            say('Save your work and close other Mahora tabs, then try again.',
              'تغییرات را ذخیره کنید و زبانه‌های دیگر ماهورا را ببندید. سپس دوباره تلاش کنید.');
            return;
          }
          if (result !== 'ready' || !await settled(update, true)) throw Error();
        } else if (await query(service.controller, 'repair') !== 'ready') {
          // A newer deployment cannot repair an older release with mismatched files.
          const registration = await service.getRegistration();
          if (!registration.waiting) await registration.update();
          if (!await settled(registration.installing) || !registration.waiting) throw Error();
          update = registration.waiting;
          repair.textContent = fa ? 'اعمال به‌روزرسانی' : 'Apply update';
          say('A complete update is available. Apply it to reopen Mahora.',
            'به‌روزرسانی کامل آماده است. برای باز کردن ماهورا آن را اعمال کنید.');
          return;
        }
        location.reload();
      } catch {
        update = null;
        repair.textContent = fa ? 'ترمیم فایل‌های برنامه' : 'Repair app files';
        say('Repair failed. Reconnect and try again. Your journal was not changed.',
          'ترمیم انجام نشد. به اینترنت وصل شوید و دوباره تلاش کنید. دفترچه‌تان تغییری نکرده است.');
      } finally {
        repair.removeAttribute('aria-disabled');
      }
    };
  }
  // The parser-inserted app module runs before DOMContentLoaded. A late
  // startup script can arrive in the interval before the window load event.
  if (document.readyState === 'complete') check();
  else {
    const finish = () => {
      document.removeEventListener('DOMContentLoaded', finish);
      window.removeEventListener('load', finish);
      check();
    };
    document.addEventListener('DOMContentLoaded', finish);
    window.addEventListener('load', finish);
  }
}
showStartup();

const button = (id, label, primary = false) =>
  `<button type="button" id="${id}" class="${primary ? 'primary' : 'secondary'}" hidden>${t(label)}</button>`;
const status = (id, title) =>
  `<section class="storageBlock"><h3>${t(title)}</h3><p role="status" id="${id}">${t('Checking…')}</p>`;
export function storageView(snapshot, encrypted) {
  const size = new Intl.NumberFormat(isFa() ? 'fa' : 'en', { maximumFractionDigits: 1 }).format(
    new Blob([snapshot || '']).size / 1000,
  );
  return `<div class="storageTop"><img src="mark.svg" alt="" width="46" height="46"><div><b>Mahora</b>
  <small><bdi>${version}</bdi> · ${t(platform)}</small></div></div>
  <div class="journalSize"><span>${icon('Journal')}${t('Local journal')}</span><bdi>${size} ${t('kB')}</bdi></div>
  <p class="journalHint">${t(!snapshot ? 'No records saved yet.' : encrypted ? 'Encrypted on this device' : 'Passphrase protection is off.')}</p>
  <details class="storageBlock dataGuide">
    <summary>${t('What stays private?')}</summary>
    <h3>${t('On this device')}</h3>
    <p>${t('Entries and cycle settings stay in this app or browser profile. Mahora has no account, advertising or analytics. Other devices don’t sync automatically.')}</p>
    <p>${t('Language, screen settings and reminders are separate from journal encryption. A notification can reveal that you use Mahora.')}</p>
    <h3>${t('When you save a file')}</h3>
    <p>${t('A backup is encrypted and includes all saved notes. A visit summary is readable text. Your chosen folder may sync files to the cloud.')}</p>
    <h3>${t('When you erase data')}</h3>
    <p>${t('Erasing this journal does not remove exported files or copies on other devices. Delete those separately.')}</p>
    ${packaged ? '' : `<h3>${t('When you go online')}</h3><p>${t('The site hosting Mahora receives requests for app files and updates. Your journal is not part of those requests.')}</p>`}
  </details>
  ${
    packaged
      ? `<section class="storageBlock"><h3>${t('Available offline')}</h3><p>${t('The app files are included in this installation. Back up your journal before replacing or uninstalling the app.')}</p></section>`
      : `
  ${status('offlineState', 'Offline files')}${button('repairFiles', 'Repair offline files')}</section>
  ${status('updateState', 'App updates')}${button('checkUpdate', 'Check for updates')}${button('applyUpdate', 'Update and restart', true)}</section>
  ${status('storageState', 'Browser storage')}${button('keepStorage', 'Request persistent storage')}</section>`
  }
  <div class="storageHelp">${icon('lock')}<small>${t('Clearing app data can erase your journal. Keep a separate encrypted backup in a private place.')}</small></div>`;
}

export function mountStorage(form, dirty) {
  if (packaged) return;
  panel = form;
  const get = (id) => form.querySelector('#' + id);
  const say = (id, message) => {
    get(id).textContent = t(message);
    if (id === 'offlineState') get(id).toggleAttribute('data-ready', message === 'Available offline');
  };
  const check = get('checkUpdate'),
    apply = get('applyUpdate'),
    repair = get('repairFiles'),
    persist = get('keepStorage');
  const live = () => form.isConnected && panel === form;
  const unavailable = 'Offline access unavailable';
  let working = false,
    lastCheck = '';
  form.updateActions = () => {
    if (working || !live()) return;
    const waiting = !!registration?.waiting;
    check.hidden = !service || waiting;
    apply.hidden = !waiting || dirty;
    check.disabled = !!registration?.installing;
    say(
      'updateState',
      !service
        ? 'Updates are unavailable in this browser.'
        : waiting
          ? dirty
            ? 'Save or discard your settings before updating.'
            : 'Update ready. Restarting will close this session. Encrypted journals will lock.'
          : registration?.installing
            ? 'Downloading and checking the update…'
            : lastCheck || 'You can check for a newer version here.',
    );
  };
  form.inspect = async () => {
    try {
      await starting;
    } catch {}
    if (!live()) return;
    form.updateActions();
    const result = await query(registration?.active, 'inspect');
    if (!live()) return;
    say(
      'offlineState',
      result === 'ready'
        ? 'Available offline'
        : result === 'missing'
          ? 'Some app files are missing or damaged. Connect to repair them.'
          : unavailable,
    );
    repair.hidden = !service || result === 'ready';
  };
  function task(control, handler) {
    control.onclick = async () => {
      if (working || !live()) return;
      working = true;
      for (const b of [check, apply, repair, persist]) b.disabled = true;
      try {
        await handler();
      } finally {
        working = false;
        for (const b of [check, apply, repair, persist]) b.disabled = false;
        if (control !== apply) form.updateActions();
      }
    };
  }
  task(check, async () => {
    say('updateState', 'Checking…');
    try {
      if (!registration) await startOffline();
      else await registration.update();
      if (!(await settled(registration.installing))) throw Error();
      lastCheck = 'You have the latest version.';
    } catch {
      lastCheck = 'Could not check for updates. Try again when connected.';
    }
  });
  task(apply, async () => {
    const worker = registration?.waiting;
    if (!worker || dirty) return;
    say('updateState', 'Checking…');
    const result = await query(worker, 'apply');
    if (!live()) return;
    if (result === 'otherTabs')
      return say('updateState', 'Save your work and close other Mahora tabs, then try again.');
    if (result !== 'ready' || !(await settled(worker, true)) || !live())
      return say('updateState', 'Update incomplete. Close and reopen Mahora when connected.');
    if (worker.state === 'activated') location.reload();
    else say('updateState', 'Update incomplete. Close and reopen Mahora when connected.');
  });
  task(repair, async () => {
    say('offlineState', 'Checking…');
    try {
      if (!registration?.active) {
        await startOffline();
        await settled(registration.installing);
      }
      if ((await query(registration?.active, 'repair')) !== 'ready') throw Error();
      say('offlineState', 'Available offline');
      repair.hidden = true;
    } catch {
      say(
        'offlineState',
        'Repair failed. Reconnect or check for an update. Your journal was not changed.',
      );
    }
  });
  const protectedText =
    'Persistent storage granted. Your browser can still remove data if you clear it.';
  const normalText =
    'Your browser may remove site data when space runs low. You can ask it to keep Mahora’s data.';
  const unknownText = 'This browser cannot confirm whether storage is persistent.';
  task(persist, async () => {
    try {
      const granted = await navigator.storage.persist();
      say(
        'storageState',
        granted ? protectedText : 'The browser did not grant persistent storage. Keep a backup.',
      );
      persist.hidden = granted;
    } catch {
      say('storageState', unknownText);
    }
  });
  (async () => {
    try {
      const granted = await navigator.storage.persisted();
      say('storageState', granted ? protectedText : normalText);
      persist.hidden = granted || !navigator.storage.persist;
    } catch {
      say('storageState', unknownText);
    }
  })();
  form.inspect();
}

export function unmountStorage() {
  panel = null;
}
