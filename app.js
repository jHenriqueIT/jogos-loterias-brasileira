"use strict";

/* Jogos da Loterias Brasileira — site informativo.
   Resultados: serviço público das Loterias Caixa.
   Contas: Supabase Auth (e-mail/senha, Google e recuperação de senha). */

const API_BASE = "https://servicebus2.caixa.gov.br/portaldeloterias/api/";
const OFICIAL = "https://loteriasonline.caixa.gov.br/";

const JOGOS = [
  { slug: "megasena", nome: "Mega-Sena", cor: "#209869", escolher: 6, minimo: 1, maximo: 60, dias: "Terças, quintas e sábados", ferramenta: true },
  { slug: "lotofacil", nome: "Lotofácil", cor: "#930089", escolher: 15, minimo: 1, maximo: 25, dias: "Segunda a sábado", ferramenta: true },
  { slug: "quina", nome: "Quina", cor: "#260085", escolher: 5, minimo: 1, maximo: 80, dias: "Segunda a sábado", ferramenta: true },
  { slug: "lotomania", nome: "Lotomania", cor: "#f78100", escolher: 50, minimo: 0, maximo: 99, dias: "Segundas, quartas e sextas", ferramenta: false },
  { slug: "duplasena", nome: "Dupla Sena", cor: "#a61324", escolher: 6, minimo: 1, maximo: 50, dias: "Segundas, quartas e sextas", ferramenta: true },
  { slug: "timemania", nome: "Timemania", cor: "#00ff48", escolher: 10, minimo: 1, maximo: 80, dias: "Terças, quintas e sábados", ferramenta: true },
  { slug: "diadesorte", nome: "Dia de Sorte", cor: "#cb852b", escolher: 7, minimo: 1, maximo: 31, dias: "Terças, quintas e sábados", ferramenta: true },
  { slug: "maismilionaria", nome: "+Milionária", cor: "#2e3078", escolher: 6, minimo: 1, maximo: 50, dias: "Quartas e sábados", ferramenta: false },
  { slug: "supersete", nome: "Super Sete", cor: "#a8cf45", escolher: 7, minimo: 0, maximo: 9, dias: "Segundas, quartas e sextas", ferramenta: false }
];

const resultados = {}; // slug -> dados do último concurso

