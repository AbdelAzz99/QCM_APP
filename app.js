const builtInBanks = window.QCM_DATA ?? {};

const setupPanel = document.querySelector("#setupPanel");
const setupForm = document.querySelector("#setupForm");
const bankOptions = document.querySelector("#bankOptions");
const importBankName = document.querySelector("#importBankName");
const importCourseName = document.querySelector("#importCourseName");
const importBankFile = document.querySelector("#importBankFile");
const importFileName = document.querySelector("#importFileName");
const importBankButton = document.querySelector("#importBankButton");
const importAction = document.querySelector("#importAction");
const importStatus = document.querySelector("#importStatus");
const questionCount = document.querySelector("#questionCount");
const countHelp = document.querySelector("#countHelp");
const includeArchived = document.querySelector("#includeArchived");
const enableCoach = document.querySelector("#enableCoach");
const quizPanel = document.querySelector("#quizPanel");
const resultsPanel = document.querySelector("#resultsPanel");
const statusPill = document.querySelector("#statusPill");
const questionMeta = document.querySelector("#questionMeta");
const questionText = document.querySelector("#questionText");
const choicesNode = document.querySelector("#choices");
const skipButton = document.querySelector("#skipButton");
const explainLaterButton = document.querySelector("#explainLaterButton");
const progressBar = document.querySelector("#progressBar");
const pageTitle = document.querySelector("#pageTitle");
const scoreTitle = document.querySelector("#scoreTitle");
const scoreDetail = document.querySelector("#scoreDetail");
const reviewList = document.querySelector("#reviewList");
const restartButton = document.querySelector("#restartButton");
const apiBaseUrl = document.querySelector("#apiBaseUrl");
const apiKey = document.querySelector("#apiKey");
const apiModel = document.querySelector("#apiModel");
const apiModelPicker = document.querySelector("#apiModelPicker");
const apiModelDisplay = document.querySelector("#apiModelDisplay");
const apiModelOptions = document.querySelector("#apiModelOptions");
const apiModelToggle = document.querySelector("#apiModelToggle");
const modelStatus = document.querySelector("#modelStatus");
const resultApiBaseUrl = document.querySelector("#resultApiBaseUrl");
const resultApiKey = document.querySelector("#resultApiKey");
const resultApiModel = document.querySelector("#resultApiModel");
const resultApiModelPicker = document.querySelector("#resultApiModelPicker");
const resultApiModelDisplay = document.querySelector("#resultApiModelDisplay");
const resultApiModelOptions = document.querySelector("#resultApiModelOptions");
const resultApiModelToggle = document.querySelector("#resultApiModelToggle");
const resultModelStatus = document.querySelector("#resultModelStatus");
const aiFeedback = document.querySelector("#aiFeedback");
const aiFeedbackToggle = document.querySelector("#aiFeedbackToggle");
const aiFeedbackBody = document.querySelector("#aiFeedbackBody");
const aiFeedbackStatus = document.querySelector("#aiFeedbackStatus");
const aiFeedbackText = document.querySelector("#aiFeedbackText");
const aiFeedbackButton = document.querySelector("#aiFeedbackButton");

let banks = {};
let selectedBank = "";
let session = [];
let currentIndex = 0;
let answers = [];
let aiFeedbackGenerated = false;
let modelLoadTimer;
let modelsAreStrict = false;
let availableModels = [];
let preloadedExplanations = new Map();
let pendingExplanations = new Map();
let pendingImportRows = null;
let importValidationRun = 0;
let aiExplainAvailability = { state: "idle", message: "" };
let aiExplainAvailabilityRun = 0;

const storageKeys = {
  baseUrl: "qcm-ai-base-url",
  apiKey: "qcm-ai-api-key",
  model: "qcm-ai-model",
  archived: "qcm-archived-question-ids",
  customBanks: "qcm-custom-banks",
  hiddenBanks: "qcm-hidden-bank-ids",
};

const defaultCourseName = "Matières premières et conception durable";

function loadCustomBanks() {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKeys.customBanks) || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([, bank]) => bank?.label && Array.isArray(bank.questions)),
    );
  } catch {
    return {};
  }
}

function saveCustomBanks() {
  const customBanks = Object.fromEntries(
    Object.entries(banks).filter(([key]) => !Object.prototype.hasOwnProperty.call(builtInBanks, key)),
  );
  localStorage.setItem(storageKeys.customBanks, JSON.stringify(customBanks));
}

function cleanImportedText(value) {
  let text = String(value ?? "")
    .trim()
    .replace(/^\uFEFF/, "");

  for (let index = 0; index < 3; index += 1) {
    const trimmed = text.trim();
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    const matchingQuotes =
      (first === '"' && last === '"') ||
      (first === "“" && last === "”") ||
      (first === "„" && last === "“") ||
      (first === "‟" && last === "”") ||
      (first === "«" && last === "»") ||
      (first === "‹" && last === "›") ||
      (first === "‘" && last === "’") ||
      (first === "‚" && last === "‘") ||
      (first === "'" && last === "'");

    if (!matchingQuotes || trimmed.length < 2) break;
    text = trimmed.slice(1, -1).trim();
  }

  return text
    .replaceAll('""', '"')
    .replaceAll("“", '"')
    .replaceAll("”", '"')
    .replaceAll("„", '"')
    .replaceAll("‟", '"')
    .replaceAll("«", '"')
    .replaceAll("»", '"')
    .replaceAll("‹", "'")
    .replaceAll("›", "'")
    .replaceAll("‘", "'")
    .replaceAll("’", "'")
    .replaceAll("‚", "'");
}

function normalizeBankContent(bank) {
  return {
    ...bank,
    label: cleanImportedText(bank.label),
    courseName: cleanImportedText(bank.courseName),
    questions: (bank.questions || []).map((question) => ({
      ...question,
      question: cleanImportedText(question.question),
      answerExplanation: cleanImportedText(question.answerExplanation),
      choices: (question.choices || []).map(cleanImportedText),
    })),
  };
}

function hiddenBankIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(storageKeys.hiddenBanks) || "[]"));
  } catch {
    return new Set();
  }
}

function saveHiddenBankIds(ids) {
  localStorage.setItem(storageKeys.hiddenBanks, JSON.stringify([...ids]));
}

function refreshBanks(preferredBank = selectedBank) {
  const hiddenIds = hiddenBankIds();
  banks = Object.fromEntries(
    Object.entries({ ...builtInBanks, ...loadCustomBanks() })
      .filter(([key]) => !hiddenIds.has(key))
      .map(([key, bank]) => [
        key,
        {
          ...normalizeBankContent(bank),
          courseName:
            cleanImportedText(bank.courseName) ||
            (["petit", "grand"].includes(key) || ["petitqcm.xlsx", "grandqcm.xlsx"].includes(bank.source) ? defaultCourseName : "Cours non précisé"),
        },
      ]),
  );
  selectedBank = banks[preferredBank] ? preferredBank : Object.keys(banks)[0] || "";
}

