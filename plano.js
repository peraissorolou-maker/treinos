/*
  Plano da semana: os treinos que você pretende fazer.
  O plano é só um guia. Ele não entra nos gráficos: só conta o que você registrar.
  (Usa funções do app.js, como dados(), escapar() e abrirJanela().)
*/
"use strict";

const DIAS_DA_SEMANA = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

const planoVazio = () => DIAS_DA_SEMANA.map(() => ({ nome: "", modalidades: [], exercicios: [] }));
const diaDeHoje = () => (new Date().getDay() + 6) % 7; // 0 = segunda
const diaTemPlano = dia => Boolean(dia.exercicios.length || dia.modalidades.length);

// "Bíceps e Costas": o nome dado pela pessoa ou, se não houver, os músculos do dia.
function tituloDoPlano(dia) {
  if (dia.nome) return escapar(dia.nome);
  const nomes = [...new Set(dia.exercicios.map(e => MUSCULOS[e.musculo].nome)),
    ...dia.modalidades.map(m => MODALIDADES[m].nome)];
  if (!nomes.length) return "Dia livre";
  return nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}

function resumoDoExercicio(exercicio) {
  const partes = [];
  if (exercicio.series) partes.push(`${exercicio.series} ${exercicio.series === 1 ? "série" : "séries"}`);
  if (exercicio.repeticoes) partes.push(`${exercicio.repeticoes} repetições`);
  if (exercicio.carga != null) partes.push(`${formatarNumero(exercicio.carga)} kg`);
  return partes.join(" · ");
}

function cartaoDoDia(dia, indice) {
  const nomeDia = DIAS_DA_SEMANA[indice];
  const botaoIcone = (acao, exercicio, simbolo, rotulo) =>
    `<button type="button" class="botao-icone" data-acao="${acao}" data-dia="${indice}" data-id="${exercicio.id}" aria-label="${rotulo} ${escapar(exercicio.nome)}">${simbolo}</button>`;

  return `<article class="cartao vidro ${indice === diaDeHoje() ? "plano-hoje" : ""}">
    <p class="rotulo-numero">${nomeDia}${indice === diaDeHoje() ? " · hoje" : ""}</p>
    <h2>${tituloDoPlano(dia)}</h2>
    ${dia.modalidades.map(m => `<p class="pequeno"><span class="ponto" style="--cor:${MODALIDADES[m].cor}"></span> ${MODALIDADES[m].nome}</p>`).join("")}
    <ul class="lista-exercicios">${dia.exercicios.map(e => `<li>
      ${miniaturaMusculo(e.musculo)}
      <div class="texto"><strong>${escapar(e.nome)}</strong><span class="suave pequeno">${MUSCULOS[e.musculo].nome}${resumoDoExercicio(e) ? " · " + resumoDoExercicio(e) : ""}</span></div>
      ${botaoIcone("plano-ajustar", e, "✎", "Ajustar")}${botaoIcone("plano-remover", e, "✕", "Remover")}
    </li>`).join("")}</ul>
    <div class="acoes">
      <button type="button" class="botao botao-suave" data-acao="plano-exercicios" data-dia="${indice}" aria-label="Adicionar exercício na ${nomeDia}">+ Exercício</button>
      <button type="button" class="botao botao-suave" data-acao="plano-dia" data-dia="${indice}" aria-label="Editar ${nomeDia}">Editar dia</button>
      ${diaTemPlano(dia) ? `<button type="button" class="botao botao-principal" data-acao="plano-registrar" data-dia="${indice}">Registrar este treino</button>` : ""}
    </div>
  </article>`;
}

function telaPlano() {
  return `<div class="cabecalho-tela"><div><h1>Plano da semana</h1>
      <p class="suave">Um guia para facilitar o seu dia, sem cobrança. Só entra nos gráficos o que você registrar.</p></div></div>
    <div class="grade grade-2">${dados().plano.map(cartaoDoDia).join("")}</div>`;
}