function escapar(texto) {
  return String(texto == null ? "" : texto)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function moeda(valor) {
  const numero = Number(valor);
  if (!isFinite(numero) || numero <= 0) return null;
  return numero.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function dezenasDe(dados) {
  const lista = dados.listaDezenas || dados.dezenasSorteadasOrdemSorteio || [];
  return lista.map(function (d) { return String(d).padStart(2, "0"); });
}

async function buscarJogo(jogo) {
  const controle = new AbortController();
  const relogio = setTimeout(function () { controle.abort(); }, 15000);
  try {
    const resposta = await fetch(API_BASE + jogo.slug, {
      signal: controle.signal,
      headers: { "Accept": "application/json" }
    });
    if (!resposta.ok) throw new Error("HTTP " + resposta.status);
    const dados = await resposta.json();
    try { localStorage.setItem("resultado-" + jogo.slug, JSON.stringify(dados)); } catch (e) { /* sem cache */ }
    return { dados: dados, doCache: false };
  } catch (erro) {
    try {
      const salvo = localStorage.getItem("resultado-" + jogo.slug);
      if (salvo) return { dados: JSON.parse(salvo), doCache: true };
    } catch (e) { /* ignora */ }
    throw erro;
  } finally {
    clearTimeout(relogio);
  }
}

function cartaoHTML(jogo, pacote) {
  const dados = pacote.dados;
  const dezenas = dezenasDe(dados);
  const bolas = dezenas.map(function (d) {
    return '<span class="bola" style="--cor:' + jogo.cor + '">' + escapar(d) + "</span>";
  }).join("");
  const estimado = moeda(dados.valorEstimadoProximoConcurso);
  const faixa = (dados.listaRateioPremio || [])[0];
  let premio = "";
  if (estimado) {
    premio = '<div class="premio">Prêmio estimado do próximo concurso<br><strong>' + escapar(estimado) + "</strong>" +
      (dados.dataProximoConcurso ? "<br>Sorteio em " + escapar(dados.dataProximoConcurso) : "") + "</div>";
  }
  let ganhadores = "";
  if (faixa) {
    const qtd = Number(faixa.numeroDeGanhadores || 0);
    ganhadores = qtd > 0
      ? qtd + (qtd === 1 ? " aposta ganhadora" : " apostas ganhadoras") + " na faixa principal"
      : "Acumulou: nenhuma aposta ganhadora na faixa principal";
  }
  return '<article class="cartao">' +
    '<div class="cartao-topo" style="background:' + jogo.cor + '"><h3>' + escapar(jogo.nome) + "</h3>" +
    "<p>Sorteios: " + escapar(jogo.dias) + "</p></div>" +
    '<div class="cartao-corpo">' +
    '<p class="meta">Concurso <strong>' + escapar(dados.numero || "—") + "</strong>" +
    (dados.dataApuracao ? " · " + escapar(dados.dataApuracao) : "") +
    (pacote.doCache ? " · <em>último resultado salvo neste aparelho</em>" : "") + "</p>" +
    '<div class="bolas">' + bolas + "</div>" +
    (ganhadores ? '<p class="meta">' + escapar(ganhadores) + "</p>" : "") +
    premio +
    '<a class="btn btn-secundario" href="' + OFICIAL + '" target="_blank" rel="noopener noreferrer">Apostar no site oficial</a>' +
    "</div></article>";
}

function cartaoErroHTML(jogo) {
  return '<article class="cartao">' +
    '<div class="cartao-topo" style="background:' + jogo.cor + '"><h3>' + escapar(jogo.nome) + "</h3>" +
    "<p>Sorteios: " + escapar(jogo.dias) + "</p></div>" +
    '<div class="cartao-corpo">' +
    '<p class="erro">Não foi possível carregar este resultado agora. Tente atualizar em alguns minutos ou confira no canal oficial.</p>' +
    '<a class="btn btn-secundario" href="' + OFICIAL + '" target="_blank" rel="noopener noreferrer">Ver no site oficial</a>' +
    "</div></article>";
}

async function carregarResultados() {
  const grade = document.getElementById("grade-jogos");
  const status = document.getElementById("status-api");
  status.textContent = "Buscando os resultados mais recentes…";
  const pacotes = await Promise.all(JOGOS.map(async function (jogo) {
    try {
      const pacote = await buscarJogo(jogo);
      resultados[jogo.slug] = pacote.dados;
      return { jogo: jogo, pacote: pacote };
    } catch (erro) {
      return { jogo: jogo, pacote: null };
    }
  }));
  grade.innerHTML = pacotes.map(function (item) {
    return item.pacote ? cartaoHTML(item.jogo, item.pacote) : cartaoErroHTML(item.jogo);
  }).join("");
  const ok = pacotes.filter(function (i) { return i.pacote; }).length;
  const agora = new Date().toLocaleString("pt-BR");
  status.textContent = ok > 0
    ? "Resultados atualizados em " + agora + " (" + ok + " de " + JOGOS.length + " modalidades)."
    : "Não foi possível falar com o serviço de resultados agora. Confira sua conexão e tente atualizar.";
}

/* ---------- Conferidor e gerador ---------- */

function jogoPorSlug(slug) {
  return JOGOS.find(function (j) { return j.slug === slug; });
}

function bolasHTML(jogo, numeros, acertos) {
  return '<div class="bolas">' + numeros.map(function (n) {
    const texto = String(n).padStart(2, "0");
    const classe = acertos && acertos.has(texto) ? "bola acerto" : "bola";
    return '<span class="' + classe + '" style="--cor:' + jogo.cor + '">' + texto + "</span>";
  }).join("") + "</div>";
}

function conferir() {
  const jogo = jogoPorSlug(document.getElementById("conf-jogo").value);
  const saida = document.getElementById("conf-resultado");
  const dados = resultados[jogo.slug];
  if (!dados) {
    saida.innerHTML = '<p class="erro">O resultado da ' + escapar(jogo.nome) + " ainda não carregou. Clique em “Atualizar agora” e tente de novo.</p>";
    return;
  }
  const numeros = document.getElementById("conf-numeros").value
    .split(/[^0-9]+/).filter(Boolean).map(Number);
  const unicos = Array.from(new Set(numeros));
  if (unicos.length === 0) {
    saida.innerHTML = '<p class="erro">Digite os números do seu jogo para conferir.</p>';
    return;
  }
  const fora = unicos.filter(function (n) { return n < jogo.minimo || n > jogo.maximo; });
  if (fora.length > 0) {
    saida.innerHTML = '<p class="erro">Na ' + escapar(jogo.nome) + " os números vão de " + jogo.minimo + " a " + jogo.maximo + ". Corrija: " + escapar(fora.join(", ")) + ".</p>";
    return;
  }
  const sorteadas = new Set(dezenasDe(dados));
  const acertos = new Set(unicos.map(function (n) { return String(n).padStart(2, "0"); })
    .filter(function (t) { return sorteadas.has(t); }));
  const ordenados = unicos.slice().sort(function (a, b) { return a - b; });
  saida.innerHTML =
    "<p>Você acertou <strong>" + acertos.size + " de " + unicos.length + " números</strong> no concurso " +
    escapar(dados.numero || "") + " da " + escapar(jogo.nome) + ".</p>" +
    bolasHTML(jogo, ordenados, acertos) +
    '<p class="nota">Conferência apenas informativa. Para resgatar prêmio, siga as regras oficiais da Caixa com o comprovante da aposta.</p>';
}

let ultimoGerado = "";

function gerar() {
  const jogo = jogoPorSlug(document.getElementById("ger-jogo").value);
  const escolhidos = new Set();
  while (escolhidos.size < jogo.escolher) {
    const faixa = jogo.maximo - jogo.minimo + 1;
    const aleatorio = new Uint32Array(1);
    crypto.getRandomValues(aleatorio);
    escolhidos.add(jogo.minimo + (aleatorio[0] % faixa));
  }
  const ordenados = Array.from(escolhidos).sort(function (a, b) { return a - b; });
  ultimoGerado = ordenados.map(function (n) { return String(n).padStart(2, "0"); }).join(" ");
  document.getElementById("ger-resultado").innerHTML =
    "<p>Sua combinação da " + escapar(jogo.nome) + ":</p>" + bolasHTML(jogo, ordenados, null);
}

async function copiarGerado() {
  const saida = document.getElementById("ger-resultado");
  if (!ultimoGerado) { gerar(); }
  try {
    await navigator.clipboard.writeText(ultimoGerado);
    saida.innerHTML += '<p class="nota">Números copiados: ' + escapar(ultimoGerado) + "</p>";
  } catch (e) {
    saida.innerHTML += '<p class="nota">Copie manualmente: ' + escapar(ultimoGerado) + "</p>";
  }
}

/* ---------- Login (Supabase Auth) ---------- */

const config = window.SITE_CONFIG || {};
const loginConfigurado = Boolean(config.supabaseUrl && config.supabaseAnonKey && window.supabase);
const supabase = loginConfigurado
  ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey)
  : null;

function statusLogin(texto) {
  document.getElementById("login-status").textContent = texto;
}

function exigirLogin() {
  if (supabase) return true;
  statusLogin("O login está em configuração pelo responsável do site e será ativado em breve. Os resultados continuam livres, sem conta.");
  return false;
}

async function atualizarBotaoLogin() {
  const botao = document.getElementById("btn-login");
  if (!supabase) { botao.textContent = "Entrar"; return; }
  const sessao = await supabase.auth.getSession();
  const usuario = sessao.data && sessao.data.session && sessao.data.session.user;
  botao.textContent = usuario ? "Sair (" + (usuario.email || "conta") + ")" : "Entrar";
  botao.dataset.logado = usuario ? "1" : "";
}

async function entrarEmail(evento) {
  evento.preventDefault();
  if (!exigirLogin()) return;
  statusLogin("Entrando…");
  const email = document.getElementById("login-email").value.trim();
  const senha = document.getElementById("login-senha").value;
  const resultado = await supabase.auth.signInWithPassword({ email: email, password: senha });
  if (resultado.error) {
    statusLogin("Não foi possível entrar. Confira e-mail e senha ou use “Esqueci minha senha”.");
    return;
  }
  statusLogin("Login feito. Bem-vindo!");
  await atualizarBotaoLogin();
  setTimeout(fecharLogin, 700);
}

async function cadastrar() {
  if (!exigirLogin()) return;
  const email = document.getElementById("login-email").value.trim();
  const senha = document.getElementById("login-senha").value;
  if (!email || senha.length < 8) {
    statusLogin("Para criar a conta, preencha o e-mail e uma senha com pelo menos 8 caracteres.");
    return;
  }
  statusLogin("Criando sua conta…");
  const resultado = await supabase.auth.signUp({
    email: email,
    password: senha,
    options: { emailRedirectTo: window.location.origin + window.location.pathname }
  });
  statusLogin(resultado.error
    ? "Não foi possível criar a conta agora. Tente novamente em alguns minutos."
    : "Conta criada. Se pedirmos confirmação, abra o link enviado para o seu e-mail.");
}

async function recuperarSenha() {
  if (!exigirLogin()) return;
  const email = document.getElementById("login-email").value.trim();
  if (!email) {
    statusLogin("Digite seu e-mail no campo acima e toque em “Esqueci minha senha” de novo.");
    return;
  }
  statusLogin("Enviando o link de recuperação…");
  const resultado = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname
  });
  statusLogin(resultado.error
    ? "Não foi possível enviar agora. Tente novamente em alguns minutos."
    : "Se este e-mail tiver conta, você receberá um link para criar uma nova senha.");
}