function bankCourseName(bank) {
  return bank?.courseName?.trim() || "Cours non précisé";
}

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderMathExpression(value) {
  let expression = String(value)
    .replace(/\\text\{([^}]+)\}/g, "$1")
    .replace(/\\mathrm\{([^}]+)\}/g, "$1")
    .replace(/\\bar\{([^}]+)\}/g, "$1\u0304")
    .replace(/\\dot\{([^}]+)\}/g, "$1\u0307")
    .replace(/\\hat\{([^}]+)\}/g, "$1\u0302")
    .replace(/\\rightarrow/g, "→")
    .replace(/\\leftarrow/g, "←")
    .replace(/\\leftrightarrow/g, "↔")
    .replace(/\\rightleftharpoons/g, "⇌")
    .replace(/\\leftrightharpoons/g, "⇌")
    .replace(/\\Delta/g, "Δ")
    .replace(/\\Phi/g, "Φ")
    .replace(/\\tau/g, "τ")
    .replace(/\\omega/g, "ω")
    .replace(/\\theta/g, "θ")
    .replace(/\\phi/g, "φ")
    .replace(/\\pi/g, "π")
    .replace(/\\infty/g, "∞")
    .replace(/\\ge/g, "≥")
    .replace(/\\le/g, "≤")
    .replace(/\\sum/g, "Σ")
    .replace(/\\int/g, "∫")
    .replace(/\\angle/g, "∠")
    .replace(/\\cdot/g, "·")
    .replace(/\\times/g, "×")
    .replace(/\\,/g, " ");

  expression = escapeHtml(expression)
    .replace(/_\{([^}]+)\}/g, "<sub>$1</sub>")
    .replace(/\^\{([^}]+)\}/g, "<sup>$1</sup>")
    .replace(/_([A-Za-z0-9+\-]+)/g, "<sub>$1</sub>")
    .replace(/\^([A-Za-z0-9+\-]+)/g, "<sup>$1</sup>");

  return `<span class="math-inline">${expression}</span>`;
}

function sanitizeMarkdownHtml(html) {
  if (!window.DOMPurify) return html;

  return window.DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "a",
      "blockquote",
      "br",
      "code",
      "div",
      "em",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "hr",
      "li",
      "ol",
      "p",
      "pre",
      "span",
      "strong",
      "sub",
      "sup",
      "table",
      "tbody",
      "td",
      "th",
      "thead",
      "tr",
      "ul",
    ],
    ALLOWED_ATTR: ["class", "href", "rel", "target"],
  });
}

function extractMathTokens(value) {
  const formulas = [];
  const text = String(value || "").replace(/(\$\$[\s\S]+?\$\$|\\\([\s\S]+?\\\)|\$[^$\n]+\$)/g, (match) => {
    let displayMode = false;
    let formula = match;

    if (match.startsWith("$$") && match.endsWith("$$")) {
      displayMode = true;
      formula = match.slice(2, -2);
    } else if (match.startsWith("\\(") && match.endsWith("\\)")) {
      formula = match.slice(2, -2);
    } else if (match.startsWith("$") && match.endsWith("$")) {
      formula = match.slice(1, -1);
    }

    const token = `@@QCM_MATH_${formulas.length}@@`;
    formulas.push({ formula, displayMode });
    return token;
  });

  return { text, formulas };
}

function renderMathToken({ formula, displayMode }) {
  if (window.katex?.renderToString) {
    return window.katex.renderToString(formula, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  }

  return renderMathExpression(formula);
}

function restoreMathTokens(html, formulas) {
  return html.replace(/@@QCM_MATH_(\d+)@@/g, (_, index) => {
    const token = formulas[Number(index)];
    return token ? renderMathToken(token) : "";
  });
}

function configureMarked() {
  if (!window.marked) return;

  window.marked.use({
    async: false,
    breaks: true,
    gfm: true,
  });
}

function renderInlineMarkdownFallback(value) {
  const chunks = String(value).split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\))/g);

  return chunks
    .map((chunk) => {
      if (chunk.startsWith("$$") && chunk.endsWith("$$")) {
        return renderMathExpression(chunk.slice(2, -2));
      }

      if (chunk.startsWith("$") && chunk.endsWith("$")) {
        return renderMathExpression(chunk.slice(1, -1));
      }

      if (chunk.startsWith("\\(") && chunk.endsWith("\\)")) {
        return renderMathExpression(chunk.slice(2, -2));
      }

      return escapeHtml(chunk)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/\^\{([^}]+)\}/g, "<sup>$1</sup>")
        .replace(/\^([A-Za-z0-9+\-]+)/g, "<sup>$1</sup>");
    })
    .join("");
}

function renderInlineMarkdown(value) {
  const { text, formulas } = extractMathTokens(cleanImportedText(value));
  formulas.forEach((formula) => {
    formula.displayMode = false;
  });

  if (window.marked?.parseInline) {
    configureMarked();
    const html = window.marked.parseInline(text);
    return restoreMathTokens(sanitizeMarkdownHtml(html), formulas);
  }

  return renderInlineMarkdownFallback(value);
}

function normalizeHeader(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function choiceLabel(index) {
  let value = index + 1;
  let label = "";
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
}

function renderMarkdownFallback(value) {
  const lines = cleanImportedText(value).replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let paragraph = [];
  let list = [];
  let orderedList = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    html.push(`<p>${renderInlineMarkdown(paragraph.join(" "))}</p>`);
    paragraph = [];
  };

  const flushList = () => {
    if (!list.length) return;
    html.push(`<ul>${list.map((item) => `<li>${renderInlineMarkdown(item)}</li>`).join("")}</ul>`);
    list = [];
  };

  const flushOrderedList = () => {
    if (!orderedList.length) return;
    html.push(`<ol>${orderedList.map((item) => `<li>${renderInlineMarkdown(item)}</li>`).join("")}</ol>`);
    orderedList = [];
  };

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    const listMatch = line.match(/^[-*]\s+(.+)$/);
    const orderedMatch = line.match(/^\d+\.\s+(.+)$/);
    const headingMatch = line.match(/^(#{2,4})\s+(.+)$/);

    if (!line) {
      flushParagraph();
      flushList();
      flushOrderedList();
      return;
    }

    if (headingMatch) {
      flushParagraph();
      flushList();
      flushOrderedList();
      const level = Math.min(headingMatch[1].length, 4);
      html.push(`<h${level}>${renderInlineMarkdown(headingMatch[2])}</h${level}>`);
      return;
    }

    if (listMatch) {
      flushParagraph();
      flushOrderedList();
      list.push(listMatch[1]);
      return;
    }

    if (orderedMatch) {
      flushParagraph();
      flushList();
      orderedList.push(orderedMatch[1]);
      return;
    }

    flushList();
    flushOrderedList();
    paragraph.push(line);
  });

  flushParagraph();
  flushList();
  flushOrderedList();
  return html.join("");
}

function renderMarkdown(value) {
  const { text, formulas } = extractMathTokens(cleanImportedText(value));

  if (window.marked?.parse) {
    configureMarked();
    const html = window.marked.parse(text);
    return restoreMathTokens(sanitizeMarkdownHtml(html), formulas);
  }

  return renderMarkdownFallback(value);
}

function setMarkdown(node, value) {
  node.innerHTML = renderMarkdown(value);
}

function explanationOutputForQuestion(questionId) {
  return reviewList.querySelector(`[data-question-id="${CSS.escape(questionId)}"] .ai-explanation-text`);
}

function showExplanationBubbleForQuestion(questionId, streaming = false) {
  const item = reviewList.querySelector(`[data-question-id="${CSS.escape(questionId)}"]`);
  if (!item) return null;
  const bubble = item.querySelector(".ai-bubble");
  bubble.classList.remove("hidden");
  bubble.classList.toggle("streaming", streaming);
  return bubble.querySelector(".ai-explanation-text");
}

