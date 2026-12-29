import OBR from 'https://esm.unpkg.com/@owlbear-rodeo/sdk@3.1.0';
import { CHARACTERS, SKILL_ORDER, SKILL_LABELS, stepDie } from './characters.js?v=1.8.0';
import { ROOM_STATE_KEY, SYNC_CHANNEL, CHAT_CHANNEL, SHEET_MODAL_ID, MAX_ANALYSIS, MAX_RELATION, normalizeRuntimeState, equipmentList, isAuthorized, applyOperation, validateStateSize } from './core.js?v=1.8.0';
import { rollOp2Test, reviseResult } from './roll.js?v=1.8.0';
import { publishRollEntry } from './gm-rolls.js?v=1.8.0';
import { dreadDie } from './roll-card.js?v=1.8.0';
import { renderResultCard } from './roll-card.js?v=1.8.0';

const params = new URLSearchParams(location.search);
const characterId = params.get('id') || 'alan';
const character = CHARACTERS[characterId];
const openedFromChat = params.get('from') === 'chat';
const desktopPortraitQuery = matchMedia('(min-width: 1121px)');
const state = { role:'PLAYER', playerId:'preview', party:[], roomState:normalizeRuntimeState(null), toastTimer:null, rollTimer:null, pendingMutations:new Map(), mutationQueue:Promise.resolve(), lastRoll:null, editingItem:null, editingRitual:null, closedItems:new Set() };
const $ = s => document.querySelector(s);
const attrLabel = key => key==='fisico'?'Físico':key==='mente'?'Mente':'Emoção';

function escapeHtml(value=''){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;')}
function runtime(){return state.roomState.characters[characterId]}
function toast(text){const el=$('#toast');el.textContent=text;el.classList.remove('hidden');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.classList.add('hidden'),3200)}
function dieImg(sides,cls=''){return `<img class="die-asset ${cls}" src="./assets/dice/d${Number(sides)}.png" alt="d${Number(sides)}" />`}
function inlineDie(sides=4,cls=''){return `<span class="inline-die ${cls}" aria-label="d${sides}">${dieImg(sides)}</span>`}
function mechanicDieImg(sides){const profile=character.profile.toLowerCase();return `<img class="die-asset mechanic-die-asset" src="./assets/dice/profile/${profile}/d${Number(sides)}.png" alt="d${Number(sides)}" />`}
function inlineMechanicDie(sides=4){return `<span class="inline-die mechanic-die" aria-label="d${sides}">${mechanicDieImg(sides)}</span>`}

async function writeDirect(operation){
  const meta=await OBR.room.getMetadata();
  const current=normalizeRuntimeState(meta[ROOM_STATE_KEY]);
  const next=applyOperation(current,{...operation,characterId},{playerId:state.playerId,role:state.role});
  const size=validateStateSize(next);
  if(!size.ok)throw new Error(`Estado das fichas excederia ${(size.bytes/1024).toFixed(1)} KB.`);
  await OBR.room.setMetadata({[ROOM_STATE_KEY]:next});
  state.roomState=normalizeRuntimeState(next);
  renderDynamic();
  return state.roomState;
}

function requestMutationFromGM(operation){
  const requestId=crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{state.pendingMutations.delete(requestId);reject(new Error('A alteração não foi confirmada pelo Owlbear. Tente novamente.'))},4500);
    state.pendingMutations.set(requestId,{resolve,reject,timer});
    OBR.broadcast.sendMessage(SYNC_CHANNEL,{type:'mutation',requestId,senderPlayerId:state.playerId,operation:{...operation,characterId}},{destination:'ALL'}).catch(error=>{
      clearTimeout(timer);state.pendingMutations.delete(requestId);reject(error);
    });
  });
}

function sendMutation(operation){
  const execute=async()=>{
    if(!OBR.isAvailable){state.roomState=applyOperation(state.roomState,{...operation,characterId},{playerId:state.playerId,role:'GM'});renderDynamic();return state.roomState}
    // Serialize mutations so rapid clicks cannot overwrite resource updates from the same stale state.
    if(state.role==='GM')return writeDirect(operation);
    return requestMutationFromGM(operation);
  };
  const queued=state.mutationQueue.then(execute,execute);
  state.mutationQueue=queued.catch(()=>{});
  return queued;
}

function safeMutation(operation){return sendMutation(operation).catch(error=>{toast(error?.message||String(error));return null})}

function syncPortraitAsset(){const stage=$('.portrait-stage');if(!stage||!character)return;let img=$('#portrait');if(desktopPortraitQuery.matches){if(!img){img=document.createElement('img');img.id='portrait';stage.appendChild(img)}if(img.getAttribute('src')!==character.portrait)img.src=character.portrait;img.alt=character.name}else if(img){img.remove()}}
function renderStatic(){
  document.documentElement.style.setProperty('--accent',character.accent);document.body.dataset.profile=character.profile.toLowerCase();document.body.dataset.fit=character.portraitFit||"";
  $('#name').textContent=character.name;$('#preloadName').textContent=character.name;$('#profile').textContent=character.profile;$('#occupation').textContent=character.occupation;$('#level').textContent=character.level;syncPortraitAsset();
  if(openedFromChat){const close=$('#close');close.querySelector('span').textContent='VOLTAR AO CHAT'}
}

