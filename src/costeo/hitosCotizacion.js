// Condiciones de pago de una cotización armadas desde las partidas del Costeo.
// Las usan "Generar cotización" y "Sincronizar con cotización", para que ambas
// dejen exactamente los mismos hitos en la cotización.
import { BASE_TOTAL } from "../calculos.js";

// "25% Anticipo (día 0) · 25% Avance (30 días) · 50% Final"
export function condicionHito(p) {
  return [
    Number(p.pctAnticipo) > 0 ? `${p.pctAnticipo}% Anticipo (día 0)` : null,
    Number(p.pctParcial) > 0 ? `${p.pctParcial}% Avance${Number(p.diasParcial) > 0 ? ` (${p.diasParcial} días)` : ""}` : null,
    Number(p.pctFinalizar) > 0 ? `${p.pctFinalizar}% Final${Number(p.diasFinalizar) > 0 ? ` (${p.diasFinalizar} días)` : ""}` : null,
  ].filter(Boolean).join(" · ");
}

// Descripción visible del hito: si es un % del total del proyecto, queda explícito.
export function descripcionHito(p) {
  const base = p.concepto || "Hito de pago";
  if (p.faseId !== BASE_TOTAL) return base;
  const pct = Math.round((Number(p.pctTotal) || 0) * 10) / 10;
  return `${base} (${pct}% del total)`;
}

// Filas de quote_lines (tipo "hito") para insertar en la cotización.
export function lineasHito(partidas, quoteId, sapBase, ordenInicio = 0) {
  return (partidas || []).map((p, i) => ({
    quote_id: quoteId, product_id: null,
    codigo: `${sapBase}-P${String(i + 1).padStart(2, "0")}`,
    descripcion: descripcionHito(p), cantidad: 1,
    precio_unitario: Number(p.monto) || 0, descuento: 0, tipo_linea: "hito",
    hito: condicionHito(p),
    subtotal: Number(p.monto) || 0, orden: ordenInicio + i,
  }));
}

// % de anticipo / avance / final del conjunto de partidas, sobre la base indicada.
export function porcentajesPago(partidas, base) {
  const suma = (campo) => (partidas || []).reduce((s, p) => s + ((Number(p.monto) || 0) * (Number(p[campo]) || 0)) / 100, 0);
  const pct = (v) => (base > 0 ? Math.round((v / base) * 100) : 0);
  return { pctAnt: pct(suma("pctAnticipo")), pctPar: pct(suma("pctParcial")), pctFin: pct(suma("pctFinalizar")) };
}

// Forma de pago de la cotización: con partidas queda "Según partidas" (se detallan en el PDF).
export function formaPagoDesdePartidas(partidas, actual = "A convenir") {
  return (partidas || []).length > 0 ? "Según partidas" : actual;
}
