// Local microbenchmark. Only fresh browser contexts with synthetic records are used.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
const url = 'http://127.0.0.1:4173/';
const metric = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  return {
    p50: Math.round(sorted[Math.ceil(0.5 * sorted.length) - 1]),
    p95: Math.round(sorted[Math.ceil(0.95 * sorted.length) - 1]),
  };
};
try {
  for (const language of ['en', 'fa']) {
    const newPage = async () => {
      const page = await browser.newPage({ serviceWorkers: 'block' });
      if (language === 'fa')
        await page.addInitScript(() => localStorage.setItem('mahora-language', 'fa'));
      return page;
    };
    const cold = [];
    for (let i = 0; i < 10; i++) {
      const page = await newPage();
      await page.goto(url);
      await page.waitForSelector('.hero');
      cold.push(await page.evaluate(() => performance.getEntriesByType('navigation')[0].loadEventEnd));
      await page.close();
    }
    const page = await newPage();
    await page.goto(url);
    await page.evaluate(async () => {
      const { blank, add, todayKey } = await import('./model.js');
      const data = { ...blank(), storage: 'plain' },
        t = todayKey();
      for (let i = 0; i < 1825; i++) {
        data.days[add(t, -i)] = {
          note: 'Synthetic test day ' + i,
          mood: 'Good',
          impact: i % 7 === 0 ? ['Sleep', 'Work or school'] : [],
          ...((i + 17) % 28 < 5 ? { flow: 'Light' } : {}),
          ...((i + 17) % 28 < 2 ? { symptoms: ['Cramps', 'Bloating'], pain: 3 } : {}),
        };
      }
      localStorage.setItem('mahora-v1', JSON.stringify(data));
    });
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    const result = await page.evaluate(async () => {
      const today = (await import('../model.js')).todayKey();
      const paint = () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const nav = [],
        save = [];
      const disclosure = async (selector, target) => {
        const samples = [];
        const summary = document.querySelector(selector);
        const original = localStorage.getItem('mahora-v1');
        for (let i = 0; i < 22; i++) {
          const start = performance.now();
          summary.click();
          await paint();
          if (i >= 2) samples.push(performance.now() - start);
          if (!document.querySelector(target).checkVisibility()) throw Error('Expected visible ' + target);
          summary.click();
          await paint();
        }
        if (localStorage.getItem('mahora-v1') !== original) throw Error('Preview changed journal');
        return samples;
      };
      const moodPanel = await disclosure('.savedMood summary', '.checkin .mood');
      const quickPanel = await disclosure('.quick summary', '.quickrow');
      const shortcutPanel = [];
      const beforeShortcuts = localStorage.getItem('mahora-v1');
      document.querySelector('.quick summary').click();
      await paint();
      for (let i = 0; i < 22; i++) {
        const start = performance.now();
        document.querySelector('.editShortcuts').click();
        await paint();
        if (i >= 2) shortcutPanel.push(performance.now() - start);
        if (!document.querySelector('#todaySetup .shortcutTile')?.checkVisibility() ||
            document.querySelectorAll('#todaySetup input:checked').length !== 3)
          throw Error('Expected the default shortcut picker');
        document.querySelector('#todaySetup [value=periods]').click();
        document.querySelector('#todaySetup .secondary').click();
        await paint();
      }
      if (localStorage.getItem('mahora-v1') !== beforeShortcuts) throw Error('Shortcut preview changed journal');
      document.querySelector('.quick summary').click();
      document.querySelector('header [data-do=reminder]').click();
      const reminderSetup = await disclosure('#reminder [name=enabled]', '.reminderTime');
      document.querySelector('#reminder [name=enabled]').click();
      const repeatDays = await disclosure('.repeatBlock summary', '.repeatDay');
      document.querySelector('#reminder .secondary').click();
      await paint();
      if (localStorage.getItem('mahora-reminder-v1')) throw Error('A preview scheduled an alert');
      for (let i = 0; i < 8; i++) {
        for (const name of ['Calendar', 'Insights', 'Journal', 'Today']) {
          const start = performance.now();
          document.querySelector('nav [value="' + name + '"]').click();
          await paint();
          nav.push(performance.now() - start);
        }
        const saved = document.querySelector('.savedMood summary');
        if (saved) {
          saved.click();
          await paint();
        }
        const start = performance.now();
        document.querySelector('.checkin .mood').click();
        const expected = i % 2 === 0 ? 'Great' : undefined;
        while (JSON.parse(localStorage.getItem('mahora-v1')).days[today].mood !== expected) {
          if (performance.now() - start > 3000) throw Error('Mood was not saved');
          await new Promise((resolve) => setTimeout(resolve, 1));
        }
        await paint();
        save.push(performance.now() - start);
      }
      document.querySelector('nav [value=Calendar]').click();
      await paint();
      const month = [], layers = [], weeks = [];
      for (let i = 0; i < 20; i++) {
        let start = performance.now();
        document.querySelector('.monthCard [data-do=prev]').click();
        await paint();
        month.push(performance.now() - start);
        const layer = document.querySelector('#monthLayer');
        layer.value = ['pain', 'Cramps', 'mood', 'overview'][i % 4];
        start = performance.now();
        layer.dispatchEvent(new Event('change', { bubbles: true }));
        await paint();
        layers.push(performance.now() - start);
        start = performance.now();
        document.querySelector('[data-do=weekView]').click();
        await paint();
        weeks.push(performance.now() - start);
        if (document.querySelectorAll('.agendaDay').length !== 7) throw Error('Expected a weekly agenda');
        document.querySelector('[data-do=monthView]').click();
        await paint();
      }
      document.querySelector('.monthCard [data-do=now]').click();
      await paint();
      const annual = [];
      for (let i = 0; i < 12; i++) {
        const start = performance.now();
        document.querySelector('[data-do=yearView]').click();
        await paint();
        if (document.querySelectorAll('.yearMonth').length !== 12 ||
            document.querySelectorAll('.yearDay').length < 365)
          throw Error('Expected a full calendar year');
        annual.push(performance.now() - start);
        document.querySelector('[data-do=monthView]').click();
        await paint();
      }
      document.querySelector('nav [value=Insights]').click();
      await paint();
      document.querySelector('.chartChoice[value=dailyImpact]').click();
      const impact = [];
      for (let i = 0; i < 24; i++) {
        const range = document.querySelector('#impactDays');
        const days = [30, 365, 90][i % 3];
        const start = performance.now();
        range.value = String(days);
        range.dispatchEvent(new Event('change', {bubbles:true}));
        await paint();
        impact.push(performance.now() - start);
        const expected = new Intl.NumberFormat(document.documentElement.lang).format(Math.ceil(days / 7));
        if (document.querySelector('.impactStat[value=any] b')?.textContent !== expected)
          throw Error('Incorrect disruption count after changing the range');
      }
      document.querySelector('.chartChoice[value=comparison]').click();
      const limit = document.querySelector('#cycleLimit');
      limit.value = '12';
      limit.dispatchEvent(new Event('change', { bubbles: true }));
      await paint();
      const comparison = [];
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? 'last' : 'first';
        const start = performance.now();
        document.querySelector('.compareTab[value="' + side + '"]').click();
        await paint();
        if (
          document.querySelectorAll('.compareDay').length !== 84 ||
          document.querySelector('.compareTab[aria-expanded=true]').value !== side
        )
          throw Error('Expected twelve complete comparison rows');
        comparison.push(performance.now() - start);
      }
      document.querySelector('nav [value=Today]').click();
      await paint();
      document.querySelector('.homeDates summary').click();
      await paint();
      document.querySelector('.batchOpen').click();
      await paint();
      const toggles = [];
      for (let i = 0; i < 20; i++) {
        const day = document.querySelector('.batchDay[aria-current]');
        const before = day.getAttribute('aria-pressed');
        const start = performance.now();
        day.click();
        await paint();
        if (document.querySelector('.batchDay[aria-current]').getAttribute('aria-pressed') === before)
          throw Error('Expected a changed selection');
        toggles.push(performance.now() - start);
      }
      // Exercise the real passphrase form, authentication, journal validation
      // and dashboard render. The context and this synthetic key are disposable.
      const until = async (selector) => {
        const limit = performance.now() + 10000;
        while (!document.querySelector(selector)) {
          if (performance.now() > limit) throw Error('Timed out waiting for ' + selector);
          await new Promise((resolve) => setTimeout(resolve, 5));
        }
      };
      const password = crypto.randomUUID();
      document.querySelector('#periodDays .secondary').click();
      await paint();
      document.querySelector('header [data-do=settings]').click();
      await paint();
      document.querySelector('#settings [data-do=enable]').click();
      await paint();
      document.querySelector('#enable [name=password]').value = password;
      document.querySelector('#enable [name=repeat]').value = password;
      document.querySelector('#enable .primary').click();
      await until('header [data-do=lock]');
      if (JSON.parse(localStorage.getItem('mahora-v1')).format !== 'mahora-1')
        throw Error('Test profile should be encrypted');
      const unlocks = [];
      for (let i = 0; i < 10; i++) {
        document.querySelector('header [data-do=lock]').click();
        await paint();
        document.querySelector('#unlock [name=password]').value = password;
        const start = performance.now();
        document.querySelector('#unlock .primary').click();
        await until('.hero');
        await paint();
        unlocks.push(performance.now() - start);
        if (
          !document.querySelector('header [data-do=lock]') ||
          !document.querySelector('[data-do=notes] small')?.textContent.trim()
        )
          throw Error('Expected the original encrypted dashboard');
      }
      return { nav, save, comparison, toggles, unlocks, annual, impact, month, layers, weeks,
        moodPanel, quickPanel, shortcutPanel, reminderSetup, repeatDays };
    });
    console.log({
      language,
      chromium: browser.version(),
      unit: 'ms',
      localLoad: metric(cold),
      navigationTwoFrames: metric(result.nav),
      previousMonthTwoFrames: metric(result.month),
      layerChangeTwoFrames: metric(result.layers),
      weekViewTwoFrames: metric(result.weeks),
      yearViewTwoFrames: metric(result.annual),
      comparisonTwoFrames: metric(result.comparison),
      impactRangeTwoFrames: metric(result.impact),
      periodToggleTwoFrames: metric(result.toggles),
      moodClickTwoFrames: metric(result.save),
      openMoodTwoFrames: metric(result.moodPanel),
      openQuickLogTwoFrames: metric(result.quickPanel),
      openShortcutPickerTwoFrames: metric(result.shortcutPanel),
      reminderSetupTwoFrames: metric(result.reminderSetup),
      reminderWeekdaysTwoFrames: metric(result.repeatDays),
      unlockDashboardTwoFrames: metric(result.unlocks),
    });
    await page.close();
  }
} finally {
  await browser.close();
}
