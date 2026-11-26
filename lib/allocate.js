// Priority-weighted allocation. Score = people x severity.
// Pass 1: share each resource by score, capped at the area's need.
// Pass 2: give leftovers to the highest-priority areas still short.
const NEED = { boats: (p) => Math.ceil(p / 10), medkits: (p) => Math.ceil(p / 5), food: (p) => p * 3 };

export function allocate(areas, resources) {
  const ranked = areas
    .map((a) => ({ ...a, score: a.people * a.severity }))
    .sort((a, b) => b.score - a.score)
    .map((a) => ({ ...a, need: { boats: NEED.boats(a.people), medkits: NEED.medkits(a.people), food: NEED.food(a.people) }, got: { boats: 0, medkits: 0, food: 0 } }));
  const total = ranked.reduce((s, a) => s + a.score, 0) || 1;
  const remaining = { ...resources };

  for (const k of Object.keys(NEED)) {
    for (const a of ranked) {
      const share = Math.min(Math.floor((resources[k] * a.score) / total), a.need[k]);
      a.got[k] = share; remaining[k] -= share;
    }
    for (const a of ranked) {
      const extra = Math.min(a.need[k] - a.got[k], remaining[k]);
      a.got[k] += extra; remaining[k] -= extra;
    }
  }
  const result = ranked.map((a) => {
    const needed = a.need.boats + a.need.medkits + a.need.food;
    const given = a.got.boats + a.got.medkits + a.got.food;
    return { ...a, coverage: Math.round((given / needed) * 100) };
  });
  return { result, remaining };
}
