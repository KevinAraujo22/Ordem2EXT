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
//  CAMPOS QUE DAO BOTOES/EFEITOS A UMA HABILIDADE (sem eles e so um texto):
//    boost: { cost, sides, scope, label }  -> gasta PD, +dX no proximo teste
//                                            (scope: "any" | "fisico" | "mente" | "emocao")
//    tracker: "impulse"   -> barra de Impeto; Executor ganha 1 ao falhar.
//                            Gastos padrao: 1 = +d4, 3 = +1 passo; sobrescreva com
//                            spendTiers:[{cost:1,kind:"die",sides:4},{cost:3,kind:"step"}]
//    tracker: "analysis"  -> marcadores de Analise (+2 por acao, max 4), +-1 num dado
//    reroll: { cost, oncePerRound, notOne } -> rola de novo um dado apos o teste
//    check: { cost, skill, dt, reward }     -> teste proprio; reward "heal" | "die"
//    testBonus: { value, label }            -> bonus fixo aplicado apos o teste
//    skillStep: { pericia: passos }         -> aumento de passo permanente na pericia
//    healBonus: N                           -> soma N nas curas
//    reroll: { skill, below }               -> limita a pericia e o resultado do dado
//    critStep: { skill }                    -> critico se o 2o dado for o 1o + 1
//
//  EQUIPAMENTOS (opcional): armor: N  e  equipment: [{ id, name, text, qty }]
//  sao o estado INICIAL; o que for mudado na ficha fica salvo na sala.
//
//  DEPOIS DE EDITAR:
//   - troque/adicione as imagens em assets/characters/ e assets/tokens/
//   - se criar um profile novo (ex. "Bruto"), crie a pasta
//     assets/dice/profile/bruto/ com d4,d6,d8,d10,d12,d20.png
//     (pode copiar de outra pasta) OU reutilize um profile existente.
//   - o rodape esta em app.js.
// ===========================================================================

export const ATTRIBUTES = {
  fisico: { label: "Físico", short: "FIS", defaultColor: "#d13b22" },
  mente: { label: "Mente", short: "MEN", defaultColor: "#4a84cf" },
  emocao: { label: "Emoção", short: "EMO", defaultColor: "#5f9e3e" },
};

export const DIE_STEPS = [4, 6, 8, 10, 12, 20];

export const SKILL_ORDER = [
  "acrobacia", "aptidao", "atletismo", "carisma", "crime", "disciplina", "enganacao", "furtividade",
  "inspecionar", "intimidar", "intuicao", "luta", "maquinas", "medicina", "ocultismo", "percepcao",
  "pontaria", "sobrevivencia", "tecnologia", "vigor"
];

export const SKILL_LABELS = {
  acrobacia: "Acrobacia", aptidao: "Aptidão", atletismo: "Atletismo", carisma: "Carisma", crime: "Crime",
  disciplina: "Disciplina", enganacao: "Enganação", furtividade: "Furtividade", inspecionar: "Inspecionar",
  intimidar: "Intimidar", intuicao: "Intuição", luta: "Luta", maquinas: "Máquinas", medicina: "Medicina",
  ocultismo: "Ocultismo", percepcao: "Percepção", pontaria: "Pontaria",
  sobrevivencia: "Sobrevivência", tecnologia: "Tecnologia", vigor: "Vigor"
};

const s = (die, attribute, specialization = "") => ({ die, attribute, specialization });

