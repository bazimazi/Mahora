import { openVault } from './vault.js';
import { equal } from './merge.js';
import { fmt } from './dates.js';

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

function sameEntry(a, b) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => equal(a[key], b[key]));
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
  if (local) {
    for (const date of dates) {
      const previous = local.days[date];
      if (!previous) changes.add.push(date);
      else if (!sameEntry(previous, incoming.days[date])) changes.replace.push(date);
    }
    changes.remove = Object.keys(local.days).filter((d) => !incoming.days[d]).sort();
  }
  const counts = Object.fromEntries(Object.entries(changes).map(([key, days]) => [key,days.length]));
  return { coverage, total: dates.length, counts: local ? counts : null, changes: local ? changes : null };
}
