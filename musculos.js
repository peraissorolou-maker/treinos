/*
  Biblioteca de exercícios e desenho das miniaturas dos músculos (SVG feito à mão).
  Para incluir um exercício novo, basta escrever o nome dele na lista do músculo.
*/
"use strict";

// vista: de que lado o boneco aparece. recorte: parte do corpo mostrada na miniatura.
const TRONCO = "10 0 80 112";
const PERNAS = "10 82 80 104";

const MUSCULOS = {
  peito:       { nome: "Peito",       vista: "frente", recorte: TRONCO, exercicios: ["Supino reto", "Supino inclinado com halteres", "Crucifixo", "Crossover na polia", "Flexão de braços"] },
  costas:      { nome: "Costas",      vista: "costas", recorte: TRONCO, exercicios: ["Puxada frontal", "Remada curvada", "Remada baixa", "Remada unilateral (serrote)", "Barra fixa", "Levantamento terra"] },
  ombros:      { nome: "Ombros",      vista: "frente", recorte: TRONCO, exercicios: ["Desenvolvimento com halteres", "Elevação lateral", "Elevação frontal", "Crucifixo inverso"] },
  biceps:      { nome: "Bíceps",      vista: "frente", recorte: TRONCO, exercicios: ["Rosca direta", "Rosca alternada", "Rosca martelo", "Rosca concentrada", "Rosca Scott"] },
  triceps:     { nome: "Tríceps",     vista: "costas", recorte: TRONCO, exercicios: ["Tríceps na polia", "Tríceps testa", "Tríceps francês", "Tríceps coice", "Mergulho no banco"] },
  antebraco:   { nome: "Antebraço",   vista: "frente", recorte: TRONCO, exercicios: ["Rosca de punho", "Rosca inversa"] },
  abdomen:     { nome: "Abdômen",     vista: "frente", recorte: TRONCO, exercicios: ["Abdominal supra", "Abdominal infra", "Prancha", "Abdominal oblíquo"] },
  quadriceps:  { nome: "Quadríceps",  vista: "frente", recorte: PERNAS, exercicios: ["Agachamento", "Leg press", "Cadeira extensora", "Afundo"] },
  posterior:   { nome: "Posterior",   vista: "costas", recorte: PERNAS, exercicios: ["Mesa flexora", "Cadeira flexora", "Stiff"] },
  gluteos:     { nome: "Glúteos",     vista: "costas", recorte: PERNAS, exercicios: ["Elevação pélvica", "Glúteo na polia", "Cadeira abdutora", "Agachamento sumô"] },
  panturrilha: { nome: "Panturrilha", vista: "costas", recorte: PERNAS, exercicios: ["Panturrilha em pé", "Panturrilha sentado"] }
};

// Só o lado esquerdo é desenhado; o direito é o espelho.
const CORPO_BASE = [
  "M32 36 Q24 38 23 50 L20 70 L27 72 L33 56 L37 44 Z",       // braço
  "M20 70 L15 96 L20 98 L27 72 Z",                            // antebraço
  "M15 97 Q12 104 16 108 Q21 106 20 99 Z",                    // mão
  "M50 33 Q40 32 32 36 L36 62 L39 86 L36 98 L50 100 Z",       // tronco
  "M36 96 L50 99 L47 140 L39 140 Q33 118 36 96 Z",            // coxa
  "M39 140 L47 140 L45 176 L41 176 Q36 156 39 140 Z",         // canela
  "M41 176 L45 176 L46 182 L37 182 Z"                         // pé
];

const OMBRO = "M33 36 Q24 37 23 51 Q30 49 35 44 Q38 38 33 36 Z";
const ANTEBRACO = "M21 72 Q26 71 26 76 L20 95 L16 94 Q16 81 21 72 Z";

const DESENHOS = {
  frente: {
    ombros: OMBRO,
    peito: "M49 39 Q41 36 35 41 Q34 52 41 55 Q47 56 49 53 Z",
    biceps: "M28 49 Q34 48 32 57 Q30 66 25 69 Q21 67 22 61 Q23 52 28 49 Z",
    antebraco: ANTEBRACO,
    abdomen: "M43 58 h6 v7 h-6 Z M43 67 h6 v7 h-6 Z M43 76 h6 v7 h-6 Z M43 85 h6 v10 l-5 -4 Z M37 59 L41 58 L41 85 L39 87 Z",
    quadriceps: "M37 100 Q44 100 48 105 L46 132 Q43 139 40 132 Q34 117 37 100 Z",
    panturrilha: "M39 144 Q43 142 44 150 L43 167 L41 167 Q37 153 39 144 Z"
  },
  costas: {
    ombros: OMBRO,
    costas: "M49 27 L49 62 Q43 52 41 43 L34 36 Q44 34 46 27 Z M36 45 Q43 49 49 66 L49 79 Q40 75 37 62 Z M43 79 L49 81 L49 92 L43 90 Z",
    triceps: "M27 49 Q34 48 32 57 L28 70 L22 68 Q21 56 27 49 Z",
    antebraco: ANTEBRACO,
    gluteos: "M49 93 Q39 89 37 101 Q38 113 49 111 Z",
    posterior: "M37 114 Q43 112 48 115 L46 138 L40 138 Q35 126 37 114 Z",
    panturrilha: "M39 143 Q45 141 47 148 Q47 162 43 167 Q37 158 39 143 Z"
  }
};

// Devolve a miniatura com o músculo escolhido pintado de vermelho.
function miniaturaMusculo(chave, tamanho = 56) {
  if (!Object.hasOwn(MUSCULOS, chave)) return "";
  const musculo = MUSCULOS[chave];
  const caminhos = (lista, cor) => lista.map(d => `<path d="${d}" fill="${cor}"/>`).join("");
  const partes = Object.entries(DESENHOS[musculo.vista]);
  const metade = caminhos(CORPO_BASE, "#4a4a52")
    + partes.map(([nome, d]) => `<path d="${d}" fill="${nome === chave ? "#f0233f" : "#66666f"}"/>`).join("");

  return `<svg class="miniatura" width="${tamanho}" height="${tamanho}" viewBox="${musculo.recorte}" role="img" aria-label="Músculo: ${musculo.nome}">
    <rect x="-40" y="-20" width="180" height="230" fill="#141418"/>
    <path d="M45 24 h10 v12 h-10 Z" fill="#4a4a52"/><ellipse cx="50" cy="15" rx="9" ry="11" fill="#55555e"/>
    <g stroke="#141418" stroke-width="0.8">${metade}<g transform="matrix(-1 0 0 1 100 0)">${metade}</g></g>
  </svg>`;
}

// Descobre o músculo de um exercício da biblioteca pelo nome.
function musculoPeloNome(nome) {
  const procurado = String(nome ?? "").trim().toLocaleLowerCase("pt-BR");
  return Object.keys(MUSCULOS).find(chave =>
    MUSCULOS[chave].exercicios.some(e => e.toLocaleLowerCase("pt-BR") === procurado)) || null;
}