// Cartão mostrado no painel quando há algo planejado para hoje e nada registrado ainda.
function cartaoDoPlanoDeHoje() {
  const indice = diaDeHoje();
  const dia = dados().plano[indice];
  if (!diaTemPlano(dia) || dados().treinos.some(t => t.data === hojeTexto())) return "";
  return `<section class="cartao vidro"><p class="rotulo-numero">No seu plano de hoje</p><h2>${tituloDoPlano(dia)}</h2>
    <div class="fila-miniaturas">${[...new Set(dia.exercicios.map(e => e.musculo))].map(m => miniaturaMusculo(m)).join("")}</div>
    <div class="acoes"><button type="button" class="botao botao-principal" data-acao="plano-registrar" data-dia="${indice}">Registrar este treino</button>
    <a class="botao botao-suave" href="#plano">Ver plano</a></div></section>`;
}

/* ----- Escolher exercícios da biblioteca ----- */
let escolha = { dia: 0, musculo: "biceps" };

function abrirBiblioteca() {
  const dia = dados().plano[escolha.dia];
  const nomesNoDia = dia.exercicios.map(e => e.nome);
  const rolagem = janela.open ? janela.scrollTop : 0;
  // inclui também os exercícios criados pela própria pessoa para este músculo
  const proprios = dados().plano.flatMap(d => d.exercicios).filter(e => e.musculo === escolha.musculo).map(e => e.nome);
  const nomes = [...new Set([...MUSCULOS[escolha.musculo].exercicios, ...proprios])];

  abrirJanela(`Exercícios de ${DIAS_DA_SEMANA[escolha.dia].toLowerCase()}`, `
    <div class="grade-musculos" role="group" aria-label="Escolha o músculo">
      ${Object.entries(MUSCULOS).map(([chave, m]) => `<button type="button" data-acao="plano-musculo" data-valor="${chave}" aria-pressed="${chave === escolha.musculo}">
        ${miniaturaMusculo(chave, 52)}<span>${m.nome}</span></button>`).join("")}
    </div>
    <ul class="lista-exercicios">${nomes.map(nome => {
      const marcado = nomesNoDia.includes(nome);
      return `<li>${miniaturaMusculo(escolha.musculo, 44)}<div class="texto"><strong>${escapar(nome)}</strong></div>
        <button type="button" class="botao ${marcado ? "botao-principal" : "botao-suave"}" data-acao="plano-marcar" data-nome="${escapar(nome)}" aria-pressed="${marcado}"
          aria-label="${escapar(nome)}">${marcado ? "✓ No plano" : "Adicionar"}</button></li>`;
    }).join("")}</ul>
    <form data-form="exercicio-proprio" class="linha-exercicio" novalidate>
      <div><label for="exercicio-proprio">Outro exercício de ${MUSCULOS[escolha.musculo].nome.toLowerCase()}</label>
        <input id="exercicio-proprio" name="nome" maxlength="80" placeholder="escreva o nome"></div>
      <button type="submit" class="botao botao-suave">Criar</button></form>
    <p class="erro" role="alert"></p>
    <button type="button" class="botao botao-principal botao-largo" data-acao="fechar-janela">Pronto</button>`);
  janela.scrollTop = rolagem;
}

// Adiciona o exercício ao dia ou, se já estiver lá, tira.
function alternarExercicio(nome) {
  const dia = dados().plano[escolha.dia];
  if (dia.exercicios.some(e => e.nome === nome)) dia.exercicios = dia.exercicios.filter(e => e.nome !== nome);
  else dia.exercicios.push({ id: criarId(), nome, musculo: escolha.musculo, series: 3, repeticoes: 12, carga: null });
  registrarMudanca();
  abrirBiblioteca();
  janela.querySelector(`[data-acao="plano-marcar"][data-nome="${CSS.escape(nome)}"]`)?.focus({ preventScroll: true });
}

