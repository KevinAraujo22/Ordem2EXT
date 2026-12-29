// Fichas de monstro do mestre. Ficam só no navegador dele (localStorage):
// jogadores não têm acesso e não ocupam o espaço limitado da sala.
import {rollOp2Test,rollSimple} from './roll.js?v=1.7.0';
import {resultState} from './roll-card.js?v=1.7.0';
import {gmRollsArePublic,gmRollsLabel,onGmRollsChange,setGmRollsPublic} from './gm-rolls.js?v=1.7.0';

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
const TERM='\\d{0,2}d(?:4|6|8|10|12|20)';
const EXPRESSION=new RegExp(`(?<![\\p{L}\\d])${TERM}(?:\\s*\\+\\s*${TERM})*(?:\\s*[+-]\\s*\\d+(?![\\dd]))?(?![\\p{L}\\d])`,'giu');

const icons=(count,sides)=>{const n=Number(count||1);return n<=2?dieImg(sides).repeat(Math.max(1,n)):`${n}${dieImg(sides)}`};
const diceIcons=value=>value.replace(/(\d{0,2})d(4|6|8|10|12|20)/gi,(all,count,sides)=>icons(count,sides));

// "d10+d10" é um teste (soma os 3 maiores); "5d12+2" soma tudo.
export function rollExpression(expression,label,dt=null){
  const bonus=Number(expression.replace(/\s/g,'').match(/[+-]\d+$/)?.[0]||0);
  const terms=[...expression.matchAll(/(\d{0,2})d(4|6|8|10|12|20)/gi)].map(m=>({count:Math.max(1,Number(m[1]||1)),explicit:Boolean(m[1]),sides:Number(m[2])}));
  const total=terms.reduce((n,t)=>n+t.count,0);
  const isTest=terms.length>1&&total<=4&&(terms.every(t=>!t.explicit)||new Set(terms.map(t=>t.sides)).size>1);
  if(isTest){
    const dice=terms.flatMap(t=>Array.from({length:t.count},()=>({sides:t.sides,source:`d${t.sides}`,kind:'free'})));
    return {type:'test',result:rollOp2Test({dice,bonus,dt,label})};
  }
  if(new Set(terms.map(t=>t.sides)).size===1&&total<=12)return {type:'simple-roll',roll:rollSimple({sides:terms[0].sides,count:total,bonus,label})};
  return null;
}

// Os dados escritos no texto viram botões que rolam a expressão inteira.
function formatText(value,label){
  return escapeHtml(value).replace(EXPRESSION,expression=>rollExpression(expression,label)
    ?`<button type="button" class="roll-inline" data-act="roll" data-expr="${expression}" data-label="${escapeHtml(label)}" title="Rolar ${expression}">${diceIcons(expression)}</button>`
    :diceIcons(expression));
}

// Atributo usado em cada perícia; "Nome d8 (mente)" troca o padrão.
const SKILL_ATTRIBUTE={mente:['aptidao','inspecionar','maquinas','medicina','ocultismo','percepcao','sobrevivencia','tecnologia'],emocao:['carisma','disciplina','enganacao','intimidar','intuicao']};
const plain=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export function parseSkill(value){
  const match=value.trim().match(/^(.*?\p{L}.*?)[\s:]+d(4|6|8|10|12|20)\s*(?:\(\s*(f[ií]sico|mente|emo[cç][aã]o)\s*\))?$/iu);
  if(!match)return null;
  const name=match[1].trim();
  const attribute=match[3]?plain(match[3]):Object.keys(SKILL_ATTRIBUTE).find(key=>SKILL_ATTRIBUTE[key].includes(plain(name)))||'fisico';
  return {name,die:Number(match[2]),attribute};
}

