/*
  Treinos — registro de treinos no navegador, só com JavaScript puro.

  Mapa do arquivo:
    1. Constantes
    2. Datas e formatação
    3. Armazenamento (salvar, carregar, validar)
    4. Cálculos (horas, corridas, metas)
    5. Gráficos em SVG
    6. Telas (painel, treinos, corrida, metas, corpo)
    7. Janelas e formulários
    8. Dados (backup e demonstração)
    9. Eventos e início
*/
"use strict";

/* ==================== 1. Constantes ==================== */

const CHAVE_ARMAZENAMENTO = "treinos-app";

// A ordem importa: as cores foram escolhidas para ficarem distinguíveis nessa sequência.
const MODALIDADES = {
  musculacao: { nome: "Musculação", cor: "#7c5cd6" },
  caminhada:  { nome: "Caminhada",  cor: "#199a78", temDistancia: true },
  corrida:    { nome: "Corrida",    cor: "#c27a0e", temDistancia: true },
  escada:     { nome: "Escada",     cor: "#d6457c" },
  tenis:      { nome: "Tênis",      cor: "#2f7fc4" },
  danca:      { nome: "Dança",      cor: "#a8479e" },
  outra:      { nome: "Outra",      cor: "#6b8f23", temDistancia: true }
};

const TIPOS_CORRIDA = {
  continuo: "Contínuo",
  intervalado: "Intervalado",
  caminhada: "Corrida com caminhada"
};

const TIPOS_META = {
  diasSemana:       { texto: "Treinar X dias por semana",        unidade: "dias",   periodo: "semana", titulo: x => `Treinar ${x} ${x === 1 ? "dia" : "dias"} por semana` },
  horasMes:         { texto: "Acumular X horas no mês",          unidade: "h",      periodo: "mes",    titulo: x => `Acumular ${formatarNumero(x)} h no mês` },
  kmSemana:         { texto: "Correr X km por semana",           unidade: "km",     periodo: "semana", titulo: x => `Correr ${formatarNumero(x)} km por semana` },
  corridasSemana:   { texto: "Correr X vezes por semana",        unidade: "vezes",  periodo: "semana", titulo: x => `Correr ${x} ${x === 1 ? "vez" : "vezes"} por semana` },
  horasCorridaMes:  { texto: "Correr X horas no mês",            unidade: "h",      periodo: "mes",    titulo: x => `Correr ${formatarNumero(x)} h no mês` },
  musculacaoSemana: { texto: "Fazer musculação X vezes por semana", unidade: "vezes", periodo: "semana", titulo: x => `Musculação ${x} ${x === 1 ? "vez" : "vezes"} por semana` },
  prova:            { texto: "Completar uma corrida de X km",    unidade: "km",     periodo: "sempre", titulo: x => `Completar uma corrida de ${formatarNumero(x)} km` }
};

const MEDIDAS_INICIAIS = ["Cintura", "Abdômen", "Quadril", "Braço", "Coxa"];

/* ==================== 2. Datas e formatação ==================== */

// As datas são guardadas como texto "AAAA-MM-DD", no horário local.
function dataParaTexto(data) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}

function textoParaData(texto) {
  const [ano, mes, dia] = texto.split("-").map(Number);
  return new Date(ano, mes - 1, dia, 12);
}

const hojeTexto = () => dataParaTexto(new Date());

function somarDias(data, quantidade) {
  const nova = new Date(data);
  nova.setDate(nova.getDate() + quantidade);
  return nova;
}

// A semana começa na segunda-feira.
function inicioDaSemana(data) {
  const diasDesdeSegunda = (data.getDay() + 6) % 7;
  return somarDias(data, -diasDesdeSegunda);
}

function intervaloDoPeriodo(periodo, referencia = new Date()) {
  const ano = referencia.getFullYear();
  const mes = referencia.getMonth();
  let inicio, fim;
  if (periodo === "semana") {
    inicio = inicioDaSemana(referencia);
    fim = somarDias(inicio, 6);
  } else if (periodo === "mes") {
    inicio = new Date(ano, mes, 1, 12);
    fim = new Date(ano, mes + 1, 0, 12);
  } else {
    inicio = new Date(ano, 0, 1, 12);
    fim = new Date(ano, 11, 31, 12);
  }
  return { inicio: dataParaTexto(inicio), fim: dataParaTexto(fim) };
}

function formatarData(texto, opcoes = { day: "2-digit", month: "2-digit", year: "numeric" }) {
  return textoParaData(texto).toLocaleDateString("pt-BR", opcoes);
}

function formatarNumero(numero, casas = 2) {
  return numero.toLocaleString("pt-BR", { maximumFractionDigits: casas });
}

function formatarDuracao(minutos) {
  const total = Math.round(minutos);
  if (total < 60) return `${total} min`;
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  return resto ? `${horas}h${String(resto).padStart(2, "0")}` : `${horas}h`;
}

function formatarRitmo(minutosPorKm) {
  const segundos = Math.round(minutosPorKm * 60);
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")} /km`;
}

// Aceita "5,5" ou "5.5". Devolve null se estiver vazio e NaN se não for número.
function lerNumero(texto) {
  const limpo = String(texto ?? "").trim().replace(",", ".");
  if (limpo === "") return null;
  return /^\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : NaN;
}

const numeroParaCampo = numero => (numero == null ? "" : String(numero).replace(".", ","));

// TODO texto digitado pela pessoa passa por aqui antes de ir para a tela.
function escapar(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, caractere =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[caractere]));
}

const criarId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ==================== 3. Armazenamento ==================== */

function estadoVazio() {
  return {
    versao: 1,
    treinos: [],
    descansos: [],
    metas: [],
    corpo: {
      campos: MEDIDAS_INICIAIS.map((nome, indice) => ({ id: "medida" + indice, nome })),
      registros: []
    },
    alvoCorridaKm: 10,
    descansoSegundos: 60,
    tema: "escuro",
    plano: planoVazio()
  };
}

/*
  Confere dados vindos do localStorage ou de um backup e devolve uma cópia limpa,
  só com os campos conhecidos. Se algo estiver errado, lança um erro.
*/
function validarDados(dados) {
  const exigir = (condicao, mensagem) => { if (!condicao) throw new Error(mensagem); };
  const ehObjeto = valor => valor !== null && typeof valor === "object" && !Array.isArray(valor);
  const lista = (valor, nome) => { exigir(Array.isArray(valor), `A lista de ${nome} está faltando.`); return valor; };
  const id = valor => { exigir(typeof valor === "string" && /^[\w-]{1,60}$/.test(valor), "Há um identificador inválido."); return valor; };
  const texto = valor => { exigir(valor === undefined || typeof valor === "string", "Há um texto inválido."); return (valor || "").slice(0, 2000); };
  const data = valor => {
    exigir(typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor) && dataParaTexto(textoParaData(valor)) === valor, "Há uma data inválida.");
    return valor;
  };
  const numero = (valor, minimo, maximo) => {
    exigir(typeof valor === "number" && Number.isFinite(valor) && valor >= minimo && valor <= maximo, "Há um número fora do esperado.");
    return valor;
  };
  const numeroOpcional = (valor, minimo, maximo) => (valor == null ? null : numero(valor, minimo, maximo));

  exigir(ehObjeto(dados) && dados.versao === 1, "Este arquivo não parece ser um backup do Treinos.");
  exigir(ehObjeto(dados.corpo), "Os dados do corpo estão faltando.");

  return {
    versao: 1,
    alvoCorridaKm: numero(dados.alvoCorridaKm, 0.1, 1000),
    descansos: lista(dados.descansos, "descansos").map(data),
    tema: dados.tema === "claro" ? "claro" : "escuro",
    descansoSegundos: numeroOpcional(dados.descansoSegundos, 1, 600) ?? 60,
    plano: dados.plano === undefined ? planoVazio() : planoVazio().map((vazio, indice) => {
      const dia = lista(dados.plano, "dias do plano")[indice];
      exigir(ehObjeto(dia), "Há um dia do plano inválido.");
      return {
        nome: texto(dia.nome),
        modalidades: lista(dia.modalidades, "modalidades do plano").filter(m => Object.hasOwn(MODALIDADES, m)),
        exercicios: lista(dia.exercicios, "exercícios do plano").map(e => {
          exigir(ehObjeto(e) && Object.hasOwn(MUSCULOS, e.musculo), "Há um exercício inválido no plano.");
          return { id: id(e.id), nome: texto(e.nome), musculo: e.musculo, series: numeroOpcional(e.series, 1, 20),
            repeticoes: numeroOpcional(e.repeticoes, 1, 1000), carga: numeroOpcional(e.carga, 0, 10000) };
        })
      };
    }),
    treinos: lista(dados.treinos, "treinos").map(treino => {
      exigir(ehObjeto(treino), "Há um treino inválido.");
      const atividades = lista(treino.atividades, "atividades");
      exigir(atividades.length > 0, "Há um treino sem atividades.");
      return {
        id: id(treino.id),
        data: data(treino.data),
        hora: /^\d{2}:\d{2}$/.test(treino.hora) ? treino.hora : "",
        observacao: texto(treino.observacao),
        atividades: atividades.map(atividade => {
          exigir(ehObjeto(atividade) && Object.hasOwn(MODALIDADES, atividade.modalidade), "Há uma modalidade desconhecida.");
          const limpa = {
            modalidade: atividade.modalidade,
            duracaoMin: numero(atividade.duracaoMin, 0.1, 1440),
            esforco: numero(atividade.esforco, 1, 10),
            distanciaKm: MODALIDADES[atividade.modalidade].temDistancia ? numeroOpcional(atividade.distanciaKm, 0.01, 1000) : null
          };
          if (atividade.modalidade === "corrida") {
            limpa.tipoCorrida = Object.hasOwn(TIPOS_CORRIDA, atividade.tipoCorrida) ? atividade.tipoCorrida : "continuo";
            limpa.local = texto(atividade.local);
          }
          if (atividade.modalidade === "musculacao") {
            limpa.exercicios = lista(atividade.exercicios || [], "exercícios").map(exercicio => ({
              nome: texto(exercicio.nome),
              musculo: Object.hasOwn(MUSCULOS, exercicio.musculo) ? exercicio.musculo : null,
              series: lista(exercicio.series, "séries").map(serie => ({
                repeticoes: numeroOpcional(serie.repeticoes, 0, 10000),
                carga: numeroOpcional(serie.carga, 0, 10000)
              }))
            }));
          }
          return limpa;
        })
      };
    }),
    metas: lista(dados.metas, "metas").map(meta => {
      exigir(ehObjeto(meta) && Object.hasOwn(TIPOS_META, meta.tipo), "Há uma meta desconhecida.");
      exigir(["ativa", "concluida", "arquivada"].includes(meta.status), "Há uma meta com situação desconhecida.");
      return {
        id: id(meta.id),
        tipo: meta.tipo,
        alvo: numero(meta.alvo, 0.1, 10000),
        status: meta.status,
        criadaEm: data(meta.criadaEm),
        concluidaEm: meta.concluidaEm ? data(meta.concluidaEm) : null,
        periodoIgnorado: meta.periodoIgnorado ? texto(meta.periodoIgnorado) : null
      };
    }),
    corpo: {
      campos: lista(dados.corpo.campos, "medidas").map(campo => ({ id: id(campo.id), nome: texto(campo.nome) })),
      registros: lista(dados.corpo.registros, "registros do corpo").map(registro => {
        exigir(ehObjeto(registro) && ehObjeto(registro.medidas), "Há um registro do corpo inválido.");
        const medidas = {};
        for (const [campoId, valor] of Object.entries(registro.medidas)) {
          medidas[id(campoId)] = numero(valor, 0, 1000);
        }
        return { id: id(registro.id), data: data(registro.data), peso: numeroOpcional(registro.peso, 1, 1000), medidas, observacao: texto(registro.observacao) };
      })
    }
  };
}

