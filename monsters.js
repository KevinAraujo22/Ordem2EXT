// Fichas de monstro do mestre. Ficam só no navegador dele (localStorage):
// jogadores não têm acesso e não ocupam o espaço limitado da sala.
const STORAGE_KEY='io.github.kevinaraujo22.ordem2ext/monsters-v1';
const DICE=[4,6,8,10,12,20];
const ATTRIBUTES=[['fisico','FÍSICO'],['mente','MENTE'],['emocao','EMOÇÃO']];
const LISTS=[['abilities','HABILIDADES','HABILIDADE'],['actions','AÇÕES','AÇÃO']];

function escapeHtml(value=''){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;')}
const makeId=()=>globalThis.crypto?.randomUUID?.()||`m-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const int=(value,min,max,fallback)=>{const n=Math.trunc(Number(value));return value!==''&&Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback};
const text=value=>String(value??'').trim();

function normalize(raw={}){
  const maxPV=int(raw.maxPV,1,9999,10);
  const entries=list=>(Array.isArray(list)?list:[]).map(e=>({name:text(e?.name),text:text(e?.text)})).filter(e=>e.name||e.text);
  return {
    id:text(raw.id)||makeId(),
    name:text(raw.name)||'Sem nome',
    tags:text(raw.tags),
    maxPV,
    pv:int(raw.pv,0,maxPV,maxPV),
    reduction:int(raw.reduction,0,999,0),
    attributes:Object.fromEntries(ATTRIBUTES.map(([key])=>[key,DICE.includes(Number(raw.attributes?.[key]))?Number(raw.attributes[key]):6])),
    skills:text(raw.skills),
    abilities:entries(raw.abilities),
    actions:entries(raw.actions),
  };
}

const dieImg=sides=>`<img class="die-asset text-die" src="./assets/dice/d${sides}.png" alt="d${sides}" />`;
// Troca "d8", "+d6" ou "2d10" escritos no texto pelos ícones dos dados.
function formatText(value){
  return escapeHtml(value).replace(/(?<![\p{L}\d])(\d{0,2})d(4|6|8|10|12|20)(?![\p{L}\d])/giu,(all,count,sides)=>{
    const n=Number(count||1);
    if(n<1)return all;
    return n<=2?dieImg(sides).repeat(n):`${n}${dieImg(sides)}`;
  });
}

export function mountMonsters(root,notify){
  let monsters=[];
  let editing=null; // cópia da ficha no formulário
  let backupOpen=false;
  const open=new Set();

  try{monsters=(JSON.parse(localStorage.getItem(STORAGE_KEY))||[]).map(normalize)}catch{notify('NÃO FOI POSSÍVEL LER OS MONSTROS SALVOS.')}

  // Relê antes de gravar para não apagar o que outra janela das Fichas salvou.
  function reload(){try{const saved=JSON.parse(localStorage.getItem(STORAGE_KEY));if(Array.isArray(saved))monsters=saved.map(normalize)}catch{}}
  function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(monsters));return true}catch{notify('NÃO FOI POSSÍVEL SALVAR NESTE NAVEGADOR.');return false}}
  const find=id=>monsters.find(m=>m.id===id);

  function card(m){
    const id=escapeHtml(m.id),isOpen=open.has(m.id);
    const attrs=ATTRIBUTES.map(([key,label])=>`<div class="stat"><span>${label}</span><strong class="stat-die">${dieImg(m.attributes[key])}</strong></div>`).join('');
    const lists=LISTS.map(([key,title])=>m[key].length?`<h3>${title}</h3>${m[key].map(e=>`<p class="monster-entry">${e.name?`<b>${escapeHtml(e.name)}.</b> `:''}${formatText(e.text)}</p>`).join('')}`:'').join('');
    return `<article class="monster-card ${m.pv===0?'down':''}" data-id="${id}">
      <button type="button" class="monster-head" data-act="toggle" aria-expanded="${isOpen}"><span class="monster-name">${escapeHtml(m.name)}</span>${m.tags?`<span class="monster-tags">${escapeHtml(m.tags)}</span>`:''}<span class="monster-chevron">${isOpen?'▲':'▼'}</span></button>
      <div class="monster-pv"><span class="mini-tag">PV</span><button type="button" data-act="pv" data-delta="-5">−5</button><button type="button" data-act="pv" data-delta="-1">−1</button><input type="number" data-pv min="0" max="${m.maxPV}" value="${m.pv}" aria-label="PV atual de ${escapeHtml(m.name)}" /><span class="monster-max">/ ${m.maxPV}</span><button type="button" data-act="pv" data-delta="1">+1</button><button type="button" data-act="pv" data-delta="5">+5</button></div>
      ${isOpen?`<div class="monster-body">
        <div class="stats">${attrs}</div>
        ${m.skills?`<p class="monster-skills">${formatText(m.skills)}</p>`:''}
        ${m.reduction?`<p class="monster-reduction">REDUÇÃO DE DANO ${m.reduction}</p>`:''}
        ${lists}
        <div class="monster-buttons"><button type="button" data-act="edit">EDITAR</button><button type="button" data-act="copy">DUPLICAR</button><button type="button" data-act="remove">REMOVER</button></div>
      </div>`:''}
    </article>`;
  }

  const entryFields=(key,label,entry={name:'',text:''})=>`<div class="monster-entry-field" data-entry="${key}"><input type="text" data-field="name" placeholder="NOME DA ${label}" value="${escapeHtml(entry.name)}" /><textarea data-field="text" rows="4" placeholder="Descrição">${escapeHtml(entry.text)}</textarea><button type="button" data-act="drop-entry">REMOVER ${label}</button></div>`;

  function form(m){
    const attrs=ATTRIBUTES.map(([key,label])=>`<label>${label}<select name="${key}">${DICE.map(d=>`<option value="${d}" ${m.attributes[key]===d?'selected':''}>d${d}</option>`).join('')}</select></label>`).join('');
    const lists=LISTS.map(([key,title,label])=>`<fieldset><legend>${title}</legend><div data-list="${key}">${m[key].map(e=>entryFields(key,label,e)).join('')}</div><button type="button" data-act="add-entry" data-key="${key}">+ ${label}</button></fieldset>`).join('');
    return `<form class="monster-form">
      <label>NOME<input type="text" name="name" required maxlength="60" value="${escapeHtml(m.name)}" /></label>
      <label>ELEMENTO / MARCADORES<input type="text" name="tags" maxlength="60" placeholder="Morte, Medo" value="${escapeHtml(m.tags)}" /></label>
      <div class="monster-row"><label>PV MÁXIMO<input type="number" name="maxPV" min="1" max="9999" required value="${m.maxPV}" /></label><label>REDUÇÃO DE DANO<input type="number" name="reduction" min="0" max="999" value="${m.reduction}" /></label></div>
      <div class="monster-row three">${attrs}</div>
      <label>PERÍCIAS<input type="text" name="skills" maxlength="200" placeholder="Atletismo d10, Luta d10" value="${escapeHtml(m.skills)}" /></label>
      ${lists}
      <p class="monster-hint">Dados escritos como d8 ou 2d6 viram ícones.</p>
      <div class="monster-buttons"><button type="submit">SALVAR</button><button type="button" data-act="cancel">CANCELAR</button></div>
    </form>`;
  }

  function render(){
    if(editing){root.innerHTML=form(editing);return}
    root.innerHTML=`<button type="button" class="primary-open monster-new" data-act="new">+ NOVO MONSTRO</button>
      <div class="roster">${monsters.map(card).join('')||'<div class="help-card"><p>Nenhum monstro ainda.</p></div>'}</div>
      <div class="monster-backup"><button type="button" data-act="backup">BACKUP ${backupOpen?'▲':'▼'}</button>${backupOpen?`<p class="monster-hint">Os monstros ficam só neste navegador. Para guardar ou levar para outro, copie o texto abaixo. Para restaurar, cole um backup e clique em IMPORTAR.</p><textarea rows="5" spellcheck="false" aria-label="Backup dos monstros">${escapeHtml(monsters.length?JSON.stringify(monsters):'')}</textarea><button type="button" data-act="import">IMPORTAR</button>`:''}</div>`;
  }

  function readForm(formEl){
    const data=new FormData(formEl);
    const entries=key=>[...formEl.querySelectorAll(`[data-entry="${key}"]`)].map(el=>({name:el.querySelector('[data-field="name"]').value,text:el.querySelector('[data-field="text"]').value}));
    return {name:data.get('name'),tags:data.get('tags'),maxPV:data.get('maxPV'),reduction:data.get('reduction'),skills:data.get('skills'),attributes:Object.fromEntries(ATTRIBUTES.map(([key])=>[key,data.get(key)])),abilities:entries('abilities'),actions:entries('actions')};
  }

  function setPv(id,value){
    reload();const m=find(id);if(!m)return render();
    m.pv=int(value,0,m.maxPV,m.pv);save();render();
  }

  root.addEventListener('submit',event=>{
    event.preventDefault();
    reload();
    const old=find(editing.id);
    const raw={...readForm(event.target),id:editing.id};
    // Monstro intacto continua com o PV cheio se o máximo mudar.
    raw.pv=old&&old.pv<old.maxPV?old.pv:raw.maxPV;
    const next=normalize(raw);
    monsters=old?monsters.map(m=>m.id===next.id?next:m):[...monsters,next];
    if(!save())return;
    open.add(next.id);editing=null;render();
  });

  root.addEventListener('change',event=>{
    if(event.target.matches('[data-pv]'))setPv(event.target.closest('[data-id]').dataset.id,event.target.value);
  });

  root.addEventListener('click',event=>{
    const button=event.target.closest('[data-act]');if(!button)return;
    const act=button.dataset.act,id=button.closest('[data-id]')?.dataset.id;

    if(act==='add-entry'){
      const [key,,label]=LISTS.find(l=>l[0]===button.dataset.key);
      root.querySelector(`[data-list="${key}"]`).insertAdjacentHTML('beforeend',entryFields(key,label));
      return;
    }
    if(act==='drop-entry'){button.closest('[data-entry]').remove();return}
    if(act==='cancel'){editing=null;return render()}

    if(act==='import'){
      let list;
      try{list=JSON.parse(root.querySelector('.monster-backup textarea').value);if(!Array.isArray(list))throw new Error()}catch{return notify('BACKUP INVÁLIDO.')}
      reload();
      // Mesmo id substitui; o que não está no backup é mantido.
      const byId=new Map(monsters.map(m=>[m.id,m]));
      for(const m of list.map(normalize))byId.set(m.id,m);
      monsters=[...byId.values()];
      if(save()){render();notify(`${list.length} MONSTRO(S) IMPORTADO(S).`)}
      return;
    }

    reload();
    if(act==='new'){editing=normalize({name:' ',actions:[]});editing.name=''}
    else if(act==='backup')backupOpen=!backupOpen;
    else if(act==='toggle')open.has(id)?open.delete(id):open.add(id);
    else{
      const m=find(id);
      if(!m)return render();
      if(act==='pv')return setPv(id,m.pv+Number(button.dataset.delta));
      if(act==='edit')editing=structuredClone(m);
      if(act==='copy'){const copy={...structuredClone(m),id:makeId(),name:`${m.name} (cópia)`,pv:m.maxPV};monsters.splice(monsters.indexOf(m)+1,0,copy);save()}
      if(act==='remove'){if(!confirm(`Remover ${m.name}?`))return;monsters=monsters.filter(x=>x.id!==id);open.delete(id);save()}
    }
    render();
  });

  render();
}
