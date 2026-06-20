const API_ROOT = "/api";
const state = {
  view: "login",
  records: [],
  editingIndex: null,
};

const elements = {
  loginScreen: document.getElementById("loginScreen"),
  menuScreen: document.getElementById("menuScreen"),
  formScreen: document.getElementById("formScreen"),
  listScreen: document.getElementById("listScreen"),
  lossScreen: document.getElementById("lossScreen"),
  statusLogin: document.getElementById("loginStatus"),
  statusForm: document.getElementById("formStatus"),
  recordsContainer: document.getElementById("recordsContainer"),
  lossTotal: document.getElementById("lossTotal"),
  lossValue: document.getElementById("lossValue"),
  lossList: document.getElementById("lossList"),
};

const fields = {
  username: document.getElementById("loginUsername"),
  password: document.getElementById("loginPassword"),
  region: document.getElementById("fieldRegion"),
  period: document.getElementById("fieldPeriod"),
  distributed: document.getElementById("fieldDistributed"),
  consumed: document.getElementById("fieldConsumed"),
};

const buttons = {
  login: document.getElementById("loginButton"),
  createAccount: document.getElementById("createAccountButton"),
  menuBack: document.getElementById("menuBackButton"),
  menuAdd: document.getElementById("menuAddButton"),
  formBack: document.getElementById("formBackButton"),
  formSave: document.getElementById("formSaveButton"),
  listBack: document.getElementById("listBackButton"),
  listAdd: document.getElementById("listAddButton"),
  lossBack: document.getElementById("lossBackButton"),
};

const menuActions = document.querySelectorAll(".menu-item[data-action]");

function setView(viewName) {
  state.view = viewName;
  document.querySelectorAll(".screen").forEach((screen) => {
    screen.classList.toggle("active", screen.id === `${viewName}Screen`);
  });
  if (viewName === "menu") {
    state.editingIndex = null;
    loadRecords();
  }
  if (viewName === "list") {
    loadRecords();
  }
  if (viewName === "loss") {
    loadLoss();
  }
  if (viewName === "form") {
    elements.statusForm.textContent = "";
  }
}

async function apiFetch(path, options = {}) {
  const response = await fetch(`${API_ROOT}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Erro na requisição");
  }
  return data;
}

async function login() {
  elements.statusLogin.textContent = "";
  try {
    await apiFetch("/login", {
      method: "POST",
      body: JSON.stringify({
        username: fields.username.value.trim(),
        password: fields.password.value,
      }),
    });
    setView("menu");
  } catch (error) {
    elements.statusLogin.textContent = error.message;
  }
}

async function registerAccount() {
  elements.statusLogin.textContent = "";
  try {
    await apiFetch("/register", {
      method: "POST",
      body: JSON.stringify({
        username: fields.username.value.trim(),
        password: fields.password.value,
      }),
    });
    elements.statusLogin.textContent = "Conta criada com sucesso. Faça login agora.";
  } catch (error) {
    elements.statusLogin.textContent = error.message;
  }
}

async function loadRecords() {
  try {
    const data = await apiFetch("/records");
    state.records = data;
    renderRecords();
  } catch (error) {
    elements.recordsContainer.innerHTML = `<p>${error.message}</p>`;
  }
}

async function loadLoss() {
  try {
    const data = await apiFetch("/loss");
    elements.lossTotal.textContent = data.total_perdido.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    elements.lossValue.textContent = `R$ ${data.total_valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    elements.lossList.innerHTML = data.por_registro.map((item) => `
      <div class="loss-item">
        <div>${item.regiao} · ${item.periodo}</div>
        <span>${item.perdido.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      </div>
    `).join("");
  } catch (error) {
    elements.lossList.innerHTML = `<p>${error.message}</p>`;
  }
}

function renderRecords() {
  if (!state.records.length) {
    elements.recordsContainer.innerHTML = `<p>Nenhum registro encontrado.</p>`;
    return;
  }

  elements.recordsContainer.innerHTML = state.records.map((record, index) => `
    <article class="record-card">
      <h3>${record.regiao}</h3>
      <p>${record.periodo}</p>
      <p>Dist: ${record.energia_distribuida} · Cons: ${record.energia_consumida}</p>
      <p style="color:#0f6819">Perdida: ${(record.energia_distribuida - record.energia_consumida).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
      <div class="record-actions">
        <button class="action-button" data-action="edit" data-index="${index}" title="Editar">✏️</button>
        <button class="action-button" data-action="delete" data-index="${index}" title="Excluir">🗑️</button>
      </div>
    </article>
  `).join("");
  elements.recordsContainer.querySelectorAll(".action-button").forEach((button) => {
    button.addEventListener("click", onRecordAction);
  });
}

function openForm(mode, index = null) {
  state.editingIndex = index;
  elements.statusForm.textContent = "";
  if (mode === "edit" && index !== null) {
    const record = state.records[index];
    fields.region.value = record.regiao;
    fields.period.value = record.periodo;
    fields.distributed.value = record.energia_distribuida;
    fields.consumed.value = record.energia_consumida;
  } else {
    fields.region.value = "";
    fields.period.value = "";
    fields.distributed.value = "";
    fields.consumed.value = "";
  }
  setView("form");
}

async function saveRecord() {
  elements.statusForm.textContent = "";
  const payload = {
    regiao: fields.region.value.trim(),
    periodo: fields.period.value.trim(),
    energia_distribuida: parseFloat(fields.distributed.value) || 0,
    energia_consumida: parseFloat(fields.consumed.value) || 0,
  };

  try {
    if (state.editingIndex === null) {
      await apiFetch("/records", { method: "POST", body: JSON.stringify(payload) });
    } else {
      await apiFetch(`/records/${state.editingIndex}`, { method: "PUT", body: JSON.stringify(payload) });
    }
    setView("list");
  } catch (error) {
    elements.statusForm.textContent = error.message;
  }
}

async function onRecordAction(event) {
  const button = event.currentTarget;
  const index = Number(button.dataset.index);
  const action = button.dataset.action;
  if (action === "edit") {
    openForm("edit", index);
    return;
  }
  if (action === "delete") {
    if (!confirm("Tem certeza que deseja excluir este registro?")) {
      return;
    }
    try {
      await apiFetch(`/records/${index}`, { method: "DELETE" });
      loadRecords();
    } catch (error) {
      elements.listStatus.textContent = error.message;
    }
  }
}

buttons.login.addEventListener("click", login);
buttons.createAccount.addEventListener("click", registerAccount);
buttons.menuBack.addEventListener("click", () => setView("menu"));
buttons.menuAdd.addEventListener("click", () => openForm("create"));
buttons.formBack.addEventListener("click", () => setView("menu"));
buttons.formSave.addEventListener("click", saveRecord);
buttons.listBack.addEventListener("click", () => setView("menu"));
buttons.listAdd.addEventListener("click", () => openForm("create"));
buttons.lossBack.addEventListener("click", () => setView("menu"));

menuActions.forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.action;
    if (action === "create") openForm("create");
    if (action === "list") setView("list");
    if (action === "loss") setView("loss");
  });
});