function renderAttributes(){
  const rt=runtime();
  $('#attributes').innerHTML=Object.entries(character.attributes).map(([key,base])=>{
    const sides=stepDie(base,rt.stepMods[key]);const delta=rt.stepMods[key];
    return `<div class="attribute-card"><span class="label">${attrLabel(key)}</span><span class="attribute-die">${mechanicDieImg(sides)}</span>${delta?`<span class="step-note">${delta===1?'+ UM PASSO':delta===-1?'− UM PASSO':`${delta>0?'+':''}${delta} PASSOS`}</span>`:''}</div>`;
  }).join('');
}

// Uma perícia pode ter várias especializações (ex.: Antônio tem duas Aptidões
// com dados diferentes). O valor em characters.js pode ser um objeto s(...) ou
// um array de objetos s(...). skillEntries sempre devolve um array.
function skillEntries(key){const v=character.skills[key];return Array.isArray(v)?v:[v];}
function skillRowLabel(key,entry){const base=SKILL_LABELS[key]||key;return entry.specialization?`${base} (${entry.specialization})`:base;}

const skillKey=(key,idx)=>idx?`${key}:${idx}`:key;
function skillDie(key,entry,idx=0){const step=character.abilities.reduce((n,a)=>n+(a.skillStep?.[key]||0),0);return stepDie(stepDie(entry.die,step),runtime().skillSteps?.[skillKey(key,idx)]||0)}

function renderSkills(){
  const rt=runtime();
  $('#skills').innerHTML=SKILL_ORDER.flatMap(key=>skillEntries(key).map((skill,idx)=>{
    const attr=skill.attribute,attrSides=stepDie(character.attributes[attr],rt.stepMods[attr]);
    const label=skillRowLabel(key,skill);
    const id=skillKey(key,idx),steps=rt.skillSteps?.[id]||0,die=skillDie(key,skill,idx);
    return `<div class="skill-row">
      <span class="skill-name" title="${escapeHtml(label)}">${escapeHtml(label)}</span>
      <span class="skill-steps"><button type="button" data-step="${id}" data-delta="1" ${die>=20?'disabled':''} aria-label="Aumentar passo de ${escapeHtml(label)}">▲</button><button type="button" data-step="${id}" data-delta="-1" ${die<=4?'disabled':''} aria-label="Diminuir passo de ${escapeHtml(label)}">▼</button></span>
      <span class="die-icon-wrap">${mechanicDieImg(die)}${steps?`<i class="skill-step-badge ${steps<0?'down':''}">${steps>0?'+':''}${steps}</i>`:''}</span>
      <span class="plus">+</span>
      <span class="die-icon-wrap">${mechanicDieImg(attrSides)}</span>
      <span class="attr-name">${attrLabel(attr)}</span>
      <button class="roll-skill" data-skill="${key}" data-skill-index="${idx}">ROLAR</button>
    </div>`;
  })).join('');
  $('#skills').querySelectorAll('[data-step]').forEach(btn=>btn.addEventListener('click',()=>safeMutation({type:'skill-step',skill:btn.dataset.step,delta:Number(btn.dataset.delta)})));
  $('#skillStepReset').classList.toggle('hidden',!rt.skillSteps);
  $('#skills').querySelectorAll('[data-skill]').forEach(btn=>btn.addEventListener('click',()=>rollSkill(btn.dataset.skill,Number(btn.dataset.skillIndex)||0)));
}

function pips(value,max){return Array.from({length:max},(_,i)=>`<span class="pip ${i<value?'on':''}"></span>`).join('')}
function renderResources(){const rt=runtime();$('#pvValue').textContent=rt.pv;$('#pvMax').textContent=character.maxPV;$('#pdValue').textContent=rt.pd;$('#pdMax').textContent=character.maxPD;$('#pvPips').innerHTML=pips(rt.pv,character.maxPV);$('#pdPips').innerHTML=pips(rt.pd,character.maxPD)}

function bolts(count){return `<span class="bolt-stack" aria-label="${count} espaço${count>1?'s':''} de ímpeto">${Array.from({length:count},()=>'<i class="bolt-icon"></i>').join('')}</span>`}
function abilityCost(ability){const cost=ability.boost?.cost??ability.reroll?.cost??ability.check?.cost;return cost?`${cost} PD`:''}
function formatAbilityText(ability){
  const text=ability?.text||'';
  const highlightTerms=[...(ability?.highlights||[])].sort((a,b)=>b.length-a.length);
  const highlightOnce=new Set((ability?.highlightOnce||[]).map(x=>String(x).toLocaleLowerCase('pt-BR')));
  const seenHighlights=new Map();
  const escapeRegex=value=>String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const termPattern=value=>`\\b${escapeRegex(value)}\\b`;
  const parts=[
    'dois dados d(?:4|6|8|10|12|20)',
    '\\+?2d(?:4|6|8|10|12|20)',
    '\\+?d(?:4|6|8|10|12|20)',
    ...highlightTerms.map(termPattern)
  ];
  const pattern=new RegExp(`(${parts.join('|')})`,'gi');
  let out='',last=0;
  for(const match of text.matchAll(pattern)){
    out+=escapeHtml(text.slice(last,match.index));const token=match[0];
    const dieMatch=token.match(/d(4|6|8|10|12|20)/i);
    if(dieMatch){
      const sides=Number(dieMatch[1]);
      const pair=/^\+?(?:dois dados|2d)/i.test(token);
      if(token.startsWith('+'))out+='<strong class="mechanic mechanic-symbol">+</strong>';
      out+=inlineMechanicDie(sides)+(pair?inlineMechanicDie(sides):'');
    } else {
      const key=token.toLocaleLowerCase('pt-BR');const seen=seenHighlights.get(key)||0;seenHighlights.set(key,seen+1);
      out+=highlightOnce.has(key)&&seen>0?escapeHtml(token):`<strong class="mechanic">${escapeHtml(token)}</strong>`;
    }
    last=match.index+token.length;
  }
  out+=escapeHtml(text.slice(last));return out;
}

