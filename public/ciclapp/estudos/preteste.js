// Pré-teste sem IA: antes de estudar, a pessoa escreve até 3 perguntas e tenta responder.
// Como o servidor não guarda isso, fica só neste navegador, por conta.
import { $, auth, criar } from "../comum.js";
import { linhaDeSituacao } from "./pecas.js";

const POR_VEZ = 3; // mesmo limite do app
const chave = () => `ciclapp.preteste.${auth.currentUser.uid}`;

function ler() {
  try {
    const guardadas = JSON.parse(localStorage.getItem(chave()));
    return Array.isArray(guardadas) ? guardadas : [];
  } catch { return []; }
}

/** Monta a seção em `#preteste`; chamada a cada entrada, porque a lista é por conta. */
export function abrirPreTeste() {
  const [aviso, situacao] = linhaDeSituacao();
  const campo = (rotulo) => {
    const entrada = criar("input", { type: "text", autocomplete: "off", oninput: () => atualizar() });
    return [criar("label", { className: "campo" }, rotulo, entrada), entrada];
  };
  const [rotuloTema, tema] = campo("Tema");
  const [rotuloPergunta, pergunta] = campo("Pergunta");
  const [rotuloResposta, resposta] = campo("Sua resposta (pode errar)");
  const salvar = criar("button", { className: "primary" }, "Salvar pergunta");
  const lista = criar("div");
  let salvas = 0;

  const atualizar = () => { salvar.disabled = salvas >= POR_VEZ || !tema.value.trim() || !pergunta.value.trim(); };

  function gravar(perguntas) {
    try {
      localStorage.setItem(chave(), JSON.stringify(perguntas));
      return true;
    } catch {
      situacao("O navegador não deixou guardar.", true);
      return false;
    }
  }

  function desenhar() {
    lista.replaceChildren(...ler().map((p) => criar("div", { className: "concept" },
      criar("span", { className: "muted" }, `${p.tema} · ${new Date(p.quando).toLocaleDateString("pt-BR")}`),
      criar("strong", {}, p.pergunta),
      criar("span", {}, p.resposta || "(sem resposta)"),
      criar("button", {
        type: "button", className: "mini",
        onclick: () => { if (gravar(ler().filter((q) => q.id !== p.id))) desenhar(); },
      }, "Apagar"))));
  }

  const form = criar("form", {}, rotuloTema, rotuloPergunta, rotuloResposta, salvar);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (salvar.disabled) return;
    const nova = {
      id: crypto.randomUUID(), quando: Date.now(),
      tema: tema.value.trim(), pergunta: pergunta.value.trim(), resposta: resposta.value.trim(),
    };
    if (!gravar([nova, ...ler()])) return;
    salvas++;
    pergunta.value = resposta.value = "";
    situacao(salvas < POR_VEZ ? `${salvas} de ${POR_VEZ} perguntas salvas.` : "Já são 3 perguntas. Agora é hora de estudar.");
    atualizar();
    desenhar();
  };

  $("preteste").replaceChildren(criar("details", {},
    criar("summary", {}, "Pré-teste antes de estudar (sem IA)"),
    criar("p", { className: "muted" }, "Tente responder de 1 a 3 perguntas antes de estudar o tema. Errar aqui ajuda a aprender depois. Fica só neste navegador."),
    form, aviso, lista));
  atualizar();
  desenhar();
}

export const fecharPreTeste = () => $("preteste").replaceChildren();
