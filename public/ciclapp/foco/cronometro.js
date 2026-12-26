// Regras do cronômetro, iguais às do app (produtividade/FocusTimer.kt): o tempo é sempre
// recalculado pelo relógio a partir do início, então continua certo se a aba dormir ou recarregar.
export const MINUTO = 60_000;
const HIDRATACAO = 90 * MINUTO;

export const FERRAMENTAS = {
  pomodoro: { nome: "Pomodoro", texto: "Um bloco de foco e uma pausa curta." },
  botao_5min: { nome: "Botão de 5 minutos", texto: "Só 5 minutos. Parar antes também conta como vitória." },
  pomodoro_invertido: { nome: "Pomodoro invertido", texto: "Sem tempo marcado: comece quando quiser e pare quando sentir que deu." },
  agrupar_prazer: { nome: "Agrupar com prazer", texto: "Junte a tarefa chata com algo bom: música, lanche, companhia." },
  hiperfoco: { nome: "Hiperfoco protegido", texto: "Tempo livre, com um lembrete de água ou pausa a cada 90 minutos." },
};

// sessao = { tipo, inicio, trabalho, descanso, pausado, pausadoDesde }: minutos e milissegundos.

export const ativo = (s, agora) => Math.max(0, (s.pausadoDesde ?? agora) - s.inicio - s.pausado);

export const pausar = (s, agora) => (s.pausadoDesde == null ? { ...s, pausadoDesde: agora } : s);

export const retomar = (s, agora) => (s.pausadoDesde == null ? s
  : { ...s, pausado: s.pausado + Math.max(0, agora - s.pausadoDesde), pausadoDesde: null });

/** Fases com fim marcado, em ordem, com o aviso do fim de cada uma. */
function fases(s) {
  if (s.tipo === "pomodoro") {
    return [
      { nome: "Foco", fim: s.trabalho * MINUTO, aviso: "Foco concluído. Hora da pausa." },
      { nome: "Pausa", fim: (s.trabalho + s.descanso) * MINUTO, aviso: "Pausa concluída. Pomodoro completo." },
    ];
  }
  if (s.tipo === "botao_5min") {
    return [{ nome: "Foco", fim: 5 * MINUTO, aviso: "5 minutos! Seguir é opcional; parar agora também conta." }];
  }
  return [];
}

/** O que mostrar agora: { fase, segundos }. Conta para trás nas fases com fim; senão, tempo corrido. */
export function mostrador(s, agora) {
  const a = ativo(s, agora);
  const marcadas = fases(s);
  const fase = marcadas.find((f) => a < f.fim);
  if (fase) return { fase: fase.nome, segundos: Math.ceil((fase.fim - a) / 1000) };
  return { fase: marcadas.length ? "Tempo concluído" : "Em andamento", segundos: Math.floor(a / 1000) };
}

/** Avisos já vencidos: { quantos, ultimo }. A página toca quando `quantos` aumenta. */
export function avisos(s, agora) {
  const a = ativo(s, agora);
  if (s.tipo === "hiperfoco") {
    return { quantos: Math.floor(a / HIDRATACAO), ultimo: "Hora de beber água ou fazer uma pausa rápida." };
  }
  const vencidas = fases(s).filter((f) => a >= f.fim);
  return { quantos: vencidas.length, ultimo: vencidas.at(-1)?.aviso ?? "" };
}

/** Minutos de trabalho da sessão (no Pomodoro, a pausa não conta). */
export function minutosTrabalhados(s, agora) {
  const a = ativo(s, agora);
  return Math.max(1, Math.floor((s.tipo === "pomodoro" ? Math.min(a, s.trabalho * MINUTO) : a) / MINUTO));
}

export function relogio(segundos) {
  const h = Math.floor(segundos / 3600);
  const m = String(Math.floor((segundos % 3600) / 60)).padStart(2, "0");
  const s = String(segundos % 60).padStart(2, "0");
  return h ? `${h}:${m}:${s}` : `${m}:${s}`;
}