function benefitButton(label,attrs=''){return `<button ${attrs}>${label}</button>`}
// Tiers padrão de gasto de Ímpeto (regras base). Um personagem pode sobrescrever
// via ability.spendTiers em characters.js. kind: 'die' (+dado), 'step' (+1 passo
// num atributo, sempre 3 espaços), 'action' (ação extra, só desconta Ímpeto).
const DEFAULT_IMPULSE_TIERS=[{cost:1,kind:'die',sides:4},{cost:3,kind:'step'}];
function stepAttrWord(a){return a==='fisico'?'FÍSICO':a==='mente'?'MENTE':'EMOÇÃO';}

function abilityActions(ability){
  const rt=runtime();
  const id=escapeHtml(ability.id);
  if(ability.boost){
    const active=rt.pendingDice.some(d=>d.effectKey===`boost:${ability.id}`);
    const off=active||rt.pd<ability.boost.cost;
    return `<div class="ability-actions">${benefitButton(`+${inlineMechanicDie(ability.boost.sides)} ${ability.boost.label}`,off?'disabled aria-disabled="true"':`data-boost="${id}"`)}</div>`;
  }
  if(ability.check) return `<div class="ability-actions"><button data-check="${id}" ${rt.pd<ability.check.cost?'disabled':''}>FAZER TESTE · DT ${ability.check.dt}</button></div>`;
  if(ability.reroll){
    if(!ability.reroll.oncePerRound)return '<p class="ability-hint">Use os botões no resultado da rolagem.</p>';
    if(rt.readiness)return `<div class="ability-actions"><button class="danger-action" data-action="round-reset">USADA · NOVA RODADA</button></div>`;
    return `<div class="ability-actions"><button data-ally="${id}" ${rt.pd<ability.reroll.cost?'disabled':''}>USAR NO TESTE DE UM ALIADO</button></div><p class="ability-hint">No seu teste, use os botões no resultado.</p>`;
  }
  if(ability.tracker==='analysis'){
    return `<div class="ability-actions"><span class="analysis-count">MARCADORES ${rt.analysis}/${MAX_ANALYSIS}</span><button data-action="analysis-gain" ${rt.analysis>=MAX_ANALYSIS?'disabled':''}>GASTAR AÇÃO · +2</button></div>`;
  }
  if(ability.id==='impeto'){
    const max=character.maxImpulse||3;
    const tiers=(Array.isArray(ability.spendTiers)&&ability.spendTiers.length)?ability.spendTiers:DEFAULT_IMPULSE_TIERS;
    const slots=Array.from({length:max},(_,i)=>i+1).map(n=>`<button class="impulse-slot ${rt.impulse>=n?'on':''}" data-impulse="${n}" aria-label="Ímpeto ${n}"></button>`).join('');
    const buttons=tiers.map(t=>{
      const cost=Math.max(1,Number(t.cost)||1);
      if(t.kind==='step'){
        return ['fisico','mente','emocao'].map(a=>`<button class="impulse-cost" data-impulse-three="${a}" ${rt.impulse<3?'disabled':''}>${bolts(3)}<span><strong class="impulse-step-phrase">+ UM PASSO</strong> ${stepAttrWord(a)}</span></button>`).join('');
      }
      const sides=Math.max(4,Number(t.sides)||4);
      return `<button class="impulse-cost" data-impulse-die="${sides}" data-impulse-cost="${cost}" ${rt.impulse<cost?'disabled':''}>${bolts(cost)}<span>+${inlineMechanicDie(sides)} NO TESTE</span></button>`;
    }).join('');
    const reset=Object.values(rt.stepMods).some(Boolean)?'<button data-action="step-reset">ENCERRAR AUMENTOS DE PASSO</button>':'';
    return `<div class="impulse">${slots}</div><div class="ability-actions impulse-actions">${buttons}${reset}</div>`;
  }
  return '';
}

const openAttr=key=>`data-key="${escapeHtml(key)}" ${state.closedItems.has(key)?'':'open'}`;
function trackOpen(root){root.querySelectorAll('details[data-key]').forEach(el=>el.addEventListener('toggle',()=>state.closedItems[el.open?'delete':'add'](el.dataset.key)))}