function setExplainButtonPending(questionId, pending) {
  const button = reviewList.querySelector(`[data-question-id="${CSS.escape(questionId)}"] .explain-button`);
  if (!button) return;
  button.disabled = pending;
  const usesAi = button.dataset.source === "ai";
  const icon = usesAi ? "✨" : "📘";
  button.textContent = pending ? `${icon} Génération...` : `${icon} Explain`;
}

function setAiFeedbackExpanded(expanded) {
  aiFeedbackBody.classList.toggle("hidden", !expanded);
  aiFeedbackToggle.setAttribute("aria-expanded", String(expanded));
}

function setAiFeedbackState(state, statusText, expanded = false) {
  aiFeedback.dataset.state = state;
  aiFeedbackStatus.textContent = statusText;
  setAiFeedbackExpanded(expanded);
}

function archivedQuestionIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(storageKeys.archived) || "[]"));
  } catch {
    return new Set();
  }
}

function saveArchivedQuestionIds(ids) {
  localStorage.setItem(storageKeys.archived, JSON.stringify([...ids]));
}

function isQuestionArchived(question) {
  return archivedQuestionIds().has(question.id);
}

function archiveQuestion(question) {
  const ids = archivedQuestionIds();
  ids.add(question.id);
  saveArchivedQuestionIds(ids);
  clampCount();
}

function archiveQuestions(questions) {
  const ids = archivedQuestionIds();
  questions.forEach((question) => ids.add(question.id));
  saveArchivedQuestionIds(ids);
  clampCount();
}

function availableQuestionsForSelectedBank() {
  const questions = banks[selectedBank]?.questions ?? [];
  if (includeArchived.checked) return questions;
  const archivedIds = archivedQuestionIds();
  return questions.filter((question) => !archivedIds.has(question.id));
}

function authHeaders() {
  const key = apiKey.value.trim();
  return key ? { Authorization: `Bearer ${key}` } : {};
}

function setModelStatus(message) {
  modelStatus.textContent = message;
  resultModelStatus.textContent = message;
}

function setModelOptions(models, selectedModel, strict = false) {
  const cleanModels = [...new Set(models.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const preferred = selectedModel || apiModel.value || localStorage.getItem(storageKeys.model) || cleanModels[0] || "gpt-4o-mini";
  const selected = strict && cleanModels.length && !cleanModels.includes(preferred) ? cleanModels[0] : preferred;
  modelsAreStrict = strict;
  availableModels = strict ? cleanModels : [];

  if (!strict && !cleanModels.includes(selected)) {
    cleanModels.unshift(selected);
  }

  apiModel.value = selected;
  resultApiModel.value = selected;
  apiModelDisplay.textContent = selected;
  resultApiModelDisplay.textContent = selected;
  renderModelMenus();
}

function renderModelMenus() {
  [
    [apiModelPicker, apiModelDisplay],
    [resultApiModelPicker, resultApiModelDisplay],
  ].forEach(([picker, display]) => {
    picker.classList.toggle("selection-mode", availableModels.length > 0);
    display.classList.toggle("hidden", availableModels.length === 0);
  });

  [
    [apiModelOptions, apiModelToggle],
    [resultApiModelOptions, resultApiModelToggle],
  ].forEach(([menu, toggle]) => {
    menu.innerHTML = "";
    toggle.classList.toggle("hidden", availableModels.length === 0);
    menu.classList.add("hidden");

    availableModels.forEach((model) => {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "model-option";
      option.textContent = model;
      option.addEventListener("click", () => {
        apiModel.value = model;
        resultApiModel.value = model;
        apiModelDisplay.textContent = model;
        resultApiModelDisplay.textContent = model;
        saveAiSettings();
        closeModelMenus();
      });
      menu.append(option);
    });
  });
}

function closeModelMenus() {
  apiModelOptions.classList.add("hidden");
  resultApiModelOptions.classList.add("hidden");
}

function toggleModelMenu(menu) {
  if (!availableModels.length) return;
  const shouldOpen = menu.classList.contains("hidden");
  closeModelMenus();
  menu.classList.toggle("hidden", !shouldOpen);
}

function loadAiSettings() {
  const baseUrl = localStorage.getItem(storageKeys.baseUrl) || "https://api.openai.com/v1";
  const key = localStorage.getItem(storageKeys.apiKey) || "";
  const model = localStorage.getItem(storageKeys.model) || "gpt-4o-mini";
  [apiBaseUrl, resultApiBaseUrl].forEach((input) => {
    input.value = baseUrl;
  });
  [apiKey, resultApiKey].forEach((input) => {
    input.value = key;
  });
  setModelOptions([model], model);
}

function saveAiSettings() {
  localStorage.setItem(storageKeys.baseUrl, apiBaseUrl.value.trim() || "https://api.openai.com/v1");
  localStorage.setItem(storageKeys.apiKey, apiKey.value.trim());
  localStorage.setItem(storageKeys.model, apiModel.value.trim() || "gpt-4o-mini");
  updateAiButtonState();
}

function syncAiSettingsFrom(input) {
  if (input === resultApiBaseUrl) apiBaseUrl.value = resultApiBaseUrl.value;
  if (input === resultApiKey) apiKey.value = resultApiKey.value;
  if (input === resultApiModel) apiModel.value = resultApiModel.value;
  if (input === apiBaseUrl) resultApiBaseUrl.value = apiBaseUrl.value;
  if (input === apiKey) resultApiKey.value = apiKey.value;
  if (input === apiModel) resultApiModel.value = apiModel.value;
  apiModelDisplay.textContent = apiModel.value;
  resultApiModelDisplay.textContent = resultApiModel.value;
  if ((input === apiModel || input === resultApiModel) && modelsAreStrict) {
    if (availableModels.length && !availableModels.includes(input.value)) {
      const currentMenu = input === apiModel ? apiModelOptions : resultApiModelOptions;
      setModelOptions(availableModels, input.value, true);
      currentMenu.classList.remove("hidden");
    }
  }
  saveAiSettings();

  if (input === apiBaseUrl || input === resultApiBaseUrl || input === apiKey || input === resultApiKey) {
    scheduleModelLoad();
  }
}

function hasAiSettings() {
  return Boolean(apiBaseUrl.value.trim() && apiModel.value.trim());
}

function currentQuestionNeedsAiExplanation() {
  const question = session[currentIndex];
  return Boolean(question && !question.answerExplanation?.trim());
}

function activeCourseName() {
  return session[0]?.courseName || bankCourseName(banks[selectedBank]);
}

function updateAiButtonState() {
  aiFeedbackButton.disabled = !enableCoach.checked || !hasAiSettings();
}

function formatNetworkError(error, baseUrl) {
  const message = error?.message || String(error);
  const isFilePage = window.location.protocol === "file:";

  if (/load failed|failed to fetch|networkerror|fetch/i.test(message)) {
    return [
      "Impossible de joindre l'API IA depuis le navigateur.",
      isFilePage
        ? "Tu es encore sur file://. Beaucoup de serveurs IA locaux refusent cette origine navigateur, même quand l'URL, la clé et le modèle sont corrects."
        : "Cause probable: endpoint indisponible, CORS encore bloqué, ou URL de base incorrecte.",
      isFilePage
        ? "Ouvre l'app via http://localhost:8000 puis relance la génération."
        : "Vérifie que ton serveur IA autorise CORS pour l'origine de cette page.",
    ].join("\n\n");
  }

  return message;
}

async function askAiStream(messages, onToken) {
  saveAiSettings();
  if (!hasAiSettings()) {
    throw new Error("Ajoute une URL provider et un modèle dans les réglages IA.");
  }

  const baseUrl = apiBaseUrl.value.trim().replace(/\/$/, "");
  let response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify({
        model: apiModel.value.trim(),
        temperature: 0.35,
        stream: true,
        messages,
      }),
    });
  } catch (error) {
    throw new Error(formatNetworkError(error, baseUrl));
  }

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Erreur IA ${response.status}: ${detail.slice(0, 220)}`);
  }

  if (!response.body) {
    throw new Error("Le navigateur ne peut pas lire le flux de réponse IA.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() || "";

    for (const event of events) {
      const dataLines = event
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim());

      for (const data of dataLines) {
        if (!data || data === "[DONE]") continue;
        let payload;
        try {
          payload = JSON.parse(data);
        } catch {
          continue;
        }
        const token = payload.choices?.[0]?.delta?.content ?? payload.choices?.[0]?.message?.content ?? "";
        if (!token) continue;
        content += token;
        onToken(content, token);
      }
    }
  }

  if (!content.trim()) {
    throw new Error("Réponse IA vide.");
  }
  return content.trim();
}

function scheduleModelLoad() {
  window.clearTimeout(modelLoadTimer);
  modelLoadTimer = window.setTimeout(loadProviderModels, 350);
}

async function loadProviderModels() {
  const baseUrl = apiBaseUrl.value.trim().replace(/\/$/, "");
  if (!baseUrl) {
    modelsAreStrict = false;
    availableModels = [];
    renderModelMenus();
    setModelStatus("Indique une URL provider pour charger les modèles disponibles.");
    return;
  }

  setModelStatus("Chargement des modèles...");

  try {
    const response = await fetch(`${baseUrl}/models`, {
      method: "GET",
      headers: authHeaders(),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Erreur modèles ${response.status}: ${detail.slice(0, 160)}`);
    }

    const payload = await response.json();
    const models = Array.isArray(payload.data)
      ? payload.data.map((model) => model.id || model.name).filter(Boolean)
      : [];

    if (!models.length) {
      throw new Error("Aucun modèle trouvé dans la réponse /models.");
    }

    setModelOptions(models, localStorage.getItem(storageKeys.model), true);
    saveAiSettings();
    setModelStatus(`${models.length} modèle${models.length > 1 ? "s" : ""} disponible${models.length > 1 ? "s" : ""}.`);
  } catch (error) {
    modelsAreStrict = false;
    availableModels = [];
    renderModelMenus();
    setModelStatus(`${formatNetworkError(error, baseUrl)}\n\nTu peux écrire un nom de modèle custom manuellement.`);
  }
}

