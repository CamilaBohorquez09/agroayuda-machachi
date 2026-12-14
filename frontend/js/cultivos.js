/**
 * AgroAyuda Machachi — Módulo Catálogo de Cultivos
 * Consume GET /api/cultivos y GET /api/cultivos/{id} desde el backend AWS.
 */

import { obtenerCultivos, obtenerCultivoPorId } from "./api.js";
import { escapeHtml } from "./main.js";

const statusEl = document.getElementById("cultivos-status");
const gridEl = document.getElementById("cultivos-grid");
const detailEl = document.getElementById("cultivo-detalle");

const IMAGE_MAP = {
  papa: "../assets/images/papa.jpg",
  maiz: "../assets/images/maiz.jpg",
  brocoli: "../assets/images/brocoli.jpg",
};

function renderLoading(message) {
  statusEl.innerHTML = `
    <div class="loading-state">
      <div class="spinner" aria-hidden="true"></div>
      <span>${escapeHtml(message)}</span>
    </div>
  `;
}

function renderError(message) {
  statusEl.innerHTML = `
    <div class="alert alert-error" role="alert">
      <strong>No se pudieron cargar los cultivos:</strong> ${escapeHtml(message)}
      <div style="margin-top: 0.75rem;">
        <button id="retry-cultivos" class="btn btn-secondary btn-sm" type="button">Reintentar</button>
      </div>
    </div>
  `;
  const retryBtn = document.getElementById("retry-cultivos");
  if (retryBtn) {
    retryBtn.addEventListener("click", cargarCultivos);
  }
}

function renderList(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return "<p>No hay datos registrados.</p>";
  }
  return `<ul class="detail-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function renderEnfermedades(lista) {
  if (!Array.isArray(lista) || lista.length === 0) {
    return "<p>No hay registros disponibles.</p>";
  }
  return `
    <div class="grid-2" style="margin-top: 0.75rem;">
      ${lista
        .map(
          (enf) => `
          <div class="card">
            <span class="badge badge-yellow">${escapeHtml(enf.tipo || "Problema común")}</span>
            <h4 style="margin: 0.5rem 0 0.35rem;">${escapeHtml(enf.nombre)}</h4>
            <p><strong>Síntomas visibles:</strong> ${escapeHtml(enf.sintomas)}</p>
            <p style="margin-bottom: 0;"><strong>Prevención:</strong> ${escapeHtml(enf.prevencion)}</p>
          </div>
        `
        )
        .join("")}
    </div>
  `;
}

function renderDetalle(cultivo) {
  const imgSrc = IMAGE_MAP[cultivo.cultivoId] || cultivo.imagen || "../assets/images/hero-machachi.jpg";

  detailEl.classList.remove("hidden");
  detailEl.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:1rem; margin-bottom:1.25rem;">
      <div>
        <span class="badge badge-green">Ficha técnica verificable</span>
        <h2 style="margin: 0.4rem 0 0.2rem;">${escapeHtml(cultivo.nombre)}</h2>
        <p class="crop-card-meta" style="margin:0;">${escapeHtml(cultivo.nombreCientifico || "")}</p>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:0.65rem;">
        <a class="btn btn-primary btn-sm" href="./analizador.html?cultivo=${encodeURIComponent(cultivo.cultivoId)}">
          Analizar foto de ${escapeHtml(cultivo.nombre)}
        </a>
        <a class="btn btn-secondary btn-sm" href="./asistente.html?cultivo=${encodeURIComponent(cultivo.cultivoId)}">
          Preguntar al asistente
        </a>
        <button id="cerrar-detalle" class="btn btn-secondary btn-sm" type="button">Cerrar ficha</button>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom: 1.5rem; align-items: start;">
      <img src="${escapeHtml(imgSrc)}" alt="Fotografía de ${escapeHtml(cultivo.nombre)}" style="width:100%; height:260px; object-fit:cover; border-radius:12px;">
      <div>
        <h3>Descripción general</h3>
        <p>${escapeHtml(cultivo.descripcion)}</p>
        <h3>Condiciones de crecimiento en Machachi</h3>
        ${renderList(cultivo.condicionesCrecimiento)}
      </div>
    </div>

    <div class="grid-2" style="margin-bottom: 1.5rem;">
      <div class="card">
        <h3>Cuidados básicos</h3>
        ${renderList(cultivo.cuidadosBasicos)}
      </div>
      <div class="card">
        <h3>Necesidades de riego</h3>
        ${renderList(cultivo.riego)}
      </div>
    </div>

    <div class="card" style="margin-bottom: 1.5rem;">
      <h3>Recomendaciones preventivas</h3>
      ${renderList(cultivo.recomendacionesPreventivas)}
    </div>

    <div>
      <h3>Posibles enfermedades y plagas frecuentes</h3>
      ${renderEnfermedades(cultivo.enfermedadesYPlagas)}
    </div>

    <div class="alert alert-info" style="margin-top: 1.5rem;">
      <strong>Fuentes técnicas de referencia:</strong>
      ${escapeHtml((cultivo.fuentesTecnicas || []).join(" · ") || "Guías técnicas INIAP y MAG Ecuador.")}
    </div>
  `;

  const closeBtn = document.getElementById("cerrar-detalle");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      detailEl.classList.add("hidden");
    });
  }

  detailEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function seleccionarCultivo(cultivoId) {
  renderLoading("Cargando ficha técnica del cultivo...");
  try {
    const response = await obtenerCultivoPorId(cultivoId);
    statusEl.innerHTML = "";
    renderDetalle(response.cultivo || response);
  } catch (error) {
    renderError(error.message);
  }
}

function renderTarjetas(cultivos) {
  gridEl.innerHTML = cultivos
    .map((cultivo) => {
      const imgSrc = IMAGE_MAP[cultivo.cultivoId] || cultivo.imagen || "../assets/images/hero-machachi.jpg";
      return `
        <article class="card crop-card card-interactive">
          <img class="crop-card-img" src="${escapeHtml(imgSrc)}" alt="Cultivo de ${escapeHtml(cultivo.nombre)}">
          <div class="crop-card-body">
            <h3>${escapeHtml(cultivo.nombre)}</h3>
            <p class="crop-card-meta">${escapeHtml(cultivo.nombreCientifico || "")}</p>
            <p>${escapeHtml(cultivo.descripcion)}</p>
            <div class="crop-card-actions">
              <button class="btn btn-primary btn-sm" type="button" data-cultivo-id="${escapeHtml(cultivo.cultivoId)}">
                Ver ficha completa
              </button>
              <a class="btn btn-secondary btn-sm" href="./analizador.html?cultivo=${encodeURIComponent(cultivo.cultivoId)}">
                Analizar foto
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  gridEl.querySelectorAll("[data-cultivo-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-cultivo-id");
      if (id) seleccionarCultivo(id);
    });
  });
}

async function cargarCultivos() {
  renderLoading("Consultando el catálogo de cultivos...");
  try {
    const data = await obtenerCultivos();
    const cultivos = Array.isArray(data) ? data : data.cultivos || [];
    statusEl.innerHTML = "";

    if (cultivos.length === 0) {
      statusEl.innerHTML = `<div class="alert alert-warning">No se encontraron cultivos cargados en el servidor.</div>`;
      return;
    }

    renderTarjetas(cultivos);

    const params = new URLSearchParams(window.location.search);
    const cultivoInicial = params.get("cultivo");
    if (cultivoInicial) {
      seleccionarCultivo(cultivoInicial);
    }
  } catch (error) {
    gridEl.innerHTML = "";
    renderError(error.message);
  }
}

document.addEventListener("DOMContentLoaded", cargarCultivos);