function renderAbilities(){
  $('#abilities').innerHTML=character.abilities.map(a=>{const cost=abilityCost(a);return `<details class="ability-card ability-${escapeHtml(a.id)}" ${openAttr('ability:'+a.id)}><summary class="ability-title"><h2>${escapeHtml(a.name)}</h2>${cost?`<span class="ability-cost">${cost}</span>`:''}</summary><p>${formatAbilityText(a)}</p>${abilityActions(a)}</details>`}).join('');
  trackOpen($('#abilities'));
  $('#abilities').querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>handleAbility(btn.dataset.action)));
  $('#abilities').querySelectorAll('[data-impulse]').forEach(btn=>btn.addEventListener('click',()=>{const n=Number(btn.dataset.impulse);const current=runtime().impulse;safeMutation({type:'impulse-set',value:current>=n?n-1:n})}));
  $('#abilities').querySelectorAll('[data-impulse-three]').forEach(btn=>btn.addEventListener('click',()=>safeMutation({type:'impulse-spend-three',attribute:btn.dataset.impulseThree})));
  $('#abilities').querySelectorAll('[data-impulse-die]').forEach(btn=>btn.addEventListener('click',()=>safeMutation({type:'impulse-spend-die',sides:Number(btn.dataset.impulseDie),cost:Number(btn.dataset.impulseCost)})));
  $('#abilities').querySelectorAll('[data-boost]').forEach(btn=>btn.addEventListener('click',()=>safeMutation({type:'ability-boost',abilityId:btn.dataset.boost}).then(ok=>{if(ok)toast('BÔNUS PREPARADO.')})));
  $('#abilities').querySelectorAll('[data-check]').forEach(btn=>btn.addEventListener('click',()=>runCheck(btn.dataset.check)));
  $('#abilities').querySelectorAll('[data-ally]').forEach(btn=>btn.addEventListener('click',()=>safeMutation({type:'ability-reroll',abilityId:btn.dataset.ally}).then(ok=>{if(ok)toast('PD GASTOS · O ALIADO ROLA UM DADO DE NOVO.')})));
}

function renderDread(){
  const rt=runtime(),sides=rt.dread,box=$('#dread');
  box.classList.toggle('active',Boolean(sides));
  box.innerHTML=!sides
    ?'<button type="button" class="dread-gain" data-dread="dread-gain">☠ RECEBER DADO DE PAVOR</button>'
    :`<div class="dread-head">${dreadDie(sides,sides,'dread-big')}<div><strong>PAVOR d${sides}</strong><span>${rt.dreadEmbrace?'Abraçado: entra como bônus no próximo teste.':'Rola junto em todo teste e anula os dados menores que ele. Termina se sair 1.'}</span></div></div>
      <div class="dread-actions">
        <button type="button" data-dread="dread-reduce" ${sides<=4||rt.pd<1||rt.dreadEmbrace?'disabled':''}>CONTROLAR · 1 PD<small>diminui um passo</small></button>
        ${rt.dreadEmbrace?'<button type="button" data-dread="dread-unembrace">DESFAZER<small>devolve os 5 PD</small></button>':`<button type="button" data-dread="dread-embrace" ${rt.pd<5?'disabled':''}>ABRAÇAR · 5 PD<small>vira dado bônus</small></button>`}
        <button type="button" data-dread="dread-gain" ${sides>=20?'disabled':''}>RECEBI DE NOVO<small>aumenta um passo</small></button>
        <button type="button" data-dread="dread-end">ENCERRAR<small>remove o efeito</small></button>
      </div>`;
  box.querySelectorAll('[data-dread]').forEach(btn=>btn.addEventListener('click',()=>{if(btn.dataset.dread==='dread-end'&&!confirm('Remover o dado de pavor?'))return;safeMutation({type:btn.dataset.dread})}));
}

function pendingGroup(diceMarkup,label){return `<span class="pending-group"><span class="pending-dice">${diceMarkup}</span><span class="pending-label">${label}</span></span>`}
function renderPending(){
  const rt=runtime(),chips=[];const seen=new Set();
  for(const d of rt.pendingDice){
    const key=d.effectKey||`${d.source}:${d.scope}`;if(seen.has(key))continue;seen.add(key);
    chips.push(`<div class="pending-chip"><b>${escapeHtml(d.source).toUpperCase()}</b><span class="separator">·</span>${pendingGroup(`+${inlineMechanicDie(d.sides)}`,d.scope!=='any'?`NO PRÓXIMO TESTE ${attrLabel(d.scope).toUpperCase()}`:'NO PRÓXIMO TESTE')}</div>`)
  }
  if(rt.analysis)chips.push(`<div class="pending-chip"><b>ANÁLISE</b><span class="separator">·</span><span class="pending-label">${rt.analysis} MARCADOR${rt.analysis>1?'ES':''}</span></div>`);
  if(rt.readiness)chips.push('<div class="pending-chip"><b>PRONTIDÃO USADA</b><span class="separator">·</span><span class="pending-label">NESTA RODADA</span></div>');
  if(!chips.length)chips.push('<div class="pending-chip empty">SEM EFEITOS TEMPORÁRIOS</div>');
  const markup=chips.join('');
  $('#pending').innerHTML=markup;
  const mobile=$('#pendingMobile');if(mobile)mobile.innerHTML=markup;
}

