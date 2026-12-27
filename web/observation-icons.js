const symbols = {
  Cramps: 'M6 4c2 6-4 9-1 16m13-16c-2 6 4 9 1 16M13 7l-4 6h6l-4 5',
  Bloating: 'M6 5c-2 3-2 11 0 14m12-14c2 3 2 11 0 14M7 12h10M9 10l-2 2 2 2m6-4 2 2-2 2',
  Headache: 'M8 21v-4a8 8 0 1 1 12-7l2 4h-3v4h-5v3M12 5l-3 5h4l-3 5',
  Backache: 'M8 3c-3 7 4 10 0 18M14 3c-3 6 4 10 0 18M6 6h10M7 12h10m-9 5h9',
  'Tender breasts': 'M5 4c2 6-4 7-2 13q4 5 9-1 5 6 9 1c2-6-4-7-2-13M12 16v-5',
  Acne: 'M6 4q-5 9 3 16M12 13a3 3 0 1 1 0 .1M14 5h.2M19 18h.2M9 8h.2',
  Fatigue: 'M3 7h15v10H3zM21 10v4M6 10v4',
  Nausea: 'M3 9q4-5 9 0t9 0M3 15q4-5 9 0t9 0',
  Cravings: 'M3 13h18q-1 8-9 8t-9-8M8 9q-3-3 0-5m5 5q-3-3 0-5m5 5q-3-3 0-5',
  Insomnia: 'M12 3a9 9 0 1 0 9 12A9 9 0 0 1 12 3ZM18 3v6m-3-3h6',
  Anxiety: 'M3 13q3-11 8-5t0 8q-5 0-2-6t8-2 4 6q0 6-7 6',
  Irritability: 'M3 15l4-7 4 7 4-7 5 7M7 3v2m11-2-1 2M8 19v2m9-2 1 2',
  Dizziness: 'M4 13c-6-9 15-12 17-3s-14 11-14 3 11-6 10-1q-1 3-5 1',
  Diarrhea: 'M6 4v13m-3-3 3 3 3-3m6-8v14m-3-3 3 3 3-3m2-13v5',
  Constipation: 'M5 5h10a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h9M5 3v4m13 8v4',
  'Hot flashes': 'M6 20C1 15 11 12 6 6m6 12c-5-5 5-9 0-15m6 17c-5-5 5-8 0-14',
  'Work or school': 'M3 7h18v13H3ZM8 7V4h8v3M3 12q9 4 18 0m-9 0v3',
  Sleep: 'M3 5v15m0-4h18v4m0-4v-5h-9v5M7 9a2 2 0 1 0 .1 0',
  Exercise: 'M2 10v4m3-8v12m14-12v12m3-8v4M5 12h14',
  'Social plans': 'M7 5a3 3 0 1 0 .1 0M17 6a3 3 0 1 0 .1 0M2 19q0-12 10 0m1-4q8-5 9 4',
  'Household tasks': 'M3 11l9-8 9 8m-16-2v11h14V9M10 20v-6h4v6',
  'Caring for others': 'M12 13Q1 5 8 4q3-1 4 2 1-3 4-2 7 1-4 9ZM2 14l5 4h9l5-4m-9 4v3',
};
export function symbol(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${symbols[name]}"/></svg>`;
}
