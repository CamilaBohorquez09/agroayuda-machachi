/**
 * AgroAyuda Machachi — Módulo Historial de Análisis
 * Consulta GET /api/historial por identificador de sesión anónimo local.
 */

import { obtenerHistorial, getSessionId } from "./api.js";
import { escapeHtml, formatDateEs } from "./main.js";

const sessionBadge = document.getElementById("session-badge");
const btnActualizar = document.getElementById("btn-actualizar-historial");
const statusEl = document.getElementById("historial-status");
const listaEl = document.getElementById("historial-lista");

function renderLoading() {
  statusEl.innerHTML = `
    <div class="loading-state">
      <div class="spinner" aria-hidden="true"></div>
      <span>Cargando tu historial de análisis...</span>
    </div>
  `;
}

function renderEmpty() {
  statusEl.innerHTML = `
    <div class="alert alert-info">
      <strong>Aún no tienes análisis registrados en esta sesión.</strong><br>
      Sube una fotografía en el analizador de plantas para guardar aquí tus resultados y recomendaciones.
      <div style="margin-top:0.75rem;">
        <a class="btn btn-primary btn-sm" href="./analizador.html">Ir al analizador</a>
      </div>
    </div>
  `;
}

function renderError(message) {
  statusEl.innerHTML = `
    <div class="alert alert-error" role="alert">
      <strong>No se pudo consultar el historial:</strong> ${escapeHtml(message)}
    </div>
  `;
}

function renderItems(items) {
  listaEl.innerHTML = items
    .map((item) => {
      const resultado = item.resultado || {};
      const problemas = Array.isArray(resultado.posiblesProblemas)
        ? resultado.posiblesProblemas.join(", ")
        : resultado.posibleProblema || "Sin hallazgos concluyentes";

      const recomendaciones = Array.isArray(resultado.recomendacionesPreventivas)
        ? resultado.recomendacionesPreventivas.slice(0, 3)
        : [];

      const imgHtml = item.imagenUrl
        ? `<img class="history-thumb" src="${escapeHtml(item.imagenUrl)}" alt="Fotografía analizada de ${escapeHtml(item.cultivoNombre || item.cultivoId)}">`
        : `<div class="history-thumb" style="display:flex; align-items:center; justify-content:center; color:var(--color-text-muted); font-size:0.88rem; text-align:center; padding:0.75rem;">Imagen no disponible</div>`;

      return `
        <article class="card history-card">
          <div>${imgHtml}</div>
          <div>
            <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center; margin-bottom:0.5rem;">
              <span class="badge badge-green">${escapeHtml(item.cultivoNombre || item.cultivoId || "Cultivo")}</span>
              <span class="badge badge-yellow">Confianza: ${escapeHtml(resultado.nivelConfianza || "Orientativo")}</span>
              <span style="font-size:0.86rem; color:var(--color-text-muted);">${escapeHtml(formatDateEs(item.createdAt))}</span>
            </div>

            <h2 style="font-size:1.15rem; margin-bottom:0.4rem;">
              Posible problema identificado: ${escapeHtml(problemas)}
            </h2>

            ${
              resultado.descripcion
                ? `<p style="margin-bottom:0.65rem;">${escapeHtml(resultado.descripcion)}</p>`
                : ""
            }

            ${
              recomendaciones.length > 0
                ? `
                  <strong>Resumen de recomendaciones:</strong>
                  <ul class="detail-list">
                    ${recomendaciones.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}
                  </ul>
                `
                : ""
            }
          </div>
        </article>
      `;
    })
    .join("");
}

async function cargarHistorial() {
  listaEl.innerHTML = "";
  renderLoading();

  try {
    const data = await obtenerHistorial();
    const items = Array.isArray(data) ? data : data.analisis || data.items || [];
    statusEl.innerHTML = "";

    if (items.length === 0) {
      renderEmpty();
      return;
    }

    renderItems(items);
  } catch (error) {
    renderError(error.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const sid = getSessionId();
  if (sessionBadge) {
    sessionBadge.textContent = `Sesión anónima: ${sid.slice(0, 8)}...`;
  }
  cargarHistorial();
});

if (btnActualizar) {
  btnActualizar.addEventListener("click", cargarHistorial);
}
