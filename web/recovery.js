import { openVault } from './vault.js';
import { equal } from './merge.js';
import { fmt } from './dates.js';
import { defaultTopics } from './model.js';

export async function readBackup(file, password, today) {
  if (!file?.size || file.size > 10000000) throw Error('Choose a nonempty backup up to 10 MB.');
  let result;
  try {
    result = await openVault(JSON.parse(await file.text()), password);
  } catch {
    throw Error('Check the backup file and passphrase. No records changed.');
  }
  const dates = Object.keys(result.data.days).sort();
  if (dates.at(-1) > today) throw Error('Backup contains future entries. Check your device date.');
  return result;
}

function changedPreferences(a, b) {
  // Compare effective journal settings. Device protection, reminders and
  // language aren't answers that can be recovered by importing a backup.
  return [
    a.usual !== b.usual && 'Usual cycle length',
    a.estimates !== b.estimates && 'Period estimates',
    a.calendar !== b.calendar && 'Calendar format',
    (a.monday !== b.monday || a.saturday !== b.saturday) && 'First day of the week',
    !equal(a.todayTopics ?? defaultTopics,b.todayTopics ?? defaultTopics) && 'Today shortcuts',
  ].filter(Boolean);
}

export function describeBackup(incoming, local) {
  const dates = Object.keys(incoming.days).sort();
  const coverage =
    dates.length === 0
      ? 'No daily entries'
      : dates.length === 1
        ? fmt(dates[0], 'day')
        : fmt(dates[0], 'day') + ' – ' + fmt(dates.at(-1), 'day');
  const changes = { add: [], replace: [], remove: [] };
  let localDifferences = 0;
  if (local) {
    for (const date of dates) {
      const previous = local.days[date];
      const saved = incoming.days[date];
      if (!previous) changes.add.push(date);
      else {
        const keys = Object.keys(previous);
        const missing = keys.some(key=>!equal(previous[key],saved[key]));
        if (missing) localDifferences++;
        if (missing || keys.length !== Object.keys(saved).length) changes.replace.push(date);
      }
    }
    changes.remove = Object.keys(local.days).filter((d) => !incoming.days[d]).sort();
  }
  const counts = Object.fromEntries(Object.entries(changes).map(([key, days]) => [key,days.length]));
  const settings = local ? changedPreferences(local,incoming) : [];
  // A file can include additional answers on a day without losing any
  // current answer. Count only days with local answers absent or different.
  const affected = localDifferences + counts.remove;
  const comparison = !local ? null : {
    settings, affected,
    state: affected ? 'risk' : settings.length ? 'settings' : counts.add || counts.replace ? 'extra' : 'match',
  };
  return { coverage, total: dates.length, counts: local ? counts : null, changes: local ? changes : null, comparison };
}