export const CHARACTERS = {
  raven: {
    id: "raven", name: "Raven", profile: "Executor", occupation: "Focado", level: 6,
    accent: "#d13b22", portrait: "./assets/characters/raven.png", token: "./assets/tokens/raven.png", thumbPosition:"50% 15%", maxPV: 28, maxPD: 24,
    attributes: { fisico: 10, mente: 8, emocao: 6 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:s(10,"mente","Tática"), atletismo:s(8,"fisico"), crime:s(4,"fisico"),
      disciplina:s(6,"emocao"), enganacao:s(4,"emocao"), furtividade:s(4,"fisico"), intimidar:s(6,"emocao"),
      intuicao:s(4,"emocao"), luta:s(6,"fisico"), maquinas:s(10,"mente"), medicina:s(4,"mente"),
      ocultismo:s(4,"mente"), percepcao:s(8,"mente"), carisma:s(4,"emocao"), inspecionar:s(4,"mente"),
      pontaria:s(10,"fisico"), sobrevivencia:s(8,"mente"), tecnologia:s(4,"mente"), vigor:s(10,"fisico")
    },
    abilities: [
      { id:"estoico", name:"Estoico", text:"Você recebe +d6 em testes de trauma e, na primeira vez em que faz um teste de trauma numa cena, recupera 9 PD.", highlights:["testes de trauma","teste de trauma","9 PD"] },
      { id:"impeto", name:"Ímpeto", text:"Você possui uma barra de ímpeto com 3 espaços. Sempre que falha em um teste, você preenche um espaço na barra. Como uma ação livre, você pode gastar 1 espaço para receber +d4 em um teste, ou 3 espaços para aumentar um atributo em um passo até o fim da cena. No fim da cena, sua barra de ímpeto esvazia.", highlights:["barra de ímpeto","espaços","falha","ação livre","teste","atributo","passo"], highlightOnce:["espaços"], tracker:"impulse" },
      { id:"para-bellum", name:"Para Bellum", text:"Você causa +2 pontos de dano com armas de fogo.", highlights:["+2"] },
      { id:"focado", name:"Focado", text:"Quando faz um teste de Físico, você pode gastar 4 PD para receber +d8 no teste.", highlights:["teste de Físico","4 PD"], boost:{ cost:4, sides:8, scope:"fisico", label:"NO PRÓXIMO TESTE FÍSICO" } }
    ]
  },
  val: {
    id: "val", name: "Val", profile: "Vigilante", occupation: "Curandeiro", level: 6,
    accent: "#5f9e3e", portrait: "./assets/characters/val.png", token: "./assets/tokens/val.png", thumbPosition:"50% 15%", maxPV: 18, maxPD: 32,
    attributes: { fisico: 6, mente: 10, emocao: 8 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:s(10,"mente","Exatas"), atletismo:s(4,"fisico"), crime:s(4,"fisico"),
      disciplina:s(10,"emocao"), enganacao:s(6,"emocao"), furtividade:s(4,"fisico"), intimidar:s(4,"emocao"),
      intuicao:s(8,"emocao"), luta:s(4,"fisico"), maquinas:s(4,"mente"), medicina:s(10,"mente"),
      ocultismo:s(8,"mente"), percepcao:s(6,"mente"), carisma:s(8,"emocao"), inspecionar:s(6,"mente"),
      pontaria:s(10,"fisico"), sobrevivencia:s(4,"mente"), tecnologia:s(10,"mente"), vigor:s(4,"fisico")
    },
    abilities: [
      { id:"prontidao", name:"Prontidão", text:"Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, você pode gastar 2 PD para rolar novamente, ou para fazer o outro ser rolar novamente, um dos dados do teste cujo resultado não tenha sido 1. Além disso, em combates, você pode fazer sua ação na fase dela ou em fases posteriores, e após qualquer ação daquela fase já ter sido rolada.", highlights:["uma vez por rodada","2 PD"], reroll:{ cost:2, oncePerRound:true, notOne:true } },
      { id:"sexto-sentido", name:"Sexto Sentido", text:"Uma vez por cena, você pode gastar 3 PD para fazer um teste de Intuição (DT 10). Se passar, tem um pressentimento sobre a situação: a critério do mestre, recebe uma dica sobre a cena ou um d10 de bônus que deve usar até o fim da cena.", highlights:["uma vez por cena","3 PD","DT 10"], check:{ cost:3, skill:"intuicao", dt:10, reward:"die", sides:10 } },
      { id:"socorrista", name:"Socorrista", text:"Você pode gastar uma ação e 2 PD para curar um aliado em alcance curto. Faça um teste de Medicina (DT 10). Se passar, você cura uma quantidade de PV do aliado igual à RA do teste. Você só pode usar este poder em um mesmo alvo uma vez por cena e, na rodada em que o usa, o alvo não pode fazer nenhuma ação.", highlights:["2 PD","DT 10","RA"], check:{ cost:2, skill:"medicina", dt:10, reward:"heal" } },
      { id:"curandeiro", name:"Curandeiro", text:"Sempre que você usa um efeito que cura PV ou PD, seu efeito cura +4 PV ou +4 PD.", highlights:["cura","+4 PV","+4 PD"], healBonus:4 }
    ]
  },
  amanda: {
    id: "amanda", name: "Amanda", profile: "Analista", occupation: "Observador", level: 6,
    accent: "#4a84cf", portrait: "./assets/characters/amanda.png", token: "./assets/tokens/amanda.png", thumbPosition:"50% 15%", maxPV: 26, maxPD: 26,
    attributes: { fisico: 8, mente: 8, emocao: 8 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:[s(8,"mente","Burocracia"), s(8,"mente","Exatas")], atletismo:s(4,"fisico"), crime:s(6,"fisico"),
      disciplina:s(6,"emocao"), enganacao:s(6,"emocao"), furtividade:s(4,"fisico"), intimidar:s(4,"emocao"),
      intuicao:s(8,"emocao"), luta:s(4,"fisico"), maquinas:s(6,"mente"), medicina:s(6,"mente"),
      ocultismo:s(4,"mente"), percepcao:s(10,"mente"), carisma:s(4,"emocao"), inspecionar:s(10,"mente"),
      pontaria:s(4,"fisico"), sobrevivencia:s(4,"mente"), tecnologia:s(10,"mente"), vigor:s(4,"fisico")
    },
    abilities: [
      { id:"analise", name:"Análise", text:"Você pode gastar uma ação para receber 2 marcadores de análise. Quando faz um teste, após rolar os dados, pode gastar quantos marcadores quiser. Para cada marcador gasto, pode mudar o resultado de um dado em +1 ou -1 (até o máximo daquele dado). Você pode acumular no máximo 4 marcadores de análise e, no fim da cena, perde quaisquer marcadores não usados.", highlights:["ação","2 marcadores de análise","+1","-1","4 marcadores de análise"], tracker:"analysis" },
      { id:"foco-mental", name:"Foco Mental", text:"Quando faz um teste mental (qualquer teste com o atributo Mente), você pode gastar 4 PD para receber +d8 no teste.", highlights:["teste mental","4 PD"], boost:{ cost:4, sides:8, scope:"mente", label:"NO PRÓXIMO TESTE MENTAL" } },
      { id:"olhar-infalivel", name:"Olhar Infalível", text:"Quando faz um teste da ação examinar, você pode gastar 2 PD para rolar novamente um dos dados do teste.", highlights:["examinar","2 PD"], reroll:{ cost:2 } },
      { id:"observador", name:"Observador", text:"Sempre que você faz a ação investigar, pode escolher duas perícias da lista do ponto de interesse. Além disso, se escolher a opção examinar, você recebe +d8 no teste.", highlights:["investigar","examinar"], boost:{ cost:0, sides:8, scope:"any", label:"NO TESTE DE EXAMINAR" } }
    ]
  },
  antonio: {
    id: "antonio", name: "Antônio", profile: "Analista", occupation: "Mentor", level: 6,
    accent: "#4a84cf", portrait: "./assets/characters/antonio.png", token: "./assets/tokens/antonio.png", thumbPosition:"50% 15%", maxPV: 24, maxPD: 24,
    attributes: { fisico: 6, mente: 12, emocao: 6 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:[s(10,"mente","Humanas"), s(8,"mente","Burocracia")], atletismo:s(4,"fisico"), crime:s(8,"fisico"),
      disciplina:s(10,"emocao"), enganacao:s(8,"emocao"), furtividade:s(6,"fisico"), intimidar:s(4,"emocao"),
      intuicao:s(8,"emocao"), luta:s(4,"fisico"), maquinas:s(4,"mente"), medicina:s(4,"mente"),
      ocultismo:s(10,"mente"), percepcao:s(8,"mente"), carisma:s(4,"emocao"), inspecionar:s(8,"mente"),
      pontaria:s(6,"fisico"), sobrevivencia:s(4,"mente"), tecnologia:s(6,"mente"), vigor:s(4,"fisico")
    },
    abilities: [
      { id:"analise", name:"Análise", text:"Você pode gastar uma ação para receber 2 marcadores de análise. Quando faz um teste, após rolar os dados, pode gastar quantos marcadores quiser. Para cada marcador gasto, pode mudar o resultado de um dado em +1 ou -1 (até o máximo daquele dado). Você pode acumular no máximo 4 marcadores de análise e, no fim da cena, perde quaisquer marcadores não usados.", highlights:["ação","2 marcadores de análise","+1","-1","4 marcadores de análise"], tracker:"analysis" },
      { id:"amor-descoberta", name:"Amor pela Descoberta", text:"Quando examina um ponto de interesse e recebe uma informação nova, você recupera 1 PD.", highlights:["examina","1 PD"] },
      { id:"obcecado-detalhes", name:"Obcecado por Detalhes", text:"Você recebe +1 em testes da ação examinar e, quando faz um teste de Inspecionar, recebe um aumento de passo.", highlights:["+1","examinar","Inspecionar","aumento de passo"], testBonus:{ value:1, label:"+1 EXAMINAR" }, skillStep:{ inspecionar:1 } },
      { id:"mentoria", name:"Mentor", text:"Quando ajuda outro personagem, você pode fazer um teste da perícia que usou para ajudar contra DT 7. Se passar, o personagem ajudado pode substituir um dos dados rolados por ele pela sua RA.", highlights:["ajuda","DT 7","RA"] }
    ]
  },
  heitor: {
    id: "heitor", name: "Heitor", profile: "Executor", occupation: "Marcial", level: 6,
    accent: "#d13b22", portrait: "./assets/characters/heitor.png", token: "./assets/tokens/heitor.png", thumbPosition:"50% 12%", maxPV: 34, maxPD: 20, maxImpulse: 5,
    attributes: { fisico: 10, mente: 6, emocao: 8 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:s(8,"mente","Tática"), atletismo:s(10,"fisico"), crime:s(4,"fisico"),
      disciplina:s(6,"emocao"), enganacao:s(4,"emocao"), furtividade:s(4,"fisico"), intimidar:s(6,"emocao"),
      intuicao:s(4,"emocao"), luta:s(10,"fisico"), maquinas:s(4,"mente"), medicina:s(4,"mente"),
      ocultismo:s(4,"mente"), percepcao:s(10,"mente"), carisma:s(4,"emocao"), inspecionar:s(6,"mente"),
      pontaria:s(8,"fisico"), sobrevivencia:s(4,"mente"), tecnologia:s(4,"mente"), vigor:s(8,"fisico")
    },
    abilities: [
      { id:"impeto", name:"Ímpeto", text:"Você possui uma barra de ímpeto com 5 espaços. Sempre que falha em um teste, você preenche um espaço na barra. Como uma ação livre, você pode gastar 1 espaço para receber +d4 em um teste, 2 espaços para receber +d10 em um teste, ou 3 espaços para aumentar um atributo em um passo até o fim da cena. No fim da cena, sua barra de ímpeto esvazia.", highlights:["barra de ímpeto","espaços","falha","ação livre","teste","atributo","passo"], highlightOnce:["espaços"], tracker:"impulse", spendTiers:[{cost:1,kind:"die",sides:4},{cost:2,kind:"die",sides:10},{cost:3,kind:"step"}] },
      { id:"incansavel", name:"Incansável", text:"Uma vez por cena de conflito, você pode gastar 5 PV para fazer uma ação extra.", highlights:["5 PV","ação extra"] },
      { id:"linha-de-tiro", name:"Linha de Tiro", text:"Quando você faz um teste de ataque com armas de fogo, pode gastar 2 PD para receber +d10 no teste.", highlights:["teste de ataque","2 PD"], boost:{ cost:2, sides:10, scope:"any", label:"NO ATAQUE COM ARMA DE FOGO" } },
      { id:"marcial", name:"Marcial", text:"Quando faz um teste de ataque, você pode gastar 4 PD para receber +d10 no teste.", highlights:["teste de ataque","4 PD"], boost:{ cost:4, sides:10, scope:"any", label:"NO PRÓXIMO ATAQUE" } }
    ]
  },
  arthur: {
    id: "arthur", name: "Arthur", profile: "Executor", occupation: "Marcial", level: 6,
    accent: "#d13b22", portrait: "./assets/characters/arthur.png", token: "./assets/tokens/arthur.png", thumbPosition:"50% 15%", portraitFit: "width", maxPV: 34, maxPD: 20, armor: 2,
    attributes: { fisico: 8, mente: 8, emocao: 8 },
    skills: {
      acrobacia:s(4,"fisico"), aptidao:[s(4,"mente","Artes"), s(4,"mente","Atualidades"), s(4,"mente","Burocracia"), s(4,"mente","Exatas"), s(4,"mente","Humanas"), s(6,"mente","Tática")], atletismo:s(10,"fisico"), crime:s(4,"fisico"),
      disciplina:s(8,"emocao"), enganacao:s(4,"emocao"), furtividade:s(4,"fisico"), intimidar:s(8,"emocao"),
      intuicao:s(4,"emocao"), luta:s(10,"fisico"), maquinas:s(6,"mente"), medicina:s(4,"mente"),
      ocultismo:s(4,"mente"), percepcao:s(10,"mente"), carisma:s(4,"emocao"), inspecionar:s(4,"mente"),
      pontaria:s(8,"fisico"), sobrevivencia:s(4,"mente"), tecnologia:s(4,"mente"), vigor:s(10,"fisico")
    },
    abilities: [
      { id:"atletico", name:"Atlético", text:"Aumenta seu atributo de Atletismo em um passo. Além disso, pode gastar 2 PD para rolar novamente um resultado menor que três em testes dessa perícia.", highlights:["Atletismo","um passo","2 PD"], reroll:{ cost:2, skill:"atletismo", below:3 } },
      { id:"tecnica-letal", name:"Técnica Letal", text:"Quando fizer um teste de ataque corpo-a-corpo, você pode considerar como um crítico uma rolagem que tenha um ponto de diferença, porém a segunda rolagem deve ser maior que a primeira. Por exemplo, num teste de luta com 1d10+1d8, 7 no d10 e 8 no d8 contam como crítico; 8 e 7, nessa ordem, não.", highlights:["ataque corpo-a-corpo","crítico"], critStep:{ skill:"luta" } },
      { id:"golpe-pesado", name:"Golpe Pesado", text:"Seus ataques corpo-a-corpo causam +2 de dano total.", highlights:["+2"] },
      { id:"impeto", name:"Ímpeto", text:"Você possui uma barra de ímpeto com 3 espaços. Sempre que falha em um teste, você preenche um espaço na barra. Como uma ação livre, você pode gastar 1 espaço para receber +d4 em um teste, ou 3 espaços para aumentar um atributo em um passo até o fim da cena. No fim da cena, sua barra de ímpeto esvazia.", highlights:["barra de ímpeto","espaços","falha","ação livre","teste","atributo","passo"], highlightOnce:["espaços"], tracker:"impulse" },
      { id:"marcial", name:"Marcial", text:"Pode gastar 4 PD para receber +d10 em um teste de luta corpo-a-corpo.", highlights:["4 PD","luta corpo-a-corpo"], boost:{ cost:4, sides:10, scope:"any", label:"NO ATAQUE CORPO-A-CORPO" } }
    ],
    equipment: [
      { id:"marreta", name:"Marreta", text:"Ocupa 2 espaços. RA+4 Impacto." },
      { id:"submetralhadora", name:"Submetralhadora", text:"Um espaço | RA+4 Perfuração\nRajada. Quando ataca com a arma, você pode gastar 10 munições para fazer uma rajada. Se acertar, pode rolar quantos d4 quantas vezes quiser. Sempre que rolar 2 ou mais, some o valor rolado ao dano causado. Porém, se rolar qualquer 1, seu ataque terá errado." },
      { id:"municoes", name:"Munições", text:"", qty:20 },
      { id:"mochila", name:"Mochila", text:"Aumenta seus espaços em +2." },
      { id:"bandoleira", name:"Bandoleira", text:"Saca itens como ação livre. Ocupa 1 espaço." },
      { id:"protecao-militar", name:"Proteção Militar", text:"Fornece 2 pontinhos de Armadura. Dois espaços." },
      { id:"leitor-infravermelho", name:"Leitor Infravermelho", text:"É como uma pistola com empunhadura ergonômica, gatilho, tela digital traseira e uma lente frontal para medição de temperatura à distância.\nLê gradientes infravermelhos paranormais, como rastros deixados por silhuetas, fluxos térmicos no ar e padrões de movimento residual. Útil para se ter leituras em pontos responsáveis por dano à Membrana, mas requer interpretação.\nOcupa um espaço." },
      { id:"estimulante-bb", name:"Estimulante BB", text:"+1 Espaço. Recupera 2d4 PD.", qty:2 }
    ]
  }
};

export function defaultRuntimeState() {
  return {
    v: 3,
    testDt: null,
    assignments: {},
    characters: Object.fromEntries(Object.values(CHARACTERS).map(c => [c.id, {
      pv: c.maxPV, pd: c.maxPD, armor: c.armor || 0, impulse: 0, analysis: 0, readiness: false,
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