// O formulario fica fora de #items para nao perder o que foi digitado quando a sala atualiza.
function renderEquipment(){
  const rt=runtime(),query=$('#itemSearch').value.trim().toLocaleLowerCase('pt-BR');
  $('#armorValue').textContent=rt.armor;
  const all=equipmentList(character,rt);
  const items=all.filter(i=>`${i.name} ${i.text}`.toLocaleLowerCase('pt-BR').includes(query));
  $('#items').innerHTML=items.map(i=>{
    const id=escapeHtml(i.id);
    const qty=i.qty===null?'':`<div class="item-qty"><button type="button" data-qty="-1" data-item="${id}" aria-label="Diminuir quantidade" ${i.qty<=0?'disabled':''}>−</button><b>${i.qty}</b><button type="button" data-qty="1" data-item="${id}" aria-label="Aumentar quantidade">+</button></div>`;
    return `<details class="item-card" data-id="${id}" ${state.closedItems.has(i.id)?'':'open'}><summary>${escapeHtml(i.name)}</summary>${qty}${i.text?`<p>${escapeHtml(i.text)}</p>`:''}<div class="item-buttons"><button type="button" data-edit="${id}">EDITAR</button><button type="button" data-remove="${id}">REMOVER</button></div></details>`;
  }).join('')||`<p class="ability-hint">${all.length?'Nenhum item encontrado.':'Nenhum equipamento ainda.'}</p>`;
  $('#items').querySelectorAll('details').forEach(el=>el.addEventListener('toggle',()=>state.closedItems[el.open?'delete':'add'](el.dataset.id)));
  $('#items').querySelectorAll('[data-qty]').forEach(btn=>btn.addEventListener('click',()=>safeMutation({type:'item-qty',itemId:btn.dataset.item,delta:Number(btn.dataset.qty)})));
  $('#items').querySelectorAll('[data-edit]').forEach(btn=>btn.addEventListener('click',()=>openItemForm(all.find(i=>i.id===btn.dataset.edit))));
  $('#items').querySelectorAll('[data-remove]').forEach(btn=>btn.addEventListener('click',()=>{const item=all.find(i=>i.id===btn.dataset.remove);if(confirm(`Remover "${item.name}"?`))safeMutation({type:'item-remove',itemId:item.id})}));
}
function openItemForm(item=null){
  const form=$('#itemForm');state.editingItem=item?.id||null;
  form.elements.name.value=item?.name||'';form.elements.text.value=item?.text||'';form.elements.qty.value=item?.qty??'';
  form.classList.remove('hidden');$('#itemNew').classList.add('hidden');form.elements.name.focus();
}
function closeItemForm(){state.editingItem=null;$('#itemForm').classList.add('hidden');$('#itemNew').classList.remove('hidden')}
function setupEquipment(){
  document.querySelectorAll('[data-tab]').forEach(tab=>tab.addEventListener('click',()=>{
    document.querySelectorAll('[data-tab]').forEach(t=>{const on=t===tab;t.setAttribute('aria-selected',String(on));$(`#${t.dataset.tab}`).classList.toggle('hidden',!on)});
  }));
  document.querySelectorAll('[data-armor]').forEach(btn=>btn.addEventListener('click',()=>safeMutation({type:'armor-adjust',delta:Number(btn.dataset.armor)})));
  $('#itemSearch').addEventListener('input',renderEquipment);
  $('#itemNew').addEventListener('click',()=>openItemForm());
  $('#itemCancel').addEventListener('click',closeItemForm);
  $('#itemForm').addEventListener('submit',async event=>{
    event.preventDefault();
    const f=event.target.elements;
    const item={id:state.editingItem||`item-${Date.now().toString(36)}`,name:f.name.value,text:f.text.value,qty:f.qty.value===''?null:Number(f.qty.value)};
    if(await safeMutation({type:'item-save',item})){closeItemForm();toast('ITEM SALVO.')}
  });
}

const RELATION_GRADES=[null,
  {name:'Afinidade',effect:'+1d6 · 2d4 PD'},
  {name:'Vínculo',effect:'+1d8 · 2d4 PD'},
  {name:'Devoção',effect:'+1d12 · 2d6 PD · ação extra'}];
// quem aplica a mudanca de um jogador e o navegador do mestre: se ele nao conhece a operacao, esta desatualizado
function mutationError(message){return message==='Operação desconhecida.'?'O mestre está com uma versão antiga. Peça para recarregar o Owlbear (Ctrl+F5).':message}
function renderRelations(){
  const rt=runtime();
  $('#relationCards').innerHTML=Object.values(CHARACTERS).filter(c=>c.id!==characterId).map(c=>{
    const level=rt.relations?.[c.id]||0;
    const dots=Array.from({length:MAX_RELATION},(_,i)=>i+1).map(n=>`<button type="button" class="relation-dot ${level>=n?'on':''}" data-relation="${c.id}" data-level="${n}" aria-pressed="${level>=n}" aria-label="Relação ${n} com ${escapeHtml(c.name)}"></button>`).join('');
    return `<article class="relation-card"><img src="${c.token}" alt="" /><h3>${escapeHtml(c.name)}</h3><span>${level?RELATION_GRADES[level].name:'Sem relação'}</span><div class="relation-dots">${dots}</div>${level?`<small>${RELATION_GRADES[level].effect}</small>`:''}</article>`;
  }).join('');
  // clicar no ultimo circulo marcado desmarca ele
  $('#relationCards').querySelectorAll('[data-relation]').forEach(btn=>btn.addEventListener('click',()=>{const id=btn.dataset.relation,n=Number(btn.dataset.level),current=runtime().relations?.[id]||0;safeMutation({type:'relation-set',targetId:id,value:current===n?n-1:n})}));
}

