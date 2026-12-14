/**
 * AgroAyuda Machachi — Lógica compartida de navegación, accesibilidad y formato.
 */

import { getSessionId } from "./api.js";

/**
 * Inicializa el menú hamburguesa para teléfonos celulares y resalta la página activa.
 */
export function initNavigation() {
  const toggleBtn = document.getElementById("nav-toggle");
  const navLinks = document.getElementById("nav-links");

  if (toggleBtn && navLinks) {
    toggleBtn.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      toggleBtn.setAttribute("aria-expanded", String(isOpen));
      toggleBtn.textContent = isOpen ? "✕" : "☰";
    });
  }

  // Asegura la creación del identificador anónimo local al ingresar
  getSessionId();
}

/**
 * Escapa texto para evitar inyección HTML al renderizar contenido dinámico.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Formatea una fecha ISO-8601 a formato legible en español (Ecuador).
 */
export function formatDateEs(isoDate) {
  if (!isoDate) return "Fecha no disponible";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/**
 * Formatea tamaño de archivo en KB o MB.
 */
export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
});
