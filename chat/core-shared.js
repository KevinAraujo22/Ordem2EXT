import { CHARACTERS, DIE_STEPS, SKILL_ORDER, defaultRuntimeState, stepDie } from './characters.js?v=1.8.0';

// ---------------------------------------------------------------------------
// IDENTIDADE DA EXTENSAO (namespace unico desta mesa: github.com/KevinAraujo22).
// Isso mantem o estado da SUA extensao separado do estado de qualquer outra
// ficha instalada na mesma sala do Owlbear. NAO mude depois que a mesa ja jogou:
// se mudar, os PV/PD/atribuicoes salvos ficam presos na chave antiga.
// ---------------------------------------------------------------------------
export const ID = 'io.github.kevinaraujo22.ordem2ext';
export const ROOM_STATE_KEY = 'io.github.kevinaraujo22.ordem2ext/state-v1';
export const SYNC_CHANNEL = 'io.github.kevinaraujo22.ordem2ext/sync-v1';
// Canal opcional para uma extensao de chat externa ouvir as rolagens.
// Deixe como esta se voce nao tem uma extensao de chat separada.
export const CHAT_CHANNEL = 'io.github.kevinaraujo22.ordem2ext.chat/channel-v1';
export const SHEET_MODAL_ID = `${ID}/sheet`;

export const MAX_ANALYSIS = 4;
export const MAX_ARMOR = 10;
export const MAX_RELATION = 3;
export const RITUAL_LIMITS = { count: 15, name: 60, text: 1000 };
export const ITEM_LIMITS = { count: 20, name: 60, text: 500, qty: 999 };

