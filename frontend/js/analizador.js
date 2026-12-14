/**
 * AgroAyuda Machachi — Módulo Analizador de Fotografías de Cultivos
 * Valida formato y tamaño en cliente y envía la fotografía a POST /api/analizar.
 * No simula resultados de IA.
 */

import { analizarCultivo } from "./api.js";
import { escapeHtml, formatFileSize } from "./main.js";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const formEl = document.getElementById("analizador-form");
const cultivoSelect = document.getElementById("cultivo-select");
const uploadZone = document.getElementById("upload-zone");
const fotoInput = document.getElementById("foto-input");
const previewBox = document.getElementById("preview-box");
const previewImg = document.getElementById("preview-img");
const previewInfo = document.getElementById("preview-info");
const btnCambiar = document.getElementById("btn-cambiar-foto");
const btnEliminar = document.getElementById("btn-eliminar-foto");
const btnAnalizar = document.getElementById("btn-analizar");
const feedbackEl = document.getElementById("form-feedback");
const resultadoEl = document.getElementById("resultado-contenedor");

let selectedFile = null;
let selectedBase64 = null;

function setFeedback(type, message) {
  if (!message) {
    feedbackEl.innerHTML = "";
    return;
  }
  feedbackEl.innerHTML = `<div class="alert alert-${type}" role="alert">${escapeHtml(message)}</div>`;
}

function updateSubmitState() {
  const isReady = Boolean(cultivoSelect.value && selectedFile && selectedBase64);
  btnAnalizar.disabled = !isReady;
}

function resetPhoto() {
  selectedFile = null;
  selectedBase64 = null;
  fotoInput.value = "";
  previewImg.src = "";
  previewInfo.textContent = "";
  previewBox.classList.add("hidden");
  uploadZone.classList.remove("hidden");
  updateSubmitState();
}

function handleFile(file) {
  setFeedback("", "");
  if (!file) return;

  if (!ALLOWED_TYPES.includes(file.type)) {
    resetPhoto();
    setFeedback(
      "error",
      "Formato no permitido. Usa únicamente imágenes en formato JPG, PNG o WebP."
    );
    return;
  }

  if (file.size > MAX_FILE_BYTES) {
    resetPhoto();
    setFeedback(
      "error",
      `La fotografía pesa ${formatFileSize(file.size)} y supera el límite máximo permitido de 5 MB.`
    );
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || "");
    const commaIndex = dataUrl.indexOf(",");
    if (commaIndex === -1) {
      setFeedback("error", "No se pudo leer la fotografía seleccionada.");
      return;
    }

    selectedFile = file;
    selectedBase64 = dataUrl.slice(commaIndex + 1);
    previewImg.src = dataUrl;
    previewInfo.textContent = `${file.name} (${formatFileSize(file.size)})`;
    previewBox.classList.remove("hidden");
    uploadZone.classList.add("hidden");
    updateSubmitState();
  };

  reader.onerror = () => {
    setFeedback("error", "Ocurrió un problema al cargar la vista previa de la fotografía.");
  };

  reader.readAsDataURL(file);
}

