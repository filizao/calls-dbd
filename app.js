"use strict";
const $ = (id) => document.getElementById(id);

// Servidores públicos usados ao mesmo tempo: se um cair, os outros mantêm a sala.
// Eles só repassam mensagens. Quem já está na sala envia o estado para quem chega.
const SERVIDORES = ["wss://broker.emqx.io:8084/mqtt", "wss://test.mosquitto.org:8081/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sem I, L, O, 0 e 1
const GRADE = [7, 8, 9, 4, 5, 6, 1, 2, 3];

// some: segundos até desaparecer. Sem "some", fica no mapa até alguém clicar de novo.
const TIPOS = {
  killer:    { nome: "Killer",    tecla: "K", icone: "☠\uFE0E", some: 12, fala: "killer" },
  indo:      { nome: "Tô indo",   tecla: "I", icone: "➜", some: 12, fala: "indo" },
  ajuda:     { nome: "Ajuda",     tecla: "A", icone: "✚", some: 20, fala: "ajuda" },
  gerador:   { nome: "Gerador",   tecla: "G", icone: "⚡\uFE0E", fala: "gerador" },
  totem:     { nome: "Totem",     tecla: "T", icone: "♆", fala: "totem" },
  portao:    { nome: "Portão",    tecla: "P", icone: "∏", fala: "portão" },
  escotilha: { nome: "Escotilha", tecla: "E", icone: "◍", fala: "escotilha" },
};

const eu = Math.random().toString(36).slice(2, 12);
let nome = localStorage.getItem("nome") || "";
let voz = localStorage.getItem("voz") !== "nao";
let sala = null; // { codigo, clientes, pronta, mapa, marcas, pings, gente, vistos }
let tipo = "killer";

// Referências anotadas pelo grupo, por cima das que vêm em mapas.js. Ficam salvas no navegador.
const refs = {}; // "mapa/casa": { v, por, texto }
const correcao = (id, casa) => refs[id + "/" + casa]?.texto ?? REFERENCIAS[id]?.[casa];
const casaDe = ([x, y]) => GRADE[Math.min(2, Math.floor(y * 3 / 100)) * 3 + Math.min(2, Math.floor(x * 3 / 100))];
// Com imagem própria a orientação pode ser outra, então os marcos prontos saem de cena.
let comImagem = false;
const marcos = (id) => (comImagem ? [] : MARCOS[id] || []);
const referencia = (id, casa) => correcao(id, casa) ??
  [...new Set(marcos(id).filter((p) => casaDe(p) === casa).map((p) => p[2]))].join(" e ");

/* ---------- comunicação ---------- */

function entrar(codigo) {
  sala = { codigo, clientes: [], pronta: false, mapa: { v: 0, por: "", id: "" }, marcas: {}, pings: [], gente: {}, vistos: new Set() };
  const s = sala, base = `calls-dbd/v1/${codigo}/`;
  s.base = base;
  recuperar();
  history.replaceState(null, "", "#" + codigo);
  $("entrada").hidden = true;
  $("sala").hidden = false;
  $("cod").textContent = codigo;
  $("feed").replaceChildren();
  for (const url of SERVIDORES) {
    const c = mqtt.connect(url, {
      protocolVersion: 5, clientId: "dbd_" + eu + Math.random().toString(36).slice(2, 6),
      keepalive: 60, reconnectPeriod: 3000, connectTimeout: 10000,
      queueQoSZero: false, // uma call antiga nunca deve chegar atrasada
    });
    s.clientes.push(c);
    c.on("connect", () => c.subscribe(base + "#", { qos: 1 }, (erro) => {
      if (erro || sala !== s) return;
      presenca("oi");
      // espera os outros mandarem o mapa atual antes de liberar as ações
      setTimeout(() => { if (sala === s) { s.pronta = true; desenhar(); } }, 1200);
    }));
    c.on("message", (t, dados) => { if (sala === s) receber(t.slice(base.length), dados); });
    c.on("close", () => sala === s && desenharStatus());
    c.on("error", () => sala === s && desenharStatus());
  }
  desenhar();
  manterTelaAcesa();
  if (voz) falar(" ", 0); // o iPhone só libera a voz se a primeira fala vier de um toque
}

function enviar(topico, obj, qos = 0) {
  const texto = JSON.stringify(obj);
  for (const c of sala.clientes) if (c.connected) c.publish(sala.base + topico, texto, { qos });
}
const online = () => !!sala && sala.pronta && sala.clientes.some((c) => c.connected);
const presenca = (acao) => enviar("gente", { eu, nome, acao, estado: estado() });

const estado = () => ({
  mapa: sala.mapa,
  marcas: Object.fromEntries(Object.entries(sala.marcas).filter(([, m]) => m.rodada === sala.mapa.v)),
  refs: Object.fromEntries(Object.entries(refs).filter(([chave]) => chave.startsWith(sala.mapa.id + "/"))),
});
function salvar() {
  try { sessionStorage.setItem("sala", JSON.stringify({ codigo: sala.codigo, quando: Date.now(), estado: estado() })); } catch {}
}
function recuperar() {
  try {
    const g = JSON.parse(sessionStorage.getItem("sala"));
    if (g?.codigo === sala.codigo && Date.now() - g.quando < 6 * 3600e3) juntarEstado(g.estado);
  } catch {}
}
function juntarEstado(e) {
  if (!e || typeof e !== "object") return;
  if (e.mapa) aplicarMapa(e.mapa);
  for (const [chave, m] of Object.entries(e.marcas || {})) if (m) aplicarMarca(chave, m);
  for (const [chave, m] of Object.entries(e.refs || {})) if (m) aplicarRef(chave, m);
}

// As duas funções devolvem true se a mensagem era nova e válida.
function aplicarMapa(m) {
  if (!Number.isSafeInteger(m.v) || !(m.id === "" || Object.hasOwn(MAPAS, m.id)) || !maisNovo(m, sala.mapa)) return false;
  sala.mapa = { v: m.v, por: String(m.por), id: m.id };
  sala.pings = [];
  return true;
}
function aplicarMarca(chave, m) {
  const [t, casa] = chave.split("/");
  if (!Object.hasOwn(TIPOS, t) || TIPOS[t].some || !/^[1-9]$/.test(casa) || !Number.isSafeInteger(m.v)) return false;
  const antes = sala.marcas[chave];
  if (antes && !maisNovo(m, antes)) return false;
  sala.marcas[chave] = { v: m.v, por: String(m.por), rodada: m.rodada, on: m.on === true };
  return true;
}

function aplicarRef(chave, m) {
  const [id, casa] = chave.split("/");
  if (!Object.hasOwn(MAPAS, id) || !/^[1-9]$/.test(casa) || !Number.isSafeInteger(m.v) || typeof m.texto !== "string") return false;
  if (refs[chave] && !maisNovo(m, refs[chave])) return false;
  refs[chave] = { v: m.v, por: String(m.por), texto: m.texto.slice(0, 48) };
  try { localStorage.setItem("refs", JSON.stringify(refs)); } catch {}
  return true;
}

function receber(topico, dados) {
  let m;
  try { m = JSON.parse(dados.toString()); } catch { return; }
  if (!m || typeof m !== "object") return;
  const quem = String(m.nome || "Alguém").slice(0, 16);

  if (topico === "gente") {
    const id = String(m.eu).slice(0, 12);
    if (m.acao === "tchau") delete sala.gente[id];
    else {
      const s = sala;
      if (m.acao === "oi" && id !== eu) setTimeout(() => sala === s && online() && presenca("aqui"), Math.random() * 300);
      sala.gente[id] = { nome: quem, visto: Date.now() };
      if (id !== eu) juntarEstado(m.estado);
    }
    desenhar();
  } else if (topico === "mapa") {
    const antes = sala.mapa.id;
    if (!aplicarMapa(m)) return;
    anotar(quem, antes !== m.id && m.id ? "escolheu " + MAPAS[m.id].nome : "limpou as marcações");
    // quem já anotou este mapa repassa as referências para o resto da sala
    const s = sala;
    if (Object.keys(estado().refs).length) setTimeout(() => sala === s && online() && presenca("aqui"), Math.random() * 300);
    desenhar();
  } else if (topico.startsWith("marca/")) {
    const chave = topico.slice(6);
    if (!aplicarMarca(chave, m)) return;
    if (m.on === true && m.rodada === sala.mapa.v) avisar(quem, ...chave.split("/"), m.por);
    desenharGrade();
  } else if (topico.startsWith("ref/")) {
    if (aplicarRef(topico.slice(4), m)) desenharGrade();
    return;
  } else if (topico === "ping") {
    const casa = String(m.casa);
    if (!Object.hasOwn(TIPOS, m.tipo) || !TIPOS[m.tipo].some || !/^[1-9]$/.test(casa)) return;
    if (sala.vistos.has(m.id)) return; // já chegou por outro servidor
    sala.vistos.add(m.id);
    // quem marca o killer de novo está atualizando a posição dele
    sala.pings = sala.pings.filter((p) => p.tipo !== m.tipo || (m.tipo !== "killer" && p.por !== m.por));
    sala.pings.push({ tipo: m.tipo, casa, por: m.por, quem, fim: Date.now() + TIPOS[m.tipo].some * 1000 });
    avisar(quem, m.tipo, casa, m.por);
    desenharGrade();
    return;
  }
  salvar();
}
const maisNovo = (a, b) => a.v > b.v || (a.v === b.v && String(a.por) > b.por);
const versao = (atual) => Math.max(Date.now(), atual + 1);

/* ---------- ações ---------- */

function marcar(casa) {
  if (!online()) return desenharStatus();
  if (TIPOS[tipo].some) {
    enviar("ping", { id: eu + Date.now() + Math.random(), tipo, casa, por: eu, nome });
  } else {
    const m = sala.marcas[tipo + "/" + casa];
    const ligada = m && m.on && m.rodada === sala.mapa.v;
    enviar(`marca/${tipo}/${casa}`, { v: versao(m ? m.v : 0), por: eu, nome, rodada: sala.mapa.v, on: !ligada }, 1);
  }
}
// Mudar a versão do mapa apaga todas as marcas, que pertencem à rodada anterior.
function definirMapa(id) {
  if (online()) enviar("mapa", { v: versao(sala.mapa.v), por: eu, nome, id }, 1);
}
function sair() {
  if (!sala) return;
  const s = sala;
  if (online()) presenca("tchau");
  sala = null;
  soltarTela();
  for (const c of s.clientes) c.end();
  window.speechSynthesis?.cancel();
  history.replaceState(null, "", location.pathname + location.search);
  $("sala").hidden = true;
  $("entrada").hidden = false;
  $("codigo").value = s.codigo;
}

/* ---------- tela acesa ---------- */

// O navegador solta a trava sempre que a página é escondida, então ela é pedida de novo na volta.
let trava = null, pedindoTrava = false;
async function manterTelaAcesa() {
  if (!sala || trava || pedindoTrava || document.hidden || !navigator.wakeLock) return;
  pedindoTrava = true;
  try {
    const t = await navigator.wakeLock.request("screen");
    t.addEventListener("release", () => { if (trava === t) trava = null; });
    trava = t;
  } catch {} // recusado, por exemplo com economia de bateria: a sala funciona igual
  pedindoTrava = false;
  if (!sala) soltarTela(); // saiu enquanto o pedido estava em andamento
}
function soltarTela() {
  trava?.release().catch(() => {});
  trava = null;
}
document.addEventListener("visibilitychange", manterTelaAcesa);

/* ---------- versão nova ---------- */

// O número ?v= em index.html identifica a versão. Aumente-o sempre que publicar uma mudança.
const versaoDe = (html) => html.match(/app\.js\?v=(\d+)/)?.[1];
const minhaVersao = versaoDe(document.currentScript.src);
async function procurarVersaoNova() {
  if (document.hidden) return;
  try {
    // "reload" também renova a cópia guardada pelo navegador, que o location.reload() vai usar
    const r = await fetch(location.pathname + location.search, { cache: "reload" });
    const nova = r.ok && versaoDe(await r.text());
    if (!nova || nova === minhaVersao) return;
    // fora da sala atualiza sozinho, uma vez por versão; dentro da sala a pessoa decide a hora
    if (!sala && !$("nome").matches(":focus") && !$("codigo").matches(":focus") && sessionStorage.getItem("atualizou") !== nova) {
      sessionStorage.setItem("atualizou", nova);
      location.reload();
    } else $("atualizar").hidden = false;
  } catch {} // sem internet: tenta de novo na próxima
}
$("atualizar").onclick = () => location.reload();
procurarVersaoNova();
setInterval(procurarVersaoNova, 5 * 60000);
document.addEventListener("visibilitychange", procurarVersaoNova);

/* ---------- avisos ---------- */

// Prefere uma voz instalada no aparelho: as da internet demoram segundos para começar.
function vozLocal() {
  const lingua = (v) => v.lang.replace("_", "-").toLowerCase();
  const locais = speechSynthesis.getVoices().filter((v) => v.localService && lingua(v).startsWith("pt"));
  return locais.find((v) => lingua(v) === "pt-br") || locais[0] || null;
}
let falaAtual = null; // guardada para o navegador não descartar a fala no meio
function falar(texto, volume = 1) {
  if (!window.speechSynthesis) return;
  const f = new SpeechSynthesisUtterance(texto);
  f.lang = "pt-BR"; f.rate = 1.15; f.volume = volume;
  const v = vozLocal();
  if (v) f.voice = v;
  falaAtual = f;
  speechSynthesis.speak(f);
}
window.speechSynthesis?.getVoices(); // a lista carrega aos poucos; pedir cedo deixa pronta

function avisar(quem, t, casa, por) {
  const ref = referencia(sala.mapa.id, Number(casa));
  anotar(quem, `${TIPOS[t].nome} no ${casa}${ref && " · " + ref}`, t);
  if (voz && por !== eu && window.speechSynthesis) {
    if (t === "killer") speechSynthesis.cancel(); // killer fura a fila
    falar(`${TIPOS[t].fala} no ${casa}`); // só o número: a referência fica escrita na tela
  }
}
function anotar(quem, texto, t) {
  const li = document.createElement("li");
  if (t) li.dataset.tipo = t;
  const b = document.createElement("b");
  b.textContent = texto;
  const s = document.createElement("span");
  s.textContent = quem + ", " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  li.append(b, s);
  $("feed").prepend(li);
  while ($("feed").children.length > 20) $("feed").lastChild.remove();
}

/* ---------- tela ---------- */

function desenhar() { desenharStatus(); desenharGente(); desenharMapa(); desenharGrade(); }

function desenharStatus() {
  const ok = online();
  $("status").textContent = ok ? "" : sala.pronta ? "Sem conexão. Tentando de novo…" : "Conectando…";
  $("trocar").disabled = $("limpar").disabled = !ok;
  $("editar-refs").disabled = !ok || !sala.mapa.id;
  $("grade").classList.toggle("parada", !ok);
}
function desenharGente() {
  const itens = Object.entries(sala.gente).map(([id, g]) => {
    const li = document.createElement("li");
    li.textContent = g.nome + (id === eu ? " (você)" : "");
    return li;
  });
  $("jogadores").replaceChildren(...itens);
}

let mapaNaTela = null;
function desenharMapa() {
  const id = sala.mapa.id, m = MAPAS[id];
  $("mapa-nome").textContent = m ? m.nome : "Nenhum mapa escolhido";
  $("mapa-reino").textContent = m ? m.reino : "Qualquer pessoa da sala pode escolher.";
  $("trocar").textContent = m ? "Trocar mapa" : "Escolher mapa";
  if (mapaNaTela === id) return;
  mapaNaTela = id;
  comImagem = false;
  const img = $("img"), tab = $("tabuleiro");
  img.hidden = true; $("falta").hidden = true;
  tab.classList.remove("com-imagem");
  tab.style.setProperty("--prop", 1);
  tab.classList.toggle("com-marcos", !!MARCOS[id]);
  if (!m) { img.removeAttribute("src"); return; }
  const tentativas = ["webp", "png", "jpg"];
  const proxima = () => {
    const ext = tentativas.shift();
    if (ext) return void (img.src = `mapas/${id}.${ext}`);
    if (mapaNaTela !== id) return;
    $("falta").textContent = "Posições aproximadas." +
      (marcos(id).some((p) => p[2].startsWith("Cabana")) ? " Ache a cabana no jogo e parta do número dela." : "");
    $("falta").hidden = !MARCOS[id];
  };
  img.onload = () => {
    comImagem = true;
    tab.classList.remove("com-marcos");
    tab.style.setProperty("--prop", img.naturalWidth / img.naturalHeight);
    tab.classList.add("com-imagem");
    img.alt = "Mapa " + m.nome; img.hidden = false;
    desenharGrade();
  };
  img.onerror = proxima;
  proxima();
}

// Cada marco fica preso dentro da sua posição, puxado para o lado em que a estrutura realmente está.
function desenharMarcos(id, casa) {
  if (correcao(id, casa) !== undefined) return []; // o grupo já corrigiu esta posição
  return marcos(id).filter((p) => casaDe(p) === casa).map(([x, y, nome]) => {
    const e = document.createElement("span");
    e.className = "marco" + (nome.startsWith("Cabana") ? " cabana" : nome.startsWith("Main") ? " main" : "");
    e.textContent = nome;
    const px = Math.min(100, x * 3 % 100), py = Math.min(100, y * 3 % 100);
    e.style.cssText = `left:${px}%;top:${py}%;transform:translate(-${px}%,-${py}%)`;
    return e;
  });
}

function desenharGrade() {
  for (const casa of GRADE) {
    const itens = [];
    for (const [chave, m] of Object.entries(sala.marcas)) {
      const [t, c] = chave.split("/");
      if (c == casa && m.on && m.rodada === sala.mapa.v) itens.push([t, ""]);
    }
    const pings = sala.pings.filter((p) => p.casa == casa);
    for (const p of pings) itens.push([p.tipo, p.quem]);
    const botao = $("casa" + casa), ref = referencia(sala.mapa.id, casa);
    botao.children[1].textContent = correcao(sala.mapa.id, casa) ?? "";
    botao.children[2].replaceChildren(...desenharMarcos(sala.mapa.id, casa));
    botao.classList.toggle("perigo", pings.some((p) => p.tipo === "killer"));
    botao.setAttribute("aria-label", [`Posição ${casa}`, ...(ref ? [ref] : []), ...itens.map(([t]) => TIPOS[t].nome)].join(", "));
    botao.lastChild.replaceChildren(...itens.map(([t, quem]) => {
      const e = document.createElement("span");
      e.className = "marca"; e.dataset.tipo = t;
      e.textContent = `${TIPOS[t].icone} ${TIPOS[t].nome}`;
      if (quem) { const q = document.createElement("small"); q.textContent = quem; e.append(q); }
      return e;
    }));
  }
}

function escolherTipo(t) {
  tipo = t;
  for (const b of $("tipos").children) b.setAttribute("aria-checked", b.dataset.tipo === t);
}
function desenharVoz() {
  $("voz").textContent = voz ? "Voz ligada" : "Voz desligada";
  $("voz").setAttribute("aria-pressed", voz);
}
const semAcento = (s) => s.normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase();
function listarMapas() {
  const q = semAcento($("busca").value.trim()), blocos = [];
  for (const reino of Object.keys(REINOS)) {
    const achados = Object.values(MAPAS).filter((m) => m.reino === reino && semAcento(m.nome + " " + reino).includes(q));
    if (!achados.length) continue;
    const sec = document.createElement("section"), h = document.createElement("h3");
    h.textContent = reino;
    sec.append(h, ...achados.map((m) => {
      const b = document.createElement("button");
      b.textContent = m.nome;
      b.onclick = () => { definirMapa(m.id); $("seletor").close(); };
      return b;
    }));
    blocos.push(sec);
  }
  if (!blocos.length) blocos.push(Object.assign(document.createElement("p"), { textContent: "Nenhum mapa com esse nome." }));
  $("lista").replaceChildren(...blocos);
}

/* ---------- início ---------- */

for (const casa of GRADE) {
  const b = document.createElement("button");
  b.id = "casa" + casa; b.className = "casa";
  const n = document.createElement("span"); n.className = "num"; n.textContent = casa;
  const m = document.createElement("span"); m.className = "marcas";
  const r = document.createElement("span"); r.className = "ref";
  const f = document.createElement("span"); f.className = "marcos-casa";
  b.append(n, r, f, m);
  b.onclick = () => marcar(casa);
  $("grade").append(b);
}
for (const [id, t] of Object.entries(TIPOS)) {
  const b = document.createElement("button");
  b.dataset.tipo = id; b.setAttribute("role", "radio");
  const i = document.createElement("span"); i.textContent = t.icone; i.setAttribute("aria-hidden", "true");
  const k = document.createElement("kbd"); k.textContent = t.tecla;
  b.append(i, t.nome, k);
  b.onclick = () => escolherTipo(id);
  $("tipos").append(b);
}
escolherTipo("killer");
desenharVoz();

try {
  for (const [chave, m] of Object.entries(JSON.parse(localStorage.getItem("refs")) || {})) aplicarRef(chave, m);
} catch {}

const codigoValido = (c) => c.length === 6 && [...c].every((l) => LETRAS.includes(l));
function tentar(codigo) {
  nome = $("nome").value.trim();
  $("erro").textContent = "";
  if (!nome) { $("erro").textContent = "Escreva seu nome para os amigos saberem quem deu a call."; return $("nome").focus(); }
  if (!codigoValido(codigo)) { $("erro").textContent = "O código tem 6 letras e números. Confira com quem criou a partida."; return $("codigo").focus(); }
  if (!window.mqtt) { $("erro").textContent = "Não deu para carregar a conexão. Verifique a internet e recarregue a página."; return; }
  localStorage.setItem("nome", nome);
  entrar(codigo);
}
$("form-entrada").onsubmit = (e) => { e.preventDefault(); tentar($("codigo").value.trim().toUpperCase()); };
$("criar").onclick = () => tentar(Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => LETRAS[n % LETRAS.length]).join(""));
$("nome").value = nome;
const lerLink = () => {
  const c = location.hash.slice(1).toUpperCase();
  if (!codigoValido(c) || c === sala?.codigo) return;
  sair();
  $("codigo").value = c;
};
lerLink();
addEventListener("hashchange", lerLink);

