import OBR from 'https://esm.unpkg.com/@owlbear-rodeo/sdk@3.1.0';
import { CHARACTERS, stepDie } from './characters.js?v=1.7.0';
import { ROOM_STATE_KEY, SHEET_MODAL_ID, applyOperation, normalizeRuntimeState, validateStateSize, assignedCharacterId, CHAT_CHANNEL } from './core.js?v=1.7.0';
import { mountMonsters } from './monsters.js?v=1.7.0';
import { publishRollEntry } from './gm-rolls.js?v=1.7.0';

const content = document.querySelector('#content');
const notice = document.querySelector('#notice');
const roleBadge = document.querySelector('#roleBadge');
const closeChatModal = document.querySelector('#closeChatModal');
const versionEl = document.querySelector('#version');
const params = new URLSearchParams(location.search);
const openedFromChat = params.get('from') === 'chat';
const parentModalId = params.get('modalId') || 'io.github.kevinaraujo22.ordem2ext.chat/open-fichas';
const state = { role:'PLAYER', playerId:'', party:[], roomState:normalizeRuntimeState(null) };

function escapeHtml(value=''){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;')}
function showNotice(text){notice.textContent=text;notice.classList.remove('hidden');setTimeout(()=>notice.classList.add('hidden'),3200)}
function profileDieImg(profile,sides,cls=''){return `<img class="die-asset ${cls}" src="./assets/dice/profile/${String(profile).toLowerCase()}/d${Number(sides)}.png" alt="d${Number(sides)}" />`}
function pips(value,max,type='pv'){return `<div class="mini-pips ${type}">${Array.from({length:max},(_,i)=>`<span class="mini-pip ${i<value?'on':''}"></span>`).join('')}</div>`}

async function loadVersion(){try{const m=await fetch('./manifest.json',{cache:'no-store'}).then(r=>r.json());versionEl.textContent=`v${m.version} · ${m.name || 'FICHAS DA MESA'}`}catch{}}
async function loadRoomState(){const meta=await OBR.room.getMetadata();state.roomState=normalizeRuntimeState(meta[ROOM_STATE_KEY])}
async function saveRoomState(next){const size=validateStateSize(next);if(!size.ok)throw new Error(`Estado excederia ${(size.bytes/1024).toFixed(1)} KB.`);await OBR.room.setMetadata({[ROOM_STATE_KEY]:next});state.roomState=normalizeRuntimeState(next)}
async function assignCharacter(characterId,playerId){if(state.role!=='GM')return;const next=normalizeRuntimeState(state.roomState);for(const id of Object.keys(CHARACTERS)){if(next.assignments[id]?.playerId===playerId&&playerId)delete next.assignments[id]}if(!playerId)delete next.assignments[characterId];else{const p=state.party.find(x=>x.id===playerId);next.assignments[characterId]={playerId,playerName:p?.name||'Jogador'}}await saveRoomState(next);render()}
// URL absoluta derivada de onde o popover esta rodando (funciona em GitHub Pages
// de projeto, subpasta, ou raiz -- o Owlbear nao resolve caminhos relativos aqui).
async function openSheet(id){const url=new URL(`sheet.html?id=${encodeURIComponent(id)}${openedFromChat?'&from=chat':''}`,location.href).href;await OBR.modal.open({id:SHEET_MODAL_ID,url,fullScreen:true})}
async function closeToChat(){if(!OBR.isAvailable){history.back();return}try{await OBR.modal.close(parentModalId)}catch{history.back()}}

function playerOptions(currentId=''){
  const players=state.party.filter(p=>p.role==='PLAYER');let html='<option value="">Não atribuído</option>';const current=Object.values(state.roomState.assignments||{}).find(a=>a.playerId===currentId);
  if(currentId&&!players.some(p=>p.id===currentId))html+=`<option value="${escapeHtml(currentId)}">${escapeHtml(current?.playerName||'Jogador desconectado')} (offline)</option>`;
  for(const p of players)html+=`<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`;return html;
}

function levelBadge(level){return `<span class="level-inline"><span>NÍVEL</span><b>${level}</b></span>`}

function renderGM(){
  const cards=Object.values(CHARACTERS).map(c=>{
    const assignment=state.roomState.assignments?.[c.id],rt=state.roomState.characters[c.id];
    const attrs=Object.entries(c.attributes).map(([key,base])=>{
      const sides=stepDie(base,rt.stepMods?.[key]||0);
      return `<div class="stat"><span>${key==='fisico'?'FÍSICO':key==='mente'?'MENTE':'EMOÇÃO'}</span><strong class="stat-die">${profileDieImg(c.profile,sides)}</strong></div>`;
    }).join('');
    return `<article class="player-sheet-card gm-preview-card" style="--accent:${c.accent}">
      <div class="player-top"><div class="player-portrait"><img src="${c.token}" alt="${escapeHtml(c.name)}" /></div><div class="player-info"><div class="player-identity"><div class="player-name-row"><h2>${escapeHtml(c.name)}</h2></div><div class="bigmeta"><span class="player-profile">${escapeHtml(c.profile)}</span><span class="meta-dot">•</span><span class="player-occupation">${escapeHtml(c.occupation)}</span><span class="meta-dot">•</span>${levelBadge(c.level)}</div></div><div class="stats">${attrs}</div></div></div>
      <div class="mini-resources"><div class="mini-resource"><div class="mini-resource-head"><span class="mini-tag">PV</span><strong>${rt.pv}/${c.maxPV}</strong></div>${pips(rt.pv,c.maxPV,'pv')}</div><div class="mini-resource"><div class="mini-resource-head"><span class="mini-tag">PD</span><strong>${rt.pd}/${c.maxPD}</strong></div>${pips(rt.pd,c.maxPD,'pd')}</div></div>
      <div class="gm-preview-controls"><label class="gm-assignment-label"><span>JOGADOR</span><select data-assign="${c.id}" aria-label="Atribuir ${escapeHtml(c.name)}">${playerOptions(assignment?.playerId||'')}</select></label><button class="primary-open gm-open" data-open="${c.id}">ABRIR FICHA COMPLETA</button></div>
    </article>`;
  }).join('');
  content.innerHTML=`
    <button id="sceneEnd" class="primary-open scene-end" type="button">ENCERRAR CENA</button><div class="section-title"><span>PERSONAGENS</span></div><div class="roster gm-roster">${cards}</div>`;
  content.querySelector('#sceneEnd').addEventListener('click',async()=>{if(!confirm('Encerrar a cena? Ímpeto, marcadores de análise, aumentos de passo e bônus preparados de todos serão zerados.'))return;try{await saveRoomState(applyOperation(state.roomState,{type:'scene-end'},{playerId:state.playerId,role:state.role}));render();showNotice('CENA ENCERRADA.')}catch(e){showNotice(e.message||String(e))}});
  content.querySelectorAll('[data-assign]').forEach(select=>{const assignment=state.roomState.assignments?.[select.dataset.assign];select.value=assignment?.playerId||'';select.addEventListener('change',async()=>{try{await assignCharacter(select.dataset.assign,select.value);showNotice(select.value?'PERSONAGEM ATRIBUÍDO.':'ATRIBUIÇÃO REMOVIDA.')}catch(e){showNotice(e.message||String(e))}})});
  content.querySelectorAll('[data-open]').forEach(btn=>btn.addEventListener('click',()=>openSheet(btn.dataset.open)));
}

function renderPlayer(){
  const id=assignedCharacterId(state.roomState,state.playerId);
  if(!id){content.innerHTML='<div class="help-card empty-state"><strong>NENHUM PERSONAGEM ATRIBUÍDO.</strong><p>O mestre precisa escolher qual sobrevivente você controlará. A ficha aparecerá aqui automaticamente.</p></div>';return}
  const c=CHARACTERS[id],rt=state.roomState.characters[id];
  const attrs=Object.entries(c.attributes).map(([key,base])=>{const sides=stepDie(base,rt.stepMods?.[key]||0);return `<div class="stat"><span>${key==='fisico'?'FÍSICO':key==='mente'?'MENTE':'EMOÇÃO'}</span><strong class="stat-die">${profileDieImg(c.profile,sides)}</strong></div>`}).join('');
  content.innerHTML=`<article class="player-sheet-card" style="--accent:${c.accent}">
    <div class="player-top"><div class="player-portrait"><img src="${c.token}" alt="${escapeHtml(c.name)}" /></div><div class="player-info"><div class="player-identity"><div class="player-name-row"><h2>${escapeHtml(c.name)}</h2></div><div class="bigmeta"><span class="player-profile">${escapeHtml(c.profile)}</span><span class="meta-dot">•</span><span class="player-occupation">${escapeHtml(c.occupation)}</span><span class="meta-dot">•</span>${levelBadge(c.level)}</div></div><div class="stats">${attrs}</div></div></div>
    <div class="mini-resources"><div class="mini-resource"><div class="mini-resource-head"><span class="mini-tag">PV</span><strong>${rt.pv}/${c.maxPV}</strong></div>${pips(rt.pv,c.maxPV,'pv')}</div><div class="mini-resource"><div class="mini-resource-head"><span class="mini-tag">PD</span><strong>${rt.pd}/${c.maxPD}</strong></div>${pips(rt.pd,c.maxPD,'pd')}</div></div>
    <button id="playerOpen" class="primary-open">ABRIR FICHA COMPLETA</button>
  </article>`;
  document.querySelector('#playerOpen').addEventListener('click',()=>openSheet(id));
}

// A aba de monstros tem seu próprio container: atualizações da sala não apagam o formulário aberto.
let monstersMounted=false;
function publishMonsterRoll(rolled){
  const entry={id:`monster-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`,createdAt:Date.now(),authorId:state.playerId,authorName:'Mestre',accent:'#7757c8',...rolled};
  publishRollEntry(OBR,CHAT_CHANNEL,entry,state.role==='GM').sent.catch(()=>showNotice('NÃO FOI POSSÍVEL ENVIAR A ROLAGEM AO CHAT.'));
}
function setupMonsters(){
  if(monstersMounted||state.role!=='GM')return;monstersMounted=true;
  const tabs=document.querySelector('#tabs'),monsters=document.querySelector('#monsters');
  mountMonsters(monsters,{notify:showNotice,getDt:()=>state.roomState.testDt,publish:publishMonsterRoll});tabs.classList.remove('hidden');
  tabs.querySelectorAll('[data-tab]').forEach(tab=>tab.addEventListener('click',()=>{tabs.querySelectorAll('[data-tab]').forEach(other=>{other.setAttribute('aria-selected',String(other===tab));document.getElementById(other.dataset.tab).classList.toggle('hidden',other!==tab)})}));
}

function render(){roleBadge.textContent=state.role==='GM'?'MESTRE':'JOGADOR';state.role==='GM'?renderGM():renderPlayer();setupMonsters()}
async function setup(){
  await loadVersion();
  closeChatModal.classList.toggle('hidden',!openedFromChat);closeChatModal.addEventListener('click',closeToChat);
  if(!OBR.isAvailable){roleBadge.textContent='PRÉVIA';state.role='GM';renderGM();setupMonsters();return}
  await new Promise(resolve=>OBR.onReady(resolve));[state.role,state.party]=await Promise.all([OBR.player.getRole(),OBR.party.getPlayers()]);state.playerId=OBR.player.id;await loadRoomState();if(state.role==='GM'){const meta=await OBR.room.getMetadata();if(!meta[ROOM_STATE_KEY])await saveRoomState(state.roomState)}render();OBR.room.onMetadataChange(meta=>{if(meta[ROOM_STATE_KEY]){state.roomState=normalizeRuntimeState(meta[ROOM_STATE_KEY]);render()}});OBR.party.onChange(p=>{state.party=p;render()})
}
setup().catch(e=>{console.error(e);content.innerHTML=`<div class="notice">${escapeHtml(e.message||String(e))}</div>`});
