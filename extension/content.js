/* Future CRM - respostas rápidas dentro do GHL */
const API_DEFAULT = "https://future-crm-api-mensagensrapidas.onrender.com/api";
const VARS = ["nome", "revista", "email", "telefone", "valor", "doi", "link"];
const VAR_LABEL = {
  nome: "Nome do contato",
  revista: "Revista",
  email: "E-mail",
  telefone: "Telefone",
  valor: "Valor",
  doi: "DOI",
  link: "Link",
};
const SYNC_ON_OPEN_AFTER_MS = 60 * 1000;
const SYNC_EVERY_MS = 5 * 60 * 1000;
const ALL = "all";

let state = {
  token: null,
  apiBase: API_DEFAULT,
  user: null,
  messages: [],
  categories: [],
  magazines: [],
  filter: "",
  categoryId: ALL,
  magazineId: ALL,
  tab: "all", // all | fav | recent
  view: "list", // list | form | bulk | preview
  editing: null,
  preview: null,
  notice: null,
  loading: false,
  syncing: false,
  lastSyncAt: 0,
  buttonPosition: null,
  keepOpen: true,
  wide: false,
  autoMagazine: false,
  manualLocation: null,
  locationMagazines: {},
  magazineMenuOpen: false,
  filterMenuOpen: false,
  menuFor: null,
  expanded: {},
};

/* ------------------------------------------------------------------ ícones */
const ICONS = {
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  expand: '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/>',
  shrink: '<path d="m14 10 7-7"/><path d="M20 10h-6V4"/><path d="m3 21 7-7"/><path d="M4 14h6v6"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  sparkle: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
};

function icon(name, cls = "") {
  return `<svg class="fca-ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* ------------------------------------------------------------------ armazenamento e API */
function isExtensionContextReady() {
  return Boolean(globalThis.chrome?.runtime?.id && chrome.storage?.local);
}

function handleInvalidExtensionContext(error) {
  if (!String(error?.message || error || "").includes("Extension context invalidated")) return false;
  const body = document.getElementById("fca-body");
  if (body) body.innerHTML = '<div class="fca-alert error">A extensão foi atualizada. Recarregue esta aba do GHL (F5) para continuar.</div>';
  return true;
}

const storage = {
  get: keys => new Promise(resolve => {
    if (!isExtensionContextReady()) return resolve({});
    try {
      chrome.storage.local.get(keys, value => resolve(value || {}));
    } catch (error) {
      if (!handleInvalidExtensionContext(error)) console.warn("Future CRM storage get failed", error);
      resolve({});
    }
  }),
  set: obj => new Promise(resolve => {
    if (!isExtensionContextReady()) return resolve();
    try {
      chrome.storage.local.set(obj, resolve);
    } catch (error) {
      if (!handleInvalidExtensionContext(error)) console.warn("Future CRM storage set failed", error);
      resolve();
    }
  }),
};

async function api(path, options = {}) {
  const res = await fetch(`${state.apiBase}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (res.status === 401 && state.token) {
    await logout("Sua sessão expirou. Entre novamente.");
    throw new Error("Sessão expirada.");
  }
  if (!res.ok) throw new Error(await readError(res));
  if (res.status === 204) return null;
  return res.json();
}

async function readError(res) {
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return data.detail;
    return data.message || JSON.stringify(data.detail || data);
  } catch (_) {
    return `Erro ${res.status}`;
  }
}

/* ------------------------------------------------------------------ avisos */
let noticeTimer = null;

// Mostra um aviso no topo da janela sem redesenhar a tela (não perde o que foi digitado).
function flash(text, type = "success", action = null) {
  state.notice = text ? { text, type, action } : null;
  paintNotice();
  clearTimeout(noticeTimer);
  if (text && type !== "error") {
    noticeTimer = setTimeout(() => {
      state.notice = null;
      paintNotice();
    }, action ? 7000 : 3500);
  }
}

function paintNotice() {
  const slot = document.getElementById("fca-notice");
  if (!slot) return;
  const notice = state.notice;
  if (!notice) {
    slot.innerHTML = "";
    return;
  }
  slot.innerHTML = `
    <div class="fca-alert ${notice.type}">
      <span>${escapeHtml(notice.text)}</span>
      ${notice.action ? `<button class="fca-alert-action" id="fca-notice-action" type="button">${escapeHtml(notice.action.label)}</button>` : ""}
      ${notice.type === "error" ? '<button class="fca-alert-close" id="fca-notice-close" type="button" title="Fechar aviso">×</button>' : ""}
    </div>`;
  const actionBtn = document.getElementById("fca-notice-action");
  if (actionBtn) actionBtn.onclick = () => notice.action.run();
  const closeBtn = document.getElementById("fca-notice-close");
  if (closeBtn) closeBtn.onclick = () => flash(null);
}

function setState(patch) {
  state = { ...state, ...patch };
  renderBody();
}

/* ------------------------------------------------------------------ campo de mensagem do GHL */
const composer = { el: null, range: null };

function isInsideExtension(el) {
  return Boolean(el?.closest?.("#future-crm-panel, #fca-slash, #future-crm-btn"));
}

function editableRoot(target) {
  let el = target instanceof Element ? target : target?.parentElement;
  if (!el || isInsideExtension(el)) return null;
  if (el.tagName === "TEXTAREA") return el;
  if (el.tagName === "INPUT") return /mensag|message|digite|type a/i.test(`${el.placeholder} ${el.getAttribute("aria-label") || ""}`) ? el : null;
  if (el.isContentEditable) {
    while (el.parentElement && el.parentElement.isContentEditable) el = el.parentElement;
    return el;
  }
  return null;
}

function isVisible(el) {
  return Boolean(el && document.contains(el) && el.offsetParent !== null);
}

function findMessageBox() {
  if (isVisible(composer.el)) return composer.el;
  const candidates = [...document.querySelectorAll("textarea, [contenteditable='true'], div[role='textbox'], input")]
    .map(editableRoot)
    .filter(el => el && isVisible(el));
  const hinted = candidates.filter(el => /mensag|message|digite|type/i.test(`${el.getAttribute("placeholder") || ""} ${el.getAttribute("aria-label") || ""} ${el.dataset?.placeholder || ""}`));
  return hinted.pop() || candidates.pop() || null;
}

document.addEventListener("focusin", event => {
  const el = editableRoot(event.target);
  if (el) composer.el = el;
}, true);

// Guarda onde está o cursor no campo de texto, para inserir ali depois.
function rememberCaret() {
  const el = composer.el;
  if (!el || !el.isContentEditable) return;
  const sel = getSelection();
  if (sel.rangeCount && el.contains(sel.anchorNode)) composer.range = sel.getRangeAt(0).cloneRange();
}

document.addEventListener("selectionchange", rememberCaret);

