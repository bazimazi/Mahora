import { openVault } from './vault.js';
import { fmt } from './views.js';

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
  const fields = ['flow', 'mood', 'pain', 'note', 'context'];
  const present = new Set(a.symptoms);
  const other = b.symptoms || [];
  return (
    fields.every((name) => a[name] === b[name]) &&
    Boolean(a.symptoms) === Boolean(b.symptoms) &&
    present.size === other.length &&
    other.every((s) => present.has(s))
  );
}

export function describeBackup(incoming, local) {
  const dates = Object.keys(incoming.days).sort();
  const coverage =
    dates.length === 0
      ? 'No daily entries'
      : dates.length === 1
        ? fmt(dates[0], 'day')
        : fmt(dates[0], 'day') + ' – ' + fmt(dates.at(-1), 'day');
  const counts = { add: 0, replace: 0, remove: 0 };
  if (local) {
    for (const date of dates) {
      const previous = local.days[date];
      if (!previous) counts.add++;
      else if (!sameEntry(previous, incoming.days[date])) counts.replace++;
    }
    counts.remove = Object.keys(local.days).filter((d) => !incoming.days[d]).length;
  }
  return { coverage, total: dates.length, counts: local ? counts : null };
}