// Mesmo visual das habilidades; o formulario fica fora da lista para nao perder o que foi digitado.
function renderRituals(){
  const rituals=runtime().rituals||[];
  $('#ritualList').innerHTML=rituals.map(r=>{const id=escapeHtml(r.id);return `<details class="ability-card" ${openAttr('ritual:'+r.id)}><summary class="ability-title"><h2>${escapeHtml(r.name)}</h2></summary><p>${formatAbilityText(r)}</p><div class="item-buttons"><button type="button" data-ritual-edit="${id}">EDITAR</button><button type="button" data-ritual-remove="${id}">REMOVER</button></div></details>`}).join('')||'<p class="ability-hint">Nenhum ritual ainda.</p>';
  trackOpen($('#ritualList'));
  $('#ritualList').querySelectorAll('[data-ritual-edit]').forEach(btn=>btn.addEventListener('click',()=>openRitualForm(rituals.find(r=>r.id===btn.dataset.ritualEdit))));
  $('#ritualList').querySelectorAll('[data-ritual-remove]').forEach(btn=>btn.addEventListener('click',()=>{const ritual=rituals.find(r=>r.id===btn.dataset.ritualRemove);if(confirm(`Remover "${ritual.name}"?`))safeMutation({type:'ritual-remove',ritualId:ritual.id})}));
}
function openRitualForm(ritual=null){
  const form=$('#ritualForm');state.editingRitual=ritual?.id||null;
  form.elements.name.value=ritual?.name||'';form.elements.text.value=ritual?.text||'';
  form.classList.remove('hidden');$('#ritualNew').classList.add('hidden');form.elements.name.focus();
}
function closeRitualForm(){state.editingRitual=null;$('#ritualForm').classList.add('hidden');$('#ritualNew').classList.remove('hidden')}
function setupRituals(){
  $('#ritualNew').addEventListener('click',()=>openRitualForm());
  $('#ritualCancel').addEventListener('click',closeRitualForm);
  $('#ritualForm').addEventListener('submit',async event=>{
    event.preventDefault();
    const f=event.target.elements;
    const ritual={id:state.editingRitual||`ritual-${Date.now().toString(36)}`,name:f.name.value,text:f.text.value};
    if(await safeMutation({type:'ritual-save',ritual})){closeRitualForm();toast('RITUAL SALVO.')}
  });
}

function renderDynamic(){if(!character)return;renderAttributes();renderSkills();renderResources();renderDread();renderAbilities();renderRituals();renderEquipment();renderRelations();renderPending();renderRoll()}
function render(){if(!character){$('#unauthorized').textContent='Personagem inexistente.';$('#unauthorized').classList.remove('hidden');return}renderStatic();const auth=!OBR.isAvailable||isAuthorized(state.roomState,characterId,state.playerId,state.role);$('#unauthorized').classList.toggle('hidden',auth);$('#sheetBody').classList.toggle('hidden',!auth);if(auth)renderDynamic()}

async function handleAbility(action){
  if(action==='analysis-gain'&&await safeMutation({type:'analysis-gain'}))toast('MARCADORES DE ANÁLISE RECEBIDOS.');
  if(action==='round-reset')await safeMutation({type:'round-reset'});
  if(action==='step-reset')await safeMutation({type:'step-reset'});
}

// ----- resultado da rolagem e o que ainda pode mexer nele -----
function rollTools(){
  const roll=state.lastRoll,rt=runtime(),result=roll.result,rows=[],extras=[];
  const analysis=rt.analysis>0&&character.abilities.some(a=>a.tracker==='analysis');
  const rerolls=character.abilities.filter(a=>a.reroll&&!roll.used.has(a.id)&&rt.pd>=a.reroll.cost&&!(a.reroll.oncePerRound&&rt.readiness));
  for(const die of result.dice){
    const buttons=[];
    if(analysis)buttons.push(`<button data-nudge="-1" data-die="${die.index}" ${die.value<=1?'disabled':''}>−1</button><button data-nudge="1" data-die="${die.index}" ${die.value>=die.sides?'disabled':''}>+1</button>`);
    for(const a of rerolls)if(!(a.reroll.notOne&&die.value===1)&&!(a.reroll.skill&&a.reroll.skill!==roll.skill)&&!(a.reroll.below&&die.value>=a.reroll.below))buttons.push(`<button data-reroll="${escapeHtml(a.id)}" data-die="${die.index}">↻ ${escapeHtml(a.name)} · ${a.reroll.cost} PD</button>`);
    if(buttons.length)rows.push(`<div class="roll-tool-row"><span>${escapeHtml(die.source)} · <b>${die.value}</b></span>${buttons.join('')}</div>`);
  }
  const skillDice=result.dice.find(d=>d.kind==='skill'),attrDice=result.dice.find(d=>d.kind==='attribute');
  for(const a of character.abilities){
    if(a.critStep?.skill===roll.skill&&!result.criticalSuccess&&!result.criticalFailure&&skillDice.value>=6&&attrDice.value===skillDice.value+1)extras.push(`<button data-crit="${escapeHtml(a.id)}">${escapeHtml(a.name).toUpperCase()} · CRÍTICO</button>`);
    if(a.testBonus&&!roll.used.has(a.id))extras.push(`<button data-testbonus="${escapeHtml(a.id)}">${escapeHtml(a.testBonus.label)}</button>`);
  }
  if(roll.check?.check.reward==='die'&&result.success&&!roll.used.has('reward'))extras.push(`<button data-reward>PEGAR +d${roll.check.check.sides} DE BÔNUS</button>`);
  if(extras.length)rows.push(`<div class="roll-tool-row">${extras.join('')}</div>`);
  if(analysis)rows.unshift(`<div class="roll-tool-head">MARCADORES DE ANÁLISE: ${rt.analysis}</div>`);
  return rows.length?`<div class="roll-tools">${rows.join('')}</div>`:'';
}

