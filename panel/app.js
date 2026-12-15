const DEFAULT_API = "https://future-crm-api-mensagensrapidas.onrender.com/api";
const state = {
  apiBase: localStorage.getItem("futureApiBase") || DEFAULT_API,
  token: localStorage.getItem("futureToken") || "",
  me: null,
  users: [],
  categories: [],
  messages: [],
  magazines: [],
  usage: [],
};

const $ = id => document.getElementById(id);
const ROLE_LABEL = { admin: "Administrador", agent: "Atendente" };

async function api(path, options = {}) {
  const res = await fetch(`${state.apiBase}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.status === 204 ? null : res.json();
}

async function readError(res) {
  const text = await res.text();
  if (!text) return `Erro ${res.status}`;
  try {
    const data = JSON.parse(text);
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail)) return data.detail.map(item => item.msg || JSON.stringify(item)).join("; ");
    return JSON.stringify(data.detail || data);
  } catch (_) {
    return text;
  }
}

/* ---------- avisos ---------- */
let noticeTimer = null;
function notice(text, type = "ok") {
  const box = $("notice");
  box.textContent = text;
  box.className = `notice ${type}`;
  clearTimeout(noticeTimer);
  if (type === "ok") noticeTimer = setTimeout(clearNotice, 3500);
}

function clearNotice() {
  $("notice").className = "notice hidden";
}

// Roda uma ação e mostra o erro na tela em vez de travar em silêncio.
function guard(fn) {
  return async (...args) => {
    try {
      await fn(...args);
    } catch (error) {
      notice(error.message || "Algo deu errado.", "error");
    }
  };
}

/* ---------- login ---------- */
function showApp() {
  $("loginView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  $("meName").textContent = state.me.name;
  $("meEmail").textContent = state.me.email;
  $("meAvatar").textContent = initials(state.me.name);
}

function showLogin(errorText = "") {
  $("loginView").classList.remove("hidden");
  $("appView").classList.add("hidden");
  $("apiBase").value = state.apiBase;
  $("loginError").textContent = errorText;
  $("loginError").classList.toggle("hidden", !errorText);
}

async function login(event) {
  event.preventDefault();
  $("loginBtn").textContent = "Entrando...";
  try {
    state.apiBase = ($("apiBase").value.trim() || DEFAULT_API).replace(/\/$/, "");
    const data = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: $("email").value.trim(), password: $("password").value }),
    });
    state.token = data.access_token;
    localStorage.setItem("futureApiBase", state.apiBase);
    localStorage.setItem("futureToken", state.token);
    await boot();
  } catch (error) {
    showLogin(error.message || "Não foi possível entrar.");
  } finally {
    $("loginBtn").textContent = "Entrar";
  }
}

async function boot() {
  try {
    state.me = await api("/me");
    if (state.me.role !== "admin") throw new Error("Só administradores podem usar o painel.");
    showApp();
    await refreshAll();
  } catch (error) {
    localStorage.removeItem("futureToken");
    state.token = "";
    showLogin(error.message);
  }
}

function logout() {
  localStorage.removeItem("futureToken");
  state.token = "";
  showLogin();
}

async function refreshAll() {
  const [users, categories, messages, magazines, usage] = await Promise.all([
    api("/admin/users"),
    api("/categories"),
    api("/messages"),
    api("/magazines"),
    api("/admin/usage"),
  ]);
  Object.assign(state, { users, categories, messages, magazines, usage });
  renderAll();
}

function renderAll() {
  renderSelects();
  renderMessages();
  renderCategories();
  renderUsers();
  renderUsage();
  $("countMessages").textContent = state.messages.length;
  $("countUsers").textContent = state.users.filter(user => user.is_active).length;
  $("countCategories").textContent = state.categories.length;
}

/* ---------- revistas ---------- */
function magazineOf(message) {
  if (message.magazine) return message.magazine;
  return state.magazines.find(item => item.id === message.magazine_id) || null;
}

function stripPrefix(title, magazine) {
  if (!magazine) return title;
  const prefix = `${magazine.name} - `;
  return title.toLowerCase().startsWith(prefix.toLowerCase()) ? title.slice(prefix.length) : title;
}

function renderSelects() {
  const filter = $("messageMagazineFilter");
  const current = filter.value || "all";
  const options = state.magazines.map(magazine => `<option value="${magazine.id}">${escapeHtml(magazine.name)}</option>`).join("");
  filter.innerHTML = `<option value="all">Todas as revistas</option>${options}<option value="none">Sem revista</option>`;
  filter.value = [...filter.options].some(option => option.value === current) ? current : "all";

  $("messageMagazine").innerHTML = `<option value="">Sem revista (só em “Todas as revistas”)</option>${options}`;
  $("messageCategory").innerHTML = state.categories
    .map(category => `<option value="${category.id}">${escapeHtml(catIcon(category))} ${escapeHtml(category.name)}</option>`)
    .join("");
}

/* ---------- respostas ---------- */
function renderMessages() {
  const term = normalize($("messageSearch").value);
  const magazineFilter = $("messageMagazineFilter").value || "all";
  const rows = state.messages
    .filter(item => !term || normalize(`${item.title} ${item.content}`).includes(term))
    .filter(item => {
      if (magazineFilter === "all") return true;
      if (magazineFilter === "none") return !item.magazine_id;
      return String(item.magazine_id) === magazineFilter;
    })
    .sort((a, b) => a.title.localeCompare(b.title));
  $("messageList").innerHTML = rows.map(message => {
    const magazine = magazineOf(message);
    return `
      <article class="row">
        <div class="row-main">
          <div class="row-title">${escapeHtml(stripPrefix(message.title, magazine))}</div>
          <div class="tags">
            ${magazine ? `<span class="tag green">${escapeHtml(magazine.name)}</span>` : '<span class="tag">Sem revista</span>'}
            <span class="tag">${escapeHtml(message.category?.name || "Sem categoria")}</span>
            ${message.scope === "company" ? '<span class="tag blue">Oficial</span>' : ""}
          </div>
          <p class="row-text">${escapeHtml(message.content)}</p>
        </div>
        <div class="row-actions">
          <button class="ghost small" type="button" data-edit-message="${message.id}">Editar</button>
          <button class="ghost small danger" type="button" data-delete-message="${message.id}">Excluir</button>
        </div>
      </article>
    `;
  }).join("") || empty("Nenhuma resposta encontrada.");
}

function openMessageForm(message = null) {
  const magazine = message ? magazineOf(message) : null;
  $("messageFormTitle").textContent = message ? "Editar resposta" : "Nova resposta";
  $("messageId").value = message?.id || "";
  $("messageMagazine").value = magazine ? String(magazine.id) : (/^\d+$/.test($("messageMagazineFilter").value) ? $("messageMagazineFilter").value : "");
  $("messageTitle").value = message ? stripPrefix(message.title, magazine) : "";
  $("messageContent").value = message?.content || "";
  if (message) $("messageCategory").value = message.category_id;
  $("messageScope").value = message?.scope || "company";
  openForm("messageForm");
}

async function saveMessage(event) {
  event.preventDefault();
  const id = $("messageId").value;
  const magazineId = $("messageMagazine").value ? Number($("messageMagazine").value) : null;
  const magazine = state.magazines.find(item => item.id === magazineId);
  let title = $("messageTitle").value.trim();
  // Mantém o padrão "Revista - título" que a extensão já usa.
  if (magazine) title = `${magazine.name} - ${stripPrefix(title, magazine)}`;
  await api(id ? `/messages/${id}` : "/messages", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify({
      title,
      content: $("messageContent").value.trim(),
      category_id: Number($("messageCategory").value),
      scope: $("messageScope").value,
      magazine_id: magazineId,
    }),
  });
  closeForm("messageForm");
  await refreshAll();
  notice("Resposta salva.");
}

/* ---------- usuários ---------- */
function renderUsers() {
  const term = normalize($("userSearch").value);
  const status = $("userStatusFilter").value;
  const rows = state.users
    .filter(user => !term || normalize(`${user.name} ${user.email}`).includes(term))
    .filter(user => status === "all" || (status === "active" ? user.is_active : !user.is_active))
    .sort((a, b) => a.name.localeCompare(b.name));
  $("userList").innerHTML = rows.map(user => `
    <article class="row user-row ${user.is_active ? "" : "inactive"}">
      <span class="avatar ${user.role === "admin" ? "admin" : ""}">${escapeHtml(initials(user.name))}</span>
      <div class="row-main">
        <div class="row-title">${escapeHtml(user.name)}${user.id === state.me?.id ? ' <span class="you">você</span>' : ""}</div>
        <div class="row-sub">${escapeHtml(user.email)}</div>
      </div>
      <div class="tags">
        <span class="tag ${user.role === "admin" ? "blue" : ""}">${ROLE_LABEL[user.role] || user.role}</span>
        <span class="tag ${user.is_active ? "green" : "red"}">${user.is_active ? "Ativo" : "Inativo"}</span>
      </div>
      <div class="row-actions">
        <button class="ghost small" type="button" data-edit-user="${user.id}">Editar</button>
        ${user.is_active
          ? (user.id === state.me?.id ? "" : `<button class="ghost small danger" type="button" data-delete-user="${user.id}">Desativar</button>`)
          : `<button class="ghost small" type="button" data-reactivate-user="${user.id}">Reativar</button>`}
      </div>
    </article>
  `).join("") || empty(status === "inactive" ? "Nenhum usuário inativo." : "Nenhum usuário encontrado.");
}

function openUserForm(user = null) {
  $("userFormTitle").textContent = user ? "Editar usuário" : "Novo usuário";
  $("userId").value = user?.id || "";
  $("userName").value = user?.name || "";
  $("userEmail").value = user?.email || "";
  $("userPassword").value = "";
  $("userPassword").placeholder = user ? "Deixe em branco para manter a senha" : "Obrigatória ao criar (mín. 6)";
  $("userRole").value = user?.role || "agent";
  $("userActive").checked = user ? user.is_active : true;
  openForm("userForm");
}

async function saveUser(event) {
  event.preventDefault();
  const id = $("userId").value;
  const payload = {
    name: $("userName").value.trim(),
    email: $("userEmail").value.trim(),
    role: $("userRole").value,
    is_active: $("userActive").checked,
  };
  if (!id || $("userPassword").value) payload.password = $("userPassword").value;
  await api(id ? `/admin/users/${id}` : "/admin/users", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(payload),
  });
  closeForm("userForm");
  await refreshAll();
  notice("Usuário salvo.");
}

async function setUserActive(user, active) {
  await api(`/admin/users/${user.id}`, {
    method: "PUT",
    body: JSON.stringify({ name: user.name, email: user.email, role: user.role, is_active: active }),
  });
  await refreshAll();
  notice(active ? "Usuário reativado." : "Usuário desativado.");
}

/* ---------- categorias ---------- */
function renderCategories() {
  const counts = {};
  state.messages.forEach(message => { counts[message.category_id] = (counts[message.category_id] || 0) + 1; });
  $("categoryList").innerHTML = state.categories.map(category => `
    <article class="row">
      <span class="avatar soft">${escapeHtml(catIcon(category))}</span>
      <div class="row-main">
        <div class="row-title">${escapeHtml(category.name)}</div>
        <div class="row-sub">${counts[category.id] || 0} resposta${counts[category.id] === 1 ? "" : "s"}</div>
      </div>
      <div class="tags"><span class="tag">${category.scope === "company" ? "Toda a empresa" : "Pessoal"}</span></div>
    </article>
  `).join("") || empty("Nenhuma categoria cadastrada.");
}

async function saveCategory(event) {
  event.preventDefault();
  await api("/categories", {
    method: "POST",
    body: JSON.stringify({
      name: $("categoryName").value.trim(),
      icon: $("categoryIcon").value.trim() || "💬",
      scope: $("categoryScope").value,
    }),
  });
  $("categoryForm").reset();
  $("categoryIcon").value = "💬";
  closeForm("categoryForm");
  await refreshAll();
  notice("Categoria criada.");
}

/* ---------- uso ---------- */
function renderUsage() {
  const users = new Map(state.users.map(user => [user.id, user]));
  const messages = new Map(state.messages.map(message => [message.id, message]));
  const top = (key) => {
    const counts = new Map();
    state.usage.forEach(log => counts.set(log[key], (counts.get(log[key]) || 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  };
  const topUser = top("user_id");
  const topMessage = top("message_id");
  const messageName = id => {
    const message = messages.get(id);
    return message ? stripPrefix(message.title, magazineOf(message)) : `Resposta #${id}`;
  };
  $("usageStats").innerHTML = `
    <div class="stat"><span>Usos registrados</span><strong>${state.usage.length}</strong></div>
    <div class="stat"><span>Quem mais usou</span><strong>${topUser ? escapeHtml(users.get(topUser[0])?.name || `#${topUser[0]}`) : "—"}</strong>${topUser ? `<em>${times(topUser[1])}</em>` : ""}</div>
    <div class="stat"><span>Resposta mais usada</span><strong>${topMessage ? escapeHtml(messageName(topMessage[0])) : "—"}</strong>${topMessage ? `<em>${times(topMessage[1])}</em>` : ""}</div>
  `;
  $("usageList").innerHTML = state.usage.map(log => `
    <article class="row compact">
      <span class="avatar small">${escapeHtml(initials(users.get(log.user_id)?.name || "?"))}</span>
      <div class="row-main">
        <div class="row-title">${escapeHtml(messageName(log.message_id))}</div>
        <div class="row-sub">${escapeHtml(users.get(log.user_id)?.name || `Usuário #${log.user_id}`)}</div>
      </div>
      <time class="row-sub">${formatDate(log.created_at)}</time>
    </article>
  `).join("") || empty("Ninguém usou uma resposta ainda.");
}

/* ---------- senha ---------- */
async function changePassword(event) {
  event.preventDefault();
  if ($("newPassword").value !== $("confirmPassword").value) {
    notice("A confirmação não é igual à nova senha.", "error");
    return;
  }
  await api("/me/password", {
    method: "PUT",
    body: JSON.stringify({ current_password: $("currentPassword").value, new_password: $("newPassword").value }),
  });
  $("passwordForm").reset();
  notice("Senha alterada.");
}

/* ---------- navegação e formulários ---------- */
function showTab(name) {
  document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.tab === name));
  document.querySelectorAll(".tab-panel").forEach(item => item.classList.toggle("hidden", item.id !== name));
  clearNotice();
}

function openForm(id) {
  const form = $(id);
  form.classList.remove("hidden");
  form.closest(".layout")?.classList.add("with-form");
  form.querySelector("input:not([type=hidden]), select, textarea")?.focus();
}

function closeForm(id) {
  const form = $(id);
  form.classList.add("hidden");
  form.closest(".layout")?.classList.remove("with-form");
}

async function handleClick(event) {
  const el = event.target.closest("button");
  if (!el) return;
  const data = el.dataset;
  if (data.tab) return showTab(data.tab);
  if (data.open === "messageForm") return openMessageForm();
  if (data.open === "userForm") return openUserForm();
  if (data.open) return openForm(data.open);
  if (data.close) return closeForm(data.close);
  if (data.editMessage) return openMessageForm(state.messages.find(item => item.id == data.editMessage));
  if (data.editUser) return openUserForm(state.users.find(item => item.id == data.editUser));
  if (data.deleteMessage) {
    const message = state.messages.find(item => item.id == data.deleteMessage);
    if (!confirm(`Excluir a resposta "${message?.title}"?`)) return;
    await api(`/messages/${data.deleteMessage}`, { method: "DELETE" });
    await refreshAll();
    return notice("Resposta excluída.");
  }
  if (data.deleteUser) {
    const user = state.users.find(item => item.id == data.deleteUser);
    if (!confirm(`Desativar ${user.name}? A pessoa não vai conseguir entrar até ser reativada.`)) return;
    return setUserActive(user, false);
  }
  if (data.reactivateUser) {
    return setUserActive(state.users.find(item => item.id == data.reactivateUser), true);
  }
}

function bindEvents() {
  $("loginForm").onsubmit = login;
  $("logoutBtn").onclick = logout;
  $("messageSearch").oninput = renderMessages;
  $("messageMagazineFilter").onchange = renderMessages;
  $("userSearch").oninput = renderUsers;
  $("userStatusFilter").onchange = renderUsers;
  $("messageForm").onsubmit = guard(saveMessage);
  $("categoryForm").onsubmit = guard(saveCategory);
  $("userForm").onsubmit = guard(saveUser);
  $("passwordForm").onsubmit = guard(changePassword);
  document.body.addEventListener("click", guard(handleClick));
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    document.querySelectorAll(".side-form:not(.hidden)").forEach(form => closeForm(form.id));
  });
}

/* ---------- utilidades ---------- */
// Algumas categorias antigas têm uma palavra ("chat", "books") no lugar do emoji.
function catIcon(category) {
  const icon = String(category.icon || "").trim();
  return !icon || /^[a-z_-]+$/i.test(icon) ? "💬" : icon;
}

function times(n) {
  return `${n} ${n === 1 ? "vez" : "vezes"}`;
}

function empty(text) {
  return `<div class="empty">${text}</div>`;
}

function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "?") + (parts[1]?.[0] || "")).toUpperCase();
}

function normalize(value) {
  return String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function formatDate(value) {
  // A API grava em UTC sem fuso: trata como UTC para mostrar no horário local.
  const date = new Date(/Z|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`);
  return date.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

bindEvents();
showLogin();
if (state.token) boot();
