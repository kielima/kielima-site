// "Importar de arquivo": print, foto, PDF ou .txt com um treino pronto vira ficha. O PDF com
// texto é lido no navegador; print, foto e PDF escaneado vão para o OCR da generate-review
// (o mesmo da página Estudos). Nada é salvo antes de a pessoa conferir.
import { criar } from "../comum.js";
import { lerMaterial } from "../estudos/material.js";
import { interpretarTreino, criarBusca, criarLeitorDePagina } from "./lerficha.js";

const semEspacos = (s) => String(s ?? "").trim();

/**
 * `carregarCatalogo()` → itens da tabela exercises; `grupo(texto)` → nome curto do grupo muscular;
 * `salvar([{ nome, exercicios }])` grava as fichas; `fechar()` volta para a lista.
 */
export function criarImportacao({ carregarCatalogo, grupo, salvar, fechar }) {
  let raiz = null;
  let procurar = null;
  let porNome = new Map();
  let texto = "";
  let fichas = null; // null = ainda na escolha do arquivo
  let ignoradas = [];
  let ocupado = false;
  let recado = { texto: "", erro: false };

  function avisar(t, erro = false) {
    recado = { texto: t, erro };
    const p = raiz?.querySelector("#imp-recado");
    if (p) { p.textContent = t; p.className = erro ? "erro" : "muted"; }
  }

  const linhaRecado = () => {
    const p = criar("p", { id: "imp-recado", className: recado.erro ? "erro" : "muted", textContent: recado.texto });
    p.setAttribute("role", "status");
    return p;
  };

  function interpretar() {
    const lido = interpretarTreino(texto, (nome) => procurar(nome).certeza != null);
    ignoradas = lido.ignoradas;
    fichas = lido.fichas.map((f, i) => ({
      nome: f.nome || (lido.fichas.length > 1 ? `Treino importado ${i + 1}` : "Treino importado"),
      exercicios: f.exercicios.map((e) => {
        const { item, certeza, sugestoes } = procurar(e.nome);
        return { ...e, original: e.nome, nome: item?.name ?? e.nome, item, certeza, sugestoes, reps: e.reps ?? "", sets: e.sets ?? "" };
      }),
    }));
  }

  async function lerArquivos(arquivos) {
    if (ocupado || !arquivos.length) return;
    ocupado = true;
    mostrar();
    const partes = [];
    const falhas = [];
    try {
      if (!procurar) {
        avisar("Carregando o catálogo de exercícios…");
        const catalogo = await carregarCatalogo();
        porNome = new Map(catalogo.map((x) => [x.name.toLowerCase(), x]));
        procurar = criarBusca(catalogo);
      }
      for (const arquivo of arquivos) {
        const andamento = (t) => avisar(`Lendo ${arquivo.name}${t ? `: ${t}` : ""}…`);
        andamento("");
        try {
          const lido = await lerMaterial(arquivo, { avisar: andamento, lerPagina: criarLeitorDePagina() });
          if (lido.texto) partes.push(lido.texto);
          if (lido.falha) falhas.push(`${arquivo.name}: ${lido.falha}`);
        } catch (e) {
          falhas.push(`${arquivo.name}: ${e.message}`);
        }
      }
      if (partes.length) {
        texto = partes.join("\n\n");
        interpretar();
      }
      avisar(falhas.join(" "), true);
    } catch (e) {
      avisar("Não consegui importar: " + e.message, true);
    } finally {
      ocupado = false;
      mostrar();
    }
  }

  // ─── Telas ─────────────────────────────────────────────────────────────────

  function telaEscolha() {
    const arquivos = criar("input", {
      type: "file", id: "imp-arquivos", multiple: true, disabled: ocupado,
      accept: "image/*,application/pdf,.pdf,.txt,.md",
      onchange: (e) => lerArquivos([...e.target.files]),
    });
    return criar("div", { className: "card editor importar" },
      criar("h3", {}, "Importar treino de arquivo"),
      criar("p", {}, "Escolha o print, a foto, o PDF ou o arquivo de texto do treino. Pode ser mais de um, e você confere tudo antes de salvar."),
      criar("p", { className: "muted" }, "PDF com texto é lido aqui mesmo, sem custo. Print, foto e PDF escaneado são lidos pela IA, com um pequeno custo por imagem ou página."),
      criar("label", { htmlFor: "imp-arquivos" }, "Arquivos"),
      arquivos,
      linhaRecado(),
      criar("div", { className: "linha-acoes" }, criar("button", { type: "button", disabled: ocupado, onclick: fechar }, "Cancelar")));
  }

  function campo(e, chave, rotulo, extras = {}) {
    const inp = criar("input", { value: e[chave] ?? "", oninput: () => { e[chave] = inp.value; }, ...extras });
    inp.setAttribute("aria-label", `${rotulo} de ${e.original}`);
    return inp;
  }

  function linhaExercicio(ficha, e) {
    const situacao = criar("div", { className: "situacao" });
    const nome = campo(e, "nome", "Exercício");
    nome.setAttribute("list", "imp-catalogo");

    const escolher = (item) => {
      e.item = item;
      e.certeza = "alta";
      nome.value = e.nome = item.name;
      mostrarSituacao();
    };
    const mostrarSituacao = () => {
      situacao.replaceChildren();
      const mudou = e.nome.trim().toLowerCase() !== e.original.toLowerCase();
      const noArquivo = mudou ? ` · no arquivo: “${e.original}”` : "";
      if (e.item && e.certeza === "alta") situacao.append(`✓ ${grupo(e.item.primary_muscle_group)}${noArquivo}`);
      else {
        situacao.append(
          criar("span", { className: "confira" }, e.item ? "Confira" : "Fora do catálogo"),
          e.item ? ` · ${grupo(e.item.primary_muscle_group)}${noArquivo}` : `: fica com este nome, sem grupo muscular${noArquivo}`);
        const outras = e.sugestoes.filter((s) => s !== e.item).slice(0, 3);
        if (outras.length) {
          situacao.append(criar("div", {}, ...outras.map((s) =>
            criar("button", { type: "button", className: "mini", onclick: () => escolher(s) }, s.name))));
        }
      }
    };
    nome.oninput = () => {
      e.nome = nome.value;
      e.item = porNome.get(nome.value.trim().toLowerCase()) ?? null;
      e.certeza = e.item ? "alta" : null;
      mostrarSituacao();
    };
    mostrarSituacao();

    const remover = criar("button", {
      type: "button", className: "mini perigo", title: "Remover",
      onclick: () => { ficha.exercicios.splice(ficha.exercicios.indexOf(e), 1); mostrar(); },
    }, "✕");
    remover.setAttribute("aria-label", `Remover ${e.original}`);
    return criar("tr", {},
      criar("td", {}, nome, situacao),
      criar("td", { className: "num" }, campo(e, "sets", "Séries", { type: "number", min: 1, step: 1, placeholder: "3" })),
      criar("td", { className: "num" }, campo(e, "reps", "Repetições", { placeholder: "12" })),
      criar("td", { className: "num" }, campo(e, "weightKg", "Carga", { type: "number", min: 0, step: "any" })),
      criar("td", {}, campo(e, "notes", "Observação")),
      criar("td", {}, remover));
  }

  function cartaoFicha(f, i) {
    const nome = criar("input", { type: "text", id: `imp-nome-${i}`, value: f.nome, oninput: () => { f.nome = nome.value; } });
    return criar("div", { className: "card editor importar" },
      criar("div", { className: "ficha-topo" },
        criar("h3", {}, `Ficha ${i + 1} · ${f.exercicios.length} exercício${f.exercicios.length === 1 ? "" : "s"}`),
        criar("button", { type: "button", className: "mini perigo", onclick: () => { fichas.splice(i, 1); mostrar(); } }, "Não importar esta")),
      criar("label", { htmlFor: `imp-nome-${i}` }, "Nome"),
      nome,
      criar("div", { className: "tabela" }, criar("table", {},
        criar("thead", {}, criar("tr", {}, ...["Exercício", "Séries", "Reps", "Carga (kg)", "Observação", ""].map((t) => criar("th", {}, t)))),
        criar("tbody", {}, ...f.exercicios.map((e) => linhaExercicio(f, e))))));
  }

  function telaRevisao() {
    const exercicios = fichas.flatMap((f) => f.exercicios);
    const conferir = exercicios.filter((e) => e.certeza !== "alta").length;
    const semNumero = exercicios.some((e) => e.sets === "" || e.reps === "");
    const campoTexto = criar("textarea", { value: texto, oninput: () => { texto = campoTexto.value; } });
    campoTexto.setAttribute("aria-label", "Texto lido do arquivo");
    const botaoSalvar = criar("button", { type: "button", className: "primary", disabled: ocupado, onclick: confirmar },
      ocupado ? "Salvando…" : fichas.length === 1 ? "Salvar ficha" : `Salvar ${fichas.length} fichas`);

    const topo = criar("div", { className: "card importar editor" },
      criar("h3", {}, exercicios.length ? "Confira antes de salvar" : "Não encontrei exercícios"),
      criar("p", {}, exercicios.length
        ? `Encontrei ${exercicios.length} exercício${exercicios.length === 1 ? "" : "s"}` +
          (conferir ? `; ${conferir} pede${conferir === 1 ? "" : "m"} conferência do nome.` : ", todos no catálogo.")
        : "O texto lido está abaixo. Deixe um exercício por linha, como “Supino reto 4x10 20kg”, e toque em “Interpretar de novo”."),
      semNumero ? criar("p", { className: "muted" }, "Séries e repetições em branco são salvas como 3 e 12.") : null,
      ignoradas.length && exercicios.length ? criar("details", {},
        criar("summary", {}, `${ignoradas.length} linha${ignoradas.length === 1 ? "" : "s"} do arquivo ficou de fora`.replace("linhas do arquivo ficou", "linhas do arquivo ficaram")),
        criar("ul", {}, ...ignoradas.map((l) => criar("li", {}, l)))) : null,
      Object.assign(criar("details", {},
        criar("summary", {}, "Texto lido do arquivo"),
        campoTexto,
        criar("button", {
          type: "button",
          onclick: () => {
            if (exercicios.length && !confirm("Interpretar de novo? As correções feitas nas fichas abaixo se perdem.")) return;
            avisar("");
            interpretar();
            mostrar();
          },
        }, "Interpretar de novo")), { open: !exercicios.length }));

    return [
      topo,
      ...fichas.map(cartaoFicha),
      linhaRecado(),
      criar("div", { className: "linha-acoes" },
        exercicios.length ? botaoSalvar : null,
        criar("button", { type: "button", disabled: ocupado, onclick: () => { if (podeSair()) fechar(); } }, "Cancelar")),
      criar("datalist", { id: "imp-catalogo" }, ...[...porNome.values()].map((x) => criar("option", { value: x.name }))),
    ];
  }

  async function confirmar() {
    if (ocupado) return;
    const cheias = fichas.filter((f) => f.exercicios.length);
    if (cheias.some((f) => !semEspacos(f.nome))) return avisar("Dê um nome a cada ficha.", true);
    if (cheias.some((f) => f.exercicios.some((e) => !semEspacos(e.nome)))) {
      return avisar("Todo exercício precisa de um nome (ou remova a linha vazia).", true);
    }
    ocupado = true;
    avisar("");
    mostrar();
    try {
      await salvar(cheias.map((f) => ({
        nome: f.nome,
        exercicios: f.exercicios.map(({ item, nome, sets, reps, weightKg, notes }) => ({ item, nome, sets, reps, weightKg, notes })),
      })));
      ocupado = false;
      fechar();
    } catch (e) {
      ocupado = false;
      avisar("Não consegui salvar: " + e.message, true);
      mostrar();
    }
  }

  const podeSair = () => !ocupado && (!fichas?.length || confirm("Descartar a importação? Nada foi salvo ainda."));

  function mostrar(main = raiz) {
    raiz = main;
    raiz.replaceChildren(...(fichas ? telaRevisao() : [telaEscolha()]));
  }

  return { mostrar, podeSair };
}
