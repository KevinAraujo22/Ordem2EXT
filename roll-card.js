function escapeHtml(value='') {
  return String(value)
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#039;');
}

function relativeTime(ts) {
  const s=Math.max(0,Math.floor((Date.now()-Number(ts||0))/1000));
  if(s<15)return'agora';
  if(s<60)return`${s}s`;
  const m=Math.floor(s/60);if(m<60)return`${m}min`;
  const h=Math.floor(m/60);if(h<24)return`${h}h`;
  return new Date(ts).toLocaleDateString('pt-BR');
}

function dieImg(sides) {
  return `<img class="die-asset" src="./assets/dice/d${Number(sides)}.png" alt="d${Number(sides)}" />`;
}

// Dado de pavor: metal escuro vazado, com espinhos e número em vermelho.
const DREAD_SHAPES={4:'32,4 61,56 3,56',6:'9,9 55,9 55,55 9,55',8:'32,2 60,32 32,62 4,32',10:'32,2 61,27 32,62 3,27',12:'32,3 52,9 62,27 58,49 42,61 22,61 6,49 2,27 12,9',20:'32,2 59,17 59,47 32,62 5,47 5,17'};
export function dreadDie(sides,label=sides,cls=''){
  const points=DREAD_SHAPES[sides]||DREAD_SHAPES[6];
  const corners=points.split(' ').map(p=>p.split(',').map(Number));
  const center=sides===4?[32,39]:[32,32];
  const thorns=corners.map(([x,y],i)=>{
    const [nx,ny]=corners[(i+1)%corners.length];
    const mx=(x+nx)/2,my=(y+ny)/2;
    const curl=`M${x} ${y}C${mx} ${my} ${(x+center[0])/2+5} ${(y+center[1])/2-5} ${(mx+center[0])/2} ${(my+center[1])/2}`;
    return curl+`M${x} ${y}Q${(mx+center[0])/2} ${(my+center[1])/2-4} ${center[0]} ${center[1]}M${mx} ${my}l${(center[0]-mx)*.28-3} ${(center[1]-my)*.28}l5 1`;
  }).join('');
  return `<svg class="dread-die ${cls}" viewBox="-2 -2 68 68" role="img" aria-label="dado de pavor d${Number(sides)}"><polygon points="${points}" fill="#141012" stroke="#b4abad" stroke-width="4.5" stroke-linejoin="miter"/><path d="${thorns}" fill="none" stroke="#8f8488" stroke-width="1.7"/><polygon points="${points}" fill="none" stroke="#8d1520" stroke-width="1" transform="translate(${center[0]*.14} ${center[1]*.14}) scale(.86)"/>${corners.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.6" fill="#d8d0d2" stroke="#3a3335"/>`).join('')}<circle cx="${center[0]}" cy="${center[1]}" r="13" fill="#0a0607" stroke="#4a2a2e"/><text x="${center[0]}" y="${center[1]+6}" text-anchor="middle" font-size="19" font-weight="700" fill="#ff4a4a">${Number(label)}</text></svg>`;
}

function selectedDiceIndexes(result={},dice=[]) {
  if(dice.length<=3)return new Set();
  const maxSum=Math.min(3,dice.length);
  const explicit=Array.isArray(result.selectedIndexes)
    ? result.selectedIndexes.filter(index=>Number.isInteger(index)&&index>=0&&index<dice.length).slice(0,maxSum)
    : [];
  if(explicit.length===maxSum)return new Set(explicit);
  const fallback=dice
    .map((die,arrayIndex)=>({arrayIndex,value:Number(die?.value)||0,index:Number.isInteger(die?.index)?die.index:arrayIndex}))
    .sort((a,b)=>b.value-a.value||a.index-b.index||a.arrayIndex-b.arrayIndex)
    .slice(0,maxSum)
    .map(die=>die.arrayIndex);
  return new Set(fallback);
}

export function resultState(result={}) {
  if(result.criticalFailure)return['FALHA CRÍTICA','critical-failure'];
  if(result.criticalSuccess)return['SUCESSO CRÍTICO','critical-success'];
  const hasDt=Number.isFinite(Number(result.dt))&&Number(result.dt)>0;
  if(hasDt&&result.success===false)return['FALHA','failure'];
  if(hasDt&&result.success===true)return['SUCESSO','success'];
  return['','neutral'];
}

export function renderResultCard({result={},authorName='Jogador',accent='#c6442b',createdAt=null,actionHtml='' }={}) {
  const [status,cls]=resultState(result);
  const dice=Array.isArray(result.dice)?result.dice:[];
  const counted=selectedDiceIndexes(result,dice);
  const notes=[];
  const dread=result.dread&&Number(result.dread.value)?result.dread:null;
  const isNulled=d=>Boolean(dread)&&Number(d.value)<Number(dread.value);
  if(dread){const nulled=dice.filter(isNulled).length;notes.push(nulled?`PAVOR ANULOU ${nulled} DADO${nulled>1?'S':''}`:'PAVOR NÃO ANULOU NADA');if(Number(dread.value)===1)notes.push('O PAVOR FOI VENCIDO')}
  if(Number(result.bonus))notes.push(`BÔNUS ${Number(result.bonus)>0?'+':''}${Number(result.bonus)}`);
  if(result.heal)notes.push(`CURA ${Number(result.heal)} PV`);
  if(Array.isArray(result.notes))notes.push(...result.notes.map(escapeHtml));
  const diceHtml=dice.map((d,arrayIndex)=>{
    const countedClass=isNulled(d)?' is-nulled':counted.has(arrayIndex)?' is-counted':'';
    return `<div class="result-die${countedClass}"><span class="result-die-source">${escapeHtml(d.source||`d${d.sides}`)}</span><div class="result-die-value">${d.kind==='dread-bonus'?dreadDie(d.sides):dieImg(d.sides)}<strong>${Number(d.value)||0}</strong></div></div>`;
  }).join('')+(dread?`<div class="result-die is-dread"><span class="result-die-source">PAVOR</span><div class="result-die-value">${dreadDie(dread.sides)}<strong>${Number(dread.value)}</strong></div></div>`:'');
  return `<article class="result-card ${cls}" style="--msg-accent:${escapeHtml(accent)}"><div class="result-head"><div><div class="result-author">${escapeHtml(authorName)}</div><div class="result-title">${escapeHtml(result.label||'Teste')}</div></div><div class="result-time"><span>${relativeTime(createdAt??result.createdAt??Date.now())}</span>${actionHtml}</div></div><div class="result-dice">${diceHtml}</div><div class="result-summary ${status?'':'no-status'}"><div class="result-total"><span>RESULTADO</span><strong>${Number(result.total)||0}</strong></div>${status?`<span class="result-status">${status}</span>`:''}</div>${notes.length?`<div class="result-note">${notes.join(' · ')}</div>`:''}</article>`;
}