let meusDados = estadoVazio();   // os dados de verdade
let dadosDemo = null;            // dados fictícios (só existem no modo de demonstração)
let problemaArmazenamento = null; // null, "corrompido", "indisponivel" ou "cheio"

// Tudo na tela lê daqui: no modo demonstração, os dados reais nem são tocados.
const dados = () => dadosDemo || meusDados;

function carregar() {
  let textoSalvo;
  problemaArmazenamento = null;
  try {
    textoSalvo = localStorage.getItem(CHAVE_ARMAZENAMENTO);
  } catch {
    problemaArmazenamento = "indisponivel";
    return;
  }
  if (textoSalvo === null) { meusDados = estadoVazio(); return; }
  try {
    meusDados = validarDados(JSON.parse(textoSalvo));
  } catch {
    // Não apagamos nada: os dados antigos ficam guardados até a pessoa decidir.
    meusDados = estadoVazio();
    problemaArmazenamento = "corrompido";
  }
}

function salvar() {
  if (dadosDemo) return true;                              // demonstração nunca salva
  if (problemaArmazenamento === "corrompido") return false; // não sobrescreve o que não conseguimos ler
  try {
    localStorage.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(meusDados));
    problemaArmazenamento = null;
    return true;
  } catch (erro) {
    problemaArmazenamento = erro.name === "QuotaExceededError" ? "cheio" : "indisponivel";
    return false;
  }
}

// Chamada depois de qualquer mudança: atualiza metas, salva, redesenha e avisa.
function registrarMudanca(mensagem) {
  const metasConcluidas = atualizarMetas(dados());
  const salvou = salvar();
  desenharTela();
  if (!salvou) mostrarRecado("Não consegui salvar no navegador. Veja o aviso no topo da tela.");
  else if (mensagem) mostrarRecado(dadosDemo ? mensagem + " (demonstração, nada é salvo)" : mensagem);
  if (metasConcluidas.length) comemorar(metasConcluidas);
}

/* ==================== 4. Cálculos ==================== */

const treinosEntre = (estado, inicio, fim) => estado.treinos.filter(t => t.data >= inicio && t.data <= fim);
const atividadesDe = treinos => treinos.flatMap(t => t.atividades);
const somarMinutos = treinos => atividadesDe(treinos).reduce((total, a) => total + a.duracaoMin, 0);
const contarDiasAtivos = treinos => new Set(treinos.map(t => t.data)).size;
const ordenarDoMaisNovo = lista => [...lista].sort((a, b) => (b.data + (b.hora || "")).localeCompare(a.data + (a.hora || "")));

// Cada corrida é uma atividade do tipo "corrida" dentro de um treino.
function listarCorridas(estado) {
  return ordenarDoMaisNovo(estado.treinos).flatMap(treino =>
    treino.atividades
      .filter(a => a.modalidade === "corrida")
      .map(a => ({ ...a, treinoId: treino.id, data: treino.data, ritmo: a.distanciaKm ? a.duracaoMin / a.distanciaKm : null })));
}

function ultimasSemanas(quantidade) {
  const semanaAtual = inicioDaSemana(new Date());
  return Array.from({ length: quantidade }, (_, indice) => {
    const inicio = somarDias(semanaAtual, -7 * (quantidade - 1 - indice));
    return { inicio: dataParaTexto(inicio), fim: dataParaTexto(somarDias(inicio, 6)) };
  });
}

// Identifica o período de uma meta (a semana, o mês, ou "sempre").
function chaveDoPeriodo(meta, dataTexto) {
  const periodo = TIPOS_META[meta.tipo].periodo;
  if (periodo === "sempre") return "sempre";
  return intervaloDoPeriodo(periodo, textoParaData(dataTexto)).inicio;
}

function progressoDaMeta(estado, meta, dataReferencia = hojeTexto()) {
  const periodo = TIPOS_META[meta.tipo].periodo;
  const intervalo = periodo === "sempre"
    ? { inicio: meta.criadaEm, fim: "9999-12-31" }
    : intervaloDoPeriodo(periodo, textoParaData(dataReferencia));
  const treinos = treinosEntre(estado, intervalo.inicio, intervalo.fim);
  const corridas = atividadesDe(treinos).filter(a => a.modalidade === "corrida");
  const somar = (lista, campo) => lista.reduce((total, item) => total + (item[campo] || 0), 0);

  const calculos = {
    diasSemana: () => contarDiasAtivos(treinos),
    horasMes: () => somarMinutos(treinos) / 60,
    kmSemana: () => somar(corridas, "distanciaKm"),
    corridasSemana: () => corridas.length,
    horasCorridaMes: () => somar(corridas, "duracaoMin") / 60,
    musculacaoSemana: () => treinos.filter(t => t.atividades.some(a => a.modalidade === "musculacao")).length,
    prova: () => Math.max(0, ...corridas.map(c => c.distanciaKm || 0))
  };
  const atual = calculos[meta.tipo]();
  // a folga de 0,000001 evita que 9,9999999 km pareça menos que 10 km
  return { atual, alvo: meta.alvo, fracao: Math.min(1, (atual + 1e-6) / meta.alvo) };
}

// Conclui metas que chegaram a 100% e reabre as que perderam os registros. Devolve as recém-concluídas.
function atualizarMetas(estado) {
  const recemConcluidas = [];
  for (const meta of estado.metas) {
    if (meta.status === "concluida") {
      if (progressoDaMeta(estado, meta, meta.concluidaEm || hojeTexto()).fracao < 1) {
        meta.status = "ativa";
        meta.concluidaEm = null;
      }
    } else if (meta.status === "ativa") {
      const alcancou = progressoDaMeta(estado, meta).fracao >= 1;
      if (alcancou && meta.periodoIgnorado !== chaveDoPeriodo(meta, hojeTexto())) {
        meta.status = "concluida";
        meta.concluidaEm = hojeTexto();
        recemConcluidas.push(meta);
      }
    }
  }
  return recemConcluidas;
}

/* ==================== 5. Gráficos em SVG ==================== */

// Cada gráfico é registrado durante a montagem da tela e desenhado depois,
// quando já dá para medir a largura disponível.
let graficosPendentes = [];

function reservarGrafico(desenhar) {
  graficosPendentes.push(desenhar);
  return `<div class="grafico" data-grafico="${graficosPendentes.length - 1}"></div>`;
}

function desenharGraficos() {
  document.querySelectorAll("[data-grafico]").forEach(area => {
    area.innerHTML = graficosPendentes[area.dataset.grafico](Math.max(260, area.clientWidth));
  });
}

// Escolhe um topo "redondo" para o eixo (1, 2, 5, 10, 20...).
function topoDoEixo(maximo) {
  if (maximo <= 0) return 1;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  return [1, 2, 4, 5, 10].map(m => m * potencia).find(valor => valor >= maximo);
}

function linhasDeGrade(largura, margem, altura, minimo, maximo, formatar, invertido = false) {
  return [0, 0.5, 1].map(fracao => {
    const y = margem.topo + altura * (1 - fracao);
    const valor = invertido ? maximo - (maximo - minimo) * fracao : minimo + (maximo - minimo) * fracao;
    return `<line x1="${margem.esquerda}" x2="${largura}" y1="${y}" y2="${y}" style="stroke:var(--linha)"/>
      <text x="${margem.esquerda - 7}" y="${y + 4}" text-anchor="end">${formatar(valor)}</text>`;
  }).join("");
}

// pontos: [{ rotulo, valor, dica }]
function graficoDeBarras(largura, pontos, { cor = "#bd2f69", formatar, descricao }) {
  const margem = { topo: 10, esquerda: 38, base: 24 };
  const altura = 160;
  const larguraUtil = largura - margem.esquerda;
  const maximo = topoDoEixo(Math.max(...pontos.map(p => p.valor)));
  const passo = larguraUtil / pontos.length;
  const larguraBarra = Math.max(3, Math.min(30, passo - 3));
  const intervaloRotulos = Math.max(1, Math.ceil(34 / passo));

  const barras = pontos.map((ponto, i) => {
    const x = margem.esquerda + passo * i + (passo - larguraBarra) / 2;
    const h = (ponto.valor / maximo) * altura;
    const base = margem.topo + altura;
    const r = Math.min(4, h, larguraBarra / 2);
    const barra = h > 0
      ? `<path d="M${x},${base} v${-(h - r)} q0,${-r} ${r},${-r} h${larguraBarra - 2 * r} q${r},0 ${r},${r} v${h - r} z" fill="${cor}"/>`
      : "";
    const rotulo = i % intervaloRotulos === 0
      ? `<text x="${x + larguraBarra / 2}" y="${base + 17}" text-anchor="middle">${ponto.rotulo}</text>` : "";
    return `<g class="marca-grafico" data-dica="${ponto.dica}">
      <rect x="${margem.esquerda + passo * i}" y="${margem.topo}" width="${passo}" height="${altura}" fill="transparent"/>${barra}</g>${rotulo}`;
  }).join("");

  return `<svg width="${largura}" height="${margem.topo + altura + margem.base}" role="img" aria-label="${descricao}">
    ${linhasDeGrade(largura, margem, altura, 0, maximo, formatar)}${barras}</svg>`;
}

// pontos: [{ rotulo, valor (ou null), dica }]. Semanas sem valor não viram ponto.
function graficoDeLinha(largura, pontos, { cor = "#7c5cd6", formatar, descricao, invertido = false }) {
  const margem = { topo: 12, esquerda: 46, direita: 14, base: 24 };
  const altura = 150;
  const larguraUtil = largura - margem.esquerda - margem.direita;
  const valores = pontos.filter(p => p.valor != null).map(p => p.valor);
  let minimo = Math.min(...valores);
  let maximo = Math.max(...valores);
  const folga = (maximo - minimo) * 0.15 || Math.max(1, maximo * 0.05);
  minimo = Math.max(0, minimo - folga);
  maximo += folga;

  const x = i => margem.esquerda + (pontos.length === 1 ? larguraUtil / 2 : (larguraUtil * i) / (pontos.length - 1));
  const y = valor => {
    const fracao = (valor - minimo) / (maximo - minimo);
    return margem.topo + altura * (invertido ? fracao : 1 - fracao);
  };
  const comValor = pontos.map((p, i) => ({ ...p, i })).filter(p => p.valor != null);
  const caminho = comValor.map((p, n) => `${n ? "L" : "M"}${x(p.i)},${y(p.valor)}`).join(" ");
  const intervaloRotulos = Math.max(1, Math.ceil(46 / (larguraUtil / Math.max(1, pontos.length - 1))));
  const rotulos = pontos.map((p, i) => (pontos.length - 1 - i) % intervaloRotulos === 0
    ? `<text x="${x(i)}" y="${margem.topo + altura + 18}" text-anchor="middle">${p.rotulo}</text>` : "").join("");
  const marcas = comValor.map(p => `<g class="marca-grafico" data-dica="${p.dica}">
      <circle cx="${x(p.i)}" cy="${y(p.valor)}" r="14" fill="transparent"/>
      <circle cx="${x(p.i)}" cy="${y(p.valor)}" r="4.5" fill="${cor}" style="stroke:var(--superficie)" stroke-width="2"/></g>`).join("");

  return `<svg width="${largura}" height="${margem.topo + altura + margem.base}" role="img" aria-label="${descricao}">
    ${linhasDeGrade(largura - margem.direita, margem, altura, minimo, maximo, formatar, invertido)}
    <path d="${caminho}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round"/>${marcas}${rotulos}</svg>`;
}

