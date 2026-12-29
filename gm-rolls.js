// Visibilidade das rolagens do mestre. Ocultas (padrão): ficam só no navegador dele
// e são avisadas ao Chat por broadcast LOCAL, sem passar pela sala.
// Fichas e Chat são servidos da mesma origem, então dividem este localStorage.
const PUBLIC_KEY='io.github.kevinaraujo22.ordem2ext/gm-rolls-public';
const HISTORY_KEY='io.github.kevinaraujo22.ordem2ext/gm-hidden-rolls';
const HISTORY_LIMIT=50;

const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};

export const gmRollsArePublic=()=>read(PUBLIC_KEY,false)===true;
export const setGmRollsPublic=value=>write(PUBLIC_KEY,Boolean(value));
export const gmRollsLabel=()=>gmRollsArePublic()?'ROLAGENS DO MESTRE: VISÍVEIS AOS JOGADORES':'ROLAGENS DO MESTRE: OCULTAS';
export function onGmRollsChange(listener){window.addEventListener('storage',event=>{if(event.key===PUBLIC_KEY)listener()})}

export const hiddenRolls=()=>{const list=read(HISTORY_KEY,[]);return Array.isArray(list)?list:[]};
export const removeHiddenRoll=id=>write(HISTORY_KEY,hiddenRolls().filter(e=>e.id!==id));
export const clearHiddenRolls=()=>write(HISTORY_KEY,[]);

// Publica uma rolagem respeitando a escolha do mestre.
export function publishRollEntry(OBR,channel,entry,isGM){
  const hidden=isGM&&!gmRollsArePublic();
  if(hidden){
    entry={...entry,hidden:true};
    write(HISTORY_KEY,[...hiddenRolls().filter(e=>e.id!==entry.id),entry].slice(-HISTORY_LIMIT));
  }
  const sent=OBR.isAvailable?OBR.broadcast.sendMessage(channel,{type:hidden?'hidden-entry':'submit',entry},{destination:hidden?'LOCAL':'ALL'}):Promise.resolve();
  return {entry,sent};
}
