// ===========================================================================
//  ESTE E O UNICO ARQUIVO QUE VOCE PRECISA MEXER PARA TROCAR OS PERSONAGENS.
// ===========================================================================
//
//  Estrutura de cada personagem dentro de CHARACTERS (a chave, ex. "alan", e
//  o id interno -- use minusculas, sem espaco nem acento):
//
//  alan: {
//    id: "alan",                 // igual a chave
//    name: "Alan",               // nome exibido
//    profile: "Executor",        // Executor | Analista | Vigilante
//                                // (define a PASTA de dados em
//                                //  assets/dice/profile/<profile em minusculo>/)
//    occupation: "Cientista",
//    level: 2,
//    accent: "#d13b22",          // cor de destaque da ficha
//    portrait: "./assets/characters/alan.png",  // arte grande (retrato)
//    token: "./assets/tokens/alan.png",         // arte pequena (miniatura)
//    thumbPosition: "50% 13%",   // enquadramento da miniatura (CSS object-position)
//    maxPV: 10, maxPD: 16,       // pontos de vida / de determinacao
//    attributes: { fisico: 6, mente: 8, emocao: 8 },  // valor = lados do dado
//    maxImpulse: 5,              // opcional; tamanho da barra de Impeto (padrao 3)
//    skills: {                   // s(dado, atributo, "especializacao opcional")
//      acrobacia: s(4, "fisico"), aptidao: s(6, "mente", "Humanas"), ...
//      // TODAS as 20 chaves de SKILL_ORDER precisam existir.
//      // Uma pericia pode ter VARIAS especializacoes: passe um array de s(...)
//      //   aptidao: [s(10,"mente","Humanas"), s(8,"mente","Burocracia")]
//      //   -> vira duas linhas na ficha, cada uma com seu dado e botao ROLAR.
//    },
//    abilities: [               // 1..N habilidades; o texto e formatado sozinho
//      { id:"foco-mental", name:"Foco Mental", text:"...", highlights:["teste mental","2 PD"], action:"focusMental" },
//      { id:"impeto",      name:"Impeto",      text:"...", tracker:"impulse" },
//    ]
//  }
//
//  IDs DE HABILIDADE COM COMPORTAMENTO ESPECIAL (botoes interativos na ficha).
//  Se quiser os mesmos botoes, reaproveite estes ids exatos:
//    "foco-mental"     -> gasta N PD, +dX no proximo teste MENTAL
//                         (padrao 2 PD / d4; ajuste com { cost, sides } na habilidade)
//    "foco-emocional"  -> idem para teste EMOCIONAL
//    "avaliacao"       -> gasta 2 PD, 2 dados d4 guardados
//    "prontidao"       -> gasta 3 PD, rodada antecipada
//    "impeto"          -> barra de Impeto; Executor tb ganha 1 ao falhar.
//                         Botoes de gasto padrao: 1 espaco = +d4, 3 espacos = +1 passo.
//                         Sobrescreva com spendTiers, ex. (Heitor):
//                           spendTiers:[{cost:1,kind:"die",sides:4},
//                                       {cost:2,kind:"die",sides:10},
//                                       {cost:3,kind:"step"},
//                                       {cost:5,kind:"action"}]
//  Qualquer outro id vira so um cartao de texto (sem botao) -- util para
//  habilidades passivas.
//
//  DEPOIS DE EDITAR:
//   - troque/adicione as imagens em assets/characters/ e assets/tokens/
//   - se criar um profile novo (ex. "Bruto"), crie a pasta
//     assets/dice/profile/bruto/ com d4,d6,d8,d10,d12,d20.png
//     (pode copiar de outra pasta) OU reutilize um profile existente.
//   - os presets de "PREPARACAO RAPIDA" e o rodape estao em app.js.
// ===========================================================================

export const ATTRIBUTES = {
  fisico: { label: "Físico", short: "FIS", defaultColor: "#d13b22" },
  mente: { label: "Mente", short: "MEN", defaultColor: "#4a84cf" },
  emocao: { label: "Emoção", short: "EMO", defaultColor: "#5f9e3e" },
};

export const DIE_STEPS = [4, 6, 8, 10, 12, 20];