// fatias: [{ nome, valor, cor, texto }]
function graficoDeRosca(fatias, textoCentro) {
  const raio = 62;
  const circunferencia = 2 * Math.PI * raio;
  const total = fatias.reduce((soma, f) => soma + f.valor, 0);
  let percorrido = 0;
  const arcos = fatias.map(fatia => {
    const comprimento = (fatia.valor / total) * circunferencia;
    const espaco = fatias.length > 1 ? Math.min(2, comprimento / 2) : 0; // respiro entre as fatias
    const arco = `<circle class="marca-grafico" data-dica="${fatia.nome}: ${fatia.texto}" cx="80" cy="80" r="${raio}" fill="none"
      stroke="${fatia.cor}" stroke-width="24" stroke-dasharray="${comprimento - espaco} ${circunferencia - comprimento + espaco}"
      stroke-dashoffset="${-percorrido}" transform="rotate(-90 80 80)"/>`;
    percorrido += comprimento;
    return arco;
  }).join("");
  return `<svg width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="Tempo por modalidade">
    ${arcos}<text x="80" y="86" text-anchor="middle" style="font-size:20px;font-weight:800;fill:var(--ameixa)">${textoCentro}</text></svg>`;
}

function anelDeProgresso(fracao, cor = "#bd2f69") {
  const raio = 34;
  const circunferencia = 2 * Math.PI * raio;
  const porcentagem = Math.floor(fracao * 100);
  return `<svg class="anel" width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="${porcentagem}% concluído">
    <circle cx="44" cy="44" r="${raio}" fill="none" style="stroke:var(--trilho)" stroke-width="10"/>
    ${fracao > 0 ? `<circle cx="44" cy="44" r="${raio}" fill="none" stroke="${cor}" stroke-width="10" stroke-linecap="round"
      stroke-dasharray="${circunferencia * fracao} ${circunferencia}" transform="rotate(-90 44 44)"/>` : ""}
    <text x="44" y="50" text-anchor="middle">${porcentagem}%</text></svg>`;
}