/* ----- Ajustar um exercício e editar o dia ----- */
function abrirAjuste(indice, id) {
  const exercicio = dados().plano[indice].exercicios.find(e => e.id === id);
  const entrada = (rotulo, nome, valor, modo = "numeric") =>
    `<div><label for="p-${nome}">${rotulo}</label><input id="p-${nome}" name="${nome}" inputmode="${modo}" value="${numeroParaCampo(valor)}"></div>`;
  abrirJanela(escapar(exercicio.nome), `<form data-form="ajuste" data-dia="${indice}" data-id="${id}" novalidate>
    <div class="campos">${entrada("Séries", "series", exercicio.series)}${entrada("Repetições", "repeticoes", exercicio.repeticoes)}${entrada("Carga (kg)", "carga", exercicio.carga, "decimal")}</div>
    <p class="erro" role="alert"></p>
    <button type="submit" class="botao botao-principal botao-largo">Salvar</button></form>`);
}

function salvarAjuste(formulario) {
  const series = lerNumero(formulario.elements.series.value);
  const repeticoes = lerNumero(formulario.elements.repeticoes.value);
  const carga = lerNumero(formulario.elements.carga.value);
  if (series !== null && !(Number.isInteger(series) && series >= 1 && series <= 20)) return mostrarErro("Use de 1 a 20 séries.");
  if (repeticoes !== null && !(repeticoes >= 1 && repeticoes <= 1000)) return mostrarErro("Confira o número de repetições.");
  if (carga !== null && !(carga >= 0 && carga <= 10000)) return mostrarErro("Confira a carga.");
  const exercicio = dados().plano[formulario.dataset.dia].exercicios.find(e => e.id === formulario.dataset.id);
  Object.assign(exercicio, { series, repeticoes, carga });
  fecharJanela();
  registrarMudanca("Exercício ajustado.");
}

function abrirEdicaoDoDia(indice) {
  const dia = dados().plano[indice];
  abrirJanela(DIAS_DA_SEMANA[indice], `<form data-form="dia" data-dia="${indice}" novalidate>
    <div class="campo"><label for="nome-dia">Nome do treino (opcional)</label>
      <input id="nome-dia" name="nome" maxlength="60" placeholder="ex.: Bíceps e costas" value="${escapar(dia.nome)}"></div>
    <fieldset class="bloco"><legend>Outras atividades neste dia</legend>
      ${Object.entries(MODALIDADES).filter(([chave]) => chave !== "musculacao").map(([chave, m]) =>
        `<label class="opcao"><input type="checkbox" name="modalidade" value="${chave}" ${dia.modalidades.includes(chave) ? "checked" : ""}> ${m.nome}</label>`).join("")}
    </fieldset>
    <button type="submit" class="botao botao-principal botao-largo">Salvar dia</button></form>`);
}

function salvarDia(formulario) {
  const dia = dados().plano[formulario.dataset.dia];
  dia.nome = formulario.elements.nome.value.trim();
  dia.modalidades = new FormData(formulario).getAll("modalidade");
  fecharJanela();
  registrarMudanca("Plano atualizado.");
}

// Abre o formulário de treino já preenchido. Nada é contado até você salvar.
function registrarDoPlano(indice) {
  const dia = dados().plano[indice];
  const atividades = [];
  if (dia.exercicios.length) {
    const musculacao = novaAtividade("musculacao");
    musculacao.exercicios = dia.exercicios.map(e => ({
      nome: e.nome,
      musculo: e.musculo,
      series: Array.from({ length: e.series || 1 }, () => ({ repeticoes: numeroParaCampo(e.repeticoes), carga: numeroParaCampo(e.carga) }))
    }));
    atividades.push(musculacao);
  }
  atividades.push(...dia.modalidades.map(m => novaAtividade(m)));
  abrirFormularioTreino({ atividades });
}