export function mountMonsters(root,{notify,publish,getDt=()=>null}){
  let monsters=[];
  let editing=null; // cópia da ficha no formulário
  let backupOpen=false;
  const open=new Set();
  const closed=new Set(); // habilidades e ações recolhidas
  let last=null; // última rolagem mostrada

  try{monsters=(JSON.parse(localStorage.getItem(STORAGE_KEY))||[]).map(normalize)}catch{notify('NÃO FOI POSSÍVEL LER OS MONSTROS SALVOS.')}

  // Relê antes de gravar para não apagar o que outra janela das Fichas salvou.
  function reload(){try{const saved=JSON.parse(localStorage.getItem(STORAGE_KEY));if(Array.isArray(saved))monsters=saved.map(normalize)}catch{}}
  function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(monsters));return true}catch{notify('NÃO FOI POSSÍVEL SALVAR NESTE NAVEGADOR.');return false}}
  const find=id=>monsters.find(m=>m.id===id);

  function card(m){
    const id=escapeHtml(m.id),isOpen=open.has(m.id);
    const attrs=ATTRIBUTES.map(([key,label])=>`<div class="stat"><span>${label}</span><strong class="stat-die">${dieImg(m.attributes[key])}</strong></div>`).join('');
    const lists=LISTS.map(([key,title,label])=>m[key].length?`<h3>${title}</h3>${m[key].map((e,index)=>{const entry=`${m.id}:${key}:${index}`;return `<details class="monster-entry" data-entry-key="${escapeHtml(entry)}" ${closed.has(entry)?'':'open'}><summary>${escapeHtml(e.name||label)}</summary>${e.text?`<p>${formatText(e.text,`${m.name} · ${e.name||label}`)}</p>`:''}</details>`}).join('')}`:'').join('');
    const skills=m.skills.split(/[,;\n]/).map(part=>{const skill=parseSkill(part);return skill?`<button type="button" class="monster-skill" data-act="skill" data-skill="${escapeHtml(part.trim())}" title="Rolar ${escapeHtml(skill.name)}">${escapeHtml(skill.name)} ${dieImg(skill.die)}</button>`:part.trim()?`<span>${escapeHtml(part.trim())}</span>`:''}).join('');
    return `<article class="monster-card ${m.pv===0?'down':''}" data-id="${id}">
      <button type="button" class="monster-head" data-act="toggle" aria-expanded="${isOpen}"><span class="monster-name">${escapeHtml(m.name)}</span>${m.tags?`<span class="monster-tags">${escapeHtml(m.tags)}</span>`:''}<span class="monster-chevron">${isOpen?'▲':'▼'}</span></button>
      <div class="monster-pv"><span class="mini-tag">PV</span><button type="button" data-act="pv" data-delta="-5">−5</button><button type="button" data-act="pv" data-delta="-1">−1</button><input type="number" data-pv min="0" max="${m.maxPV}" value="${m.pv}" aria-label="PV atual de ${escapeHtml(m.name)}" /><span class="monster-max">/ ${m.maxPV}</span><button type="button" data-act="pv" data-delta="1">+1</button><button type="button" data-act="pv" data-delta="5">+5</button></div>
      ${isOpen?`<div class="monster-body">
        <div class="stats">${attrs}</div>
        ${skills?`<div class="monster-skills">${skills}</div>`:''}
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
      <p class="monster-hint">Perícias: escreva como Luta d10 (ou Luta d10 (mente) para trocar o atributo). No texto, dados como d20, d10+d10 ou 5d12 viram botões de rolagem.</p>
      <div class="monster-buttons"><button type="submit">SALVAR</button><button type="button" data-act="cancel">CANCELAR</button></div>
    </form>`;
  }

  function rollBox(){
    if(!last)return '';
    const data=last.type==='test'?last.result:last.roll;
    const dice=last.type==='test'?data.dice.map(d=>({sides:d.sides,value:d.value,off:!data.selectedIndexes.includes(d.index)})):data.values.map(value=>({sides:data.sides,value,off:false}));
    const status=last.type==='test'?resultState(data)[0]:'';
    return `<div class="monster-roll"><div class="monster-roll-head"><span>${escapeHtml(data.label)}</span><button type="button" data-act="close-roll" aria-label="Fechar resultado">×</button></div><div class="monster-roll-dice">${dice.map(d=>`<span class="${d.off?'off':''}">${dieImg(d.sides)}<b>${d.value}</b></span>`).join('')}${data.bonus?`<span>${data.bonus>0?'+':''}${data.bonus}</span>`:''}<strong>${data.total}</strong></div>${status?`<small>${status}</small>`:''}<small>${last.hidden?'Só você vê':'Visível aos jogadores'}</small></div>`;
  }

  function roll(rolled){
    if(!rolled)return;
    last={...rolled,hidden:!gmRollsArePublic()};
    publish(rolled);
    render();
  }

  function render(){
    if(editing){root.innerHTML=form(editing);return}
    root.innerHTML=`<button type="button" class="monster-visibility ${gmRollsArePublic()?'public':''}" data-act="visibility">${gmRollsLabel()}</button><button type="button" class="primary-open monster-new" data-act="new">+ NOVO MONSTRO</button>
      <div class="roster">${monsters.map(card).join('')||'<div class="help-card"><p>Nenhum monstro ainda.</p></div>'}</div>
      <div class="monster-backup"><button type="button" data-act="backup">BACKUP ${backupOpen?'▲':'▼'}</button>${backupOpen?`<p class="monster-hint">Os monstros ficam só neste navegador. Para guardar ou levar para outro, copie o texto abaixo. Para restaurar, cole um backup e clique em IMPORTAR.</p><textarea rows="5" spellcheck="false" aria-label="Backup dos monstros">${escapeHtml(monsters.length?JSON.stringify(monsters):'')}</textarea><button type="button" data-act="import">IMPORTAR</button>`:''}</div>${rollBox()}`;
    root.querySelectorAll('[data-entry-key]').forEach(el=>el.addEventListener('toggle',()=>closed[el.open?'delete':'add'](el.dataset.entryKey)));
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
    if(act==='visibility'){setGmRollsPublic(!gmRollsArePublic());return render()}
    if(act==='close-roll'){last=null;return render()}
    if(act==='roll')return roll(rollExpression(button.dataset.expr,button.dataset.label,getDt()));
    if(act==='skill'){
      const skill=parseSkill(button.dataset.skill),m=find(id);if(!skill||!m)return;
      const attribute=ATTRIBUTES.find(a=>a[0]===skill.attribute)[1];
      const dice=[{sides:skill.die,source:skill.name,kind:'skill'},{sides:m.attributes[skill.attribute],source:attribute,kind:'attribute'}];
      return roll({type:'test',result:rollOp2Test({dice,dt:getDt(),label:`${m.name} · ${skill.name}`})});
    }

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

  onGmRollsChange(()=>{if(!editing)render()});
  render();
}