// Os mesmos números do gráfico, em tabela (ajuda quem usa leitor de tela).
function tabelaDoGrafico(colunas, linhas) {
  return `<details class="tabela-grafico"><summary>Ver em tabela</summary><div class="rolagem"><table>
    <thead><tr>${colunas.map(c => `<th scope="col">${c}</th>`).join("")}</tr></thead>
    <tbody>${linhas.map(l => `<tr>${l.map(v => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
}

/* ==================== 6. Telas ==================== */

// Escolhas feitas na interface (não são salvas).
const visao = {
  tela: "painel",
  periodoPainel: "semana",
  mesCalendario: new Date(new Date().getFullYear(), new Date().getMonth(), 1, 12),
  periodoHistorico: "30",
  modalidadeHistorico: "todas",
  secoesAbertas: new Set()
};

function mensagemVazia(enfeite, titulo, texto, botao = "") {
  return `<div class="cartao vidro vazio"><div class="enfeite" aria-hidden="true">${enfeite}</div>
    <h2>${titulo}</h2><p>${texto}</p>${botao}</div>`;
}

const botaoNovoTreino = (rotulo = "+ Registrar treino", modalidade = "") =>
  `<button type="button" class="botao botao-principal" data-acao="novo-treino" data-modalidade="${modalidade}">${rotulo}</button>`;

function pilulas(acao, opcoes, escolhida, rotulo) {
  return `<div class="pilulas" role="group" aria-label="${rotulo}">${opcoes.map(([valor, texto]) =>
    `<button type="button" data-acao="${acao}" data-valor="${valor}" aria-pressed="${valor === escolhida}">${texto}</button>`).join("")}</div>`;
}

function fraseDoPainel() {
  if (!dados().treinos.length) return "Que bom que você chegou. Cada começo conta.";
  const semana = intervaloDoPeriodo("semana");
  const dias = contarDiasAtivos(treinosEntre(dados(), semana.inicio, semana.fim));
  if (dias === 0) return "Semana difícil? Recomeçar já é ótimo.";
  if (dias === 1) return "Um dia de movimento nesta semana. Isso já vale muito.";
  return `${dias} dias de movimento nesta semana. Que constância bonita!`;
}

/* ----- Painel ----- */
function telaPainel() {
  const estado = dados();
  const horasEm = periodo => {
    const { inicio, fim } = intervaloDoPeriodo(periodo);
    return formatarDuracao(somarMinutos(treinosEntre(estado, inicio, fim)));
  };
  const intervalo = intervaloDoPeriodo(visao.periodoPainel);
  const doPeriodo = treinosEntre(estado, intervalo.inicio, intervalo.fim);
  const nomePeriodo = { semana: "nesta semana", mes: "neste mês", ano: "neste ano" }[visao.periodoPainel];
  const cartaoNumero = (valor, rotulo) =>
    `<div class="cartao vidro"><span class="numero-grande">${valor}</span><span class="rotulo-numero">${rotulo}</span></div>`;
  const metasAtivas = estado.metas.filter(m => m.status === "ativa");

  const graficos = estado.treinos.length
    ? `<section class="cartao vidro"><h2>Horas ${nomePeriodo}</h2>${blocoHoras(doPeriodo, intervalo)}</section>
       <section class="cartao vidro"><h2>Tempo por modalidade</h2>${blocoModalidades(doPeriodo, nomePeriodo)}</section>`
    : mensagemVazia("🌱", "Seus gráficos ganham vida no primeiro treino",
        "Registre o que você fez, do jeito que foi. Uma caminhada curta já conta.", botaoNovoTreino("Registrar meu primeiro treino"));

  return `
    <div class="cabecalho-tela">
      <div><h1>Seu painel</h1><p class="suave">${fraseDoPainel()}</p></div>
      ${pilulas("periodo-painel", [["semana", "Semana"], ["mes", "Mês"], ["ano", "Ano"]], visao.periodoPainel, "Período dos gráficos")}
    </div>
    ${cartaoDoPlanoDeHoje()}
    <div class="grade grade-numeros">
      ${cartaoNumero(horasEm("semana"), "treinados na semana")}
      ${cartaoNumero(horasEm("mes"), "treinados no mês")}
      ${cartaoNumero(horasEm("ano"), "treinados no ano")}
      ${cartaoNumero(contarDiasAtivos(doPeriodo), "dias ativos " + nomePeriodo)}
    </div>
    <div class="grade grade-2">
      <section class="cartao vidro">${calendario()}</section>
      <div>
        ${graficos}
        <section class="cartao vidro"><h2>Metas em andamento</h2>
          ${metasAtivas.length
            ? `<div class="aneis">${metasAtivas.map(meta => `<div>${anelDeProgresso(progressoDaMeta(estado, meta).fracao)}
                <p class="pequeno">${TIPOS_META[meta.tipo].titulo(meta.alvo)}</p></div>`).join("")}</div>`
            : `<p class="suave">Nenhuma meta por enquanto, e tudo bem. Se quiser, <a href="#metas">crie uma bem leve</a>.</p>`}
        </section>
      </div>
    </div>
    <div class="acoes">${botaoNovoTreino()}</div>`;
}

function blocoHoras(treinos, intervalo) {
  const pontos = [];
  const criarPonto = (rotulo, nome, minutos) =>
    pontos.push({ rotulo, nome, valor: minutos / 60, texto: formatarDuracao(minutos), dica: `${nome}: ${formatarDuracao(minutos)}` });

  if (visao.periodoPainel === "ano") {
    const ano = intervalo.inicio.slice(0, 4);
    for (let mes = 0; mes < 12; mes++) {
      const prefixo = `${ano}-${String(mes + 1).padStart(2, "0")}`;
      const nome = new Date(Number(ano), mes, 1).toLocaleDateString("pt-BR", { month: "long" });
      criarPonto(nome.slice(0, 3), nome, somarMinutos(treinos.filter(t => t.data.startsWith(prefixo))));
    }
  } else {
    for (let data = textoParaData(intervalo.inicio); dataParaTexto(data) <= intervalo.fim; data = somarDias(data, 1)) {
      const texto = dataParaTexto(data);
      const rotulo = visao.periodoPainel === "semana"
        ? data.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")
        : String(data.getDate());
      criarPonto(rotulo, formatarData(texto, { day: "numeric", month: "short" }), somarMinutos(treinos.filter(t => t.data === texto)));
    }
  }
  return reservarGrafico(largura => graficoDeBarras(largura, pontos, { formatar: v => formatarNumero(v) + "h", descricao: "Gráfico de barras com as horas treinadas" }))
    + tabelaDoGrafico(["Quando", "Tempo"], pontos.filter(p => p.valor > 0).map(p => [p.nome, p.texto]));
}

function blocoModalidades(treinos, nomePeriodo) {
  const total = somarMinutos(treinos);
  if (!total) return `<p class="suave">Ainda não há treinos ${nomePeriodo}. Quando quiser, é só registrar.</p>`;
  const fatias = Object.entries(MODALIDADES).map(([chave, modalidade]) => {
    const minutos = atividadesDe(treinos).filter(a => a.modalidade === chave).reduce((s, a) => s + a.duracaoMin, 0);
    return { nome: modalidade.nome, cor: modalidade.cor, valor: minutos, texto: `${formatarDuracao(minutos)} · ${Math.round(minutos / total * 100)}%` };
  }).filter(f => f.valor > 0);
  return `<div class="rosca-area">${graficoDeRosca(fatias, formatarDuracao(total))}
    <ul class="rosca-legenda">${fatias.map(f => `<li><span class="ponto" style="--cor:${f.cor}"></span>${f.nome}<span class="valor">${f.texto}</span></li>`).join("")}</ul></div>`;
}

function calendario() {
  const estado = dados();
  const ano = visao.mesCalendario.getFullYear();
  const mes = visao.mesCalendario.getMonth();
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  const espacosAntes = (new Date(ano, mes, 1).getDay() + 6) % 7;
  const titulo = visao.mesCalendario.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const hoje = hojeTexto();

  let celulas = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map(d => `<div class="calendario-semana" aria-hidden="true">${d}</div>`).join("")
    + "<div></div>".repeat(espacosAntes);

  for (let dia = 1; dia <= diasNoMes; dia++) {
    const data = dataParaTexto(new Date(ano, mes, dia, 12));
    const modalidades = [...new Set(atividadesDe(estado.treinos.filter(t => t.data === data)).map(a => a.modalidade))];
    const descanso = !modalidades.length && estado.descansos.includes(data);
    const futuro = data > hoje;
    let classe = "dia", estilo = "", marca = "", descricao = futuro ? "dia futuro" : "sem registro";
    if (modalidades.length) {
      classe += " dia-treino";
      estilo = `--cor:${MODALIDADES[modalidades[0]].cor}`;
      descricao = modalidades.map(m => MODALIDADES[m].nome).join(", ");
      if (modalidades.length > 1) marca = modalidades.slice(0, 3).map(m => `<span class="ponto" style="--cor:${MODALIDADES[m].cor}"></span>`).join("");
    } else if (descanso) {
      classe += " dia-descanso";
      marca = `<span class="lua">☾</span>`;
      descricao = "descanso";
    }
    if (data === hoje) classe += " dia-hoje";
    celulas += `<button type="button" class="${classe}" style="${estilo}" data-acao="abrir-dia" data-data="${data}" ${futuro ? "disabled" : ""}
      aria-label="${formatarData(data, { day: "numeric", month: "long" })}: ${descricao}">${dia}<span class="pontos" aria-hidden="true">${marca}</span></button>`;
  }

  return `<div class="calendario-topo">
      <button type="button" class="botao-icone" data-acao="mudar-mes" data-valor="-1" aria-label="Mês anterior">‹</button>
      <h2 aria-live="polite">${titulo}</h2>
      <button type="button" class="botao-icone" data-acao="mudar-mes" data-valor="1" aria-label="Próximo mês">›</button>
    </div>
    <div class="calendario">${celulas}</div>
    <ul class="legenda" aria-label="Legenda">
      ${Object.values(MODALIDADES).map(m => `<li><span class="ponto" style="--cor:${m.cor}"></span>${m.nome}</li>`).join("")}
      <li><span aria-hidden="true">☾</span>Descanso (listrado)</li>
    </ul>`;
}

/* ----- Treinos ----- */
function textoDaAtividade(atividade) {
  const partes = [formatarDuracao(atividade.duracaoMin), `esforço ${formatarNumero(atividade.esforco)}/10`];
  if (atividade.distanciaKm) partes.splice(1, 0, `${formatarNumero(atividade.distanciaKm)} km`);
  if (atividade.modalidade === "corrida") {
    partes.push(TIPOS_CORRIDA[atividade.tipoCorrida]);
    if (atividade.local) partes.push(escapar(atividade.local));
  }
  const exercicios = (atividade.exercicios || []).map(exercicio => {
    const series = exercicio.series.map(s =>
      `${s.repeticoes ?? "–"}${s.carga != null ? ` × ${formatarNumero(s.carga)} kg` : " rep."}`).join(" · ");
    return `<div class="pequeno exercicio-feito">${miniaturaMusculo(exercicio.musculo || musculoPeloNome(exercicio.nome), 36)}
      <div><strong>${escapar(exercicio.nome)}</strong>${series ? ": " + series : ""}</div></div>`;
  }).join("");
  const modalidade = MODALIDADES[atividade.modalidade];
  return `<div class="atividade"><span class="ponto" style="--cor:${modalidade.cor}"></span>
    <div><strong>${modalidade.nome}</strong> <span class="suave pequeno">${partes.join(" · ")}</span>${exercicios}</div></div>`;
}

function cartaoDoTreino(treino, classe = "cartao vidro") {
  const quando = formatarData(treino.data, { weekday: "long", day: "numeric", month: "long" });
  return `<article class="${classe}">
    <div class="treino-cabecalho">
      <div><h3>${quando}</h3><p class="suave pequeno">${treino.data.slice(0, 4)}${treino.hora ? " · " + treino.hora : ""}</p></div>
      <div class="treino-botoes">
        <button type="button" class="botao-icone" data-acao="editar-treino" data-id="${treino.id}" aria-label="Editar treino de ${quando}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4.500-1L19 8.500 15.500 5 5 15.500 4 20zM13.500 7l3.500 3.500"/></svg></button>
        <button type="button" class="botao-icone" data-acao="excluir-treino" data-id="${treino.id}" aria-label="Excluir treino de ${quando}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/></svg></button>
      </div>
    </div>
    ${treino.atividades.map(textoDaAtividade).join("")}
    ${treino.observacao ? `<div class="observacao">${escapar(treino.observacao)}</div>` : ""}
  </article>`;
}

function telaTreinos() {
  const estado = dados();
  const { periodoHistorico: periodo, modalidadeHistorico: modalidade } = visao;
  let inicio = "";
  if (periodo === "ano") inicio = intervaloDoPeriodo("ano").inicio;
  else if (periodo !== "tudo") inicio = dataParaTexto(somarDias(new Date(), 1 - Number(periodo)));
  const filtrados = ordenarDoMaisNovo(estado.treinos.filter(t =>
    t.data >= inicio && (modalidade === "todas" || t.atividades.some(a => a.modalidade === modalidade))));

  let lista;
  if (!estado.treinos.length) {
    lista = mensagemVazia("📒", "Seu histórico começa aqui", "Tudo que você registrar aparece nesta página, para você ver o caminho que já fez.", botaoNovoTreino("Registrar meu primeiro treino"));
  } else if (!filtrados.length) {
    lista = mensagemVazia("🔎", "Nada por aqui com esses filtros", "Experimente um período maior ou outra modalidade. Seu histórico continua guardado.");
  } else {
    lista = `<p class="suave pequeno" style="margin:14px 0">${filtrados.length} ${filtrados.length === 1 ? "treino" : "treinos"} nesta lista</p>
      <div class="grade">${filtrados.map(t => cartaoDoTreino(t)).join("")}</div>`;
  }

  return `<div class="cabecalho-tela"><h1>Treinos</h1>${botaoNovoTreino()}</div>
    <div class="cartao vidro"><div class="campos filtros">
      <div><span class="rotulo">Período</span>${pilulas("periodo-historico", [["7", "7 dias"], ["30", "30 dias"], ["90", "90 dias"], ["ano", "Ano"], ["tudo", "Tudo"]], periodo, "Período do histórico")}</div>
      <div><label for="filtro-modalidade">Modalidade</label>
        <select id="filtro-modalidade">
          <option value="todas">Todas</option>
          ${Object.entries(MODALIDADES).map(([chave, m]) => `<option value="${chave}" ${chave === modalidade ? "selected" : ""}>${m.nome}</option>`).join("")}
        </select></div>
    </div></div>${lista}`;
}

/* ----- Corrida ----- */
function telaCorrida() {
  const estado = dados();
  const corridas = listarCorridas(estado);
  const alvo = estado.alvoCorridaKm;
  const maior = Math.max(0, ...corridas.map(c => c.distanciaKm || 0));
  const fracao = Math.min(1, maior / alvo);
  const cabecalho = `<div class="cabecalho-tela"><h1>Corrida</h1>${botaoNovoTreino("+ Registrar corrida", "corrida")}</div>`;

  const rumo = `<section class="cartao vidro">
    <h2>Rumo aos ${formatarNumero(alvo)} km</h2>
    <div class="barra-progresso" role="progressbar" aria-label="Progresso rumo à distância-alvo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.floor(fracao * 100)}">
      <div style="width:${fracao * 100}%"></div></div>
    <p>${!maior ? "Cada passo conta. Sua maior corrida vai aparecer aqui."
      : fracao >= 1 ? `Você já chegou lá: sua maior corrida foi de ${formatarNumero(maior)} km. Que orgulho!`
      : `Sua maior corrida: <strong>${formatarNumero(maior)} km</strong> (${Math.floor(fracao * 100)}% do caminho).`}</p>
    <form data-form="alvo" class="acoes" novalidate>
      <div><label for="alvo-km">Distância-alvo (km)</label><input id="alvo-km" name="alvo" inputmode="decimal" value="${numeroParaCampo(alvo)}" style="max-width:160px"></div>
      <button type="submit" class="botao botao-suave" style="align-self:flex-end">Mudar alvo</button>
    </form></section>`;

  if (!corridas.length) {
    return cabecalho + rumo + mensagemVazia("👟", "Que tal a primeira corrida?",
      "Pode ser curtinha, pode ter caminhada no meio. Do seu jeito e no seu tempo.", botaoNovoTreino("Registrar minha primeira corrida", "corrida"));
  }

  const comRitmo = corridas.filter(c => c.ritmo);
  const melhorRitmo = comRitmo.length ? Math.min(...comRitmo.map(c => c.ritmo)) : null;
  const totalKm = corridas.reduce((s, c) => s + (c.distanciaKm || 0), 0);

  const semanas = ultimasSemanas(12).map(semana => {
    const daSemana = comRitmo.filter(c => c.data >= semana.inicio && c.data <= semana.fim);
    const km = daSemana.reduce((s, c) => s + c.distanciaKm, 0);
    const minutos = daSemana.reduce((s, c) => s + c.duracaoMin, 0);
    const rotulo = formatarData(semana.inicio, { day: "2-digit", month: "2-digit" });
    return { rotulo, km, ritmo: km ? minutos / km : null };
  });
  const temNasSemanas = semanas.some(s => s.km > 0);
  const semSemanas = `<p class="suave">Sem corridas nas últimas 12 semanas. Quando voltar, o gráfico volta com você.</p>`;

  const graficoRitmo = !temNasSemanas ? semSemanas
    : `<p class="suave pequeno">Média de cada semana. Quanto mais alto o ponto, mais rápido.</p>`
      + reservarGrafico(largura => graficoDeLinha(largura,
          semanas.map(s => ({ rotulo: s.rotulo, valor: s.ritmo, dica: s.ritmo ? `Semana de ${s.rotulo}: ${formatarRitmo(s.ritmo)}` : "" })),
          { invertido: true, formatar: v => formatarRitmo(v).replace(" /km", ""), descricao: "Evolução do ritmo médio por semana" }))
      + tabelaDoGrafico(["Semana de", "Ritmo médio"], semanas.filter(s => s.ritmo).map(s => [s.rotulo, formatarRitmo(s.ritmo)]));

  const graficoKm = !temNasSemanas ? semSemanas
    : reservarGrafico(largura => graficoDeBarras(largura,
          semanas.map(s => ({ rotulo: s.rotulo, valor: s.km, dica: `Semana de ${s.rotulo}: ${formatarNumero(s.km)} km` })),
          { cor: MODALIDADES.corrida.cor, formatar: v => formatarNumero(v), descricao: "Quilômetros corridos por semana" }))
      + tabelaDoGrafico(["Semana de", "Distância"], semanas.filter(s => s.km).map(s => [s.rotulo, formatarNumero(s.km) + " km"]));

  return cabecalho + rumo + `
    <div class="grade grade-2">
      <div class="cartao vidro"><span class="numero-grande">${melhorRitmo ? formatarRitmo(melhorRitmo) : "–"}</span><span class="rotulo-numero">✨ seu melhor ritmo</span></div>
      <div class="cartao vidro"><span class="numero-grande">${formatarNumero(totalKm)} km</span><span class="rotulo-numero">corridos no total</span></div>
    </div>
    <div class="grade grade-2">
      <section class="cartao vidro"><h2>Ritmo nas últimas 12 semanas</h2>${graficoRitmo}</section>
      <section class="cartao vidro"><h2>Km por semana</h2>${graficoKm}</section>
    </div>
    <section class="cartao vidro"><h2>Suas corridas</h2><div class="rolagem"><table>
      <thead><tr><th scope="col">Data</th><th scope="col">Tipo</th><th scope="col">Local</th><th scope="col">Distância</th><th scope="col">Tempo</th><th scope="col">Ritmo</th><th scope="col">Esforço</th><th scope="col"><span class="so-leitor">Ações</span></th></tr></thead>
      <tbody>${corridas.map(c => `<tr>
        <td>${formatarData(c.data)}</td><td>${TIPOS_CORRIDA[c.tipoCorrida]}</td><td class="texto-livre">${escapar(c.local) || "–"}</td>
        <td>${c.distanciaKm ? formatarNumero(c.distanciaKm) + " km" : "–"}</td><td>${formatarDuracao(c.duracaoMin)}</td>
        <td>${c.ritmo ? formatarRitmo(c.ritmo) : "–"}${c.ritmo === melhorRitmo ? " ✨" : ""}</td><td>${formatarNumero(c.esforco)}/10</td>
        <td><button type="button" class="botao botao-suave" data-acao="editar-treino" data-id="${c.treinoId}" aria-label="Editar corrida de ${formatarData(c.data)}">Editar</button></td>
      </tr>`).join("")}</tbody></table></div></section>`;
}

/* ----- Metas ----- */
function cartaoDaMeta(meta) {
  const estado = dados();
  const referencia = meta.status === "concluida" ? meta.concluidaEm : hojeTexto();
  const progresso = progressoDaMeta(estado, meta, referencia || hojeTexto());
  const tipo = TIPOS_META[meta.tipo];
  const valor = formatarNumero(progresso.atual, 1);
  const quando = { semana: "nesta semana", mes: "neste mês", sempre: "na maior corrida desde a criação" }[tipo.periodo];
  const situacao = meta.status === "concluida"
    ? `Concluída em ${formatarData(meta.concluidaEm)} 🎉`
    : `${valor} de ${formatarNumero(meta.alvo)} ${tipo.unidade} ${quando}`;
  const botao = (acao, texto, classe = "botao-suave") =>
    `<button type="button" class="botao ${classe}" data-acao="${acao}" data-id="${meta.id}">${texto}</button>`;
  const botoes = {
    ativa: botao("arquivar-meta", "Arquivar"),
    concluida: (tipo.periodo === "sempre" ? "" : botao("repetir-meta", "Fazer de novo")) + botao("arquivar-meta", "Arquivar"),
    arquivada: botao("reativar-meta", "Reativar")
  }[meta.status] + botao("excluir-meta", "Excluir", "botao-perigo");

  return `<article class="cartao vidro">
    <div class="meta">${anelDeProgresso(progresso.fracao)}
      <div><h3>${tipo.titulo(meta.alvo)}</h3><p class="suave pequeno">${situacao}</p></div></div>
    <div class="acoes">${botoes}</div></article>`;
}

function telaMetas() {
  const porStatus = status => dados().metas.filter(m => m.status === status);
  const ativas = porStatus("ativa");
  const secao = (status, titulo) => {
    const metas = porStatus(status);
    if (!metas.length) return "";
    return `<details class="secao" data-secao="${status}" ${visao.secoesAbertas.has(status) ? "open" : ""}>
      <summary>${titulo} (${metas.length})</summary><div class="grade grade-2">${metas.map(cartaoDaMeta).join("")}</div></details>`;
  };
  return `<div class="cabecalho-tela"><div><h1>Metas</h1><p class="suave">Pequenas e possíveis. O progresso se calcula sozinho.</p></div>
      <button type="button" class="botao botao-principal" data-acao="nova-meta">+ Nova meta</button></div>
    ${ativas.length ? `<div class="grade grade-2">${ativas.map(cartaoDaMeta).join("")}</div>`
      : mensagemVazia("🎯", "Nenhuma meta em andamento", "Metas são convites, não cobranças. Crie uma quando fizer sentido para você.")}
    ${secao("concluida", "Concluídas")}${secao("arquivada", "Arquivadas")}`;
}

/* ----- Corpo ----- */
function telaCorpo() {
  const { campos, registros } = dados().corpo;
  const emOrdem = [...registros].sort((a, b) => a.data.localeCompare(b.data));
  const series = [{ id: "peso", nome: "Peso", unidade: "kg" }, ...campos.map(c => ({ ...c, unidade: "cm" }))];
  const valorDe = (registro, serie) => (serie.id === "peso" ? registro.peso : registro.medidas[serie.id]) ?? null;

  const graficos = series.map(serie => {
    const comValor = emOrdem.filter(r => valorDe(r, serie) != null);
    if (!comValor.length) return "";
    const pontos = comValor.map(r => ({
      rotulo: formatarData(r.data, { day: "2-digit", month: "2-digit" }),
      valor: valorDe(r, serie),
      dica: `${formatarData(r.data)}: ${formatarNumero(valorDe(r, serie))} ${serie.unidade}`
    }));
    return `<section class="cartao vidro"><h2>${escapar(serie.nome)} <span class="suave pequeno">(${serie.unidade})</span></h2>
      ${reservarGrafico(largura => graficoDeLinha(largura, pontos, { formatar: v => formatarNumero(v, 1), descricao: "Gráfico de linha de " + escapar(serie.nome) }))}</section>`;
  }).join("");

  const tabela = `<section class="cartao vidro"><h2>Histórico</h2><div class="rolagem"><table>
    <thead><tr><th scope="col">Data</th>${series.map(s => `<th scope="col">${escapar(s.nome)} (${s.unidade})</th>`).join("")}<th scope="col">Observação</th><th scope="col"><span class="so-leitor">Ações</span></th></tr></thead>
    <tbody>${[...emOrdem].reverse().map(r => `<tr><td>${formatarData(r.data)}</td>
      ${series.map(s => `<td>${valorDe(r, s) == null ? "–" : formatarNumero(valorDe(r, s))}</td>`).join("")}
      <td class="texto-livre">${escapar(r.observacao) || "–"}</td>
      <td><button type="button" class="botao botao-suave" data-acao="editar-corpo" data-id="${r.id}" aria-label="Editar registro de ${formatarData(r.data)}">Editar</button>
          <button type="button" class="botao botao-perigo" data-acao="excluir-corpo" data-id="${r.id}" aria-label="Excluir registro de ${formatarData(r.data)}">Excluir</button></td></tr>`).join("")}
    </tbody></table></div></section>`;

  return `<div class="cabecalho-tela">
      <div><h1>Corpo</h1><p class="suave">Totalmente opcional. São só informações, sem julgamentos.</p></div>
      <div class="acoes" style="margin:0">
        <button type="button" class="botao botao-suave" data-acao="editar-campos">Campos de medida</button>
        <button type="button" class="botao botao-principal" data-acao="novo-corpo">+ Novo registro</button>
      </div></div>
    ${registros.length ? `<div class="grade grade-2">${graficos}</div>${tabela}`
      : mensagemVazia("🤍", "Nada registrado, e está tudo bem", "Se um dia quiser anotar peso ou medidas, este espaço está aqui. Seu treino vale por si.")}`;
}

/* ----- Desenho geral ----- */
function avisos() {
  let html = "";
  if (dadosDemo) {
    html += `<div class="aviso aviso-demo"><strong>Modo de demonstração.</strong> Os dados são fictícios e nada do que você fizer aqui é salvo.
      <div class="acoes"><button type="button" class="botao botao-suave" data-acao="sair-demo">Voltar para os meus dados</button></div></div>`;
  }
  if (problemaArmazenamento === "corrompido") {
    html += `<div class="aviso" role="alert"><strong>Não consegui ler seus dados salvos.</strong> Eles não foram apagados.
      Baixe uma cópia antes de qualquer coisa; enquanto isso, nada novo será salvo por cima.
      <div class="acoes"><button type="button" class="botao botao-suave" data-acao="baixar-corrompido">Baixar cópia</button>
      <button type="button" class="botao botao-suave" data-acao="importar">Importar um backup</button>
      <button type="button" class="botao botao-perigo" data-acao="recomecar">Começar do zero</button></div></div>`;
  } else if (problemaArmazenamento) {
    html += `<div class="aviso" role="alert"><strong>${problemaArmazenamento === "cheio"
        ? "O espaço de armazenamento do navegador está cheio."
        : "O navegador não está deixando salvar (pode ser uma janela anônima ou uma configuração)."}</strong>
      O que você registrar agora pode se perder ao fechar a página.
      <div class="acoes"><button type="button" class="botao botao-suave" data-acao="exportar">Exportar backup agora</button></div></div>`;
  }
  return html;
}

const TELAS = { painel: telaPainel, treinos: telaTreinos, plano: telaPlano, corrida: telaCorrida, metas: telaMetas, corpo: telaCorpo };

// O tema é uma preferência sua, por isso vem sempre dos seus dados (não da demonstração).
function aplicarTema() {
  const escuro = meusDados.tema === "escuro";
  document.documentElement.dataset.tema = meusDados.tema;
  const botao = document.getElementById("botao-tema");
  botao.setAttribute("aria-label", escuro ? "Mudar para o modo claro" : "Mudar para o modo escuro");
  botao.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${escuro
    ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19"/>'
    : '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>'}</svg>`;
}

function desenharTela() {
  aplicarTema();
  // guarda qual botão estava com o foco, para quem navega pelo teclado não se perder
  const focado = document.activeElement?.closest("#tela [data-acao]");
  const seletorFoco = focado && `#tela ` + ["acao", "valor", "data", "id", "dia"]
    .filter(chave => focado.dataset[chave] !== undefined)
    .map(chave => `[data-${chave}="${focado.dataset[chave]}"]`).join("");

  graficosPendentes = [];
  document.getElementById("avisos").innerHTML = avisos();
  document.getElementById("tela").innerHTML = TELAS[visao.tela]();
  desenharGraficos();
  if (seletorFoco) document.querySelector(seletorFoco)?.focus({ preventScroll: true });

  document.querySelectorAll(".menu a").forEach(link => {
    if (link.dataset.tela === visao.tela) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

/* ==================== 7. Janelas e formulários ==================== */

const janela = document.getElementById("janela");
let rascunho = null; // cópia do treino que está sendo digitado

function abrirJanela(titulo, conteudo) {
  janela.innerHTML = `<div class="janela-topo"><h2 id="titulo-janela">${titulo}</h2>
    <button type="button" class="botao-icone" data-acao="fechar-janela" aria-label="Fechar">✕</button></div>${conteudo}`;
  if (!janela.open) janela.showModal();
  posicionarTemporizador();
}

function fecharJanela() {
  if (janela.open) janela.close();
  rascunho = null;
}

// Pergunta antes de fazer algo que não tem volta. Devolve true ou false.
function confirmar(titulo, mensagem, textoBotao) {
  const caixa = document.getElementById("confirmacao");
  caixa.innerHTML = `<h2 id="titulo-confirmacao">${titulo}</h2><p style="margin-top:8px">${mensagem}</p>
    <form method="dialog" class="acoes"><button class="botao botao-suave" value="nao" autofocus>Cancelar</button>
    <button class="botao botao-principal" value="sim">${textoBotao}</button></form>`;
  caixa.returnValue = "nao";
  caixa.showModal();
  return new Promise(resolver => caixa.addEventListener("close", () => resolver(caixa.returnValue === "sim"), { once: true }));
}

let relogioDoRecado;
function mostrarRecado(mensagem) {
  const recado = document.getElementById("recado");
  recado.textContent = mensagem;
  clearTimeout(relogioDoRecado);
  relogioDoRecado = setTimeout(() => (recado.textContent = ""), 4500);
}

function mostrarErro(mensagem) {
  const area = janela.querySelector(".erro");
  if (!area) return mostrarRecado(mensagem);
  area.textContent = mensagem;
  area.scrollIntoView({ block: "center" });
}

function comemorar(metas) {
  abrirJanela("Você conseguiu!", `<div class="comemoracao">
    <span class="enfeite" aria-hidden="true">🎉</span>
    ${metas.map(m => `<p><strong>${TIPOS_META[m.tipo].titulo(m.alvo)}</strong></p>`).join("")}
    <p style="margin-top:10px">Que alegria ver isso. Cada treino somou. Aproveite esse momento, ele é seu. 💜</p>
    <div class="acoes" style="justify-content:center"><button type="button" class="botao botao-principal" data-acao="fechar-janela">Que bom!</button></div></div>`);
}

/* ----- Detalhes de um dia do calendário ----- */
function abrirDia(data) {
  const estado = dados();
  const treinos = estado.treinos.filter(t => t.data === data);
  const descanso = estado.descansos.includes(data);
  const conteudo = treinos.length ? treinos.map(t => cartaoDoTreino(t, "bloco")).join("")
    : `<p class="suave">${descanso ? "Dia de descanso. Descansar também faz parte. ☾" : "Sem registro neste dia, e tudo bem."}</p>`;
  const botaoDescanso = treinos.length ? ""
    : `<button type="button" class="botao botao-suave" data-acao="alternar-descanso" data-data="${data}">${descanso ? "Desmarcar descanso" : "☾ Marcar descanso"}</button>`;
  abrirJanela(formatarData(data, { day: "numeric", month: "long", year: "numeric" }), `${conteudo}
    <div class="acoes"><button type="button" class="botao botao-principal" data-acao="novo-treino" data-data="${data}">+ Adicionar treino</button>${botaoDescanso}</div>`);
}

/* ----- Formulário de treino ----- */
const novaAtividade = (modalidade = "musculacao") => ({ modalidade, duracao: "", esforco: 5, distancia: "", tipoCorrida: "continuo", local: "", exercicios: [] });
const novoExercicio = () => ({ nome: "", series: [{ repeticoes: "", carga: "" }] });

// O rascunho guarda os valores como texto, exatamente como foram digitados.
function abrirFormularioTreino({ id, data, modalidade, atividades } = {}) {
  const treino = dados().treinos.find(t => t.id === id);
  if (treino) {
    rascunho = {
      id: treino.id, data: treino.data, hora: treino.hora, observacao: treino.observacao,
      atividades: treino.atividades.map(a => ({
        ...novaAtividade(a.modalidade),
        duracao: numeroParaCampo(a.duracaoMin),
        esforco: a.esforco,
        distancia: numeroParaCampo(a.distanciaKm),
        tipoCorrida: a.tipoCorrida || "continuo",
        local: a.local || "",
        exercicios: (a.exercicios || []).map(e => ({
          nome: e.nome,
          musculo: e.musculo,
          series: e.series.map(s => ({ repeticoes: numeroParaCampo(s.repeticoes), carga: numeroParaCampo(s.carga) }))
        }))
      }))
    };
  } else {
    const agora = new Date();
    const hora = `${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}`;
    rascunho = { id: null, data: data || hojeTexto(), hora, observacao: "", atividades: atividades || [novaAtividade(modalidade || "musculacao")] };
  }
  desenharFormularioTreino();
}

// data-caminho diz em que parte do rascunho cada campo é guardado, ex.: "atividades.0.duracao"
function campo(rotulo, caminho, valor, extras = "") {
  const id = "c-" + caminho.replaceAll(".", "-");
  return `<div><label for="${id}">${rotulo}</label><input id="${id}" data-caminho="${caminho}" value="${escapar(valor)}" ${extras}></div>`;
}

function seletor(rotulo, caminho, opcoes, escolhida) {
  const id = "c-" + caminho.replaceAll(".", "-");
  return `<div><label for="${id}">${rotulo}</label><select id="${id}" data-caminho="${caminho}">
    ${opcoes.map(([valor, texto]) => `<option value="${valor}" ${valor === escolhida ? "selected" : ""}>${texto}</option>`).join("")}</select></div>`;
}

function blocoDaAtividade(atividade, i) {
  const base = `atividades.${i}`;
  const ehCorrida = atividade.modalidade === "corrida";
  const temDistancia = MODALIDADES[atividade.modalidade].temDistancia;
  let extra = "";

  if (ehCorrida) {
    extra += `<div class="campos">${seletor("Tipo de corrida", base + ".tipoCorrida", Object.entries(TIPOS_CORRIDA), atividade.tipoCorrida)}
      ${campo("Local", base + ".local", atividade.local, 'maxlength="80" placeholder="parque, esteira…"')}</div>`;
  }
  if (atividade.modalidade === "musculacao") {
    extra += atividade.exercicios.map((exercicio, e) => `<div class="exercicio">
      <div class="linha-exercicio">${miniaturaMusculo(exercicio.musculo || musculoPeloNome(exercicio.nome), 48)}${campo("Exercício", `${base}.exercicios.${e}.nome`, exercicio.nome, 'maxlength="80" list="lista-de-exercicios" placeholder="ex.: agachamento"')}
        <button type="button" class="botao-icone" data-acao="remover-exercicio" data-a="${i}" data-e="${e}" aria-label="Remover exercício ${e + 1}">✕</button></div>
      ${exercicio.series.map((serie, s) => `<div class="linha-serie"><span class="numero-serie" aria-hidden="true">${s + 1}ª</span>
        ${campo(`Repetições<span class="so-leitor"> da série ${s + 1}</span>`, `${base}.exercicios.${e}.series.${s}.repeticoes`, serie.repeticoes, 'inputmode="numeric"')}
        ${campo(`Carga (kg)<span class="so-leitor"> da série ${s + 1}</span>`, `${base}.exercicios.${e}.series.${s}.carga`, serie.carga, 'inputmode="decimal"')}
        <button type="button" class="botao-icone" data-acao="remover-serie" data-a="${i}" data-e="${e}" data-s="${s}" aria-label="Remover série ${s + 1}">−</button></div>`).join("")}
      <button type="button" class="botao botao-suave" data-acao="adicionar-serie" data-a="${i}" data-e="${e}">+ Série</button>
      <button type="button" class="botao botao-suave" data-acao="descansar">⏱ Descansar</button></div>`).join("")
      + `<div class="acoes"><button type="button" class="botao botao-suave" data-acao="adicionar-exercicio" data-a="${i}">+ Exercício (opcional)</button>
        ${atividade.exercicios.length ? "" : '<button type="button" class="botao botao-suave" data-acao="descansar">⏱ Descansar</button>'}</div>`;
  }

  return `<fieldset class="bloco"><legend class="so-leitor">Atividade ${i + 1}</legend>
    <div class="bloco-titulo"><h3><span class="ponto" style="--cor:${MODALIDADES[atividade.modalidade].cor}"></span> Atividade ${i + 1}</h3>
      ${rascunho.atividades.length > 1 ? `<button type="button" class="botao botao-perigo" data-acao="remover-atividade" data-a="${i}">Remover</button>` : ""}</div>
    <div class="campos">
      ${seletor("Modalidade", base + ".modalidade", Object.entries(MODALIDADES).map(([k, m]) => [k, m.nome]), atividade.modalidade)}
      ${campo("Duração (min)", base + ".duracao", atividade.duracao, 'inputmode="decimal" placeholder="ex.: 30"')}
      ${temDistancia ? campo(ehCorrida ? "Distância (km)" : "Distância (km, opcional)", base + ".distancia", atividade.distancia, 'inputmode="decimal" placeholder="ex.: 3,5"') : ""}
    </div>
    <div class="campo"><label for="esforco-${i}">Esforço percebido: <output id="saida-esforco-${i}">${atividade.esforco}</output> de 10</label>
      <input type="range" id="esforco-${i}" min="1" max="10" step="1" value="${atividade.esforco}" data-caminho="${base}.esforco" data-saida="saida-esforco-${i}"></div>
    ${extra}</fieldset>`;
}

function desenharFormularioTreino(focoId) {
  const rolagem = janela.scrollTop;
  abrirJanela(rascunho.id ? "Editar treino" : "Registrar treino", `<form data-form="treino" novalidate>
    <div class="campos">${campo("Data", "data", rascunho.data, `type="date" max="${hojeTexto()}"`)}${campo("Hora", "hora", rascunho.hora, 'type="time"')}</div>
    ${rascunho.atividades.map(blocoDaAtividade).join("")}
    <datalist id="lista-de-exercicios">${Object.values(MUSCULOS).flatMap(m => m.exercicios).map(n => `<option value="${n}"></option>`).join("")}</datalist>
    <div class="acoes" style="margin:0 0 14px"><button type="button" class="botao botao-suave" data-acao="adicionar-atividade">+ Outra atividade</button></div>
    <div class="campo"><label for="observacao">Observação (opcional)</label>
      <textarea id="observacao" data-caminho="observacao" maxlength="1000" placeholder="Como foi?">${escapar(rascunho.observacao)}</textarea></div>
    <p class="erro" role="alert"></p>
    <button type="submit" class="botao botao-principal botao-largo">Salvar treino</button></form>`);
  janela.scrollTop = rolagem;
  if (focoId) document.getElementById(focoId)?.focus();
}

function salvarTreino() {
  if (!rascunho.data) return mostrarErro("Escolha a data do treino.");
  if (rascunho.data > hojeTexto()) return mostrarErro("Essa data ainda não chegou. Registre quando o treino acontecer. 🙂");

  const atividades = [];
  for (const [i, a] of rascunho.atividades.entries()) {
    const onde = `Na atividade ${i + 1}`;
    const duracaoMin = lerNumero(a.duracao);
    if (!(duracaoMin >= 0.1 && duracaoMin <= 1440)) return mostrarErro(`${onde}, conte quantos minutos durou.`);
    const atividade = { modalidade: a.modalidade, duracaoMin, esforco: Number(a.esforco), distanciaKm: null };

    if (MODALIDADES[a.modalidade].temDistancia) {
      const km = lerNumero(a.distancia);
      if (km !== null && !(km >= 0.01 && km <= 1000)) return mostrarErro(`${onde}, confira a distância em km.`);
      if (km === null && a.modalidade === "corrida") return mostrarErro(`${onde}, informe os km para eu calcular seu ritmo.`);
      atividade.distanciaKm = km;
    }
    if (a.modalidade === "corrida") {
      atividade.tipoCorrida = a.tipoCorrida;
      atividade.local = a.local.trim();
    }
    if (a.modalidade === "musculacao") {
      atividade.exercicios = [];
      for (const exercicio of a.exercicios) {
        const series = exercicio.series
          .map(s => ({ repeticoes: lerNumero(s.repeticoes), carga: lerNumero(s.carga) }))
          .filter(s => s.repeticoes !== null || s.carga !== null);
        const nome = exercicio.nome.trim();
        if (!nome && !series.length) continue; // linha vazia é ignorada
        if (!nome) return mostrarErro(`${onde}, dê um nome ao exercício.`);
        if (series.some(s => [s.repeticoes, s.carga].some(v => v !== null && !(v >= 0 && v <= 10000))))
          return mostrarErro(`${onde}, use apenas números nas repetições e cargas.`);
        atividade.exercicios.push({ nome, musculo: musculoPeloNome(nome) || exercicio.musculo || null, series });
      }
    }
    atividades.push(atividade);
  }

  const estado = dados();
  const treino = { id: rascunho.id || criarId(), data: rascunho.data, hora: rascunho.hora, observacao: rascunho.observacao.trim(), atividades };
  const novo = !rascunho.id;
  estado.treinos = estado.treinos.filter(t => t.id !== treino.id).concat(treino);
  estado.descansos = estado.descansos.filter(d => d !== treino.data); // quem treinou não está descansando
  fecharJanela();
  registrarMudanca(novo ? "Treino registrado. Que bom te ver em movimento! 💜" : "Treino atualizado.");
}

/* ----- Formulário de meta ----- */
function abrirFormularioMeta() {
  abrirJanela("Nova meta", `<form data-form="meta" novalidate>
    <div class="campo"><label for="meta-tipo">O que você quer fazer?</label>
      <select id="meta-tipo" name="tipo">${Object.entries(TIPOS_META).map(([k, t]) => `<option value="${k}">${t.texto}</option>`).join("")}</select></div>
    <div class="campo"><label for="meta-alvo">Valor do X</label><input id="meta-alvo" name="alvo" inputmode="decimal" placeholder="ex.: 3"></div>
    <p class="suave pequeno campo">Comece pequeno: é mais gostoso alcançar e aumentar depois. A meta de completar uma corrida conta as corridas de hoje em diante.</p>
    <p class="erro" role="alert"></p>
    <button type="submit" class="botao botao-principal botao-largo">Criar meta</button></form>`);
}

function salvarMeta(formulario) {
  const tipo = formulario.tipo.value;
  const alvo = lerNumero(formulario.alvo.value);
  if (!(alvo >= 0.1 && alvo <= 10000)) return mostrarErro("Escolha um número maior que zero.");
  const contagem = ["diasSemana", "corridasSemana", "musculacaoSemana"].includes(tipo);
  if (contagem && !Number.isInteger(alvo)) return mostrarErro("Para essa meta, use um número inteiro.");
  if (tipo === "diasSemana" && alvo > 7) return mostrarErro("A semana tem 7 dias. Que tal um número até 7?");
  dados().metas.push({ id: criarId(), tipo, alvo, status: "ativa", criadaEm: hojeTexto(), concluidaEm: null, periodoIgnorado: null });
  fecharJanela();
  registrarMudanca("Meta criada. Um passo de cada vez.");
}

/* ----- Formulários do corpo ----- */
function abrirFormularioCorpo(id) {
  const registro = dados().corpo.registros.find(r => r.id === id) || { id: "", data: hojeTexto(), peso: null, medidas: {}, observacao: "" };
  const entrada = (rotulo, nome, valor) => `<div><label for="m-${nome}">${rotulo}</label><input id="m-${nome}" name="${nome}" inputmode="decimal" value="${numeroParaCampo(valor)}"></div>`;
  abrirJanela(id ? "Editar registro" : "Novo registro", `<form data-form="corpo" data-id="${registro.id}" novalidate>
    <p class="suave pequeno campo">Preencha só o que quiser.</p>
    <div class="campo"><label for="m-data">Data</label><input id="m-data" name="data" type="date" max="${hojeTexto()}" value="${registro.data}"></div>
    <div class="campos">${entrada("Peso (kg)", "peso", registro.peso)}
      ${dados().corpo.campos.map(c => entrada(`${escapar(c.nome)} (cm)`, c.id, registro.medidas[c.id])).join("")}</div>
    <div class="campo"><label for="m-obs">Observação (opcional)</label><textarea id="m-obs" name="observacao" maxlength="1000">${escapar(registro.observacao)}</textarea></div>
    <p class="erro" role="alert"></p>
    <button type="submit" class="botao botao-principal botao-largo">Salvar registro</button></form>`);
}

function salvarCorpo(formulario) {
  const corpo = dados().corpo;
  const valores = new FormData(formulario);
  const data = valores.get("data");
  if (!data || data > hojeTexto()) return mostrarErro("Escolha uma data de hoje ou anterior.");

  const peso = lerNumero(valores.get("peso"));
  if (peso !== null && !(peso >= 1 && peso <= 1000)) return mostrarErro("Confira o número do peso.");
  const medidas = {};
  for (const campoMedida of corpo.campos) {
    const valor = lerNumero(valores.get(campoMedida.id));
    if (valor === null) continue;
    if (!(valor >= 0 && valor <= 1000)) return mostrarErro(`Confira o número de ${campoMedida.nome}.`);
    medidas[campoMedida.id] = valor;
  }
  const observacao = valores.get("observacao").trim();
  if (peso === null && !Object.keys(medidas).length && !observacao) return mostrarErro("Preencha pelo menos um campo.");

  const registro = { id: formulario.dataset.id || criarId(), data, peso, medidas, observacao };
  corpo.registros = corpo.registros.filter(r => r.id !== registro.id).concat(registro);
  fecharJanela();
  registrarMudanca("Registro guardado.");
}

function abrirCampos() {
  abrirJanela("Campos de medida", `
    ${dados().corpo.campos.map(c => `<form data-form="renomear-campo" data-id="${c.id}" class="linha-exercicio" novalidate>
      <div><label for="n-${c.id}">Nome da medida</label><input id="n-${c.id}" name="nome" maxlength="40" value="${escapar(c.nome)}"></div>
      <button type="submit" class="botao botao-suave">Renomear</button>
      <button type="button" class="botao-icone" data-acao="remover-campo" data-id="${c.id}" aria-label="Remover ${escapar(c.nome)}">✕</button></form>`).join("")
      || '<p class="suave campo">Nenhuma medida por aqui. Adicione a que quiser.</p>'}
    <form data-form="novo-campo" class="linha-exercicio" style="margin-top:16px" novalidate>
      <div><label for="novo-campo">Nova medida</label><input id="novo-campo" name="nome" maxlength="40" placeholder="ex.: panturrilha"></div>
      <button type="submit" class="botao botao-principal">Adicionar</button></form>
    <p class="erro" role="alert"></p>`);
}

/* ==================== 8. Dados: backup e demonstração ==================== */

function abrirMenuDados() {
  const botao = (acao, texto) => `<button type="button" class="botao botao-suave botao-largo" style="margin-bottom:10px" data-acao="${acao}">${texto}</button>`;
  abrirJanela("Seus dados", dadosDemo
    ? `<p class="campo">Você está na demonstração. Saia dela para exportar ou importar os seus dados.</p>${botao("sair-demo", "Voltar para os meus dados")}`
    : `<p class="suave campo">Tudo fica guardado só neste navegador. Vale a pena exportar um backup de vez em quando.</p>
       ${botao("exportar", "Exportar backup (JSON)")}${botao("importar", "Importar backup")}${botao("entrar-demo", "Ver modo de demonstração")}`);
}

function baixarArquivo(nome, conteudo) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([conteudo], { type: "application/json" }));
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function importarBackup(arquivo) {
  let importado;
  try {
    if (arquivo.size > 10 * 1024 * 1024) throw new Error("O arquivo é grande demais.");
    const texto = await arquivo.text();
    let lido;
    try { lido = JSON.parse(texto); } catch { throw new Error("O arquivo não é um JSON válido."); }
    importado = validarDados(lido);
  } catch (erro) {
    // erros inesperados (TypeError) ganham uma mensagem simples
    const motivo = erro instanceof TypeError ? "O conteúdo do arquivo está incompleto." : erro.message;
    abrirJanela("Não deu para importar", `<p>${escapar(motivo)}</p><p style="margin-top:8px">Fique tranquilo: nada foi alterado.</p>`);
    return;
  }
  const sim = await confirmar("Substituir seus dados?",
    `O backup tem ${importado.treinos.length} treino(s), ${importado.metas.length} meta(s) e ${importado.corpo.registros.length} registro(s) do corpo. Ele vai substituir o que está salvo agora (${meusDados.treinos.length} treino(s)).`,
    "Substituir");
  if (!sim) return;
  meusDados = importado;
  if (problemaArmazenamento === "corrompido") problemaArmazenamento = null;
  fecharJanela();
  registrarMudanca("Backup importado. Bem-vindo de volta!");
}

// Cria uns quatro meses de dados inventados, sempre a partir de hoje.
function criarDadosDemo() {
  const estado = estadoVazio();
  let semente = 7;
  const sortear = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const entre = (min, max) => Math.round(min + sortear() * (max - min));

  for (let atras = 120; atras >= 0; atras--) {
    const dia = somarDias(new Date(), -atras);
    const data = dataParaTexto(dia);
    const diaDaSemana = dia.getDay();
    const atividades = [];
    const musculacao = () => ({ modalidade: "musculacao", duracaoMin: entre(35, 60), esforco: entre(5, 8), distanciaKm: null,
      exercicios: [{ nome: "Agachamento", series: [{ repeticoes: 12, carga: 30 }, { repeticoes: 10, carga: 35 }] },
                   { nome: "Remada", series: [{ repeticoes: 12, carga: 25 }] }] });
    const corrida = () => {
      const km = Math.round((2.5 + (120 - atras) / 30 + sortear() * 1.5) * 10) / 10;
      return { modalidade: "corrida", duracaoMin: Math.round(km * (8 - (120 - atras) / 100 + sortear() * 0.5)), esforco: entre(5, 8),
        distanciaKm: km, tipoCorrida: ["continuo", "intervalado", "caminhada"][entre(0, 2)], local: sortear() > 0.5 ? "Parque" : "Orla" };
    };
    if (sortear() > 0.18 || atras < 3) { // os últimos dias sempre têm treino
      if (diaDaSemana === 1 || diaDaSemana === 4) atividades.push(musculacao());
      if (diaDaSemana === 2 || diaDaSemana === 6) atividades.push(corrida());
      if (diaDaSemana === 3) atividades.push({ modalidade: ["danca", "tenis", "escada"][entre(0, 2)], duracaoMin: entre(20, 60), esforco: entre(4, 8), distanciaKm: null });
      if (diaDaSemana === 5) atividades.push({ modalidade: "caminhada", duracaoMin: entre(25, 50), esforco: entre(2, 5), distanciaKm: entre(2, 4) }, musculacao());
    }
    if (atividades.length) estado.treinos.push({ id: "demo" + atras, data, hora: "07:30", observacao: atras % 17 === 0 ? "Me senti muito bem hoje." : "", atividades });
    else if (diaDaSemana === 0) estado.descansos.push(data);
  }

  const inicio = dataParaTexto(somarDias(new Date(), -120));
  const meta = (id, tipo, alvo, status = "ativa") => ({ id, tipo, alvo, status, criadaEm: inicio, concluidaEm: null, periodoIgnorado: null });
  estado.metas = [meta("meta1", "diasSemana", 4), meta("meta2", "horasMes", 16), meta("meta3", "kmSemana", 12), meta("meta4", "prova", 5)];
  atualizarMetas(estado); // o que já foi alcançado entra como concluído, sem festa

  const planejar = (indice, nomes) => {
    estado.plano[indice].exercicios = nomes.map((nome, i) =>
      ({ id: `plano${indice}-${i}`, nome, musculo: musculoPeloNome(nome), series: 3, repeticoes: 12, carga: null }));
  };
  planejar(0, ["Agachamento", "Leg press", "Mesa flexora"]);
  planejar(1, ["Rosca direta", "Rosca martelo", "Puxada frontal", "Remada baixa"]);
  planejar(3, ["Supino reto", "Tríceps na polia", "Elevação lateral"]);
  estado.plano[5].modalidades = ["corrida"];

  estado.corpo.registros = [105, 75, 45, 15, 1].map((atras, i) => ({
    id: "corpo" + i, data: dataParaTexto(somarDias(new Date(), -atras)), peso: 68.4 - i * 0.5,
    medidas: { medida0: 78 - i * 0.6, medida1: 86 - i * 0.7, medida2: 101 - i * 0.4, medida3: 29 + i * 0.2, medida4: 56 + i * 0.3 }, observacao: ""
  }));
  return estado;
}

/* ==================== 9. Eventos e início ==================== */

// Um único "ouvinte" de cliques: cada botão diz o que faz no atributo data-acao.
const ACOES = {
  "abrir-dados": () => abrirMenuDados(),
  "fechar-janela": () => fecharJanela(),
  "periodo-painel": el => { visao.periodoPainel = el.dataset.valor; desenharTela(); },
  "periodo-historico": el => { visao.periodoHistorico = el.dataset.valor; desenharTela(); },
  "mudar-mes": el => { visao.mesCalendario.setMonth(visao.mesCalendario.getMonth() + Number(el.dataset.valor)); desenharTela(); },
  "abrir-dia": el => abrirDia(el.dataset.data),
  "alternar-descanso": el => {
    const estado = dados();
    const data = el.dataset.data;
    const marcado = estado.descansos.includes(data);
    estado.descansos = marcado ? estado.descansos.filter(d => d !== data) : [...estado.descansos, data];
    fecharJanela();
    registrarMudanca(marcado ? "Descanso desmarcado." : "Descanso marcado. Recuperar também é cuidar. ☾");
  },

  "novo-treino": el => abrirFormularioTreino({ data: el.dataset.data, modalidade: el.dataset.modalidade }),
  "editar-treino": el => abrirFormularioTreino({ id: el.dataset.id }),
  "excluir-treino": async el => {
    if (!await confirmar("Excluir este treino?", "Essa ação não pode ser desfeita.", "Excluir")) return;
    dados().treinos = dados().treinos.filter(t => t.id !== el.dataset.id);
    fecharJanela();
    registrarMudanca("Treino excluído.");
  },
  "adicionar-atividade": () => {
    rascunho.atividades.push(novaAtividade("caminhada"));
    desenharFormularioTreino(`c-atividades-${rascunho.atividades.length - 1}-modalidade`);
  },
  "remover-atividade": el => { rascunho.atividades.splice(el.dataset.a, 1); desenharFormularioTreino(); },
  "adicionar-exercicio": el => {
    const { exercicios } = rascunho.atividades[el.dataset.a];
    exercicios.push(novoExercicio());
    desenharFormularioTreino(`c-atividades-${el.dataset.a}-exercicios-${exercicios.length - 1}-nome`);
  },
  "remover-exercicio": el => { rascunho.atividades[el.dataset.a].exercicios.splice(el.dataset.e, 1); desenharFormularioTreino(); },
  "adicionar-serie": el => {
    const { series } = rascunho.atividades[el.dataset.a].exercicios[el.dataset.e];
    series.push({ ...series.at(-1) || { repeticoes: "", carga: "" } }); // copia a série anterior
    desenharFormularioTreino(`c-atividades-${el.dataset.a}-exercicios-${el.dataset.e}-series-${series.length - 1}-repeticoes`);
  },
  "remover-serie": el => { rascunho.atividades[el.dataset.a].exercicios[el.dataset.e].series.splice(el.dataset.s, 1); desenharFormularioTreino(); },

  "plano-exercicios": el => { escolha.dia = Number(el.dataset.dia); abrirBiblioteca(); },
  "plano-musculo": el => {
    escolha.musculo = el.dataset.valor;
    abrirBiblioteca();
    janela.querySelector(`[data-valor="${escolha.musculo}"]`).focus({ preventScroll: true });
  },
  "plano-marcar": el => alternarExercicio(el.dataset.nome),
  "plano-ajustar": el => abrirAjuste(Number(el.dataset.dia), el.dataset.id),
  "plano-remover": el => {
    const dia = dados().plano[el.dataset.dia];
    dia.exercicios = dia.exercicios.filter(e => e.id !== el.dataset.id);
    registrarMudanca("Exercício tirado do plano.");
  },
  "plano-dia": el => abrirEdicaoDoDia(Number(el.dataset.dia)),
  "plano-registrar": el => registrarDoPlano(Number(el.dataset.dia)),

  "alternar-tema": () => {
    meusDados.tema = meusDados.tema === "escuro" ? "claro" : "escuro";
    salvar();
    aplicarTema();
  },
  "descansar": () => iniciarDescanso(dados().descansoSegundos),
  "descanso-tempo": el => {
    dados().descansoSegundos = Number(el.dataset.valor); // lembra a sua escolha
    salvar();
    iniciarDescanso(dados().descansoSegundos);
  },
  "descanso-mais": () => somarAoDescanso(15),
  "descanso-parar": () => pararDescanso(),

  "nova-meta": () => abrirFormularioMeta(),
  "arquivar-meta": el => mudarMeta(el.dataset.id, meta => { meta.status = "arquivada"; meta.concluidaEm = null; }, "Meta arquivada."),
  "reativar-meta": el => mudarMeta(el.dataset.id, meta => { meta.status = "ativa"; }, "Meta de volta!"),
  "repetir-meta": el => mudarMeta(el.dataset.id, meta => {
    // não conclui de novo no mesmo período em que já foi concluída
    meta.periodoIgnorado = chaveDoPeriodo(meta, meta.concluidaEm);
    meta.status = "ativa";
    meta.concluidaEm = null;
  }, "Bora de novo, no seu ritmo."),
  "excluir-meta": async el => {
    if (!await confirmar("Excluir esta meta?", "Seus treinos continuam guardados.", "Excluir")) return;
    dados().metas = dados().metas.filter(m => m.id !== el.dataset.id);
    registrarMudanca("Meta excluída.");
  },

  "novo-corpo": () => abrirFormularioCorpo(),
  "editar-corpo": el => abrirFormularioCorpo(el.dataset.id),
  "excluir-corpo": async el => {
    if (!await confirmar("Excluir este registro?", "Essa ação não pode ser desfeita.", "Excluir")) return;
    dados().corpo.registros = dados().corpo.registros.filter(r => r.id !== el.dataset.id);
    registrarMudanca("Registro excluído.");
  },
  "editar-campos": () => abrirCampos(),
  "remover-campo": async el => {
    const corpo = dados().corpo;
    const nome = corpo.campos.find(c => c.id === el.dataset.id).nome;
    if (!await confirmar("Remover esta medida?", `Os valores já anotados de “${escapar(nome)}” também serão apagados.`, "Remover")) return;
    corpo.campos = corpo.campos.filter(c => c.id !== el.dataset.id);
    corpo.registros.forEach(r => delete r.medidas[el.dataset.id]);
    registrarMudanca("Medida removida.");
    abrirCampos();
  },

  "exportar": () => {
    baixarArquivo(`treinos-backup-${hojeTexto()}.json`, JSON.stringify(meusDados, null, 2));
    mostrarRecado("Backup gerado. Guarde o arquivo num lugar seguro.");
  },
  "importar": () => document.getElementById("arquivo-backup").click(),
  "baixar-corrompido": () => baixarArquivo(`treinos-dados-antigos-${hojeTexto()}.json`, localStorage.getItem(CHAVE_ARMAZENAMENTO)),
  "recomecar": async () => {
    if (!await confirmar("Começar do zero?", "Os dados que não consegui ler serão apagados. Baixe uma cópia antes, se quiser tentar recuperá-los.", "Apagar e recomeçar")) return;
    meusDados = estadoVazio();
    problemaArmazenamento = null;
    registrarMudanca("Tudo pronto para recomeçar.");
  },
  "entrar-demo": () => { dadosDemo = criarDadosDemo(); fecharJanela(); desenharTela(); window.scrollTo(0, 0); },
  "sair-demo": () => { dadosDemo = null; fecharJanela(); desenharTela(); window.scrollTo(0, 0); }
};

function mudarMeta(id, alterar, mensagem) {
  alterar(dados().metas.find(m => m.id === id));
  registrarMudanca(mensagem);
}

document.addEventListener("click", evento => {
  const elemento = evento.target.closest("[data-acao]");
  if (elemento && ACOES[elemento.dataset.acao]) ACOES[elemento.dataset.acao](elemento);
});

// Guarda no rascunho tudo que é digitado no formulário de treino.
janela.addEventListener("input", evento => {
  const campoDigitado = evento.target;
  if (!rascunho || !campoDigitado.dataset.caminho) return;
  const partes = campoDigitado.dataset.caminho.split(".");
  const ultima = partes.pop();
  const alvo = partes.reduce((objeto, parte) => objeto[parte], rascunho);
  alvo[ultima] = campoDigitado.value;
  if (campoDigitado.dataset.saida) document.getElementById(campoDigitado.dataset.saida).textContent = campoDigitado.value;
  // ao trocar o nome, a miniatura acompanha
  if (ultima === "nome") {
    delete alvo.musculo;
    if (musculoPeloNome(alvo.nome)) desenharFormularioTreino(campoDigitado.id);
  }
  if (ultima === "modalidade") desenharFormularioTreino(campoDigitado.id); // os campos mudam conforme a modalidade
});

janela.addEventListener("close", () => {
  if (!janela.open) rascunho = null;
  posicionarTemporizador(); // o descanso continua contando fora da janela
});

document.addEventListener("submit", evento => {
  const formulario = evento.target;
  const tipo = formulario.dataset.form;
  if (!tipo) return; // formulários de confirmação fecham sozinhos
  evento.preventDefault();

  if (tipo === "treino") salvarTreino();
  if (tipo === "meta") salvarMeta(formulario);
  if (tipo === "ajuste") salvarAjuste(formulario);
  if (tipo === "dia") salvarDia(formulario);
  if (tipo === "exercicio-proprio") {
    const nome = formulario.elements.nome.value.trim();
    if (!nome) return mostrarErro("Escreva o nome do exercício.");
    if (dados().plano[escolha.dia].exercicios.some(e => e.nome === nome)) return mostrarErro("Esse exercício já está no dia.");
    alternarExercicio(nome);
  }
  if (tipo === "corpo") salvarCorpo(formulario);
  if (tipo === "alvo") {
    const alvo = lerNumero(formulario.alvo.value);
    if (!(alvo >= 0.1 && alvo <= 1000)) return mostrarRecado("Escreva a distância-alvo em km, como 5 ou 10.");
    dados().alvoCorridaKm = alvo;
    registrarMudanca("Novo alvo definido.");
  }
  if (tipo === "novo-campo" || tipo === "renomear-campo") {
    const nome = formulario.elements.nome.value.trim();
    if (!nome) return mostrarErro("Dê um nome para a medida.");
    const { campos } = dados().corpo;
    if (tipo === "novo-campo") campos.push({ id: criarId(), nome });
    else campos.find(c => c.id === formulario.dataset.id).nome = nome;
    registrarMudanca("Medidas atualizadas.");
    abrirCampos();
  }
});

document.addEventListener("change", evento => {
  if (evento.target.id === "filtro-modalidade") {
    visao.modalidadeHistorico = evento.target.value;
    desenharTela();
    document.getElementById("filtro-modalidade").focus();
  }
  if (evento.target.id === "arquivo-backup" && evento.target.files[0]) {
    importarBackup(evento.target.files[0]);
    evento.target.value = "";
  }
});

// Lembra quais seções recolhidas estão abertas.
document.addEventListener("toggle", evento => {
  const secao = evento.target.dataset?.secao;
  if (secao) visao.secoesAbertas[evento.target.open ? "add" : "delete"](secao);
}, true);

// Dica que aparece ao passar o mouse ou tocar em um gráfico.
function mostrarDica(evento) {
  const dica = document.getElementById("dica");
  const marca = evento.target.closest?.("[data-dica]");
  if (!marca || !marca.dataset.dica) { dica.style.display = "none"; return; }
  dica.textContent = marca.dataset.dica;
  dica.style.display = "block";
  dica.style.left = Math.max(8, Math.min(evento.clientX + 12, window.innerWidth - dica.offsetWidth - 8)) + "px";
  dica.style.top = Math.max(8, evento.clientY - 40) + "px";
}
document.addEventListener("pointermove", mostrarDica);
document.addEventListener("pointerdown", mostrarDica);
window.addEventListener("scroll", () => (document.getElementById("dica").style.display = "none"), { passive: true });

function abrirTelaDoEndereco() {
  const nome = location.hash.slice(1);
  if (nome === "conteudo") return; // link "pular para o conteúdo"
  visao.tela = Object.hasOwn(TELAS, nome) ? nome : "painel";
  fecharJanela();
  desenharTela();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", abrirTelaDoEndereco);

let larguraAnterior = window.innerWidth;
window.addEventListener("resize", () => {
  if (window.innerWidth === larguraAnterior) return;
  larguraAnterior = window.innerWidth;
  desenharGraficos();
});

// Se o app estiver aberto em duas abas, uma não apaga o que a outra salvou.
window.addEventListener("storage", evento => {
  if (evento.key !== CHAVE_ARMAZENAMENTO && evento.key !== null) return;
  carregar();
  desenharTela();
});

carregar();
if (!problemaArmazenamento) {
  // Uma meta nova pode ter sido alcançada ou um período pode ter virado desde a última visita.
  const concluidas = atualizarMetas(meusDados);
  if (concluidas.length) { salvar(); comemorar(concluidas); }
}
abrirTelaDoEndereco();
