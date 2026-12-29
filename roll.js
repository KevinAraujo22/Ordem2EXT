export function randomInt(max) {
  max = Math.max(1, Math.trunc(Number(max) || 1));
  if (globalThis.crypto?.getRandomValues) {
    const range = 0x100000000;
    const limit = range - (range % max);
    const array = new Uint32Array(1);
    let value;
    do { crypto.getRandomValues(array); value = array[0]; } while (value >= limit);
    return (value % max) + 1;
  }
  return Math.floor(Math.random() * max) + 1;
}

export function classifyOp2Result(values = [], total = 0, dt = null) {
  const normalizedValues = Array.isArray(values) ? values.map(Number).filter(Number.isFinite) : [];
  const criticalFailure = normalizedValues.length > 0 && normalizedValues.every(v => v === 1);
  const counts = new Map();
  for (const value of normalizedValues) counts.set(value, (counts.get(value) || 0) + 1);
  const criticalSuccess = !criticalFailure && [...counts.entries()].some(([value,count]) => value >= 6 && count >= 2);
  const numericDt = Number(dt);
  const hasDt = Number.isFinite(numericDt) && numericDt > 0;
  const success = criticalSuccess ? true : criticalFailure ? false : hasDt ? Number(total) >= numericDt : null;
  return {
    dt: hasDt ? Math.trunc(numericDt) : null,
    success,
    criticalSuccess,
    criticalFailure
  };
}

// Soma os 3 maiores. O dado de pavor não entra na soma: anula os dados menores que ele,
// e se anular todos o teste é uma falha crítica. Crítico, RA e RB ignoram a anulação.
export function scoreDice(dice, { dread = null, dt = null, bonus = 0, selected = null } = {}) {
  const active = dread ? dice.filter(d => d.value >= dread.value) : dice;
  const maxSum = Math.min(3, active.length);
  let selectedIndexes = Array.isArray(selected)
    ? selected.filter(i => Number.isInteger(i) && active.some(d => d.index === i)).slice(0, maxSum)
    : [];
  if (selectedIndexes.length !== maxSum) {
    selectedIndexes = [...active].sort((a,b) => b.value - a.value || a.index - b.index).slice(0,maxSum).map(d => d.index).sort((a,b) => a-b);
  }
  const diceTotal = dice.filter(d => selectedIndexes.includes(d.index)).reduce((sum,d) => sum + d.value, 0);
  const values = dice.map(d => d.value);
  if (dread && dice.length && !active.length) {
    const { dt: target } = classifyOp2Result(values, 0, dt);
    return { selectedIndexes, diceTotal: 0, total: 0, dt: target, success: false, criticalSuccess: false, criticalFailure: true };
  }
  const total = diceTotal + bonus;
  return { selectedIndexes, diceTotal, total, ...classifyOp2Result(values, total, dt) };
}

export function rollOp2Test({ dice = [], dt = null, bonus = 0, label = 'Teste', selected = null, dread = 0 } = {}) {
  const normalized = dice.slice(0,4).map((d, index) => ({
    index,
    sides: Math.max(4, Number(d.sides) || 4),
    source: String(d.source || `d${d.sides || 4}`),
    kind: String(d.kind || 'extra')
  }));
  const results = normalized.map(d => ({ ...d, value: randomInt(d.sides) }));
  const numericBonus = Number.isFinite(Number(bonus)) ? Number(bonus) : 0;
  const dreadDie = dread && results.length ? { sides: Number(dread), value: randomInt(dread) } : null;
  const score = scoreDice(results, { dread: dreadDie, dt, bonus: numericBonus, selected });
  const values = results.map(r=>r.value);
  const ra = values.length ? Math.max(...values) : 0;
  const rb = values.length ? Math.min(...values) : 0;
  return {
    label,
    dice: results,
    ...score,
    ...(dreadDie ? { dread: dreadDie } : {}),
    bonus: numericBonus,
    ra,
    rb,
    createdAt: Date.now()
  };
}

// Recalcula um teste depois de mudar um dado (analise, rolar de novo) ou somar bonus.
export function reviseResult(result, { index = null, value = null, addBonus = 0, critical = false, note = '' } = {}) {
  const dice = result.dice.map(d => d.index === index ? { ...d, value: Math.max(1, Math.min(d.sides, value)) } : d);
  const bonus = result.bonus + addBonus;
  const score = scoreDice(dice, { dread: result.dread, dt: result.dt, bonus });
  if (critical) Object.assign(score, { criticalSuccess: true, success: true });
  const values = dice.map(d => d.value);
  return { ...result, ...score, dice, bonus,
    ra: Math.max(...values), rb: Math.min(...values), notes: note ? [...(result.notes || []), note].slice(-4) : (result.notes || []) };
}

export function rollSimple({ sides = 20, count = 1, bonus = 0, keep = 0, label = 'Rolagem livre' } = {}) {
  sides = Math.max(2, Math.trunc(Number(sides) || 20));
  count = Math.max(1, Math.min(20, Math.trunc(Number(count) || 1)));
  bonus = Number(bonus) || 0;
  const values = Array.from({length:count}, () => randomInt(sides));
  let used = [...values];
  if (keep > 0 && keep < used.length) used = [...used].sort((a,b)=>b-a).slice(0,keep);
  const total = used.reduce((a,b)=>a+b,0) + bonus;
  return { label, sides, count, bonus, keep, values, used, total, createdAt:Date.now() };
}