$("copiar").onclick = async () => {
  const link = location.href;
  try { await navigator.clipboard.writeText(link); $("copiar-txt").textContent = "Link copiado"; }
  catch { prompt("Copie o link da partida:", link); }
  setTimeout(() => ($("copiar-txt").textContent = "Copiar link"), 1800);
};
$("voz").onclick = () => {
  voz = !voz;
  localStorage.setItem("voz", voz ? "sim" : "nao");
  window.speechSynthesis?.cancel();
  if (voz) falar("voz ligada"); // também serve para a pessoa testar o som
  desenharVoz();
};
$("sair").onclick = sair;
$("limpar").onclick = () => definirMapa(sala.mapa.id);
$("trocar").onclick = () => { $("busca").value = ""; listarMapas(); $("seletor").showModal(); $("busca").focus(); };
$("fechar").onclick = () => $("seletor").close();
$("busca").oninput = listarMapas;

let mapaEmEdicao = "";
for (const casa of GRADE) {
  const l = document.createElement("label"), i = document.createElement("input");
  i.id = "ref" + casa; i.maxLength = 48; i.autocomplete = "off";
  l.append(String(casa), i);
  $("campos-refs").append(l);
}
$("editar-refs").onclick = () => {
  mapaEmEdicao = sala.mapa.id;
  $("refs-mapa").textContent = MAPAS[mapaEmEdicao].nome;
  for (const casa of GRADE) $("ref" + casa).value = $("ref" + casa).dataset.antes = referencia(mapaEmEdicao, casa);
  $("copiar-refs").textContent = "Copiar para o mapas.js";
  $("refs-erro").textContent = "";
  $("refs").showModal();
};
function salvarRefs() {
  if (!online()) { $("refs-erro").textContent = "Sem conexão. Tente salvar de novo em alguns segundos."; return false; }
  for (const casa of GRADE) {
    const campo = $("ref" + casa), texto = campo.value.trim(), chave = mapaEmEdicao + "/" + casa;
    if (texto === campo.dataset.antes) continue; // só envia o que esta pessoa mudou
    const m = { v: versao(refs[chave]?.v || 0), por: eu, texto };
    aplicarRef(chave, m);
    enviar("ref/" + chave, m, 1);
    campo.dataset.antes = texto;
  }
  desenharGrade();
  return true;
}
$("form-refs").onsubmit = (e) => { e.preventDefault(); if (salvarRefs()) $("refs").close(); };
$("fechar-refs").onclick = () => $("refs").close();
$("copiar-refs").onclick = async () => {
  if (!salvarRefs()) return;
  const tudo = {};
  for (const id of Object.keys(MAPAS))
    for (const casa of GRADE) { const t = correcao(id, casa); if (t !== undefined) (tudo[id] ??= {})[casa] = t; }
  const texto = "const REFERENCIAS = " + JSON.stringify(tudo, null, 2) + ";";
  try { await navigator.clipboard.writeText(texto); $("copiar-refs").textContent = "Copiado"; }
  catch { prompt("Copie o texto:", texto); }
};

addEventListener("keydown", (e) => {
  if (!sala || document.querySelector("dialog[open]") || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
  if (/^[1-9]$/.test(e.key)) return marcar(Number(e.key));
  const t = Object.keys(TIPOS).find((k) => TIPOS[k].tecla === e.key.toUpperCase());
  if (t) escolherTipo(t);
});
addEventListener("pagehide", () => { if (online()) presenca("tchau"); });
addEventListener("pageshow", (e) => { if (e.persisted && online()) presenca("oi"); });

setInterval(() => {
  if (!sala) return;
  const n = sala.pings.length;
  sala.pings = sala.pings.filter((p) => p.fim > Date.now());
  if (sala.pings.length !== n) desenharGrade();
}, 500);
setInterval(() => {
  if (!sala) return;
  if (online()) presenca("aqui");
  // folga grande: o navegador desacelera abas escondidas atrás do jogo
  for (const [id, g] of Object.entries(sala.gente)) if (Date.now() - g.visto > 150000) delete sala.gente[id];
  desenharGente();
}, 25000);