export const SKILL_ORDER = [
  "acrobacia", "aptidao", "atletismo", "crime", "disciplina", "enganacao", "furtividade",
  "intimidar", "intuicao", "luta", "maquinas", "medicina", "ocultismo", "percepcao",
  "persuasao", "pesquisar", "pontaria", "sobrevivencia", "tecnologia", "vigor"
];

export const SKILL_LABELS = {
  acrobacia: "Acrobacia", aptidao: "Aptidão", atletismo: "Atletismo", crime: "Crime",
  disciplina: "Disciplina", enganacao: "Enganação", furtividade: "Furtividade", intimidar: "Intimidar",
  intuicao: "Intuição", luta: "Luta", maquinas: "Máquinas", medicina: "Medicina", ocultismo: "Ocultismo",
  percepcao: "Percepção", persuasao: "Persuasão", pesquisar: "Pesquisar", pontaria: "Pontaria",
  sobrevivencia: "Sobrevivência", tecnologia: "Tecnologia", vigor: "Vigor"
};

const s = (die, attribute, specialization = "") => ({ die, attribute, specialization });

export const CHARACTERS = {
  raven: {
    id: "raven", name: "Raven", profile: "Executor", occupation: "Militar", level: 6,
    accent: "#d13b22", portrait: "./assets/characters/raven.png", token: "./assets/tokens/raven.png", thumbPosition:"50% 15%", maxPV: 28, maxPD: 24,
    attributes: { fisico: 10, mente: 8, emocao: 6 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:s(10,"mente","Tática"), atletismo:s(8,"fisico"), crime:s(4,"fisico"),
      disciplina:s(6,"emocao"), enganacao:s(4,"emocao"), furtividade:s(4,"fisico"), intimidar:s(6,"emocao"),
      intuicao:s(4,"emocao"), luta:s(6,"fisico"), maquinas:s(10,"mente"), medicina:s(4,"mente"),
      ocultismo:s(4,"mente"), percepcao:s(8,"mente"), persuasao:s(4,"emocao"), pesquisar:s(4,"mente"),
      pontaria:s(10,"fisico"), sobrevivencia:s(8,"mente"), tecnologia:s(4,"mente"), vigor:s(10,"fisico")
    },
    abilities: [
      { id:"estoico", name:"Estoico", text:"Você recebe +d6 em testes de trauma e, na primeira vez em cada cena que faz um teste de trauma, recupera 9 PD.", highlights:["testes de trauma","teste de trauma","9 PD"] },
      { id:"impeto", name:"Ímpeto", text:"Você possui uma barra de ímpeto com três espaços. Sempre que falha em um teste, você preenche um espaço na barra. Você pode apagar espaços preenchidos para receber +d4 em um teste, ou apagar três espaços para aumentar um atributo em um passo até o fim da cena.", highlights:["barra de ímpeto","espaços","falha","teste","atributo","passo"], highlightOnce:["espaços"], tracker:"impulse" },
      { id:"para-bellum", name:"Para Bellum", text:"Você recebe proficiência com armas de fogo e seu dano com essas armas aumenta em +2.", highlights:["proficiência","+2"] }
    ]
  },
  val: {
    id: "val", name: "Val", profile: "Vigilante", occupation: "Médico", level: 6,
    accent: "#5f9e3e", portrait: "./assets/characters/val.png", token: "./assets/tokens/val.png", thumbPosition:"50% 15%", maxPV: 18, maxPD: 32,
    attributes: { fisico: 6, mente: 10, emocao: 8 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:s(10,"mente","Exatas"), atletismo:s(4,"fisico"), crime:s(4,"fisico"),
      disciplina:s(10,"emocao"), enganacao:s(6,"emocao"), furtividade:s(4,"fisico"), intimidar:s(4,"emocao"),
      intuicao:s(8,"emocao"), luta:s(4,"fisico"), maquinas:s(4,"mente"), medicina:s(10,"mente"),
      ocultismo:s(8,"mente"), percepcao:s(6,"mente"), persuasao:s(8,"emocao"), pesquisar:s(6,"mente"),
      pontaria:s(10,"fisico"), sobrevivencia:s(4,"mente"), tecnologia:s(10,"mente"), vigor:s(4,"fisico")
    },
    abilities: [
      { id:"prontidao", name:"Prontidão", text:"No início de qualquer conflito, você pode gastar 3 PD. Se fizer isso, ganha uma rodada na qual pode agir antes dos demais personagens e NPCs.", highlights:["3 PD","ganha uma rodada"], action:"readiness" },
      { id:"tecnica-medicinal", name:"Técnica Medicinal", text:"Sempre que você usa um efeito que cura pontos de vida, seu efeito cura +1 PV (ou +1 PV por dado).", highlights:["cura","+1 PV"] },
      { id:"varredura-ampla", name:"Varredura Ampla", text:"Quando investiga um ponto de interesse, você pode escolher duas perícias e receber informações de ambas.", highlights:["investiga","duas perícias"] }
    ]
  },
  amanda: {
    id: "amanda", name: "Amanda", profile: "Analista", occupation: "Cientista", level: 6,
    accent: "#4a84cf", portrait: "./assets/characters/amanda.png", token: "./assets/tokens/amanda.png", thumbPosition:"50% 15%", maxPV: 26, maxPD: 26,
    attributes: { fisico: 8, mente: 8, emocao: 8 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:[s(8,"mente","Burocracia"), s(8,"mente","Exatas")], atletismo:s(4,"fisico"), crime:s(6,"fisico"),
      disciplina:s(6,"emocao"), enganacao:s(6,"emocao"), furtividade:s(4,"fisico"), intimidar:s(4,"emocao"),
      intuicao:s(8,"emocao"), luta:s(4,"fisico"), maquinas:s(6,"mente"), medicina:s(6,"mente"),
      ocultismo:s(4,"mente"), percepcao:s(10,"mente"), persuasao:s(4,"emocao"), pesquisar:s(10,"mente"),
      pontaria:s(4,"fisico"), sobrevivencia:s(4,"mente"), tecnologia:s(10,"mente"), vigor:s(4,"fisico")
    },
    abilities: [
      { id:"avaliacao", name:"Avaliação", text:"Você pode gastar uma ação e 2 PD para observar um ser ou um ambiente. Você recebe 2d4 que pode usar em testes relativos àquele ser ou ambiente (você pode usá-los como quiser, recebendo +2d4 em um teste ou +d4 em dois testes). Você não pode acumular mais do que dois dados bônus por esta habilidade.", highlights:["uma ação e 2 PD"], action:"evaluation" },
      { id:"foco-mental", name:"Foco Mental", text:"Quando faz um teste mental, você pode gastar 4 PD para receber +d8 no teste.", highlights:["teste mental","4 PD"], action:"focusMental", cost:4, sides:8 },
      { id:"olhar-infalivel", name:"Olhar Infalível", text:"Quando faz um teste de examinar, você pode gastar 2 PD para rolar novamente um dos dados do teste.", highlights:["teste de examinar","2 PD"] }
    ]
  },
  antonio: {
    id: "antonio", name: "Antônio", profile: "Analista", occupation: "Professor", level: 6,
    accent: "#4a84cf", portrait: "./assets/characters/antonio.png", token: "./assets/tokens/antonio.png", thumbPosition:"50% 15%", maxPV: 24, maxPD: 24,
    attributes: { fisico: 6, mente: 12, emocao: 6 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:[s(10,"mente","Humanas"), s(8,"mente","Burocracia")], atletismo:s(4,"fisico"), crime:s(8,"fisico"),
      disciplina:s(10,"emocao"), enganacao:s(8,"emocao"), furtividade:s(6,"fisico"), intimidar:s(4,"emocao"),
      intuicao:s(8,"emocao"), luta:s(4,"fisico"), maquinas:s(4,"mente"), medicina:s(4,"mente"),
      ocultismo:s(10,"mente"), percepcao:s(8,"mente"), persuasao:s(4,"emocao"), pesquisar:s(4,"mente"),
      pontaria:s(6,"fisico"), sobrevivencia:s(4,"mente"), tecnologia:s(6,"mente"), vigor:s(8,"fisico")
    },
    abilities: [
      { id:"amor-descoberta", name:"Amor pela Descoberta", text:"Quando examina um ponto de interesse e recebe uma informação nova, você recupera 1 PD.", highlights:["examina","1 PD"] },
      { id:"avaliacao", name:"Avaliação", text:"Você pode gastar uma ação e 2 PD para observar um ser ou um ambiente. Você recebe 2d4 que pode usar em testes relativos àquele ser ou ambiente (você pode usá-los como quiser, recebendo +2d4 em um teste ou +d4 em dois testes). Você não pode acumular mais do que dois dados bônus por esta habilidade.", highlights:["uma ação e 2 PD"], action:"evaluation" },
      { id:"mentoria", name:"Mentoria", text:"Quando ajuda outro personagem, você pode fazer um teste da perícia que usou para ajudar contra DT 7. Se passar, o personagem ajudado pode substituir um dos dados rolados por ele pela sua rolagem alta.", highlights:["ajuda","DT 7"] }
    ]
  },
  heitor: {
    id: "heitor", name: "Heitor", profile: "Executor", occupation: "Policial", level: 6,
    accent: "#d13b22", portrait: "./assets/characters/heitor.png", token: "./assets/tokens/heitor.png", thumbPosition:"50% 12%", maxPV: 34, maxPD: 20, maxImpulse: 5,
    attributes: { fisico: 10, mente: 6, emocao: 8 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:s(8,"mente","Tática"), atletismo:s(10,"fisico"), crime:s(4,"fisico"),
      disciplina:s(6,"emocao"), enganacao:s(4,"emocao"), furtividade:s(4,"fisico"), intimidar:s(6,"emocao"),
      intuicao:s(4,"emocao"), luta:s(10,"fisico"), maquinas:s(4,"mente"), medicina:s(4,"mente"),
      ocultismo:s(4,"mente"), percepcao:s(10,"mente"), persuasao:s(4,"emocao"), pesquisar:s(6,"mente"),
      pontaria:s(8,"fisico"), sobrevivencia:s(4,"mente"), tecnologia:s(4,"mente"), vigor:s(8,"fisico")
    },
    abilities: [
      { id:"impeto", name:"Ímpeto", text:"Você possui uma barra de ímpeto com cinco espaços. Sempre que falha em um teste, você preenche um espaço na barra. Você pode apagar espaços preenchidos para: apagar um espaço e receber +d4 em um teste; apagar dois espaços e receber +d10 em um teste; apagar três espaços e aumentar um atributo em um passo até o fim da cena; apagar cinco espaços e fazer uma ação extra na rodada.", highlights:["barra de ímpeto","espaços","falha","teste","atributo","passo"], highlightOnce:["espaços"], tracker:"impulse", spendTiers:[{cost:1,kind:"die",sides:4},{cost:2,kind:"die",sides:10},{cost:3,kind:"step"},{cost:5,kind:"action"}] },
      { id:"incansavel", name:"Incansável", text:"Uma vez por cena de conflito, você pode gastar 5 PV para fazer uma ação extra.", highlights:["5 PV","ação extra"] },
      { id:"linha-de-tiro", name:"Linha de Tiro", text:"Você recebe proficiência com armas de fogo e, quando faz um teste de ataque com essas armas, pode gastar 4 PD para receber +d10 no teste.", highlights:["proficiência","4 PD"] }
    ]
  }
};

export function defaultRuntimeState() {
  return {
    v: 3,
    testDt: null,
    assignments: {},
    characters: Object.fromEntries(Object.values(CHARACTERS).map(c => [c.id, {
      pv: c.maxPV, pd: c.maxPD, impulse: 0, evaluationDice: 0, readiness: false,
      pendingDice: [], stepMods: { fisico: 0, mente: 0, emocao: 0 }, updatedAt: Date.now()
    }]))
  };
}

export function stepDie(sides, delta = 0) {
  let idx = DIE_STEPS.indexOf(Number(sides));
  if (idx < 0) idx = 0;
  idx = Math.max(0, Math.min(DIE_STEPS.length - 1, idx + Number(delta || 0)));
  return DIE_STEPS[idx];
}

export function labelSkill(character, key) {
  const base = SKILL_LABELS[key] || key;
  const spec = character?.skills?.[key]?.specialization;
  return spec ? `${base} (${spec})` : base;
}