function renderRoll(){
  const el=$('#rollResult'),roll=state.lastRoll;
  if(!roll)return;
  const action='<button class="delete" data-close-roll aria-label="Fechar resultado" title="Fechar">×</button>';
  const tools=rollTools();
  el.innerHTML=renderResultCard({result:roll.result,authorName:character.name,accent:character.accent,createdAt:roll.result.createdAt,actionHtml:action})+tools;
  el.classList.remove('hidden');
  el.querySelector('[data-close-roll]').addEventListener('click',closeRoll);
  el.querySelectorAll('[data-nudge]').forEach(btn=>btn.addEventListener('click',()=>nudgeDie(Number(btn.dataset.die),Number(btn.dataset.nudge))));
  el.querySelectorAll('[data-reroll]').forEach(btn=>btn.addEventListener('click',()=>rerollDie(Number(btn.dataset.die),btn.dataset.reroll)));
  el.querySelectorAll('[data-testbonus]').forEach(btn=>btn.addEventListener('click',()=>addTestBonus(btn.dataset.testbonus)));
  el.querySelector('[data-crit]')?.addEventListener('click',event=>{const id=event.target.dataset.crit;changeRoll(null,{critical:true,note:character.abilities.find(a=>a.id===id).name.toUpperCase()},id)});
  el.querySelector('[data-reward]')?.addEventListener('click',takeReward);
  // some sozinho so quando nao ha nada para decidir
  clearTimeout(state.rollTimer);if(!tools)state.rollTimer=setTimeout(closeRoll,9000);
}
function closeRoll(){state.lastRoll=null;clearTimeout(state.rollTimer);$('#rollResult').classList.add('hidden')}

function withHeal(result,check){
  if(check?.check.reward!=='heal')return result;
  const extra=character.abilities.reduce((n,a)=>n+(a.healBonus||0),0);
  return {...result,heal:result.success?result.ra+extra:0};
}
function publishRoll(){
  const roll=state.lastRoll;
  const entry={id:roll.id,type:'test',createdAt:roll.result.createdAt,authorId:state.playerId,authorName:character.name,characterId:character.id,accent:character.accent,result:roll.result};
  publishRollEntry(OBR,CHAT_CHANNEL,entry,state.role==='GM').sent.catch(()=>{});
}
// trava enquanto a mudanca e confirmada, para um clique duplo nao gastar duas vezes
async function changeRoll(operation,change,usedKey){
  const roll=state.lastRoll;
  if(!roll||roll.busy)return;
  roll.busy=true;
  try{
    if(usedKey)roll.used.add(usedKey);
    if(operation)await sendMutation(operation);
    if(change){roll.result=withHeal(reviseResult(roll.result,change),roll.check);if(state.lastRoll===roll)publishRoll()}
  }catch(error){if(usedKey)roll.used.delete(usedKey);toast(error?.message||String(error))}
  finally{roll.busy=false;renderRoll()}
}
function dieAt(index){return state.lastRoll?.result.dice.find(d=>d.index===index)}
function nudgeDie(index,delta){
  const die=dieAt(index);if(!die)return;
  changeRoll({type:'analysis-spend'},{index,value:die.value+delta,note:`ANÁLISE ${delta>0?'+1':'−1'} · ${die.source}`});
}
function rerollDie(index,abilityId){
  const die=dieAt(index),ability=character.abilities.find(a=>a.id===abilityId);if(!die||!ability)return;
  const value=rollOp2Test({dice:[die]}).dice[0].value;
  changeRoll({type:'ability-reroll',abilityId},{index,value,note:`${ability.name.toUpperCase()}: ${die.value} → ${value}`},abilityId);
}
function addTestBonus(abilityId){
  const ability=character.abilities.find(a=>a.id===abilityId);
  changeRoll(null,{addBonus:ability.testBonus.value,note:ability.name.toUpperCase()},abilityId);
}
function takeReward(){changeRoll({type:'ability-reward',abilityId:state.lastRoll.check.id},null,'reward')}

async function runCheck(abilityId){
  const ability=character.abilities.find(a=>a.id===abilityId);
  if(!await safeMutation({type:'ability-check',abilityId}))return;
  await rollSkill(ability.check.skill,0,ability);
}