export function clamp(n, min, max) {
  n = Number(n);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

// Item guardado na sala: { ref, qty } aponta para um item de characters.js
// (nao gasta espaco com o texto); { id, name, text, qty } e um item escrito na mesa.
function storedItem(character, x) {
  const qty = x?.qty === null || x?.qty === undefined || x?.qty === '' ? null : clamp(Math.trunc(x.qty), 0, ITEM_LIMITS.qty);
  const id = String(x?.ref || x?.id || '');
  const base = character.equipment?.find(i => i.id === id);
  const name = String(x?.name ?? base?.name ?? '').trim().slice(0, ITEM_LIMITS.name);
  const text = String(x?.text ?? base?.text ?? '').trim().slice(0, ITEM_LIMITS.text);
  const extra = qty === null ? {} : { qty };
  if (base && name === base.name && text === base.text.slice(0, ITEM_LIMITS.text)) return { ref: id, ...extra };
  return id && name ? { id, name, text, ...extra } : null;
}

export function equipmentList(character, runtime) {
  if (!Array.isArray(runtime?.equipment)) return (character.equipment || []).map(i => ({ ...i, qty: i.qty ?? null }));
  return runtime.equipment.flatMap(x => {
    if (!x.ref) return [{ ...x, qty: x.qty ?? null }];
    const base = character.equipment?.find(i => i.id === x.ref);
    return base ? [{ ...base, qty: x.qty ?? null }] : [];
  });
}

function storedRitual(x) {
  const id = String(x?.id || '');
  const name = String(x?.name || '').trim().slice(0, RITUAL_LIMITS.name);
  const text = String(x?.text || '').trim().slice(0, RITUAL_LIMITS.text);
  return id && name ? { id, name, text } : null;
}

// "luta" ou "aptidao:1" (segunda especialização da mesma perícia)
const validSkillKey = key => { const m = /^([a-z]+)(:[1-9])?$/.exec(key); return Boolean(m && SKILL_ORDER.includes(m[1])); };

function normalizePendingDie(x) {
  return {
    id: String(x?.id || crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`),
    sides: Math.max(4, Number(x?.sides) || 4),
    scope: String(x?.scope || 'any'),
    source: String(x?.source || 'Bônus'),
    effectKey: String(x?.effectKey || ''),
    oneShot: x?.oneShot !== false
  };
}

export function normalizeRuntimeState(raw) {
  const base = defaultRuntimeState();
  if (!raw || typeof raw !== 'object') return base;
  base.v = 3;
  const dt = Number(raw.testDt);
  base.testDt = Number.isFinite(dt) && dt > 0 ? Math.trunc(dt) : null;
  if (raw.assignments && typeof raw.assignments === 'object') {
    for (const id of Object.keys(CHARACTERS)) {
      const a = raw.assignments[id];
      if (a?.playerId) base.assignments[id] = { playerId: String(a.playerId), playerName: String(a.playerName || 'Jogador') };
    }
  }
  for (const [id, character] of Object.entries(CHARACTERS)) {
    const incoming = raw.characters?.[id] || {};
    const target = base.characters[id];
    target.pv = clamp(incoming.pv ?? target.pv, 0, character.maxPV);
    target.pd = clamp(incoming.pd ?? target.pd, 0, character.maxPD);
    target.impulse = clamp(Math.trunc(incoming.impulse ?? 0), 0, character.maxImpulse || 3);
    target.analysis = clamp(Math.trunc(incoming.analysis ?? 0), 0, MAX_ANALYSIS);
    target.readiness = Boolean(incoming.readiness);
    target.armor = clamp(Math.trunc(incoming.armor ?? target.armor), 0, MAX_ARMOR);
    for (const other of Object.keys(CHARACTERS)) {
      const level = clamp(Math.trunc(incoming.relations?.[other] ?? 0), 0, MAX_RELATION);
      if (other !== id && level) (target.relations ||= {})[other] = level;
    }
    if (DIE_STEPS.includes(Number(incoming.dread))) {
      target.dread = Number(incoming.dread);
      if (incoming.dreadEmbrace) target.dreadEmbrace = true;
    }
    for (const [key, value] of Object.entries(incoming.skillSteps || {})) {
      const steps = clamp(Math.trunc(value), -5, 5);
      if (validSkillKey(key) && steps) (target.skillSteps ||= {})[key] = steps;
    }
    if (Array.isArray(incoming.rituals)) target.rituals = incoming.rituals.slice(0, RITUAL_LIMITS.count).map(storedRitual).filter(Boolean);
    if (Array.isArray(incoming.equipment)) target.equipment = incoming.equipment.slice(0, ITEM_LIMITS.count).map(x => storedItem(character, x)).filter(Boolean);
    target.pendingDice = Array.isArray(incoming.pendingDice)
      ? incoming.pendingDice.slice(-4).map(normalizePendingDie)
      : [];
    // Deduplicate persisted one-shot effects created by earlier 0.6.x states.
    const unique = [];
    const seenOneShot = new Set();
    for (const die of target.pendingDice) {
      const key = die.effectKey || ((die.source === 'Foco Mental' || die.source === 'Foco Emocional') ? `${die.source}:${die.scope}` : '');
      if (key && die.oneShot) {
        if (seenOneShot.has(key)) continue;
        seenOneShot.add(key);
        die.effectKey = key;
      }
      unique.push(die);
    }
    target.pendingDice = unique.slice(-4);
    target.stepMods = { fisico:0, mente:0, emocao:0 };
    for (const key of Object.keys(target.stepMods)) target.stepMods[key] = clamp(Math.trunc(incoming.stepMods?.[key] ?? 0), -4, 4);
    target.updatedAt = Number(incoming.updatedAt || Date.now());
  }
  return base;
}

export function encodeSize(value) { return new TextEncoder().encode(JSON.stringify(value)).length; }
export function validateStateSize(state) { const bytes = encodeSize(state); return { bytes, ok: bytes < 14500 }; }
export function assignedCharacterId(state, playerId) { return Object.keys(CHARACTERS).find(id => state.assignments?.[id]?.playerId === playerId) || null; }
export function isAuthorized(state, characterId, playerId, role) { return role === 'GM' || state.assignments?.[characterId]?.playerId === playerId; }

export function makeBonusDie(source, scope='any', options={}) {
  return {
    id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`,
    sides: Math.max(4, Number(options.sides) || 4),
    scope,
    source,
    effectKey: String(options.effectKey || ''),
    oneShot: options.oneShot !== false
  };
}

function hasPending(runtime, effectKey) {
  return Boolean(effectKey && runtime.pendingDice.some(d => d.effectKey === effectKey));
}

export function applyOperation(stateInput, operation, sender) {
  const state = normalizeRuntimeState(stateInput);
  if (operation?.type === 'dt-set') {
    if (sender.role !== 'GM') throw new Error('Somente o Mestre pode alterar a DT.');
    const value = Number(operation.value);
    state.testDt = Number.isFinite(value) && value > 0 ? Math.trunc(value) : null;
    const size = validateStateSize(state);
    if (!size.ok) throw new Error(`Estado das fichas excederia ${(size.bytes/1024).toFixed(1)} KB.`);
    return state;
  }
  if (operation?.type === 'scene-end') {
    if (sender.role !== 'GM') throw new Error('Somente o Mestre pode encerrar a cena.');
    for (const rt of Object.values(state.characters)) {
      Object.assign(rt, { impulse: 0, analysis: 0, readiness: false, pendingDice: [], stepMods: { fisico:0, mente:0, emocao:0 }, updatedAt: Date.now() });
      delete rt.skillSteps;
    }
    return state;
  }
  const id = String(operation?.characterId || '');
  const runtime = state.characters[id];
  const character = CHARACTERS[id];
  if (!runtime || !character) throw new Error('Personagem inválido.');
  if (!isAuthorized(state, id, sender.playerId, sender.role)) throw new Error('Sem permissão para alterar esta ficha.');

  // custo e efeito vem sempre de characters.js, nunca de quem pediu
  const ability = character.abilities.find(a => a.id === operation.abilityId);
  const payPd = cost => {
    if (runtime.pd < cost) throw new Error('PD insuficiente.');
    runtime.pd -= cost;
  };

  switch (operation.type) {
    case 'resource':
      if (operation.pv !== undefined) runtime.pv = clamp(operation.pv, 0, character.maxPV);
      if (operation.pd !== undefined) runtime.pd = clamp(operation.pd, 0, character.maxPD);
      break;
    case 'adjust-resource':
      if (operation.resource === 'pv') runtime.pv = clamp(runtime.pv + Number(operation.delta || 0), 0, character.maxPV);
      if (operation.resource === 'pd') runtime.pd = clamp(runtime.pd + Number(operation.delta || 0), 0, character.maxPD);
      break;
    case 'impulse-set': runtime.impulse = clamp(Math.trunc(operation.value), 0, character.maxImpulse || 3); break;
    case 'impulse-adjust': runtime.impulse = clamp(runtime.impulse + Math.trunc(operation.delta || 0), 0, character.maxImpulse || 3); break;
    case 'queue-die':
      runtime.pendingDice = [...runtime.pendingDice, makeBonusDie(String(operation.source || 'Bônus'), String(operation.scope || 'any'), {effectKey:String(operation.effectKey||''), sides:Number(operation.sides)||4})].slice(-4);
      break;
    case 'consume-pending': {
      const ids = new Set(Array.isArray(operation.ids) ? operation.ids.map(String) : []);
      runtime.pendingDice = runtime.pendingDice.filter(d => !ids.has(d.id));
      break;
    }
    case 'resolve-roll': {
      const ids = new Set(Array.isArray(operation.consumedIds) ? operation.consumedIds.map(String) : []);
      runtime.pendingDice = runtime.pendingDice.filter(d => !ids.has(d.id));
      if (character.profile === 'Executor' && operation.failed === true) runtime.impulse = clamp(runtime.impulse + 1, 0, character.maxImpulse || 3);
      break;
    }
    case 'analysis-gain':
      if (runtime.analysis >= MAX_ANALYSIS) throw new Error('Marcadores de análise no máximo.');
      runtime.analysis = clamp(runtime.analysis + 2, 0, MAX_ANALYSIS);
      break;
    case 'analysis-spend':
      if (runtime.analysis < 1) throw new Error('Sem marcadores de análise.');
      runtime.analysis -= 1;
      break;
    case 'step-mod': {
      const attr = String(operation.attribute || '');
      if (!(attr in runtime.stepMods)) throw new Error('Atributo inválido.');
      runtime.stepMods[attr] = clamp(runtime.stepMods[attr] + Math.trunc(operation.delta || 0), -4, 4);
      break;
    }
    case 'step-reset': runtime.stepMods = { fisico:0, mente:0, emocao:0 }; break;
    case 'ability-boost': {
      if (!ability?.boost) throw new Error('Habilidade inválida.');
      const effectKey = `boost:${ability.id}`;
      if (hasPending(runtime, effectKey)) throw new Error(`${ability.name} já está preparado.`);
      payPd(ability.boost.cost);
      runtime.pendingDice = [...runtime.pendingDice, makeBonusDie(ability.name, ability.boost.scope, {effectKey, sides:ability.boost.sides})].slice(-4);
      break;
    }
    case 'ability-reroll':
      if (!ability?.reroll) throw new Error('Habilidade inválida.');
      if (ability.reroll.oncePerRound && runtime.readiness) throw new Error(`${ability.name} já foi usada nesta rodada.`);
      payPd(ability.reroll.cost);
      if (ability.reroll.oncePerRound) runtime.readiness = true;
      break;
    case 'ability-check':
      if (!ability?.check) throw new Error('Habilidade inválida.');
      payPd(ability.check.cost);
      break;
    case 'ability-reward':
      if (ability?.check?.reward !== 'die') throw new Error('Habilidade inválida.');
      runtime.pendingDice = [...runtime.pendingDice, makeBonusDie(ability.name, 'any', {effectKey:`reward:${ability.id}`, sides:ability.check.sides})].slice(-4);
      break;
    case 'armor-adjust': runtime.armor = clamp(runtime.armor + Math.trunc(operation.delta || 0), 0, MAX_ARMOR); break;
    case 'relation-set': {
      const other = String(operation.targetId || '');
      if (!CHARACTERS[other] || other === id) throw new Error('Personagem inválido.');
      runtime.relations = { ...runtime.relations, [other]: clamp(Math.trunc(operation.value), 0, MAX_RELATION) };
      break;
    }
    case 'ritual-save': {
      const ritual = storedRitual(operation.ritual);
      if (!ritual) throw new Error('O ritual precisa de um nome.');
      const rituals = [...(runtime.rituals || [])];
      const index = rituals.findIndex(r => r.id === ritual.id);
      if (index < 0 && rituals.length >= RITUAL_LIMITS.count) throw new Error(`Limite de ${RITUAL_LIMITS.count} rituais.`);
      if (index < 0) rituals.push(ritual); else rituals[index] = ritual;
      runtime.rituals = rituals;
      break;
    }
    case 'ritual-remove':
      runtime.rituals = (runtime.rituals || []).filter(r => r.id !== operation.ritualId);
      break;
    case 'item-save': {
      const items = equipmentList(character, runtime);
      const item = storedItem(character, operation.item);
      if (!item) throw new Error('O item precisa de um nome.');
      const id = item.ref || item.id;
      const index = items.findIndex(i => i.id === id);
      if (index < 0 && items.length >= ITEM_LIMITS.count) throw new Error(`Limite de ${ITEM_LIMITS.count} itens.`);
      if (index < 0) items.push(operation.item); else items[index] = operation.item;
      runtime.equipment = items.map(x => storedItem(character, x)).filter(Boolean);
      break;
    }
    case 'item-qty': {
      const items = equipmentList(character, runtime);
      const item = items.find(i => i.id === operation.itemId);
      if (!item || item.qty === null) throw new Error('Item inválido.');
      item.qty = clamp(item.qty + Math.trunc(operation.delta || 0), 0, ITEM_LIMITS.qty);
      runtime.equipment = items.map(x => storedItem(character, x));
      break;
    }
    case 'item-remove':
      runtime.equipment = equipmentList(character, runtime).filter(i => i.id !== operation.itemId).map(x => storedItem(character, x));
      break;
    case 'round-reset': runtime.readiness = false; break;
    case 'skill-step': {
      const key = String(operation.skill || '');
      if (!validSkillKey(key)) throw new Error('Perícia inválida.');
      const steps = clamp((runtime.skillSteps?.[key] || 0) + Math.trunc(operation.delta || 0), -5, 5);
      runtime.skillSteps = { ...runtime.skillSteps, [key]: steps };
      if (!steps) delete runtime.skillSteps[key];
      break;
    }
    case 'skill-step-reset': delete runtime.skillSteps; break;
    // Dado de pavor: entra como d6 e sobe um passo cada vez que é recebido de novo.
    case 'dread-gain': runtime.dread = runtime.dread ? stepDie(runtime.dread, 1) : 6; break;
    case 'dread-reduce':
      if (!runtime.dread || runtime.dread <= 4) throw new Error('O dado de pavor não pode diminuir mais.');
      payPd(1);
      runtime.dread = stepDie(runtime.dread, -1);
      break;
    case 'dread-embrace':
      if (!runtime.dread || runtime.dreadEmbrace) throw new Error('Não há pavor para abraçar.');
      payPd(5);
      runtime.dreadEmbrace = true;
      break;
    case 'dread-unembrace':
      if (runtime.dreadEmbrace) { runtime.pd = clamp(runtime.pd + 5, 0, character.maxPD); delete runtime.dreadEmbrace; }
      break;
    case 'dread-end': delete runtime.dread; delete runtime.dreadEmbrace; break;
    // Depois de um teste: o dado abraçado é consumido; um 1 no dado de pavor encerra o medo.
    case 'dread-resolve':
      if (operation.embraced) delete runtime.dreadEmbrace;
      else if (Number(operation.value) === 1) { delete runtime.dread; delete runtime.dreadEmbrace; }
      break;
    case 'impulse-spend-die': {
      // Gasta N espaços de Ímpeto por um dado bônus (base: 1 espaço = +d4;
      // tiers extras via ability.spendTiers em characters.js, ex.: Heitor 2 = +d10).
      const cost = clamp(Math.trunc(operation.cost ?? 1), 1, 20);
      const sides = Math.max(4, Number(operation.sides) || 4);
      if (runtime.impulse < cost) throw new Error('Ímpeto insuficiente.');
      runtime.impulse -= cost;
      runtime.pendingDice = [...runtime.pendingDice, makeBonusDie('Ímpeto', 'any', {effectKey:`impulse-${Date.now()}`, sides})].slice(-4);
      break;
    }
    case 'impulse-spend-three': {
      const attr = String(operation.attribute || '');
      if (!(attr in runtime.stepMods)) throw new Error('Atributo inválido.');
      if (runtime.impulse < 3) throw new Error('Ímpeto insuficiente.');
      runtime.impulse -= 3;
      runtime.stepMods[attr] = clamp(runtime.stepMods[attr] + 1, -4, 4);
      break;
    }
    default: throw new Error('Operação desconhecida.');
  }

  runtime.updatedAt = Date.now();
  const size = validateStateSize(state);
  if (!size.ok) throw new Error(`Estado das fichas excederia ${(size.bytes/1024).toFixed(1)} KB.`);
  return state;
}