async function entrarGoogle() {
  if (!exigirLogin()) return;
  statusLogin("Abrindo o login do Google…");
  const resultado = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + window.location.pathname }
  });
  if (resultado.error) statusLogin("Não foi possível abrir o login do Google agora.");
}

function abrirLogin() {
  const modal = document.getElementById("modal-login");
  const aviso = document.getElementById("login-aviso");
  if (!supabase) {
    aviso.hidden = false;
    aviso.textContent = "O login com e-mail, Google e recuperação de senha já está instalado no site e entra no ar assim que o responsável concluir a configuração gratuita da conta de autenticação.";
  } else {
    aviso.hidden = true;
  }
  modal.hidden = false;
  document.getElementById("login-email").focus();
}

function fecharLogin() {
  document.getElementById("modal-login").hidden = true;
}

async function cliqueBotaoLogin() {
  const botao = document.getElementById("btn-login");
  if (supabase && botao.dataset.logado) {
    await supabase.auth.signOut();
    await atualizarBotaoLogin();
    return;
  }
  abrirLogin();
}

/* ---------- Início ---------- */

function preencherSelects() {
  const opcoes = JOGOS.filter(function (j) { return j.ferramenta; })
    .map(function (j) { return '<option value="' + j.slug + '">' + escapar(j.nome) + "</option>"; })
    .join("");
  document.getElementById("conf-jogo").innerHTML = opcoes;
  document.getElementById("ger-jogo").innerHTML = opcoes;
}

document.addEventListener("DOMContentLoaded", function () {
  preencherSelects();
  carregarResultados();
  atualizarBotaoLogin();
  document.getElementById("btn-atualizar").addEventListener("click", carregarResultados);
  document.getElementById("btn-conferir").addEventListener("click", conferir);
  document.getElementById("btn-gerar").addEventListener("click", gerar);
  document.getElementById("btn-copiar").addEventListener("click", copiarGerado);
  document.getElementById("btn-login").addEventListener("click", cliqueBotaoLogin);
  document.getElementById("btn-fechar-login").addEventListener("click", fecharLogin);
  document.getElementById("modal-login").addEventListener("click", function (evento) {
    if (evento.target === this) fecharLogin();
  });
  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape") fecharLogin();
  });
  document.getElementById("form-login").addEventListener("submit", entrarEmail);
  document.getElementById("btn-cadastrar").addEventListener("click", cadastrar);
  document.getElementById("btn-recuperar").addEventListener("click", recuperarSenha);
  document.getElementById("btn-google").addEventListener("click", entrarGoogle);
});