async function checkAiExplainAvailability() {
  const run = ++aiExplainAvailabilityRun;

  if (!session.some((question) => !question.answerExplanation?.trim())) {
    aiExplainAvailability = { state: "unused", message: "" };
    updateExplainLaterButton();
    return;
  }

  if (!enableCoach.checked) {
    aiExplainAvailability = { state: "error", message: "Coach IA désactivé pour cette session." };
    updateExplainLaterButton();
    return;
  }

  if (!hasAiSettings()) {
    aiExplainAvailability = { state: "error", message: "Ajoute une URL provider et un modèle dans les réglages IA." };
    updateExplainLaterButton();
    return;
  }

  aiExplainAvailability = { state: "checking", message: "Vérification du serveur IA..." };
  updateExplainLaterButton();

  const baseUrl = apiBaseUrl.value.trim().replace(/\/$/, "");
  try {
    const response = await fetch(`${baseUrl}/models`, {
      method: "GET",
      headers: authHeaders(),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Erreur modèles ${response.status}: ${detail.slice(0, 160)}`);
    }

    if (run !== aiExplainAvailabilityRun) return;
    aiExplainAvailability = { state: "ready", message: "Serveur IA disponible." };
  } catch (error) {
    if (run !== aiExplainAvailabilityRun) return;
    aiExplainAvailability = { state: "error", message: formatNetworkError(error, baseUrl) };
  }

  updateExplainLaterButton();
}

function setImportStatus(message, type = "neutral") {
  importStatus.textContent = message;
  importStatus.dataset.type = type;
}

function importProblems(extraProblem = "") {
  const problems = [];
  if (!importBankName.value.trim()) problems.push("nom du QCM manquant");
  if (!importCourseName.value.trim()) problems.push("cours associé manquant");
  if (!importBankFile.files?.[0]) problems.push("fichier CSV ou Excel manquant");
  if (importBankFile.files?.[0] && !pendingImportRows && !extraProblem) problems.push("format pas encore vérifié");
  if (extraProblem) problems.push(extraProblem);
  return problems;
}

function updateImportButtonState(extraProblem = "") {
  const problems = importProblems(extraProblem);
  const message = problems.length ? `Impossible d'ajouter: ${problems.join(", ")}.` : "Prêt à importer.";
  importBankButton.disabled = problems.length > 0;
  importBankButton.title = message;
  importAction.title = message;
}

async function validateImportFile() {
  const run = ++importValidationRun;
  const file = importBankFile.files?.[0];
  pendingImportRows = null;
  importFileName.textContent = file ? file.name : "Aucun fichier choisi";

  if (!file) {
    setImportStatus("", "neutral");
    updateImportButtonState();
    return;
  }

  setImportStatus("Vérification du format...", "neutral");
  updateImportButtonState("format en cours de vérification");

  try {
    const rows = await readImportedRows(file);
    const questions = normalizeImportedQuestions(rows, "preview");
    if (run !== importValidationRun) return;
    pendingImportRows = rows;
    setImportStatus(`${questions.length} question${questions.length > 1 ? "s" : ""} détectée${questions.length > 1 ? "s" : ""}.`, "success");
    updateImportButtonState();
  } catch (error) {
    if (run !== importValidationRun) return;
    setImportStatus(error.message, "error");
    updateImportButtonState(error.message);
  }
}

function detectCsvDelimiter(text) {
  const header = text.split(/\r?\n/, 1)[0] || "";
  const commaCount = (header.match(/,/g) || []).length;
  const semicolonCount = (header.match(/;/g) || []).length;
  return semicolonCount > commaCount ? ";" : ",";
}

function parseCsv(text) {
  const delimiter = detectCsvDelimiter(text);
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      cell += '"';
      index += 1;
      continue;
    }

    if (char === '"' && !inQuotes && !cell.trim()) {
      inQuotes = true;
      continue;
    }

    if (char === '"' && inQuotes) {
      inQuotes = false;
      continue;
    }

    if (char === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
      continue;
    }

    cell += char;
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function rowsToObjects(rows) {
  if (rows.length < 2) {
    throw new Error("Le fichier doit contenir une ligne d'en-tête et au moins une question.");
  }

  const headers = rows[0].map((header) => String(header).trim().toLowerCase());
  const required = ["number", "question", "choice1", "choice2", "choice3", "choice4", "answer"];
  const missing = required.filter((column) => !headers.includes(column));
  if (missing.length) {
    throw new Error(`Colonnes manquantes: ${missing.join(", ")}.`);
  }

  return rows.slice(1).map((row) => {
    const object = {};
    headers.forEach((header, index) => {
      object[header] = String(row[index] ?? "").trim();
    });
    return object;
  });
}

function expectedImportFormatError(rows) {
  const detected = (rows[0] || []).filter(Boolean).join(", ");
  return [
    "Colonnes attendues: Question, Index Réponse, Explication Réponse, Choix 1, Choix 2, ...",
    "Sans ligne d'en-tête, l'ordre doit être exactement le même: question, index, explication, puis les choix.",
    detected ? `Colonnes détectées: ${detected}` : "Aucune colonne détectée.",
  ].join("\n\n");
}

function normalizeImportedQuestions(rows, bankKey) {
  const headers = rows[0].map(normalizeHeader);
  const newFormat = ["question", "index reponse", "explication reponse"].every((column, index) => headers[index] === column);
  const headerlessNewFormat = looksLikeHeaderlessNewFormat(rows[0]);
  const legacyFormat = ["number", "question", "choice1", "choice2", "choice3", "choice4", "answer"].every((column) => headers.includes(column));

  if (!newFormat && !headerlessNewFormat && !legacyFormat) {
    throw new Error(expectedImportFormatError(rows));
  }

  const questions = newFormat
    ? normalizeNewFormatQuestions(rows, bankKey)
    : headerlessNewFormat
      ? normalizeHeaderlessNewFormatQuestions(rows, bankKey)
      : normalizeLegacyImportedQuestions(rows, bankKey);

  if (!questions.length) {
    throw new Error("Aucune question valide trouvée. Vérifie que l'index de réponse pointe vers un choix existant.");
  }

  return questions;
}

function looksLikeHeaderlessNewFormat(row = []) {
  const answerIndex = Number(String(row[1] || "").trim());
  return Boolean(String(row[0] || "").trim() && Number.isInteger(answerIndex) && answerIndex >= 1 && row.length >= 5);
}

function normalizeNewFormatQuestions(rows, bankKey) {
  const headers = rows[0].map(normalizeHeader);
  const choiceColumns = headers
    .map((header, index) => ({ header, index }))
    .filter(({ header }) => /^choix\s*\d+$/.test(header))
    .sort((left, right) => Number(left.header.match(/\d+/)?.[0] || 0) - Number(right.header.match(/\d+/)?.[0] || 0));

  if (choiceColumns.length < 2) {
    throw new Error("Ajoute au moins deux colonnes de choix: Choix 1, Choix 2, etc.");
  }

  return rows
    .slice(1)
    .map((row, index) => {
      const number = index + 1;
      const question = cleanImportedText(row[0]);
      const answerIndex = Number(cleanImportedText(row[1])) - 1;
      const answerExplanation = cleanImportedText(row[2]);
      const choices = choiceColumns
        .map(({ index: columnIndex }) => cleanImportedText(row[columnIndex]))
        .filter(Boolean);

      if (!question || choices.length < 2 || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= choices.length) {
        return null;
      }

      return {
        id: `${bankKey}-${number}`,
        number,
        question,
        choices,
        answerIndex,
        answerExplanation,
      };
    })
    .filter(Boolean);
}

function normalizeHeaderlessNewFormatQuestions(rows, bankKey) {
  return rows
    .map((row, index) => {
      const number = index + 1;
      const question = cleanImportedText(row[0]);
      const answerIndex = Number(cleanImportedText(row[1])) - 1;
      const answerExplanation = cleanImportedText(row[2]);
      const choices = row.slice(3).map(cleanImportedText).filter(Boolean);

      if (!question || choices.length < 2 || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= choices.length) {
        return null;
      }

      return {
        id: `${bankKey}-${number}`,
        number,
        question,
        choices,
        answerIndex,
        answerExplanation,
      };
    })
    .filter(Boolean);
}

function normalizeLegacyImportedQuestions(rows, bankKey) {
  const objects = rowsToObjects(rows);
  return objects
    .map((row, index) => {
      const number = row.number || String(index + 1);
      const choices = [row.choice1, row.choice2, row.choice3, row.choice4].map(cleanImportedText);
      const answerIndex = Number(row.answer) - 1;

      if (!row.question || choices.some((choice) => !choice) || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= choices.length) {
        return null;
      }

      return {
        id: `${bankKey}-${String(number).replace(/[^a-z0-9_-]+/gi, "-")}-${index + 1}`,
        number,
        question: cleanImportedText(row.question),
        choices,
        answerIndex,
        answerExplanation: cleanImportedText(row.explanation),
      };
    })
    .filter(Boolean);
}

async function readImportedRows(file) {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (extension === "csv") {
    return parseCsv(await file.text());
  }

  if (["xlsx", "xls"].includes(extension)) {
    if (!window.XLSX) {
      await loadXlsxLibrary();
    }
    if (!window.XLSX) {
      throw new Error("Lecture Excel indisponible. Vérifie ta connexion pour charger le parseur Excel, ou utilise un CSV.");
    }
    const workbook = window.XLSX.read(await file.arrayBuffer(), { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
  }

  throw new Error("Format non reconnu. Utilise un fichier .csv, .xlsx ou .xls.");
}

function loadXlsxLibrary() {
  return new Promise((resolve) => {
    const existingScript = document.querySelector('script[src*="xlsx.full.min.js"]');
    if (!existingScript) {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
      script.onload = resolve;
      script.onerror = resolve;
      document.head.append(script);
      return;
    }

    if (window.XLSX) {
      resolve();
      return;
    }

    existingScript.addEventListener("load", resolve, { once: true });
    existingScript.addEventListener("error", resolve, { once: true });
    window.setTimeout(resolve, 2500);
  });
}

async function importQuestionBank() {
  const name = importBankName.value.trim();
  const courseName = importCourseName.value.trim();
  const file = importBankFile.files?.[0];
  updateImportButtonState();

  if (!name) {
    setImportStatus("Donne un nom à ce QCM avant de l'ajouter.", "error");
    importBankName.focus();
    return;
  }

  if (!courseName) {
    setImportStatus("Indique le nom du cours associé à ce QCM.", "error");
    importCourseName.focus();
    return;
  }

  if (!file) {
    setImportStatus("Sélectionne un fichier CSV ou Excel.", "error");
    importBankFile.focus();
    return;
  }

  importBankButton.disabled = true;
  setImportStatus("Import en cours...", "neutral");

  try {
    const bankKey = `custom-${Date.now()}`;
    const rows = pendingImportRows || (await readImportedRows(file));
    const questions = normalizeImportedQuestions(rows, bankKey);
    banks[bankKey] = {
      label: name,
      courseName,
      source: file.name,
      questions,
    };
    saveCustomBanks();
    selectedBank = bankKey;
    renderBankOptions();
    importBankName.value = "";
    importCourseName.value = "";
    importBankFile.value = "";
    importFileName.textContent = "Aucun fichier choisi";
    pendingImportRows = null;
    setImportStatus(`${questions.length} question${questions.length > 1 ? "s" : ""} ajoutée${questions.length > 1 ? "s" : ""} dans "${name}".`, "success");
    updateImportButtonState();
  } catch (error) {
    setImportStatus(error.message, "error");
    updateImportButtonState(error.message);
  }
}

function clampCount() {
  const total = banks[selectedBank]?.questions.length ?? 0;
  const archivedIds = archivedQuestionIds();
  const archivedCount = (banks[selectedBank]?.questions ?? []).filter((question) => archivedIds.has(question.id)).length;
  const max = availableQuestionsForSelectedBank().length;
  questionCount.max = String(max);
  questionCount.disabled = max === 0;
  questionCount.value = String(max === 0 ? 0 : Math.min(Math.max(Number(questionCount.value) || 1, 1), max));
  countHelp.textContent = includeArchived.checked
    ? `${total} questions disponibles, dont ${archivedCount} archivée${archivedCount > 1 ? "s" : ""}`
    : `${max} questions disponibles sur ${total}, ${archivedCount} archivée${archivedCount > 1 ? "s" : ""}`;
}

function deleteQuestionBank(key) {
  const bank = banks[key];
  if (!bank) return;

  const confirmed = window.confirm(`Supprimer "${bank.label}" de la liste des QCM ?`);
  if (!confirmed) return;

  if (Object.prototype.hasOwnProperty.call(builtInBanks, key)) {
    const hiddenIds = hiddenBankIds();
    hiddenIds.add(key);
    saveHiddenBankIds(hiddenIds);
  } else {
    delete banks[key];
    saveCustomBanks();
  }

  refreshBanks(key === selectedBank ? "" : selectedBank);
  renderBankOptions();
}

function renderBankOptions() {
  bankOptions.innerHTML = "";
  Object.entries(banks).forEach(([key, bank], index) => {
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "bank";
    input.id = `bank-${key}`;
    input.value = key;
    input.checked = key === selectedBank || (!selectedBank && index === 0);

    const label = document.createElement("label");
    const courseName = bankCourseName(bank);
    label.htmlFor = input.id;
    label.innerHTML = `
      <button class="delete-bank-button" type="button" aria-label="Supprimer ${escapeHtml(bank.label)}" title="Supprimer ce QCM">🗑</button>
      <strong>${escapeHtml(bank.label)}</strong>
      <span>${escapeHtml(courseName)}</span>
      <span>${bank.questions.length} questions</span>
    `;
    label.querySelector(".delete-bank-button").addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      deleteQuestionBank(key);
    });

    input.addEventListener("change", () => {
      selectedBank = key;
      clampCount();
    });

    bankOptions.append(input, label);
  });
  clampCount();
}

function startSession(event) {
  event.preventDefault();
  saveAiSettings();
  const bank = banks[selectedBank];
  const availableQuestions = availableQuestionsForSelectedBank();
  const total = Math.min(Number(questionCount.value), availableQuestions.length);
  if (total < 1) return;
  session = shuffle(availableQuestions).slice(0, total).map((question) => {
    const courseName = bankCourseName(bank);
    const choices = shuffle(
      question.choices.map((text, originalIndex) => ({
        text,
        originalIndex,
      })),
    );
    return { ...question, courseName, shuffledChoices: choices };
  });

  currentIndex = 0;
  answers = [];
  preloadedExplanations = new Map();
  pendingExplanations = new Map();
  aiExplainAvailability = { state: "idle", message: "" };
  aiFeedbackGenerated = false;
  setAiFeedbackState("idle", "Replié", false);
  setupPanel.classList.add("hidden");
  resultsPanel.classList.add("hidden");
  quizPanel.classList.remove("hidden");
  pageTitle.textContent = "Entraînement QCM";
  statusPill.classList.remove("hidden");
  statusPill.textContent = bankCourseName(bank);
  renderQuestion();
  checkAiExplainAvailability();
}

function renderQuestion() {
  const question = session[currentIndex];
  const progress = currentIndex / session.length;
  progressBar.style.width = `${progress * 100}%`;
  questionMeta.textContent = `Question ${currentIndex + 1}/${session.length} • n°${question.number}`;
  questionText.innerHTML = renderInlineMarkdown(question.question);

  choicesNode.innerHTML = "";
  question.shuffledChoices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-button";
    button.innerHTML = `<span>${choiceLabel(index)}</span><strong>${renderInlineMarkdown(choice.text)}</strong>`;
    button.addEventListener("click", () => answerQuestion(choice));
    choicesNode.append(button);
  });
  updateExplainLaterButton();
}

function answerQuestion(choice) {
  const question = session[currentIndex];
  const selectedIndex = choice ? choice.originalIndex : null;
  answers.push({
    question,
    selectedIndex,
    correctIndex: question.answerIndex,
    isSkipped: selectedIndex === null,
    isCorrect: selectedIndex === question.answerIndex,
  });

  currentIndex += 1;
  if (currentIndex >= session.length) {
    showResults();
  } else {
    renderQuestion();
  }
}

function computeScore(results) {
  const total = results.length;
  const correct = results.filter((answer) => answer.isCorrect).length;
  const incorrect = results.filter((answer) => !answer.isCorrect && !answer.isSkipped).length;
  const skipped = results.filter((answer) => answer.isSkipped).length;
  const rawWeightedScore = correct - incorrect * 0.33;
  const weightedScore = Math.max(0, rawWeightedScore);
  const score20 = total > 0 ? (weightedScore / total) * 20 : 0;

  return {
    total,
    correct,
    incorrect,
    skipped,
    rawWeightedScore,
    weightedScore,
    score20,
  };
}

function updateExplainLaterButton() {
  const question = session[currentIndex];
  if (!question || !currentQuestionNeedsAiExplanation()) {
    explainLaterButton.classList.add("hidden");
    explainLaterButton.disabled = true;
    explainLaterButton.title = "";
    return;
  }

  explainLaterButton.classList.remove("hidden");

  if (preloadedExplanations.has(question.id)) {
    explainLaterButton.disabled = true;
    explainLaterButton.textContent = "✨ Explication prête";
    explainLaterButton.title = "Cette explication sera affichée dans le résumé.";
    return;
  }

  if (pendingExplanations.has(question.id)) {
    explainLaterButton.disabled = true;
    explainLaterButton.textContent = "✨ Génération...";
    explainLaterButton.title = "L'IA prépare l'explication pour le résumé.";
    return;
  }

  if (aiExplainAvailability.state === "checking") {
    explainLaterButton.disabled = true;
    explainLaterButton.textContent = "✨ Vérification...";
    explainLaterButton.title = aiExplainAvailability.message;
    return;
  }

  if (aiExplainAvailability.state === "error") {
    explainLaterButton.disabled = true;
    explainLaterButton.textContent = "✨ Explain later";
    explainLaterButton.title = aiExplainAvailability.message;
    return;
  }

  explainLaterButton.disabled = false;
  explainLaterButton.textContent = "✨ Explain later";
  explainLaterButton.title = "Préparer une explication IA pour le résumé.";
}

function showResults() {
  const score = computeScore(answers);
  const wrongAnswers = answers.filter((answer) => !answer.isCorrect && !answer.isSkipped);
  const skippedAnswers = answers.filter((answer) => answer.isSkipped);
  const correctAnswers = answers.filter((answer) => answer.isCorrect);

  quizPanel.classList.add("hidden");
  resultsPanel.classList.remove("hidden");
  pageTitle.textContent = "Correction";
  statusPill.classList.add("hidden");
  progressBar.style.width = "100%";
  resultsPanel.dataset.result = resultLevel(score.score20);
  scoreTitle.textContent = `${score.score20.toFixed(1)}/20`;
  scoreDetail.textContent = "";
  setMarkdown(
    aiFeedbackText,
    enableCoach.checked && hasAiSettings()
      ? "Processing..."
      : enableCoach.checked
        ? "Ajoute une URL provider et choisis un modèle dans les réglages ci-dessus pour générer un feedback personnalisé."
        : "Coach IA désactivé pour cette session.",
  );
  setAiFeedbackState(
    enableCoach.checked && hasAiSettings() ? "loading" : enableCoach.checked ? "needs-settings" : "disabled",
    enableCoach.checked && hasAiSettings() ? "Processing" : enableCoach.checked ? "Configuration requise" : "Désactivé",
    false,
  );
  updateAiButtonState();

  reviewList.innerHTML = "";
  renderReviewGroup("Incorrect", wrongAnswers);
  renderReviewGroup("Abstention", skippedAnswers);
  renderReviewGroup("Correct", correctAnswers);

  if (enableCoach.checked && hasAiSettings()) {
    generateSessionFeedback();
  }
}

function resultLevel(average) {
  if (average < 10) return "low";
  if (average < 14) return "medium";
  if (average < 17) return "good";
  return "excellent";
}

function renderReviewGroup(title, group) {
  if (group.length === 0) return;

  const heading = document.createElement("div");
  heading.className = "review-group-title";
  heading.innerHTML = `
    <h2>${escapeHtml(title)}</h2>
    <div class="review-group-actions">
      <button class="archive-all-button" type="button">📦 Archiver tout</button>
      <span>${group.length}</span>
    </div>
  `;
  heading.querySelector(".archive-all-button").addEventListener("click", (event) => {
    archiveQuestions(group.map((answer) => answer.question));
    event.currentTarget.textContent = "📦 Archivé";
    event.currentTarget.disabled = true;
    group.forEach((answer) => {
      const button = reviewList.querySelector(`[data-question-id="${CSS.escape(answer.question.id)}"] .archive-button`);
      if (!button) return;
      button.textContent = "📦 Archivée";
      button.classList.add("archived");
      button.disabled = true;
    });
  });
  reviewList.append(heading);

  group.forEach((answer) => {
    const index = answers.indexOf(answer);
    const item = document.createElement("article");
    const hasLocalExplanation = Boolean(answer.question.answerExplanation?.trim());
    const explainIcon = hasLocalExplanation ? "📘" : "✨";
    const explainTitle = hasLocalExplanation ? "📘 Explication" : "✨ Explication IA";
    item.className = `review-item ${answer.isSkipped ? "skipped" : answer.isCorrect ? "correct" : "wrong"}`;
    item.dataset.questionId = answer.question.id;
    item.innerHTML = `
      <div class="review-header">
        <strong>Question ${index + 1} • n°${answer.question.number}</strong>
        <div class="review-actions">
          <button class="explain-button" data-source="${hasLocalExplanation ? "local" : "ai"}" type="button">${explainIcon} Explain</button>
          <button class="archive-button ${isQuestionArchived(answer.question) ? "archived" : ""}" type="button" ${isQuestionArchived(answer.question) ? "disabled" : ""}>${isQuestionArchived(answer.question) ? "📦 Archivée" : "📦 Archiver"}</button>
          <span>${answer.isSkipped ? "Abstention" : answer.isCorrect ? "Correct" : "Incorrect"}</span>
        </div>
      </div>
      <h3>${renderInlineMarkdown(answer.question.question)}</h3>
      <dl>
        <div>
          <dt>Ta réponse</dt>
          <dd>${answer.isSkipped ? "Abstention" : renderInlineMarkdown(answer.question.choices[answer.selectedIndex])}</dd>
        </div>
        <div>
          <dt>Bonne réponse</dt>
          <dd>${renderInlineMarkdown(answer.question.choices[answer.correctIndex])}</dd>
        </div>
      </dl>
      <div class="ai-bubble hidden">
        <div class="ai-bubble-title">${explainTitle}</div>
        <div class="markdown-body ai-explanation-text"></div>
      </div>
    `;
    item.querySelector(".explain-button").addEventListener("click", () => explainAnswer(answer, item));
    item.querySelector(".archive-button").addEventListener("click", (event) => {
      archiveQuestion(answer.question);
      event.currentTarget.textContent = "📦 Archivée";
      event.currentTarget.classList.add("archived");
      event.currentTarget.disabled = true;
    });
    reviewList.append(item);

    const cached = preloadedExplanations.get(answer.question.id);
    const pending = pendingExplanations.get(answer.question.id);
    if (cached) {
      const output = showExplanationBubbleForQuestion(answer.question.id, false);
      setMarkdown(output, cached);
    } else if (pending) {
      const output = showExplanationBubbleForQuestion(answer.question.id, true);
      setMarkdown(output, "Explication en préparation...");
      setExplainButtonPending(answer.question.id, true);
    }
  });
}

async function generateSessionFeedback() {
  if (aiFeedbackGenerated && hasAiSettings()) return;
  aiFeedbackButton.disabled = true;
  setAiFeedbackState("loading", "Processing", false);
  setMarkdown(aiFeedbackText, "Processing...");

  try {
    const score = computeScore(answers);
    const correctAnswers = answers.filter((answer) => answer.isCorrect);
    const wrongAnswers = answers.filter((answer) => !answer.isCorrect && !answer.isSkipped);
    const skippedAnswers = answers.filter((answer) => answer.isSkipped);
    const courseName = activeCourseName();
    const summary = {
      courseName,
      gradingScale: {
        correct: 1,
        incorrect: -0.5,
        skipped: 0,
      },
      totalQuestions: score.total,
      correct: score.correct,
      incorrect: score.incorrect,
      skipped: score.skipped,
      rawWeightedScore: Number(score.rawWeightedScore.toFixed(2)),
      weightedScore: Number(score.weightedScore.toFixed(2)),
      score20: Number(score.score20.toFixed(1)),
      rawSummary: `${score.correct} correcte(s), ${score.incorrect} incorrecte(s), ${score.skipped} abstention(s)`,
      wrong: wrongAnswers.slice(0, 18).map(formatAnswerForAi),
      skippedQuestions: skippedAnswers.slice(0, 8).map(formatAnswerForAi),
      correctAnswers: correctAnswers.slice(0, 12).map(formatAnswerForAi),
    };

    await askAiStream(
      [
        {
          role: "system",
          content:
            `Tu es un coach pédagogique pour un QCM du cours "${courseName}". Ne prétends pas connaître le cours au-delà des questions fournies. Réponds en français, en Markdown simple, en 4 à 6 lignes maximum. Ne réfléchis pas. Sois encourageant mais critique.`,
        },
        {
          role: "user",
          content:
            "Voici les résultats d'une session. Écris un commentaire court et utile.\n\n" +
            JSON.stringify(summary, null, 2),
        },
      ],
      (content) => {
        if (aiFeedbackBody.classList.contains("hidden")) {
          setAiFeedbackExpanded(true);
        }
        setMarkdown(aiFeedbackText, content);
      },
    );
    aiFeedbackGenerated = true;
    setAiFeedbackState("done", "Disponible", true);
  } catch (error) {
    setMarkdown(aiFeedbackText, error.message);
    setAiFeedbackState(hasAiSettings() ? "error" : "needs-settings", hasAiSettings() ? "Erreur" : "Configuration requise", false);
  } finally {
    aiFeedbackButton.disabled = false;
  }
}

async function explainAnswer(answer, item) {
  try {
    await ensureExplanation(answer.question, formatAnswerForAi(answer), { showBubble: true });
  } catch (error) {
    const output = showExplanationBubbleForQuestion(answer.question.id, false);
    setMarkdown(output, error.message);
  }
}

function preloadCurrentExplanation() {
  const question = session[currentIndex];
  if (!question || !currentQuestionNeedsAiExplanation() || aiExplainAvailability.state !== "ready") return;
  ensureExplanation(question, formatQuestionForAi(question), { showBubble: false });
}

function ensureExplanation(question, payload, { showBubble }) {
  const localExplanation = question.answerExplanation?.trim();
  if (localExplanation) {
    preloadedExplanations.set(question.id, localExplanation);
    if (showBubble) {
      const output = showExplanationBubbleForQuestion(question.id, false);
      setMarkdown(output, localExplanation);
    }
    return Promise.resolve(localExplanation);
  }

  if (preloadedExplanations.has(question.id)) {
    if (showBubble) {
      const output = showExplanationBubbleForQuestion(question.id, false);
      setMarkdown(output, preloadedExplanations.get(question.id));
    }
    return Promise.resolve(preloadedExplanations.get(question.id));
  }

  if (pendingExplanations.has(question.id)) {
    if (showBubble) {
      const output = showExplanationBubbleForQuestion(question.id, true);
      setMarkdown(output, preloadedExplanations.get(question.id) || "Explication en préparation...");
      setExplainButtonPending(question.id, true);
    }
    return pendingExplanations.get(question.id);
  }

  const explanationPromise = askAiStream(explanationMessages(payload), (content) => {
    preloadedExplanations.set(question.id, content);
    const output = showBubble ? showExplanationBubbleForQuestion(question.id, true) : explanationOutputForQuestion(question.id);
    if (output) {
      setMarkdown(output, content);
      output.closest(".ai-bubble")?.classList.add("streaming");
    }
  })
    .then((content) => {
      preloadedExplanations.set(question.id, content);
      pendingExplanations.delete(question.id);
      const output = explanationOutputForQuestion(question.id);
      if (output) {
        setMarkdown(output, content);
        output.closest(".ai-bubble")?.classList.remove("streaming");
      }
      setExplainButtonPending(question.id, false);
      updateExplainLaterButton();
      return content;
    })
    .catch((error) => {
      pendingExplanations.delete(question.id);
      preloadedExplanations.set(question.id, error.message);
      const output = explanationOutputForQuestion(question.id);
      if (output) {
        setMarkdown(output, error.message);
        output.closest(".ai-bubble")?.classList.remove("streaming");
      }
      setExplainButtonPending(question.id, false);
      updateExplainLaterButton();
      return error.message;
    });

  pendingExplanations.set(question.id, explanationPromise);
  setExplainButtonPending(question.id, showBubble);
  if (showBubble) {
    const output = showExplanationBubbleForQuestion(question.id, true);
    setMarkdown(output, "Explication en préparation...");
  }
  updateExplainLaterButton();
  return explanationPromise;
}

function explanationMessages(payload) {
  const courseName = payload.courseName || activeCourseName();
  return [
    {
      role: "system",
      content:
        `Tu es un expert du cours "${courseName}". Réponds en français, en Markdown simple, avec un style professionnel, encyclopédique et rigoureux adapté à ce cours. Réponse directe uniquement: n'affiche aucun raisonnement, aucune étape de réflexion et aucune balise de type <think>. L'explication doit être courte et efficace: 4 à 6 phrases maximum. Explique uniquement la notion scientifique ou théorique et pourquoi la bonne réponse est correcte. Utilise les propositions et l'explication fournie comme contexte, mais ne fais pas une liste mécanique option par option.`,
    },
    {
      role: "user",
      content:
        "Voici la question, les réponses possibles et la bonne réponse. Donne une explication scientifique concise pour comprendre rapidement pourquoi la bonne réponse est correcte.\n\n" +
        JSON.stringify(payload, null, 2),
    },
  ];
}

function formatQuestionForAi(question) {
  return {
    courseName: question.courseName || activeCourseName(),
    question: question.question,
    possibleAnswers: question.choices.map((choice, index) => ({
      label: choiceLabel(index),
      text: choice,
      isCorrect: index === question.answerIndex,
    })),
    correctAnswer: question.choices[question.answerIndex],
    answerExplanation: question.answerExplanation || "",
  };
}

function formatAnswerForAi(answer) {
  return {
    ...formatQuestionForAi(answer.question),
    possibleAnswers: answer.question.choices.map((choice, index) => ({
      label: choiceLabel(index),
      text: choice,
      isCorrect: index === answer.correctIndex,
      wasSelected: index === answer.selectedIndex,
    })),
    selectedAnswer: answer.isSkipped ? null : answer.question.choices[answer.selectedIndex],
    correctAnswer: answer.question.choices[answer.correctIndex],
    isSkipped: answer.isSkipped,
    isCorrect: answer.isCorrect,
  };
}

function restart() {
  resultsPanel.classList.add("hidden");
  setupPanel.classList.remove("hidden");
  aiFeedbackGenerated = false;
  setAiFeedbackState("idle", "Replié", false);
  pageTitle.textContent = "Entraînement QCM";
  statusPill.classList.add("hidden");
  statusPill.textContent = "";
}

refreshBanks();
loadAiSettings();
if (localStorage.getItem(storageKeys.baseUrl)) {
  scheduleModelLoad();
}

if (Object.keys(banks).length === 0) {
  setupPanel.innerHTML = "<h2>Données introuvables</h2><p>Lance scripts/export_questions.py pour générer data/questions.js.</p>";
} else {
  renderBankOptions();
}
updateImportButtonState();

setupForm.addEventListener("submit", startSession);
importBankButton.addEventListener("click", importQuestionBank);
importBankName.addEventListener("input", () => updateImportButtonState());
importCourseName.addEventListener("input", () => updateImportButtonState());
importBankFile.addEventListener("change", validateImportFile);
questionCount.addEventListener("change", clampCount);
includeArchived.addEventListener("change", clampCount);
restartButton.addEventListener("click", restart);
skipButton.addEventListener("click", () => answerQuestion(null));
explainLaterButton.addEventListener("click", preloadCurrentExplanation);
aiFeedbackToggle.addEventListener("click", () => {
  setAiFeedbackExpanded(aiFeedbackBody.classList.contains("hidden"));
});
aiFeedbackButton.addEventListener("click", generateSessionFeedback);
[apiBaseUrl, apiKey, apiModel, resultApiBaseUrl, resultApiKey, resultApiModel].forEach((input) => {
  input.addEventListener("input", () => syncAiSettingsFrom(input));
  input.addEventListener("change", () => syncAiSettingsFrom(input));
});
apiModelToggle.addEventListener("click", () => toggleModelMenu(apiModelOptions));
resultApiModelToggle.addEventListener("click", () => toggleModelMenu(resultApiModelOptions));
apiModelDisplay.addEventListener("click", () => toggleModelMenu(apiModelOptions));
resultApiModelDisplay.addEventListener("click", () => toggleModelMenu(resultApiModelOptions));
apiModel.addEventListener("focus", () => {
  if (availableModels.length) {
    closeModelMenus();
    apiModelOptions.classList.remove("hidden");
  }
});
resultApiModel.addEventListener("focus", () => {
  if (availableModels.length) {
    closeModelMenus();
    resultApiModelOptions.classList.remove("hidden");
  }
});
apiModel.addEventListener("click", () => {
  if (availableModels.length) {
    closeModelMenus();
    apiModelOptions.classList.remove("hidden");
  }
});
resultApiModel.addEventListener("click", () => {
  if (availableModels.length) {
    closeModelMenus();
    resultApiModelOptions.classList.remove("hidden");
  }
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".model-picker")) {
    closeModelMenus();
  }
});
