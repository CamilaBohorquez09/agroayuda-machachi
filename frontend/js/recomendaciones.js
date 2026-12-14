/**
 * AgroAyuda Machachi — Módulo de Recomendaciones y Buenas Prácticas Agrícolas
 * Basado en principios verificables de BPA (FAO / Agrocalidad / INIAP).
 */

import { escapeHtml } from "./main.js";

const RECOMENDACIONES = [
  {
    categoria: "prevencion",
    etiqueta: "Prevención de enfermedades",
    titulo: "Rotación de cultivos en cada ciclo",
    resumen:
      "Alterna papa, maíz y brócoli (o incorpora leguminosas como arveja o haba) en diferentes lotes para romper el ciclo de hongos y plagas del suelo.",
    pasos: [
      "Evita sembrar papa en el mismo terreno durante ciclos consecutivos.",
      "Lleva un registro sencillo en cuaderno de qué cultivo estuvo en cada parcela.",
      "Retira restos vegetales muy enfermos al finalizar la cosecha.",
    ],
  },
  {
    categoria: "prevencion",
    etiqueta: "Prevención de enfermedades",
    titulo: "Semilla sana y monitoreo semanal",
    resumen:
      "Usar semilla certificada o seleccionada de plantas sanas reduce significativamente la aparición temprana de virus, hongos y bacterias.",
    pasos: [
      "Revisa tus parcelas al menos dos veces por semana, sobre todo después de lluvias o neblina densa.",
      "Observa tanto el haz como el envés (parte de abajo) de las hojas.",
      "Desinfecta herramientas de poda o corte al pasar de una planta con síntomas a plantas sanas.",
    ],
  },
  {
    categoria: "cuidados",
    etiqueta: "Cuidados generales",
    titulo: "Preparación del suelo y aporque oportuno",
    resumen:
      "Un suelo suelto, aireado y con buen contenido de materia orgánica fortalece las raíces y mejora la resistencia natural de las plantas.",
    pasos: [
      "Incorpora abono orgánico bien descompuesto (compost) antes de la siembra.",
      "Realiza aporques adecuados en papa y maíz para dar soporte y proteger tubérculos o raíces.",
      "Mantén el terreno libre de malezas que compiten por nutrientes y albergan plagas.",
    ],
  },
  {
    categoria: "riego",
    etiqueta: "Recomendaciones de riego",
    titulo: "Riego en horas tempranas y buen drenaje",
    resumen:
      "En el clima frío y húmedo de Machachi, el exceso de humedad en las hojas durante la noche favorece hongos como la lancha y el mildiu.",
    pasos: [
      "Riega preferiblemente temprano en la mañana para que el follaje se seque con el sol.",
      "Evita encharcamientos asegurando surcos o canales de drenaje limpios.",
      "Comprueba la humedad metiendo el dedo unos 5 cm en la tierra antes de volver a regar.",
    ],
  },
  {
    categoria: "manejo",
    etiqueta: "Manejo responsable",
    titulo: "Manejo Integrado de Plagas (MIP) antes de aplicar químicos",
    resumen:
      "No toda mancha o insecto requiere químicos inmediatos. Primero identifica la causa y prioriza medidas culturales y preventivas.",
    pasos: [
      "Utiliza trampas cromáticas o monitoreo visual para evaluar si la plaga realmente supera un umbral dañino.",
      "Nunca apliques productos sin etiqueta ni mezcles químicos sin recomendación de un técnico agrónomo.",
      "Protege insectos benéficos (como mariquitas y polinizadores) evitando aplicaciones innecesarias.",
    ],
  },
  {
    categoria: "bpa",
    etiqueta: "Buenas prácticas agrícolas",
    titulo: "Higiene en cosecha, agua limpia y protección personal",
    resumen:
      "Las Buenas Prácticas Agrícolas cuidan la salud de tu familia, aseguran alimentos inocuos y mejoran la calidad comercial de tu cosecha.",
    pasos: [
      "Utiliza agua limpia para el riego de hortalizas de consumo directo como el brócoli.",
      "Usa equipo de protección adecuado cuando manipules cualquier insumo agrícola autorizado.",
      "Almacena herramientas e insumos fuera del alcance de niños, animales y fuentes de agua.",
    ],
  },
];

const gridEl = document.getElementById("recomendaciones-grid");
const filterButtons = document.querySelectorAll(".filter-btn");

function renderRecomendaciones(categoria) {
  const filtradas =
    categoria === "todas"
      ? RECOMENDACIONES
      : RECOMENDACIONES.filter((item) => item.categoria === categoria);

  gridEl.innerHTML = filtradas
    .map(
      (item) => `
      <article class="card">
        <span class="badge badge-green">${escapeHtml(item.etiqueta)}</span>
        <h2 style="font-size: 1.25rem; margin: 0.65rem 0 0.5rem;">${escapeHtml(item.titulo)}</h2>
        <p>${escapeHtml(item.resumen)}</p>
        <ul class="detail-list">
          ${item.pasos.map((paso) => `<li>${escapeHtml(paso)}</li>`).join("")}
        </ul>
      </article>
    `
    )
    .join("");
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    filterButtons.forEach((b) => b.classList.remove("active"));
    button.classList.add("active");
    renderRecomendaciones(button.getAttribute("data-categoria") || "todas");
  });
});

document.addEventListener("DOMContentLoaded", () => {
  renderRecomendaciones("todas");
});
