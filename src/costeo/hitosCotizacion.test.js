import { describe, it, expect } from "vitest";
import { BASE_TOTAL } from "../calculos.js";
import { condicionHito, descripcionHito, lineasHito, porcentajesPago, formaPagoDesdePartidas } from "./hitosCotizacion.js";

describe("hitos de cotización desde partidas", () => {
  const hitos = [25, 25, 50].map((pct, i) => ({
    id: i, concepto: ["Anticipo", "Avance", "Entrega"][i], faseId: BASE_TOTAL, pctTotal: pct,
    monto: 1000000 * pct / 100, pctAnticipo: 100, pctParcial: 0, pctFinalizar: 0,
  }));
  it("la descripción deja explícito el % del total", () => {
    expect(descripcionHito(hitos[0])).toBe("Anticipo (25% del total)");
    expect(descripcionHito({ concepto: "Fase 1", faseId: 3, monto: 5 })).toBe("Fase 1");
  });
  it("condicionHito arma el texto de pago con plazos", () => {
    expect(condicionHito({ pctAnticipo: 25, pctParcial: 25, diasParcial: 30, pctFinalizar: 50 }))
      .toBe("25% Anticipo (día 0) · 25% Avance (30 días) · 50% Final");
  });
  it("lineasHito numera, ordena y copia montos", () => {
    const l = lineasHito(hitos, "q1", "POL-0150", 4);
    expect(l.map(x => x.codigo)).toEqual(["POL-0150-P01", "POL-0150-P02", "POL-0150-P03"]);
    expect(l.map(x => x.orden)).toEqual([4, 5, 6]);
    expect(l.map(x => x.subtotal)).toEqual([250000, 250000, 500000]);
    expect(l.every(x => x.tipo_linea === "hito" && x.quote_id === "q1")).toBe(true);
  });
  it("porcentajesPago y forma de pago", () => {
    expect(porcentajesPago(hitos, 1000000).pctAnt).toBe(100);
    expect(formaPagoDesdePartidas(hitos)).toBe("Según partidas");
    expect(formaPagoDesdePartidas([], "Contado")).toBe("Contado");
  });
});