async function rollSkill(key,idx=0,check=null){
  const entries=skillEntries(key);const skill=entries[idx]||entries[0];if(!skill)return;
  const rt=runtime(),attr=skill.attribute,attrSides=stepDie(character.attributes[attr],rt.stepMods[attr]);
  const skillLabel=skillRowLabel(key,skill);
  // Mandatory attribute-scoped bonuses take priority when the four-die limit is reached.
  const compatible=rt.pendingDice.filter(d=>d.scope==='any'||d.scope===attr);
  // pavor abraçado: vira um dado bônus deste teste e ocupa uma das vagas de bônus
  const embraced=Boolean(rt.dreadEmbrace);
  const eligible=[...compatible.filter(d=>d.scope===attr),...compatible.filter(d=>d.scope==='any')].slice(0,embraced?1:2);
  const dice=[{sides:skillDie(key,skill,idx),source:skillLabel,kind:'skill'},{sides:attrSides,source:attrLabel(attr),kind:'attribute'},...eligible.map(d=>({sides:d.sides,source:d.source,kind:'bonus'}))];
  if(embraced)dice.push({sides:rt.dread,source:'Pavor abraçado',kind:'dread-bonus'});
  const label=check?`${check.name} · ${skillLabel}`:`${skillLabel} + ${attrLabel(attr)}`;
  const result=withHeal(rollOp2Test({dice,dt:check?check.check.dt:state.roomState.testDt,label,dread:embraced?0:rt.dread}),check);
  const dreadEnds=result.dread?.value===1;
  state.lastRoll={id:crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`,skill:key,result,check,used:new Set(),busy:false};
  renderRoll();
  publishRoll();
  const consumedIds=eligible.map(d=>d.id);
  const failed=result.success===false;
  if(consumedIds.length||failed){
    try{await sendMutation({type:'resolve-roll',consumedIds,failed})}
    catch(error){toast(`ROLAGEM FEITA · ${error?.message||'NÃO FOI POSSÍVEL ATUALIZAR OS EFEITOS.'}`)}
  }
  if(embraced||dreadEnds){
    const ok=await safeMutation({type:'dread-resolve',embraced,value:result.dread?.value});
    if(ok&&dreadEnds)toast('VOCÊ VENCEU O PAVOR.');
  }
}

function setPreloadProgress(value,complete=false){
  const bar=$('#preloadProgress');if(!bar)return;
  const pct=Math.max(0,Math.min(100,Math.round(Number(value)||0)));
  bar.setAttribute('aria-valuenow',String(pct));bar.querySelector('span').style.width=`${pct}%`;
  bar.classList.toggle('complete',complete||pct>=100);
}
function preloadImage(src){return new Promise(resolve=>{const img=new Image();img.onload=img.onerror=()=>resolve();img.src=src})}
async function preloadCharacterAssets(){
  if(!character)return;
  const profile=character.profile.toLowerCase();
  const urls=[character.portrait,character.token,'./assets/ui/community-license.png',...([4,6,8,10,12,20].map(s=>`./assets/dice/profile/${profile}/d${s}.png`))];
  await Promise.all(urls.map(preloadImage));
}
function dismissPreloader(){setPreloadProgress(100,true);setTimeout(()=>{const el=$('#preloader');if(!el)return;el.classList.add('hide');setTimeout(()=>el.remove(),360)},260)}
async function closeSheet(){if(!OBR.isAvailable){history.back();return}try{await OBR.modal.close(SHEET_MODAL_ID)}catch{history.back()}}
async function setup(){
  desktopPortraitQuery.addEventListener?.('change',syncPortraitAsset);
  $('#close').addEventListener('click',closeSheet);
  setupEquipment();
  setupRituals();
  $('#skillStepReset').addEventListener('click',()=>safeMutation({type:'skill-step-reset'}));
  document.querySelectorAll('[data-res]').forEach(btn=>btn.addEventListener('click',()=>safeMutation({type:'adjust-resource',resource:btn.dataset.res,delta:Number(btn.dataset.delta)})));
  renderStatic();setPreloadProgress(18);
  await Promise.all([document.fonts?.ready||Promise.resolve(),preloadCharacterAssets()]);setPreloadProgress(72);
  if(!OBR.isAvailable){render();dismissPreloader();return}
  await new Promise(resolve=>OBR.onReady(resolve));setPreloadProgress(84);
  [state.role,state.party]=await Promise.all([OBR.player.getRole(),OBR.party.getPlayers()]);state.playerId=OBR.player.id;
  const meta=await OBR.room.getMetadata();state.roomState=normalizeRuntimeState(meta[ROOM_STATE_KEY]);setPreloadProgress(94);render();dismissPreloader();
  OBR.room.onMetadataChange(meta=>{if(meta[ROOM_STATE_KEY]){state.roomState=normalizeRuntimeState(meta[ROOM_STATE_KEY]);render()}});
  OBR.party.onChange(p=>{state.party=p;renderDynamic()});
  OBR.broadcast.onMessage(SYNC_CHANNEL,event=>{
    const d=event.data||{};
    if(d.type!=='mutation-result')return;
    const pending=state.pendingMutations.get(d.requestId);
    if(d.ok&&d.state){state.roomState=normalizeRuntimeState(d.state);renderDynamic()}
    if(!pending){if(!d.ok&&d.error)toast(mutationError(d.error));return}
    clearTimeout(pending.timer);state.pendingMutations.delete(d.requestId);
    if(d.ok)pending.resolve(state.roomState);
    else{const error=new Error(mutationError(d.error)||'Não foi possível atualizar a ficha.');toast(error.message);pending.reject(error)}
  });
}
setup().catch(e=>{console.error(e);toast(e.message||String(e));dismissPreloader()});