function renderList(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return "<p>No se registraron elementos adicionales.</p>";
  }
  return `<ul class="detail-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function renderResultado(payload) {
  const res = payload.resultado || payload;
  const imagenSuficiente = res.imagenSuficiente !== false;

  const alertaCalidad = !imagenSuficiente
    ? `
      <div class="alert alert-warning" role="alert">
        <strong>Imagen insuficiente o poco clara:</strong> ${escapeHtml(
          res.motivoIncertidumbre ||
            "La fotografía no permite observar detalles suficientes de la planta. Intenta tomar una foto más nítida y con buena luz natural."
        )}
      </div>
    `
    : "";

  resultadoEl.innerHTML = `
    <div class="alert alert-success">
      Análisis completado y guardado en tu historial local.
    </div>

    ${alertaCalidad}

    <div style="display:flex; flex-wrap:wrap; gap:0.5rem; margin-bottom:1rem;">
      <span class="badge badge-green">Cultivo: ${escapeHtml(payload.cultivoNombre || res.cultivo || cultivoSelect.value)}</span>
      <span class="badge badge-yellow">Nivel de confianza: ${escapeHtml(res.nivelConfianza || "No especificado")}</span>
    </div>

    <h3>Posibles problemas o enfermedades (orientativo)</h3>
    ${renderList(res.posiblesProblemas)}

    <h3 style="margin-top:1.1rem;">Síntomas visibles observados</h3>
    ${renderList(res.sintomasVisibles)}

    <h3 style="margin-top:1.1rem;">Descripción orientativa</h3>
    <p>${escapeHtml(res.descripcion || "Sin descripción adicional.")}</p>

    <h3 style="margin-top:1.1rem;">Recomendaciones preventivas</h3>
    ${renderList(res.recomendacionesPreventivas)}

    <h3 style="margin-top:1.1rem;">Posibles medidas de manejo responsable</h3>
    ${renderList(res.medidasManejo)}

    <div class="alert alert-warning" style="margin-top:1.25rem;">
      <strong>¿Cuándo acudir a un especialista?</strong><br>
      ${escapeHtml(
        res.advertenciaEspecialista ||
          "Si los síntomas avanzan rápidamente o afectan a gran parte de tu parcela, consulta con un técnico agrónomo o una oficina del MAG/INIAP en Machachi. No apliques agroquímicos sin asesoría técnica."
      )}
    </div>

    <div style="display:flex; flex-wrap:wrap; gap:0.75rem; margin-top:1rem;">
      <a class="btn btn-secondary btn-sm" href="./historial.html">Ver historial de análisis</a>
      <a class="btn btn-secondary btn-sm" href="./asistente.html?cultivo=${encodeURIComponent(cultivoSelect.value)}">
        Consultar dudas al asistente
      </a>
    </div>
  `;
}

// Eventos de interacción
uploadZone.addEventListener("click", () => fotoInput.click());
uploadZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fotoInput.click();
  }
});

uploadZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  uploadZone.classList.add("dragover");
});

uploadZone.addEventListener("dragleave", () => {
  uploadZone.classList.remove("dragover");
});

uploadZone.addEventListener("drop", (event) => {
  event.preventDefault();
  uploadZone.classList.remove("dragover");
  const file = event.dataTransfer && event.dataTransfer.files ? event.dataTransfer.files[0] : null;
  if (file) handleFile(file);
});

fotoInput.addEventListener("change", () => {
  const file = fotoInput.files ? fotoInput.files[0] : null;
  if (file) handleFile(file);
});

btnCambiar.addEventListener("click", () => fotoInput.click());
btnEliminar.addEventListener("click", () => {
  resetPhoto();
  setFeedback("", "");
});

cultivoSelect.addEventListener("change", updateSubmitState);

formEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  setFeedback("", "");

  if (!cultivoSelect.value) {
    setFeedback("error", "Por favor, selecciona primero el cultivo.");
    return;
  }

  if (!selectedFile || !selectedBase64) {
    setFeedback("error", "Por favor, carga una fotografía de la planta antes de analizar.");
    return;
  }

  btnAnalizar.disabled = true;
  btnAnalizar.textContent = "Analizando fotografía...";
  resultadoEl.innerHTML = `
    <div class="loading-state">
      <div class="spinner" aria-hidden="true"></div>
      <span>Enviando fotografía de forma segura y consultando inteligencia artificial...</span>
    </div>
  `;

  try {
    const data = await analizarCultivo({
      cultivoId: cultivoSelect.value,
      imageBase64: selectedBase64,
      mimeType: selectedFile.type,
      fileName: selectedFile.name,
    });
    renderResultado(data);
  } catch (error) {
    resultadoEl.innerHTML = `
      <div class="alert alert-error" role="alert">
        <strong>No se pudo completar el análisis:</strong> ${escapeHtml(error.message)}
      </div>
    `;
  } finally {
    btnAnalizar.textContent = "Analizar cultivo";
    updateSubmitState();
  }
});

// Preseleccionar cultivo si llega en URL (?cultivo=papa)
document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const cultivoInicial = params.get("cultivo");
  if (cultivoInicial && ["papa", "maiz", "brocoli"].includes(cultivoInicial)) {
    cultivoSelect.value = cultivoInicial;
    updateSubmitState();
  }
});
