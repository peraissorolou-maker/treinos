/*
  Temporizador de descanso entre as séries.
  Guardamos a HORA em que o descanso termina (e não uma contagem), assim o tempo
  continua certo mesmo se você trocar de aplicativo no celular.
*/
"use strict";

const OPCOES_DE_DESCANSO = [[30, "30 s"], [60, "1 min"], [90, "1:30"], [120, "2 min"], [180, "3 min"]];

const descanso = { terminaEm: 0, total: 0, relogio: null, som: null };

const painelDescanso = document.createElement("div");
painelDescanso.className = "temporizador";
painelDescanso.hidden = true;
painelDescanso.innerHTML = `
  <div class="temporizador-linha">
    <span class="temporizador-tempo" role="timer"></span>
    <span class="temporizador-texto"></span>
    <button type="button" class="botao botao-suave" data-acao="descanso-mais">+15 s</button>
    <button type="button" class="botao botao-suave" data-acao="descanso-parar">Parar</button>
  </div>
  <div class="barra-progresso"><div></div></div>
  <div class="pilulas" role="group" aria-label="Tempo de descanso">
    ${OPCOES_DE_DESCANSO.map(([s, texto]) => `<button type="button" data-acao="descanso-tempo" data-valor="${s}">${texto}</button>`).join("")}
  </div>
  <p class="so-leitor" aria-live="assertive"></p>`;
document.body.appendChild(painelDescanso);

const parte = seletor => painelDescanso.querySelector(seletor);

// Com uma janela aberta, o temporizador precisa ficar dentro dela para aparecer.
function posicionarTemporizador() {
  const janelaAberta = document.getElementById("janela");
  const lugar = janelaAberta.open ? janelaAberta : document.body;
  if (painelDescanso.parentElement !== lugar || lugar.lastElementChild !== painelDescanso) lugar.appendChild(painelDescanso);
}

function iniciarDescanso(segundos) {
  clearInterval(descanso.relogio);
  descanso.total = segundos;
  descanso.terminaEm = Date.now() + segundos * 1000;
  descanso.relogio = setInterval(atualizarDescanso, 250);
  prepararSom();
  painelDescanso.hidden = false;
  painelDescanso.classList.remove("acabou");
  parte("[aria-live]").textContent = `Descanso de ${segundos} segundos começou.`;
  painelDescanso.querySelectorAll("[data-acao=descanso-tempo]").forEach(botao =>
    botao.setAttribute("aria-pressed", Number(botao.dataset.valor) === segundos));
  posicionarTemporizador();
  atualizarDescanso();
}

function atualizarDescanso() {
  const faltam = Math.max(0, Math.ceil((descanso.terminaEm - Date.now()) / 1000));
  parte(".temporizador-tempo").textContent = `${Math.floor(faltam / 60)}:${String(faltam % 60).padStart(2, "0")}`;
  parte(".barra-progresso div").style.width = `${Math.min(100, (1 - faltam / descanso.total) * 100)}%`;
  parte(".temporizador-texto").textContent = faltam ? "Respire…" : "Quando quiser, próxima série! 💪";
  parte("[data-acao=descanso-parar]").textContent = faltam ? "Parar" : "Fechar";
  if (faltam) return;

  clearInterval(descanso.relogio);
  painelDescanso.classList.add("acabou");
  parte("[aria-live]").textContent = "Descanso concluído. Quando quiser, próxima série.";
  tocarAviso();
}

function pararDescanso() {
  clearInterval(descanso.relogio);
  painelDescanso.hidden = true;
}

function somarAoDescanso(segundos) {
  const faltam = Math.max(0, descanso.terminaEm - Date.now()) / 1000;
  if (!faltam) return iniciarDescanso(segundos); // já tinha acabado: conta só o extra
  descanso.terminaEm += segundos * 1000;
  descanso.total += segundos;
  atualizarDescanso();
}

// O navegador só libera som depois de um toque, por isso preparamos no clique.
function prepararSom() {
  try {
    descanso.som = descanso.som || new AudioContext();
    descanso.som.resume();
  } catch {
    descanso.som = null; // sem som, o aviso na tela continua funcionando
  }
}

// Dois bipes curtos e, no celular que permitir, uma vibração.
function tocarAviso() {
  navigator.vibrate?.([200, 100, 200]);
  const som = descanso.som;
  if (!som) return;
  [0, 0.3].forEach(atraso => {
    const tom = som.createOscillator();
    const volume = som.createGain();
    tom.frequency.value = 880;
    volume.gain.setValueAtTime(0.2, som.currentTime + atraso);
    volume.gain.exponentialRampToValueAtTime(0.001, som.currentTime + atraso + 0.22);
    tom.connect(volume).connect(som.destination);
    tom.start(som.currentTime + atraso);
    tom.stop(som.currentTime + atraso + 0.25);
  });
}
