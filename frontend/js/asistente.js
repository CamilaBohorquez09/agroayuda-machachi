/**
 * AgroAyuda Machachi — Módulo Asistente Agrícola Inteligente
 * Envía preguntas reales a POST /api/asistente (Amazon Bedrock).
 * No simula respuestas de IA.
 */

import { consultarAsistente } from "./api.js";
import { escapeHtml } from "./main.js";

const MAX_QUESTION_LEN = 500;

const cultivoSelect = document.getElementById("asistente-cultivo");
const messagesEl = document.getElementById("chat-messages");
const formEl = document.getElementById("chat-form");
const inputEl = document.getElementById("chat-input");
const submitBtn = document.getElementById("chat-submit");
const errorEl = document.getElementById("chat-error");

function appendMessage(role, text) {
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${role === "user" ? "chat-bubble-user" : "chat-bubble-bot"}`;
  bubble.textContent = text;
  messagesEl.appendChild(bubble);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return bubble;
}

function appendLoadingBubble() {
  const bubble = document.createElement("div");
  bubble.className = "chat-bubble chat-bubble-bot";
  bubble.innerHTML = `
    <div style="display:flex; align-items:center; gap:0.65rem;">
      <div class="spinner" aria-hidden="true"></div>
      <span>Consultando al asistente agrícola...</span>
    </div>
  `;
  messagesEl.appendChild(bubble);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return bubble;
}

function setError(message) {
  if (!message) {
    errorEl.innerHTML = "";
    return;
  }
  errorEl.innerHTML = `<div class="alert alert-error" role="alert">${escapeHtml(message)}</div>`;
}

async function enviarPregunta(texto) {
  const pregunta = texto.trim();
  setError("");

  if (!pregunta) {
    setError("Escribe una pregunta antes de enviar.");
    return;
  }

  if (pregunta.length > MAX_QUESTION_LEN) {
    setError(`Tu pregunta supera el máximo de ${MAX_QUESTION_LEN} caracteres.`);
    return;
  }

  appendMessage("user", pregunta);
  inputEl.value = "";
  inputEl.disabled = true;
  submitBtn.disabled = true;
  const loadingBubble = appendLoadingBubble();

  try {
    const data = await consultarAsistente({
      pregunta,
      cultivoId: cultivoSelect.value || null,
    });
    loadingBubble.remove();
    appendMessage(
      "bot",
      data.respuesta || "No se recibió una respuesta del asistente. Intenta formular nuevamente tu pregunta."
    );
  } catch (error) {
    loadingBubble.remove();
    setError(`No se pudo consultar al asistente: ${error.message}`);
  } finally {
    inputEl.disabled = false;
    submitBtn.disabled = false;
    inputEl.focus();
  }
}

formEl.addEventListener("submit", (event) => {
  event.preventDefault();
  enviarPregunta(inputEl.value);
});

document.querySelectorAll("[data-pregunta]").forEach((chip) => {
  chip.addEventListener("click", () => {
    const pregunta = chip.getAttribute("data-pregunta");
    if (pregunta) {
      enviarPregunta(pregunta);
    }
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const cultivoInicial = params.get("cultivo");
  if (cultivoInicial && ["papa", "maiz", "brocoli"].includes(cultivoInicial)) {
    cultivoSelect.value = cultivoInicial;
  }
});