// Insere o texto onde está o cursor, sem apagar o que o atendente já escreveu.
// replaceBefore apaga os N caracteres antes do cursor (usado para tirar o "/atalho").
function insertIntoComposer(text, replaceBefore = 0) {
  const box = findMessageBox();
  if (!box) {
    flash("Não achei o campo de mensagem do GHL. Clique no campo do chat e tente de novo.", "error");
    return false;
  }

  if (box.tagName === "TEXTAREA" || box.tagName === "INPUT") {
    const known = composer.el === box;
    let start = known ? (box.selectionStart ?? box.value.length) : box.value.length;
    const end = known ? (box.selectionEnd ?? start) : box.value.length;
    start = Math.max(0, start - replaceBefore);
    box.focus();
    box.setSelectionRange(start, end);
    if (!document.execCommand("insertText", false, text)) {
      box.setRangeText(text, start, end, "end");
      box.dispatchEvent(new Event("input", { bubbles: true }));
    }
  } else {
    box.focus();
    const sel = getSelection();
    if (composer.range && box.contains(composer.range.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(composer.range);
    } else if (!sel.rangeCount || !box.contains(sel.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(box);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    for (let i = 0; i < replaceBefore; i += 1) sel.modify("extend", "backward", "character");
    if (!document.execCommand("insertText", false, text)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      range.insertNode(document.createTextNode(text));
      range.collapse(false);
      box.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
    }
  }
  composer.el = box;
  return true;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (_) {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

/* ------------------------------------------------------------------ variáveis */
function messageVars(text) {
  return [...new Set([...String(text).matchAll(/\{\{(\w+)\}\}/g)].map(match => match[1]).filter(key => VARS.includes(key)))];
}

function fillVars(text, values) {
  return String(text).replace(/\{\{(\w+)\}\}/g, (match, key) => (VARS.includes(key) ? (values[key] ?? "") : match));
}

function visibleText(el) {
  return String(el?.innerText || el?.textContent || "").trim();
}

function extractContactVars() {
  const ownEmail = String(state.user?.email || "").toLowerCase();
  const ownDomain = ownEmail.split("@")[1] || "";
  const values = { nome: "", email: "", telefone: "" };

  // Campos do painel de contato do GHL (inputs) costumam ter o valor exato.
  for (const input of document.querySelectorAll("input")) {
    if (isInsideExtension(input) || !input.value) continue;
    const hint = `${input.name} ${input.placeholder} ${input.getAttribute("aria-label") || ""} ${input.type}`.toLowerCase();
    if (!values.email && /e-?mail/.test(hint) && /@/.test(input.value) && !input.value.toLowerCase().endsWith(`@${ownDomain}`)) values.email = input.value.trim();
    if (!values.telefone && /(phone|telefone|tel)/.test(hint)) values.telefone = input.value.trim();
    if (!values.nome && /(first.?name|nome)/.test(hint)) values.nome = input.value.trim();
  }

  const nameSelectors = [
    "[data-testid*='contact-name']",
    "[class*='contact-name']",
    "[class*='contactName']",
    "[class*='conversation-header'] [class*='name']",
    "[class*='header'] [class*='name']",
  ];
  if (!values.nome) {
    for (const selector of nameSelectors) {
      const el = [...document.querySelectorAll(selector)].find(item => !isInsideExtension(item) && isVisible(item));
      const text = visibleText(el).split("\n")[0]?.trim();
      if (text && text.length > 1 && text.length < 60 && !text.includes("@")) {
        values.nome = text;
        break;
      }
    }
  }

  if (!values.email) {
    const panel = document.getElementById("future-crm-panel");
    const pageText = (document.body.innerText || "").replace(panel?.innerText || "", "");
    const emails = pageText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
    values.email = emails.find(email => {
      const lower = email.toLowerCase();
      return lower !== ownEmail && (!ownDomain || !lower.endsWith(`@${ownDomain}`));
    }) || "";
  }
  return values;
}

function detectVarValues() {
  const magazine = currentMagazine();
  return { ...extractContactVars(), revista: magazine && magazine.id !== ALL ? magazine.name : "" };
}

/* ------------------------------------------------------------------ revistas */
function availableMagazines() {
  const merged = [{ id: ALL, name: "Todas as revistas" }, ...state.magazines.map(magazine => ({
    id: magazine.key,
    dbId: magazine.id,
    name: magazine.name,
  }))];
  const seen = new Set();
  return merged.filter(item => (seen.has(item.id) ? false : seen.add(item.id)));
}

function magazineOptions() {
  return availableMagazines().filter(item => item.id !== ALL);
}

function currentMagazine() {
  return availableMagazines().find(item => item.id === state.magazineId) || availableMagazines()[0];
}

function matchesMagazine(message, magazine) {
  if (!magazine || magazine.id === ALL) return true;
  if (message.magazine_id) return String(message.magazine_id) === String(magazine.dbId);
  const haystack = normalizeKey(`${message.title} ${message.content} ${message.category?.name || ""}`);
  return haystack.includes(magazine.id) || haystack.includes(normalizeKey(magazine.name));
}

function messageMagazineId(message) {
  if (message?.magazine_id) {
    const linked = magazineOptions().find(item => String(item.dbId) === String(message.magazine_id));
    if (linked) return linked.id;
  }
  const title = normalizeKey(message?.title || "");
  return magazineOptions().find(item => title.startsWith(`${item.id}-`))?.id || "";
}

function messageMagazineName(message) {
  if (message?.magazine?.name) return message.magazine.name;
  const id = messageMagazineId(message);
  return magazineOptions().find(item => item.id === id)?.name || "";
}

function stripMagazinePrefix(title) {
  let value = String(title || "").trim();
  for (const magazine of magazineOptions()) {
    const prefix = `${magazine.name} - `;
    if (value.toLowerCase().startsWith(prefix.toLowerCase())) value = value.slice(prefix.length).trim();
  }
  return value;
}

function matchesTextMagazine(text, magazine) {
  const value = normalizeKey(text);
  return value.includes(magazine.id) || value.includes(normalizeKey(magazine.name));
}

async function selectMagazine(id, { manual = true } = {}) {
  state.magazineId = id;
  state.autoMagazine = !manual;
  state.magazineMenuOpen = false;
  if (manual) {
    const loc = currentLocationId();
    state.manualLocation = loc || "sem-conta";
    // Aprende qual revista corresponde a esta conta do GHL.
    if (loc && id !== ALL) {
      state.locationMagazines = { ...state.locationMagazines, [loc]: id };
      await storage.set({ locationMagazines: state.locationMagazines });
    }
  }
  await storage.set({ selectedMagazineId: id });
  renderBody();
}

async function addMagazine() {
  const name = String(prompt("Nome da nova revista:") || "").trim();
  if (!name) return;
  try {
    const saved = await api("/magazines", { method: "POST", body: JSON.stringify({ name }) });
    await sync("Revista adicionada.");
    await selectMagazine(saved.key);
  } catch (error) {
    flash(error.message || "Não foi possível adicionar a revista.", "error");
  }
}

async function renameMagazine() {
  const current = currentMagazine();
  if (!current?.dbId) return;
  const name = String(prompt("Novo nome da revista:", current.name) || "").trim();
  if (!name || name === current.name) return;
  try {
    const saved = await api(`/magazines/${current.dbId}`, { method: "PUT", body: JSON.stringify({ name }) });
    await sync("Revista renomeada.");
    await selectMagazine(saved.key);
  } catch (error) {
    flash(error.message || "Não foi possível renomear a revista.", "error");
  }
}

async function deleteMagazine() {
  const current = currentMagazine();
  if (!current?.dbId) return;
  if (!confirm(`Excluir a revista "${current.name}"? As respostas dela continuam cadastradas.`)) return;
  try {
    await api(`/magazines/${current.dbId}`, { method: "DELETE" });
    await selectMagazine(ALL);
    await sync("Revista excluída.");
  } catch (error) {
    flash(error.message || "Não foi possível excluir a revista.", "error");
  }
}

async function downloadWord() {
  const magazine = currentMagazine();
  if (!magazine || magazine.id === ALL) {
    flash("Escolha uma revista para baixar as perguntas e respostas em Word.", "error");
    return;
  }
  flash("Gerando o Word…", "info");
  try {
    const res = await fetch(`${state.apiBase}/magazines/${magazine.dbId}/export.docx`, {
      headers: { Authorization: `Bearer ${state.token}` },
    });
    if (res.status === 404 || res.status === 405) throw new Error("A API publicada ainda não tem o Word. Atualize a API e tente de novo.");
    if (!res.ok) throw new Error(await readError(res));
    const url = URL.createObjectURL(await res.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `Perguntas e respostas - ${magazine.name}.docx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    flash(`Word de ${magazine.name} baixado.`);
  } catch (error) {
    flash(error.message || "Não foi possível gerar o Word.", "error");
  }
}

/* ------------------------------------------------------------------ revista automática pela conta do GHL */
function currentLocationId() {
  return location.pathname.match(/\/location\/([^/]+)/)?.[1] || "";
}

// Procura o nome de uma revista no canto superior esquerdo do GHL (seletor de conta).
function detectMagazineFromPage() {
  const magazines = magazineOptions();
  if (!magazines.length || !document.body) return null;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  let seen = 0;
  while ((node = walker.nextNode()) && seen < 5000) {
    seen += 1;
    const text = node.nodeValue.trim();
    if (text.length < 3 || text.length > 90) continue;
    const parent = node.parentElement;
    if (!parent || isInsideExtension(parent)) continue;
    const rect = parent.getBoundingClientRect();
    if (!rect.width || rect.left > 340 || rect.top > 180) continue;
    const key = normalizeKey(text);
    const hit = magazines.find(item => item.id === key)
      || magazines.find(item => item.id.length >= 6 && key.includes(item.id));
    if (hit) return hit;
  }
  return null;
}

function autoSelectMagazine() {
  if (!state.token || !state.magazines.length) return;
  const loc = currentLocationId();
  if (state.manualLocation === (loc || "sem-conta")) return;
  const learned = magazineOptions().find(item => item.id === state.locationMagazines[loc]);
  const found = detectMagazineFromPage() || learned;
  if (!found) return;
  if (found.id !== state.magazineId || !state.autoMagazine) {
    state.magazineId = found.id;
    state.autoMagazine = true;
    storage.set({ selectedMagazineId: found.id });
    if (state.view === "list") renderBody();
  }
}

let lastHref = location.href;
setInterval(() => {
  if (location.href === lastHref) return;
  const previousLoc = lastHref.match(/\/location\/([^/]+)/)?.[1] || "";
  lastHref = location.href;
  if (currentLocationId() !== previousLoc) {
    state.manualLocation = null;
    setTimeout(autoSelectMagazine, 1200);
  }
}, 1500);

/* ------------------------------------------------------------------ lista */
function inContext(message) {
  return matchesMagazine(message, currentMagazine())
    && (state.categoryId === ALL || String(message.category_id) === String(state.categoryId));
}

function contextMessages() {
  return state.messages.filter(inContext);
}

function orderValue(message) {
  return Number.isFinite(Number(message.sort_order)) ? Number(message.sort_order) : 0;
}

function filteredMessages() {
  const term = normalizeKey(state.filter);
  let rows = contextMessages()
    .filter(message => !term || normalizeKey(`${message.title} ${message.content} ${message.category?.name || ""}`).includes(term));
  if (state.tab === "fav") rows = rows.filter(message => message.is_favorite);
  if (state.tab === "recent") {
    return rows
      .filter(message => message.my_last_used_at)
      .sort((a, b) => String(b.my_last_used_at).localeCompare(String(a.my_last_used_at)));
  }
  // Fixadas no topo, depois a ordem arrastada, depois as que você mais usa.
  return rows.sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned)
    || orderValue(a) - orderValue(b)
    || Number(b.my_use_count || 0) - Number(a.my_use_count || 0)
    || stripMagazinePrefix(a.title).localeCompare(stripMagazinePrefix(b.title)));
}

function searchMessages(query) {
  const term = normalizeKey(query);
  return contextMessages()
    .map(message => {
      const title = normalizeKey(stripMagazinePrefix(message.title));
      let score = 0;
      if (!term) score = 1;
      else if (title.startsWith(term)) score = 4;
      else if (title.includes(term)) score = 3;
      else if (normalizeKey(message.content).includes(term)) score = 1;
      return { message, score };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score
      || Number(b.message.my_use_count || 0) - Number(a.message.my_use_count || 0)
      || Number(b.message.is_favorite) - Number(a.message.is_favorite))
    .map(item => item.message);
}

const CATEGORY_COLORS = ["green", "blue", "amber", "purple", "teal", "rose"];

function categoryColor(id) {
  return CATEGORY_COLORS[Math.abs(Number(id) || 0) % CATEGORY_COLORS.length];
}

/* ------------------------------------------------------------------ estrutura da janela */
function panelEl() {
  return document.getElementById("future-crm-panel");
}

function isPanelOpen() {
  const panel = panelEl();
  return Boolean(panel && !panel.classList.contains("fca-hidden"));
}

function showPanel() {
  const panel = panelEl();
  if (!panel) return;
  panel.classList.remove("fca-hidden");
  autoSelectMagazine();
  if (state.token && Date.now() - state.lastSyncAt > SYNC_ON_OPEN_AFTER_MS) sync("", { silent: true });
}

function hidePanel() {
  panelEl()?.classList.add("fca-hidden");
  state.magazineMenuOpen = false;
  state.filterMenuOpen = false;
  state.menuFor = null;
}

function togglePanel() {
  if (isPanelOpen()) hidePanel();
  else showPanel();
}

function render() {
  if (document.getElementById("future-crm-btn")) return;

  const btn = document.createElement("button");
  btn.id = "future-crm-btn";
  btn.type = "button";
  btn.title = "Respostas rápidas (Alt+K)";
  btn.innerHTML = `${icon("bolt")}<span>Future</span>`;
  document.body.appendChild(btn);
  setupDraggableButton(btn);

  const panel = document.createElement("div");
  panel.id = "future-crm-panel";
  panel.className = `fca-hidden ${state.wide ? "fca-wide" : ""}`;
  panel.innerHTML = `
    <div class="fca-head">
      <div class="fca-head-brand">
        <span class="fca-logo">${icon("bolt")}</span>
        <div>
          <div class="fca-brand">Future CRM</div>
          <div class="fca-head-sub">Respostas Rápidas</div>
        </div>
      </div>
      <div class="fca-head-actions" id="fca-head-actions"></div>
    </div>
    <div class="fca-body" id="fca-body"></div>
    <div class="fca-foot" id="fca-foot"></div>
  `;
  document.body.appendChild(panel);

  panel.addEventListener("mousedown", event => {
    // Fecha menus abertos ao clicar fora deles.
    // Só tira o menu da tela (sem redesenhar), para o clique no botão de baixo continuar valendo.
    const inMenu = event.target.closest(".fca-dropdown, .fca-popover, [data-menu-toggle]");
    if (!inMenu && (state.magazineMenuOpen || state.filterMenuOpen || state.menuFor)) {
      state.magazineMenuOpen = false;
      state.filterMenuOpen = false;
      state.menuFor = null;
      panel.querySelectorAll(".fca-dropdown-menu, .fca-popover").forEach(menu => menu.remove());
      panel.querySelector(".fca-select-btn.open")?.classList.remove("open");
    }
  });
  renderBody();
}

function renderHead() {
  const slot = document.getElementById("fca-head-actions");
  if (!slot) return;
  const name = state.user?.name || "";
  slot.innerHTML = `
    ${state.token ? `
      <span class="fca-avatar" title="${escapeAttr(name)}${state.user?.email ? ` · ${escapeAttr(state.user.email)}` : ""}">${escapeHtml(initials(name || "?"))}</span>
      <button class="fca-head-btn ${state.keepOpen ? "on" : ""}" id="fca-keep" type="button" title="${state.keepOpen ? "Janela fixa: continua aberta depois de inserir" : "Janela fecha sozinha depois de inserir"}">${icon("pin")}</button>
    ` : ""}
    <button class="fca-head-btn" id="fca-wide" type="button" title="${state.wide ? "Diminuir a janela" : "Aumentar a janela"}">${icon(state.wide ? "shrink" : "expand")}</button>
    ${state.token ? `<button class="fca-head-btn" id="fca-logout" type="button" title="Sair da conta">${icon("logout")}</button>` : ""}
    <button class="fca-head-btn" id="fca-close" type="button" title="Fechar (Esc)">${icon("x")}</button>
  `;
  document.getElementById("fca-close").onclick = hidePanel;
  document.getElementById("fca-wide").onclick = async () => {
    state.wide = !state.wide;
    panelEl()?.classList.toggle("fca-wide", state.wide);
    await storage.set({ wide: state.wide });
    renderHead();
  };
  const keep = document.getElementById("fca-keep");
  if (keep) keep.onclick = async () => {
    state.keepOpen = !state.keepOpen;
    await storage.set({ keepOpen: state.keepOpen });
    renderHead();
    flash(state.keepOpen ? "A janela vai continuar aberta depois de inserir." : "A janela vai fechar sozinha depois de inserir.", "info");
  };
  const logoutBtn = document.getElementById("fca-logout");
  if (logoutBtn) logoutBtn.onclick = () => {
    if (confirm("Sair da sua conta no Future CRM?")) logout();
  };
}

function renderBody() {
  const body = document.getElementById("fca-body");
  if (!body) return;
  renderHead();
  const foot = document.getElementById("fca-foot");

  if (!state.token) {
    foot.innerHTML = "";
    renderLogin(body);
    return;
  }
  if (state.view === "form") return renderForm(body, foot);
  if (state.view === "bulk") return renderBulk(body, foot);
  if (state.view === "preview") return renderPreview(body, foot);
  renderMessages(body, foot);
}

function renderLogin(body) {
  body.innerHTML = `
    <div id="fca-notice"></div>
    <div class="fca-login">
      <span class="fca-login-ico">${icon("bolt")}</span>
      <div class="fca-login-title">Entrar no Future CRM</div>
      <div class="fca-hint">Use o e-mail e a senha que o administrador criou para você.</div>
      <label class="fca-label" for="fca-email">E-mail</label>
      <input class="fca-input" id="fca-email" autocomplete="username" placeholder="voce@futurepublishersgroup.com">
      <label class="fca-label" for="fca-pass">Senha</label>
      <input class="fca-input" id="fca-pass" type="password" autocomplete="current-password" placeholder="Sua senha">
      <button class="fca-btn fca-full" id="fca-login" type="button">${state.loading ? "Entrando..." : "Entrar"}</button>
    </div>
  `;
  paintNotice();
  document.getElementById("fca-login").onclick = login;
  document.getElementById("fca-pass").onkeydown = event => {
    if (event.key === "Enter") login();
  };
}

/* ------------------------------------------------------------------ tela principal */
function renderMessages(body, foot) {
  const magazine = currentMagazine();
  const isAdmin = state.user?.role === "admin";
  const context = contextMessages();
  const favCount = context.filter(message => message.is_favorite).length;
  const recentCount = context.filter(message => message.my_last_used_at).length;
  const category = state.categories.find(item => String(item.id) === String(state.categoryId));
  const query = normalizeKey(state.magazineQuery || "");
  const magazines = availableMagazines().filter(item => !query || normalizeKey(item.name).includes(query));

  body.innerHTML = `
    <div id="fca-notice"></div>

    <div class="fca-section-label">
      ${icon("book")} Revista em atendimento
      ${state.autoMagazine && magazine.id !== ALL ? `<span class="fca-auto" title="Escolhida pela conta aberta no GHL">${icon("sparkle")} automática</span>` : ""}
    </div>
    <div class="fca-dropdown">
      <button class="fca-select-btn ${state.magazineMenuOpen ? "open" : ""}" id="fca-magazine-btn" type="button" data-menu-toggle>
        ${icon("file")}<span>${escapeHtml(magazine.name)}</span>${icon("chevron", "fca-chev")}
      </button>
      ${state.magazineMenuOpen ? `
        <div class="fca-dropdown-menu">
          <div class="fca-dropdown-search">${icon("search")}<input id="fca-magazine-search" placeholder="Buscar revista..." value="${escapeAttr(state.magazineQuery || "")}"></div>
          <div class="fca-dropdown-list" id="fca-magazine-list">
            ${magazines.map(item => `
              <button class="fca-dropdown-item ${item.id === magazine.id ? "active" : ""}" data-magazine="${escapeAttr(item.id)}" type="button">
                ${icon(item.id === ALL ? "layers" : "book")}<span>${escapeHtml(item.name)}</span>${item.id === magazine.id ? icon("check", "fca-check") : ""}
              </button>`).join("") || '<div class="fca-dropdown-empty">Nenhuma revista com esse nome.</div>'}
          </div>
          <div class="fca-dropdown-foot">
            <button class="fca-link" id="fca-add-magazine" type="button">${icon("plus")} Nova revista</button>
            ${isAdmin && magazine.id !== ALL ? `
              <button class="fca-link" id="fca-rename-magazine" type="button">${icon("pencil")} Renomear</button>
              <button class="fca-link danger" id="fca-delete-magazine" type="button">${icon("trash")} Excluir</button>` : ""}
          </div>
        </div>` : ""}
    </div>

    <div class="fca-tiles">
      <button class="fca-tile" type="button" data-tab="all" title="Ver todas as respostas desta revista">
        <span class="fca-tile-ico green">${icon("chart")}</span>
        <span><strong>${context.length}</strong><small>Respostas</small></span>
      </button>
      <button class="fca-tile" type="button" data-tab="fav" title="Ver só as favoritas">
        <span class="fca-tile-ico amber">${icon("star")}</span>
        <span><strong>${favCount}</strong><small>Favoritas</small></span>
      </button>
      <button class="fca-tile ${magazine.id === ALL ? "disabled" : ""}" id="fca-word" type="button" title="${magazine.id === ALL ? "Escolha uma revista para baixar" : `Baixar as perguntas e respostas de ${escapeAttr(magazine.name)} em Word`}">
        <span class="fca-tile-ico blue">${icon("download")}</span>
        <span><strong>Word</strong><small>${magazine.id === ALL ? "escolha a revista" : "baixar respostas"}</small></span>
      </button>
    </div>

    <div class="fca-search-wrap">
      ${icon("search")}
      <input class="fca-input fca-search" id="fca-search" placeholder="Buscar resposta ou palavra-chave..." value="${escapeAttr(state.filter)}">
      <kbd title="Atalho para abrir e buscar de qualquer lugar do GHL">Alt K</kbd>
    </div>

    <div class="fca-tabs">
      <button class="fca-tab ${state.tab === "all" ? "active" : ""}" data-tab="all" type="button">${icon("layers")} Todas <span>${context.length}</span></button>
      <button class="fca-tab ${state.tab === "fav" ? "active" : ""}" data-tab="fav" type="button">${icon("star")} Favoritas <span>${favCount}</span></button>
      <button class="fca-tab ${state.tab === "recent" ? "active" : ""}" data-tab="recent" type="button">${icon("clock")} Recentes <span>${recentCount}</span></button>
      <div class="fca-popover-wrap">
        <button class="fca-tab fca-filter-btn ${category ? "has-filter" : ""}" id="fca-filter" type="button" data-menu-toggle title="Filtrar por categoria">${icon("filter")}</button>
        ${state.filterMenuOpen ? `
          <div class="fca-popover">
            <div class="fca-popover-title">Categoria</div>
            <button class="fca-dropdown-item ${state.categoryId === ALL ? "active" : ""}" data-category="${ALL}" type="button"><span>Todas as categorias</span>${state.categoryId === ALL ? icon("check", "fca-check") : ""}</button>
            ${state.categories.map(item => `
              <button class="fca-dropdown-item ${String(state.categoryId) === String(item.id) ? "active" : ""}" data-category="${item.id}" type="button">
                <span class="fca-dot ${categoryColor(item.id)}"></span><span>${escapeHtml(item.name)}</span>${String(state.categoryId) === String(item.id) ? icon("check", "fca-check") : ""}
              </button>`).join("")}
          </div>` : ""}
      </div>
    </div>
    ${category ? `<div class="fca-chip-row"><span class="fca-chip">${escapeHtml(category.name)} <button id="fca-clear-category" type="button" title="Tirar filtro">×</button></span></div>` : ""}

    <div id="fca-list" class="fca-list"></div>
    <div class="fca-shortcut-hint">Dica: no campo do chat, digite <b>/</b> e o começo do título para inserir sem abrir esta janela.</div>
  `;

  foot.innerHTML = `
    <button class="fca-btn" id="fca-new" type="button">${icon("plus")} Nova resposta</button>
    <button class="fca-btn secondary" id="fca-bulk" type="button" title="Cadastrar várias respostas de uma vez">${icon("layers")} Em massa</button>
    <button class="fca-btn secondary ${state.syncing ? "spinning" : ""}" id="fca-sync" type="button" title="Buscar respostas novas da equipe">${icon("refresh")} ${state.syncing ? "Atualizando" : "Sincronizar"}</button>
  `;

  paintNotice();
  bindMessagesView(body);
  renderList();
}

function bindMessagesView(body) {
  document.getElementById("fca-magazine-btn").onclick = () => {
    state.magazineMenuOpen = !state.magazineMenuOpen;
    state.filterMenuOpen = false;
    state.magazineQuery = "";
    renderBody();
    document.getElementById("fca-magazine-search")?.focus();
  };
  const magazineSearch = document.getElementById("fca-magazine-search");
  if (magazineSearch) {
    magazineSearch.oninput = event => {
      state.magazineQuery = event.target.value;
      const query = normalizeKey(state.magazineQuery);
      document.querySelectorAll("[data-magazine]").forEach(item => {
        const magazine = availableMagazines().find(entry => entry.id === item.dataset.magazine);
        item.style.display = !query || normalizeKey(magazine?.name).includes(query) ? "" : "none";
      });
    };
    magazineSearch.onkeydown = event => {
      if (event.key !== "Enter") return;
      const first = [...document.querySelectorAll("[data-magazine]")].find(item => item.style.display !== "none");
      if (first) selectMagazine(first.dataset.magazine);
    };
  }
  body.querySelectorAll("[data-magazine]").forEach(item => {
    item.onclick = () => selectMagazine(item.dataset.magazine);
  });
  const addBtn = document.getElementById("fca-add-magazine");
  if (addBtn) addBtn.onclick = addMagazine;
  const renameBtn = document.getElementById("fca-rename-magazine");
  if (renameBtn) renameBtn.onclick = renameMagazine;
  const deleteBtn = document.getElementById("fca-delete-magazine");
  if (deleteBtn) deleteBtn.onclick = deleteMagazine;

  body.querySelectorAll("[data-tab]").forEach(button => {
    button.onclick = () => setState({ tab: button.dataset.tab });
  });
  document.getElementById("fca-word").onclick = downloadWord;
  document.getElementById("fca-filter").onclick = () => {
    state.filterMenuOpen = !state.filterMenuOpen;
    state.magazineMenuOpen = false;
    renderBody();
  };
  body.querySelectorAll("[data-category]").forEach(button => {
    button.onclick = () => setState({ categoryId: button.dataset.category, filterMenuOpen: false });
  });
  const clearCategory = document.getElementById("fca-clear-category");
  if (clearCategory) clearCategory.onclick = () => setState({ categoryId: ALL });

  // A busca só redesenha a lista, para o campo não perder o foco.
  const search = document.getElementById("fca-search");
  search.oninput = event => {
    state.filter = event.target.value;
    renderList();
  };
  search.onkeydown = event => {
    if (event.key === "Enter") {
      const first = filteredMessages()[0];
      if (first) useMessage(first);
    }
    if (event.key === "Escape" && state.filter) {
      event.stopPropagation();
      state.filter = "";
      search.value = "";
      renderList();
    }
  };

  document.getElementById("fca-new").onclick = () => openForm(null);
  document.getElementById("fca-bulk").onclick = () => setState({ view: "bulk" });
  document.getElementById("fca-sync").onclick = () => sync("Respostas atualizadas.");
}

function renderList() {
  const list = document.getElementById("fca-list");
  if (!list) return;
  const messages = filteredMessages();
  if (!messages.length) {
    const emptyText = state.filter
      ? "Nenhuma resposta com essa palavra. Tente outra busca."
      : state.tab === "fav"
        ? "Nenhuma favorita aqui ainda. Clique na estrela de uma resposta para guardar."
        : state.tab === "recent"
          ? "Você ainda não usou nenhuma resposta desta revista."
          : "Nenhuma resposta nesta revista. Clique em “Nova resposta” para cadastrar a primeira.";
    list.innerHTML = `<div class="fca-empty">${icon("search")}<span>${emptyText}</span></div>`;
    return;
  }
  list.innerHTML = messages.map(renderMessageCard).join("");
  bindList(list);
}

function renderMessageCard(message) {
  const pinned = Boolean(message.is_pinned);
  const canEdit = message.can_edit !== false;
  const showMagazine = state.magazineId === ALL;
  const magazineName = showMagazine ? messageMagazineName(message) : "";
  const title = stripMagazinePrefix(message.title) || message.title;
  const color = categoryColor(message.category_id);
  const expanded = Boolean(state.expanded[message.id]);
  const meta = [
    message.owner_name ? `por ${escapeHtml(message.owner_name)}` : (message.scope === "company" ? "resposta oficial" : ""),
    message.my_use_count ? `você usou ${message.my_use_count}x` : "",
  ].filter(Boolean).join(" · ");
  const draggable = !pinned && state.tab === "all" && !state.filter;
  return `
    <article class="fca-card ${pinned ? "pinned" : ""}" data-card-id="${message.id}" draggable="${draggable ? "true" : "false"}">
      <div class="fca-card-top">
        <div class="fca-card-tags">
          <span class="fca-tag ${color}">${icon("folder")}${escapeHtml(message.category?.name || "Sem categoria")}</span>
          ${magazineName ? `<span class="fca-tag plain">${escapeHtml(magazineName)}</span>` : ""}
          ${pinned ? `<span class="fca-tag pin">${icon("pin")}Fixada</span>` : ""}
        </div>
        <div class="fca-card-icons">
          <button class="fca-icon-btn ${message.is_favorite ? "fav" : ""}" data-favorite="${message.id}" type="button" title="${message.is_favorite ? "Tirar dos favoritos" : "Favoritar"}">${icon("star")}</button>
          <div class="fca-popover-wrap">
            <button class="fca-icon-btn" data-menu="${message.id}" data-menu-toggle type="button" title="Mais opções">${icon("more")}</button>
            ${state.menuFor === message.id ? `
              <div class="fca-popover right">
                <button class="fca-dropdown-item" data-pin="${message.id}" type="button">${icon("pin")}<span>${pinned ? "Soltar do topo" : "Fixar no topo"}</span></button>
                <button class="fca-dropdown-item" data-expand="${message.id}" type="button">${icon("eye")}<span>${expanded ? "Recolher texto" : "Ver texto inteiro"}</span></button>
                ${canEdit ? `<button class="fca-dropdown-item danger" data-del="${message.id}" type="button">${icon("trash")}<span>Excluir</span></button>` : ""}
              </div>` : ""}
          </div>
        </div>
      </div>
      <div class="fca-title">${escapeHtml(title)}</div>
      <div class="fca-preview ${expanded ? "expanded" : ""}" data-expand="${message.id}" title="${expanded ? "Clique para recolher" : "Clique para ver o texto inteiro"}">${escapeHtml(message.content)}</div>
      ${meta ? `<div class="fca-meta">${meta}</div>` : ""}
      <div class="fca-card-actions">
        <button class="fca-btn fca-insert" data-insert="${message.id}" type="button" title="Inserir no campo do chat, onde está o cursor">${icon("send")} Inserir</button>
        ${canEdit ? `<button class="fca-btn secondary" data-edit="${message.id}" type="button">${icon("pencil")} Editar</button>` : ""}
        <button class="fca-btn secondary" data-copy="${message.id}" type="button" title="Copiar o texto">${icon("copy")} Copiar</button>
      </div>
    </article>
  `;
}

function findMessage(id) {
  return state.messages.find(item => String(item.id) === String(id));
}

function bindList(list) {
  list.querySelectorAll("[data-insert]").forEach(button => {
    button.onclick = () => useMessage(findMessage(button.dataset.insert));
  });
  list.querySelectorAll("[data-copy]").forEach(button => {
    button.onclick = () => useMessage(findMessage(button.dataset.copy), { mode: "copy" });
  });
  list.querySelectorAll("[data-edit]").forEach(button => {
    button.onclick = () => openForm(findMessage(button.dataset.edit));
  });
  list.querySelectorAll("[data-favorite]").forEach(button => {
    button.onclick = () => toggleFavorite(button.dataset.favorite);
  });
  list.querySelectorAll("[data-menu]").forEach(button => {
    button.onclick = () => {
      const id = Number(button.dataset.menu);
      state.menuFor = state.menuFor === id ? null : id;
      state.magazineMenuOpen = false;
      state.filterMenuOpen = false;
      renderList();
    };
  });
  list.querySelectorAll("[data-pin]").forEach(button => {
    button.onclick = () => {
      state.menuFor = null;
      togglePin(button.dataset.pin);
    };
  });
  list.querySelectorAll("[data-expand]").forEach(el => {
    el.onclick = () => {
      state.expanded[el.dataset.expand] = !state.expanded[el.dataset.expand];
      state.menuFor = null;
      renderList();
    };
  });
  list.querySelectorAll("[data-del]").forEach(button => {
    button.onclick = () => {
      state.menuFor = null;
      removeMessage(button.dataset.del);
    };
  });
  bindCardDrag();
}

/* ------------------------------------------------------------------ usar uma resposta */
function useMessage(message, { mode = "insert", replaceBefore = 0 } = {}) {
  if (!message) return;
  rememberCaret(); // antes de abrir a conferência, que tira o cursor do campo
  const vars = messageVars(message.content);
  if (vars.length) {
    // Tem {{variáveis}}: mostra para conferir antes, porque a detecção na tela pode errar.
    const detected = detectVarValues();
    const values = Object.fromEntries(vars.map(key => [key, detected[key] || ""]));
    state.preview = { message, values, vars, mode, replaceBefore };
    state.view = "preview";
    showPanel();
    renderBody();
    return;
  }
  finishUse(message, message.content, mode, replaceBefore);
}

async function finishUse(message, text, mode, replaceBefore = 0) {
  if (mode === "copy") {
    await copyText(text);
    flash("Texto copiado. É só colar no chat (Ctrl+V).");
  } else if (!insertIntoComposer(text, replaceBefore)) {
    return;
  }
  markUsed(message);
  logUsage(message.id);
  if (state.view !== "list") setState({ view: "list", preview: null });
  if (mode === "insert") {
    if (!state.keepOpen) hidePanel();
    flash("Resposta inserida no chat.");
  }
}

function markUsed(message) {
  state.messages = state.messages.map(item => (item.id === message.id
    ? { ...item, my_use_count: Number(item.my_use_count || 0) + 1, my_last_used_at: new Date().toISOString() }
    : item));
  storage.set({ cachedMessages: state.messages });
  if (state.view === "list") renderBody();
}

function renderPreview(body, foot) {
  const { message, values, vars, mode } = state.preview;
  body.innerHTML = `
    <div id="fca-notice"></div>
    <div class="fca-form-head">
      <button class="fca-back" id="fca-back" type="button" title="Voltar">${icon("back")}</button>
      <div>
        <div class="fca-form-title">Conferir antes de ${mode === "copy" ? "copiar" : "inserir"}</div>
        <div class="fca-hint">${escapeHtml(stripMagazinePrefix(message.title))}. Confira os dados preenchidos e corrija se precisar.</div>
      </div>
    </div>
    <div class="fca-card fca-form-card">
      ${vars.map(key => `
        <label class="fca-label" for="fca-var-${key}">${escapeHtml(VAR_LABEL[key] || key)} ${values[key] ? "" : '<span class="fca-missing">não encontrei na tela</span>'}</label>
        <input class="fca-input" id="fca-var-${key}" data-var="${key}" value="${escapeAttr(values[key] || "")}" placeholder="Digite ${escapeAttr((VAR_LABEL[key] || key).toLowerCase())}">
      `).join("")}
      <div class="fca-label">Como vai ficar</div>
      <div class="fca-final" id="fca-final"></div>
    </div>
  `;
  foot.innerHTML = `
    <button class="fca-btn" id="fca-confirm" type="button">${icon(mode === "copy" ? "copy" : "send")} ${mode === "copy" ? "Copiar" : "Inserir no chat"}</button>
    <button class="fca-btn secondary" id="fca-cancel" type="button">Cancelar</button>
  `;
  paintNotice();

  const paintFinal = () => {
    document.getElementById("fca-final").innerHTML = escapeHtml(fillVars(message.content, values))
      .replace(/\n/g, "<br>");
  };
  body.querySelectorAll("[data-var]").forEach(input => {
    input.oninput = () => {
      values[input.dataset.var] = input.value;
      paintFinal();
    };
    input.onkeydown = event => {
      if (event.key === "Enter") document.getElementById("fca-confirm").click();
    };
  });
  paintFinal();
  const back = () => setState({ view: "list", preview: null });
  document.getElementById("fca-back").onclick = back;
  document.getElementById("fca-cancel").onclick = back;
  document.getElementById("fca-confirm").onclick = () => {
    const missing = vars.filter(key => !String(values[key] || "").trim());
    if (missing.length && !confirm(`Ficou em branco: ${missing.map(key => VAR_LABEL[key] || key).join(", ")}. Usar assim mesmo?`)) return;
    finishUse(message, fillVars(message.content, values), mode, state.preview.replaceBefore);
  };
  body.querySelector("[data-var]")?.focus();
}

/* ------------------------------------------------------------------ atalho "/" no campo do chat */
const slash = { open: false, query: "", items: [], index: 0, el: null };

function textBeforeCaret(el) {
  if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") return el.value.slice(0, el.selectionStart ?? el.value.length);
  const sel = getSelection();
  if (!sel.rangeCount || !el.contains(sel.anchorNode)) return "";
  const range = sel.getRangeAt(0).cloneRange();
  range.setStart(el, 0);
  return range.toString();
}

function updateSlash(el) {
  const match = textBeforeCaret(el).match(/(?:^|\s)\/([^\s/]{0,40})$/);
  if (!match || !state.token) return closeSlash();
  slash.open = true;
  slash.query = match[1];
  slash.items = searchMessages(match[1]).slice(0, 6);
  slash.index = Math.min(slash.index, Math.max(0, slash.items.length - 1));
  slash.el = el;
  renderSlash();
}

function closeSlash() {
  slash.open = false;
  slash.index = 0;
  document.getElementById("fca-slash")?.remove();
}

function renderSlash() {
  let box = document.getElementById("fca-slash");
  if (!box) {
    box = document.createElement("div");
    box.id = "fca-slash";
    document.body.appendChild(box);
    box.addEventListener("mousedown", event => {
      event.preventDefault(); // mantém o cursor no campo do chat
      const item = event.target.closest("[data-slash]");
      if (item) chooseSlash(Number(item.dataset.slash));
    });
  }
  const rect = slash.el.getBoundingClientRect();
  const width = Math.min(Math.max(rect.width, 320), 460);
  box.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
  box.style.bottom = `${Math.max(8, window.innerHeight - rect.top + 8)}px`;
  box.style.width = `${width}px`;
  const magazine = currentMagazine();
  box.innerHTML = `
    <div class="fca-slash-head">${icon("bolt")} Respostas rápidas${magazine.id !== ALL ? ` · ${escapeHtml(magazine.name)}` : ""}<span>↑↓ escolher · Enter inserir · Esc fechar</span></div>
    ${slash.items.length ? slash.items.map((message, index) => `
      <div class="fca-slash-item ${index === slash.index ? "active" : ""}" data-slash="${index}">
        <strong>${escapeHtml(stripMagazinePrefix(message.title))}</strong>
        <span>${escapeHtml(String(message.content).replace(/\s+/g, " ").slice(0, 90))}</span>
      </div>`).join("") : `<div class="fca-slash-empty">Nenhuma resposta para “/${escapeHtml(slash.query)}”.</div>`}
  `;
}

function chooseSlash(index) {
  const message = slash.items[index];
  if (!message) return;
  const length = slash.query.length + 1;
  composer.el = slash.el;
  if (slash.el.isContentEditable) {
    const sel = getSelection();
    if (sel.rangeCount) composer.range = sel.getRangeAt(0).cloneRange();
  }
  closeSlash();
  useMessage(message, { replaceBefore: length });
}

document.addEventListener("input", event => {
  const el = editableRoot(event.target);
  if (!el) return;
  composer.el = el;
  updateSlash(el);
}, true);

document.addEventListener("mousedown", event => {
  if (slash.open && !event.target.closest?.("#fca-slash")) closeSlash();
}, true);

document.addEventListener("keydown", event => {
  if (slash.open && editableRoot(event.target) === slash.el) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      event.stopImmediatePropagation();
      const size = slash.items.length || 1;
      slash.index = (slash.index + (event.key === "ArrowDown" ? 1 : -1) + size) % size;
      renderSlash();
      return;
    }
    if ((event.key === "Enter" || event.key === "Tab") && slash.items.length) {
      event.preventDefault();
      event.stopImmediatePropagation();
      chooseSlash(slash.index);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeSlash();
      return;
    }
  }

  // Alt+K abre a janela e já coloca o cursor na busca.
  if (event.altKey && !event.ctrlKey && !event.metaKey && (event.key === "k" || event.key === "K")) {
    event.preventDefault();
    if (!document.getElementById("future-crm-panel")) return;
    if (state.view !== "list") setState({ view: "list" });
    showPanel();
    document.getElementById(state.token ? "fca-search" : "fca-email")?.focus();
    return;
  }

  const inPanel = Boolean(event.target.closest?.("#future-crm-panel"));
  if (inPanel && (event.ctrlKey || event.metaKey) && (event.key === "k" || event.key === "K")) {
    event.preventDefault();
    event.stopPropagation();
    document.getElementById("fca-search")?.focus();
    return;
  }
  if (event.key === "Escape" && isPanelOpen() && (inPanel || !editableRoot(event.target))) {
    if (state.magazineMenuOpen || state.filterMenuOpen || state.menuFor) {
      state.magazineMenuOpen = false;
      state.filterMenuOpen = false;
      state.menuFor = null;
      renderBody();
    } else {
      hidePanel();
    }
  }
}, true);

/* ------------------------------------------------------------------ formulário */
function openForm(message) {
  state.editing = message;
  setState({ view: "form" });
}

function magazineSelectOptions(selectedId) {
  return [
    `<option value="" ${selectedId ? "" : "selected"}>Escolha a revista</option>`,
    ...magazineOptions().map(item => `<option value="${escapeAttr(item.id)}" ${selectedId === item.id ? "selected" : ""}>${escapeHtml(item.name)}</option>`),
  ].join("");
}

function categorySelectOptions(selectedId) {
  return state.categories
    .map(item => `<option value="${item.id}" ${String(selectedId) === String(item.id) ? "selected" : ""}>${escapeHtml(item.name)}</option>`)
    .join("");
}

function renderForm(body, foot) {
  const message = state.editing;
  const isAdmin = state.user?.role === "admin";
  const selectedMagazine = message ? messageMagazineId(message) : (state.magazineId !== ALL ? state.magazineId : "");
  body.innerHTML = `
    <div id="fca-notice"></div>
    <div class="fca-form-head">
      <button class="fca-back" id="fca-back" type="button" title="Voltar para a lista">${icon("back")}</button>
      <div>
        <div class="fca-form-title">${message ? "Editar resposta" : "Nova resposta"}</div>
        <div class="fca-hint">Toda a equipe que escolher a revista vai ver esta resposta.</div>
      </div>
    </div>
    <div class="fca-card fca-form-card">
      <label class="fca-label" for="fca-message-magazine">Revista</label>
      <select class="fca-input" id="fca-message-magazine">${magazineSelectOptions(selectedMagazine)}</select>
      <label class="fca-label" for="fca-title">Título <span class="fca-label-help">como aparece na lista e no atalho /</span></label>
      <input class="fca-input" id="fca-title" placeholder="Ex: Solicitar ORCID" value="${escapeAttr(stripMagazinePrefix(message?.title || ""))}">
      <label class="fca-label" for="fca-category">Categoria</label>
      <select class="fca-input" id="fca-category">${categorySelectOptions(message?.category_id)}</select>
      ${isAdmin ? `
        <label class="fca-label" for="fca-scope">Quem pode editar</label>
        <select class="fca-input" id="fca-scope">
          <option value="user" ${message?.scope !== "company" ? "selected" : ""}>Quem criou e os administradores</option>
          <option value="company" ${message?.scope === "company" ? "selected" : ""}>Só administradores (resposta oficial)</option>
        </select>` : ""}
      <label class="fca-label" for="fca-content">Texto da resposta</label>
      <textarea class="fca-input fca-area" id="fca-content" placeholder="Escreva o texto que vai para o chat">${escapeHtml(message?.content || "")}</textarea>
      <div class="fca-vars">Variáveis: ${VARS.slice(0, 4).map(key => `<button class="fca-var" type="button" data-add-var="${key}">{{${key}}}</button>`).join("")} <span>clique para colocar no texto</span></div>
    </div>
  `;
  foot.innerHTML = `
    <button class="fca-btn" id="fca-save" type="button">${icon("check")} ${state.loading ? "Salvando..." : "Salvar resposta"}</button>
    <button class="fca-btn secondary" id="fca-cancel" type="button">Cancelar</button>
  `;
  paintNotice();
  const back = () => setState({ view: "list", editing: null });
  document.getElementById("fca-back").onclick = back;
  document.getElementById("fca-cancel").onclick = back;
  document.getElementById("fca-save").onclick = () => saveMessage(message);
  body.querySelectorAll("[data-add-var]").forEach(button => {
    button.onclick = () => {
      const area = document.getElementById("fca-content");
      const token = `{{${button.dataset.addVar}}}`;
      area.focus();
      area.setRangeText(token, area.selectionStart, area.selectionEnd, "end");
    };
  });
  document.getElementById("fca-title").focus();
}

async function saveMessage(message = null) {
  const payload = {
    title: document.getElementById("fca-title").value.trim(),
    content: document.getElementById("fca-content").value.trim(),
    category_id: Number(document.getElementById("fca-category").value),
    scope: document.getElementById("fca-scope")?.value || message?.scope || "user",
  };
  const magazine = magazineOptions().find(item => item.id === document.getElementById("fca-message-magazine").value);
  if (!magazine) return flash("Escolha a revista da resposta.", "error");
  if (payload.title.length < 2 || !payload.content || !payload.category_id) return flash("Preencha título, categoria e texto.", "error");
  payload.magazine_id = magazine.dbId;
  payload.title = stripMagazinePrefix(payload.title);
  if (!matchesTextMagazine(payload.title, magazine)) payload.title = `${magazine.name} - ${payload.title}`;

  const saveBtn = document.getElementById("fca-save");
  saveBtn.disabled = true;
  saveBtn.textContent = "Salvando...";
  try {
    await api(message ? `/messages/${message.id}` : "/messages", {
      method: message ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    state.view = "list";
    state.editing = null;
    await sync(message ? "Resposta atualizada." : "Resposta salva. Toda a equipe da revista já pode usar.");
  } catch (error) {
    saveBtn.disabled = false;
    saveBtn.innerHTML = `${icon("check")} Salvar resposta`;
    flash(error.message || "Não foi possível salvar.", "error");
  }
}

/* ------------------------------------------------------------------ cadastro em massa */
function bulkRowTemplate(index, title = "", content = "") {
  return `
    <div class="fca-bulk-row" data-bulk-row>
      <div class="fca-bulk-row-head">
        <span>Resposta ${index}</span>
        <button class="fca-link danger" data-remove-bulk-row type="button">Remover</button>
      </div>
      <input class="fca-input" data-bulk-title placeholder="Título (ex: Solicitar ORCID)" value="${escapeAttr(title)}">
      <textarea class="fca-input fca-area fca-bulk-area" data-bulk-content placeholder="Texto que vai para o chat">${escapeHtml(content)}</textarea>
    </div>
  `;
}

function refreshBulkRows() {
  document.querySelectorAll("[data-bulk-row]").forEach((row, index) => {
    row.querySelector(".fca-bulk-row-head span").textContent = `Resposta ${index + 1}`;
    row.querySelector("[data-remove-bulk-row]").onclick = () => {
      if (document.querySelectorAll("[data-bulk-row]").length <= 1) return;
      row.remove();
      refreshBulkRows();
    };
  });
}

function renderBulk(body, foot) {
  const isAdmin = state.user?.role === "admin";
  body.innerHTML = `
    <div id="fca-notice"></div>
    <div class="fca-form-head">
      <button class="fca-back" id="fca-back" type="button" title="Voltar para a lista">${icon("back")}</button>
      <div>
        <div class="fca-form-title">Várias respostas de uma vez</div>
        <div class="fca-hint">Todas ficam na mesma revista e categoria, visíveis para a equipe da revista.</div>
      </div>
    </div>
    <div class="fca-card fca-form-card">
      <label class="fca-label" for="fca-bulk-magazine">Revista</label>
      <select class="fca-input" id="fca-bulk-magazine">${magazineSelectOptions(state.magazineId !== ALL ? state.magazineId : "")}</select>
      <label class="fca-label" for="fca-bulk-category">Categoria</label>
      <select class="fca-input" id="fca-bulk-category">${categorySelectOptions(state.categories[0]?.id)}</select>
      ${isAdmin ? `
        <label class="fca-label" for="fca-bulk-scope">Quem pode editar</label>
        <select class="fca-input" id="fca-bulk-scope">
          <option value="user" selected>Quem criou e os administradores</option>
          <option value="company">Só administradores (respostas oficiais)</option>
        </select>` : ""}
    </div>
    <div id="fca-bulk-list" class="fca-bulk-list">${[1, 2, 3].map(index => bulkRowTemplate(index)).join("")}</div>
    <button class="fca-btn secondary fca-full" id="fca-add-bulk-row" type="button">${icon("plus")} Mais uma resposta</button>
  `;
  foot.innerHTML = `
    <button class="fca-btn" id="fca-save-bulk" type="button">${icon("check")} Salvar todas</button>
    <button class="fca-btn secondary" id="fca-cancel-bulk" type="button">Cancelar</button>
  `;
  paintNotice();
  refreshBulkRows();
  const back = () => setState({ view: "list" });
  document.getElementById("fca-back").onclick = back;
  document.getElementById("fca-cancel-bulk").onclick = back;
  document.getElementById("fca-add-bulk-row").onclick = () => {
    const list = document.getElementById("fca-bulk-list");
    list.insertAdjacentHTML("beforeend", bulkRowTemplate(list.children.length + 1));
    refreshBulkRows();
    list.lastElementChild.querySelector("[data-bulk-title]").focus();
  };
  document.getElementById("fca-save-bulk").onclick = saveBulkMessages;
}

async function saveBulkMessages() {
  const magazine = magazineOptions().find(item => item.id === document.getElementById("fca-bulk-magazine").value);
  if (!magazine) return flash("Escolha a revista das respostas.", "error");
  const categoryId = Number(document.getElementById("fca-bulk-category").value);
  const scope = document.getElementById("fca-bulk-scope")?.value || "user";
  const rows = [...document.querySelectorAll("[data-bulk-row]")].map(row => ({
    title: row.querySelector("[data-bulk-title]").value.trim(),
    content: row.querySelector("[data-bulk-content]").value.trim(),
  })).filter(row => row.title || row.content);
  if (!rows.length) return flash("Preencha pelo menos um título e um texto.", "error");
  if (rows.some(row => row.title.length < 2 || !row.content)) return flash("Cada resposta precisa de título e texto.", "error");

  const messages = rows.map(row => {
    let title = stripMagazinePrefix(row.title);
    if (!matchesTextMagazine(title, magazine)) title = `${magazine.name} - ${title}`;
    return { title, content: row.content, category_id: categoryId, scope, magazine_id: magazine.dbId };
  });
  const saveBtn = document.getElementById("fca-save-bulk");
  saveBtn.disabled = true;
  saveBtn.textContent = "Salvando...";
  try {
    await createBulkMessages(messages);
    state.view = "list";
    await sync(`${messages.length} respostas cadastradas em ${magazine.name}.`);
  } catch (error) {
    saveBtn.disabled = false;
    saveBtn.innerHTML = `${icon("check")} Salvar todas`;
    flash(error.message || "Não foi possível cadastrar as respostas.", "error");
  }
}

async function createBulkMessages(messages) {
  try {
    return await api("/messages/bulk", { method: "POST", body: JSON.stringify({ messages }) });
  } catch (error) {
    if (!String(error.message || "").includes("Method Not Allowed")) throw error;
    for (const message of messages) {
      await api("/messages", { method: "POST", body: JSON.stringify(message) });
    }
    return messages;
  }
}

/* ------------------------------------------------------------------ ações nas respostas */
async function removeMessage(id) {
  const message = findMessage(id);
  if (!message) return;
  try {
    await api(`/messages/${id}`, { method: "DELETE" });
    state.messages = state.messages.filter(item => item.id !== message.id);
    await storage.set({ cachedMessages: state.messages });
    renderBody();
    flash(`“${stripMagazinePrefix(message.title)}” foi excluída.`, "success", {
      label: "Desfazer",
      run: () => restoreMessage(message),
    });
  } catch (error) {
    flash(error.message || "Não foi possível excluir.", "error");
  }
}

async function restoreMessage(message) {
  try {
    await api(`/messages/${message.id}/restore`, { method: "POST" });
    await sync("Resposta recuperada.");
  } catch (error) {
    flash(/not found|não encontrada/i.test(error.message)
      ? "Não deu para desfazer: a API publicada ainda não tem essa opção."
      : (error.message || "Não foi possível desfazer."), "error");
  }
}

async function toggleFavorite(id) {
  const message = findMessage(id);
  if (!message) return;
  try {
    await api(`/messages/${id}/favorite`, { method: message.is_favorite ? "DELETE" : "POST" });
    state.messages = state.messages.map(item => (item.id === message.id ? { ...item, is_favorite: !item.is_favorite } : item));
    await storage.set({ cachedMessages: state.messages });
    renderBody();
  } catch (error) {
    flash(error.message || "Não foi possível favoritar.", "error");
  }
}

async function togglePin(id) {
  const message = findMessage(id);
  if (!message) return;
  const nextPinned = !message.is_pinned;
  try {
    await api(`/messages/${id}/pin`, { method: nextPinned ? "POST" : "DELETE" });
    state.messages = state.messages.map(item => (item.id === message.id ? { ...item, is_pinned: nextPinned } : item));
    await storage.set({ cachedMessages: state.messages });
    renderBody();
    flash(nextPinned ? "Fixada no topo da lista." : "Saiu do topo da lista.");
  } catch (error) {
    flash(error.message || "Não foi possível fixar.", "error");
  }
}

function bindCardDrag() {
  const list = document.getElementById("fca-list");
  if (!list) return;
  list.querySelectorAll("[data-card-id]").forEach(card => {
    card.addEventListener("dragstart", event => {
      if (card.getAttribute("draggable") !== "true") return;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", card.dataset.cardId);
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => card.classList.remove("dragging"));
    card.addEventListener("dragover", event => {
      if (card.getAttribute("draggable") !== "true") return;
      event.preventDefault();
      card.classList.add("drag-over");
    });
    card.addEventListener("dragleave", () => card.classList.remove("drag-over"));
    card.addEventListener("drop", event => {
      event.preventDefault();
      card.classList.remove("drag-over");
      const draggedId = event.dataTransfer.getData("text/plain");
      const targetId = card.dataset.cardId;
      if (!draggedId || draggedId === targetId || card.getAttribute("draggable") !== "true") return;
      reorderDraggedMessage(draggedId, targetId);
    });
  });
}

async function reorderDraggedMessage(draggedId, targetId) {
  const visible = filteredMessages().filter(message => !message.is_pinned);
  const from = visible.findIndex(message => String(message.id) === String(draggedId));
  const to = visible.findIndex(message => String(message.id) === String(targetId));
  if (from < 0 || to < 0) return;
  const next = [...visible];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  const orderById = new Map(next.map((message, position) => [String(message.id), position]));
  try {
    await api("/messages/reorder", { method: "POST", body: JSON.stringify({ message_ids: next.map(message => message.id) }) });
    state.messages = state.messages.map(message => (orderById.has(String(message.id))
      ? { ...message, sort_order: orderById.get(String(message.id)) }
      : message));
    await storage.set({ cachedMessages: state.messages });
    renderList();
    flash("Ordem salva.");
  } catch (error) {
    flash(error.message || "Não foi possível salvar a ordem.", "error");
  }
}

async function logUsage(id) {
  try {
    await api(`/messages/${id}/usage`, { method: "POST", body: JSON.stringify({ source: "extension" }) });
  } catch (error) {
    console.warn("Future CRM usage log failed", error);
  }
}

/* ------------------------------------------------------------------ login e sincronização */
async function login() {
  const email = document.getElementById("fca-email").value.trim();
  const password = document.getElementById("fca-pass").value;
  if (!email || !password) return flash("Preencha e-mail e senha.", "error");
  const button = document.getElementById("fca-login");
  button.disabled = true;
  button.textContent = "Entrando...";
  try {
    const data = await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    state.token = data.access_token;
    await storage.set({ token: state.token, apiBase: state.apiBase });
    await sync("Pronto! Você entrou.");
    autoSelectMagazine();
  } catch (error) {
    button.disabled = false;
    button.textContent = "Entrar";
    flash(error.message || "Não foi possível entrar.", "error");
  }
}

async function logout(message = "") {
  state.token = null;
  state.user = null;
  state.messages = [];
  state.categories = [];
  state.view = "list";
  await storage.set({ token: null, cachedMessages: [], cachedUser: null });
  renderBody();
  if (message) flash(message, "info");
}

async function sync(status = "", { silent = false } = {}) {
  if (state.syncing) return;
  state.syncing = true;
  if (state.view === "list") renderBody();
  try {
    const [user, categories, messages, magazines] = await Promise.all([api("/me"), api("/categories"), api("/messages"), api("/magazines")]);
    await storage.set({ cachedCategories: categories, cachedMessages: messages, cachedMagazines: magazines, cachedUser: user });
    Object.assign(state, { user, categories, messages, magazines, lastSyncAt: Date.now(), syncing: false });
    // Atualização em segundo plano não redesenha formulários (não perde o que está sendo digitado).
    if (state.view === "list" || !silent) renderBody();
    else renderHead();
    if (status) flash(status);
    autoSelectMagazine();
  } catch (error) {
    state.syncing = false;
    if (state.view === "list") renderBody();
    if (!state.token) return;
    flash(state.messages.length
      ? "Sem conexão com o servidor. Mostrando as últimas respostas salvas."
      : (error.message || "Não foi possível sincronizar."), "error");
  }
}

setInterval(() => {
  if (state.token && isPanelOpen() && document.visibilityState === "visible") sync("", { silent: true });
}, SYNC_EVERY_MS);

/* ------------------------------------------------------------------ botão arrastável */
function setupDraggableButton(button) {
  let drag = null;
  let suppressClick = false;

  const placeButton = (x, y) => {
    const maxX = Math.max(0, window.innerWidth - button.offsetWidth);
    const maxY = Math.max(0, window.innerHeight - button.offsetHeight);
    const position = { x: Math.min(Math.max(0, x), maxX), y: Math.min(Math.max(0, y), maxY) };
    button.style.left = `${position.x}px`;
    button.style.top = `${position.y}px`;
    button.style.right = "auto";
    button.style.bottom = "auto";
    state.buttonPosition = position;
    return position;
  };

  if (state.buttonPosition) placeButton(state.buttonPosition.x, state.buttonPosition.y);

  button.addEventListener("pointerdown", event => {
    if (event.button !== undefined && event.button !== 0) return;
    const rect = button.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      moved: false,
    };
    button.setPointerCapture(event.pointerId);
    button.classList.add("fca-dragging");
  });

  button.addEventListener("pointermove", event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 4) drag.moved = true;
    if (!drag.moved) return;
    event.preventDefault();
    placeButton(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
  });

  const finishDrag = async event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    suppressClick = drag.moved;
    button.classList.remove("fca-dragging");
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    drag = null;
    if (suppressClick && state.buttonPosition) await storage.set({ buttonPosition: state.buttonPosition });
  };

  button.addEventListener("pointerup", finishDrag);
  button.addEventListener("pointercancel", finishDrag);
  button.addEventListener("click", event => {
    if (suppressClick) {
      suppressClick = false;
      event.preventDefault();
      return;
    }
    togglePanel();
  });

  window.addEventListener("resize", () => {
    if (!state.buttonPosition) return;
    storage.set({ buttonPosition: placeButton(state.buttonPosition.x, state.buttonPosition.y) });
  });
}

/* ------------------------------------------------------------------ utilidades */
function normalizeKey(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]));
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/'/g, "&#039;");
}

function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || "F").toUpperCase() + (parts[1]?.[0] || "").toUpperCase();
}

/* ------------------------------------------------------------------ início */
(async function init() {
  const saved = await storage.get([
    "token", "cachedCategories", "cachedMessages", "cachedMagazines", "cachedUser",
    "selectedMagazineId", "buttonPosition", "keepOpen", "wide", "locationMagazines",
  ]);
  state.token = saved.token || null;
  state.apiBase = API_DEFAULT;
  state.user = saved.cachedUser || null;
  state.categories = saved.cachedCategories || [];
  state.messages = saved.cachedMessages || [];
  state.magazines = saved.cachedMagazines || [];
  state.magazineId = saved.selectedMagazineId || ALL;
  state.buttonPosition = saved.buttonPosition || null;
  state.keepOpen = saved.keepOpen !== false;
  state.wide = Boolean(saved.wide);
  state.locationMagazines = saved.locationMagazines || {};
  render();
  if (state.token) {
    await sync("", { silent: true });
    setTimeout(autoSelectMagazine, 1500);
  }
})();
