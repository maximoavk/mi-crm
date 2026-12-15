import React from "react";
import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import { EMPRESA, EMPRESA_RUT, TITULAR, datosPago } from "./shared/empresa.js";
import { partidaCobrado, BASE_TOTAL } from "./calculos.js";

export const fmt = (v) => "$" + Math.round(v || 0).toLocaleString("es-CL");

export async function fetchImageAsDataUri(url) {
  const res = await fetch(url);
  const blob = await res.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export const styles = StyleSheet.create({
  page: { padding: 24, fontSize: 8, fontFamily: "Helvetica", color: "#1e293b" },
  headerRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12, paddingBottom: 8, borderBottomWidth: 2, borderBottomColor: "#e2e8f0" },
  logo: { width: 90, height: 30, objectFit: "contain" },
  headerSub: { fontSize: 7, color: "#64748b" },
  titleBox: { borderWidth: 2, borderColor: "#1e293b", padding: 6, alignItems: "center" },
  titleText: { fontSize: 9, fontWeight: 700, color: "#1e293b" },
  clienteBox: { backgroundColor: "#f8fafc", borderRadius: 4, padding: 8, marginBottom: 12 },
  faseBlock: { marginBottom: 10 },
  faseTitle: { backgroundColor: "#1e293b", color: "#ffffff", padding: 5, fontSize: 9, fontWeight: 700 },
  table: { borderWidth: 1, borderColor: "#e2e8f0" },
  tr: { flexDirection: "row" },
  th: { backgroundColor: "#f1f5f9", padding: 3, fontSize: 6.5, fontWeight: 700 },
  td: { padding: 3, fontSize: 7, borderTopWidth: 1, borderTopColor: "#f1f5f9" },
  subtotalRow: { flexDirection: "row", backgroundColor: "#f8fafc", fontWeight: 700, fontSize: 7.5, borderTopWidth: 2, borderTopColor: "#e2e8f0" },
  descRow: { flexDirection: "row", backgroundColor: "#fefce8", fontSize: 7.5 },
  totalRow: { flexDirection: "row", backgroundColor: "#fef3c7", fontWeight: 800, fontSize: 8 },
  cardsRow: { flexDirection: "row", gap: 4, marginTop: 10, marginBottom: 10 },
  card: { flex: 1, borderWidth: 1, borderColor: "#00C2FF88", borderRadius: 4, padding: 5, alignItems: "center" },
  cardLabel: { fontSize: 6, color: "#64748b", marginBottom: 1 },
  cardValue: { fontSize: 10, fontWeight: 700, color: "#096da3" },
});

const PDF_TYPE_ORDER = { "Equipos": 0, "Ferretería": 1, "Materiales": 1, "Mano de Obra / HH": 2, "Costos Indirectos": 3 };

export function FaseBlockPDF({ fase, variant, codigoPorId, sinIva, partidas }) {
  const isInterno = variant === "interno";
  const sortedItems = [...(fase.items || [])].sort((a, b) => (PDF_TYPE_ORDER[a.tipo] ?? 9) - (PDF_TYPE_ORDER[b.tipo] ?? 9));
  const descColSpan = isInterno ? 6.9 : 5.5;
  const totalColSpan = isInterno ? 9.5 : 7.3;

  // Una fase con pocos ítems se trata como bloque atómico (wrap={false} en un único
  // contenedor): si no entra en lo que resta de la página actual, salta entera a la
  // siguiente, para que ninguna fase quede cortada a la mitad. Por encima de este
  // umbral se vuelve a las filas sueltas (comportamiento anterior) porque react-pdf
  // renderiza mal (superpone texto) un bloque wrap={false} que no entra en NINGUNA
  // página completa — verificado empíricamente: hasta 16 ítems con descripciones
  // largas entra bien como bloque atómico, desde 18 puede saltar dejando una página
  // casi en blanco, y bloques bastante más grandes llegan a superponer el texto.
  const isAtomic = sortedItems.length <= 15;
  const titleStyle = isAtomic ? styles.faseTitle : [styles.faseTitle, { marginTop: 10 }];

  // Avance de pago de la etapa (solo PDF cliente): mismo cálculo de la barra bajo la fase en el Costeo,
  // a partir del cobrado de las partidas de pago vinculadas a esta fase.
  const partidasFase = isInterno ? [] : (partidas || []).filter((p) => String(p.faseId) === String(fase.id));
  const baseCobro = fase.descPct > 0 ? fase.ventaConDesc : fase.ventaBruta;
  const montoPagado = Math.min(Math.round(baseCobro), Math.round(partidasFase.reduce((s, p) => s + partidaCobrado(p), 0)));
  const pagadoPct = baseCobro > 0 ? Math.min(100, Math.round((montoPagado / baseCobro) * 100)) : 0;
  const saldoFase = Math.round(baseCobro) - montoPagado;
  const etapaPagada = pagadoPct >= 100;

  const body = (
    <>
      <Text style={titleStyle}>
        {fase.nombre}
        {pagadoPct > 0 && (
          <Text style={{ color: etapaPagada ? "#4ade80" : "#fbbf24" }}>
            {etapaPagada ? "   ✓ ETAPA PAGADA (100%)" : `   ● ${pagadoPct}% PAGADO`}
          </Text>
        )}
      </Text>
      <View style={styles.tr} wrap={false}>
        <Text style={[styles.th, { flex: 0.6 }]}>COD</Text>
        <Text style={[styles.th, { flex: 2.2 }]}>DESCRIPCIÓN</Text>
        <Text style={[styles.th, { flex: 1.3 }]}>MODELO</Text>
        <Text style={[styles.th, { flex: 0.7, textAlign: "center" }]}>CANT</Text>
        {isInterno && <Text style={[styles.th, { flex: 0.9, textAlign: "right" }]}>P.BRUTO UNIT.</Text>}
        {isInterno && <Text style={[styles.th, { flex: 0.9, textAlign: "right" }]}>NETO UNIT.</Text>}
        {isInterno && <Text style={[styles.th, { flex: 0.6, textAlign: "center" }]}>MARG%</Text>}
        {isInterno && <Text style={[styles.th, { flex: 0.9, textAlign: "right" }]}>COSTO NETO</Text>}
        {isInterno && <Text style={[styles.th, { flex: 0.9, textAlign: "right" }]}>MARGEN $</Text>}
        <Text style={[styles.th, { flex: 0.9, textAlign: "right" }]}>VENTA NETA</Text>
        {!isInterno && <Text style={[styles.th, { flex: 0.9, textAlign: "right" }]}>IVA</Text>}
        <Text style={[styles.th, { flex: 0.9, textAlign: "right" }]}>{isInterno ? "VENTA c/IVA" : sinIva ? "TOTAL NETO" : "TOTAL c/IVA"}</Text>
      </View>
      {sortedItems.map((it) => {
        const cantLabel = it.tipo === "Mano de Obra / HH" ? `${(it.hh || 1) * (it.qty || 1)} HH` : String(it.qty ?? "");
        const precioUnitDisplay = it.tipo === "Mano de Obra / HH" ? fmt(it.valorHH) : it.tipo === "Costos Indirectos" ? fmt(it.costoUnit) : fmt(it.costoUnitNeto || (it.costoNeto / (Number(it.qty) || 1)));
        const netoUnitDisplay = it.ivaVenta > 0 ? fmt(it.costoNeto / (Number(it.qty) || 1)) : "-";
        return (
          <View key={it.id} style={styles.tr} wrap={false}>
            <Text style={[styles.td, { flex: 0.6, color: "#3b82f6" }]}>{codigoPorId[it.id] || ""}</Text>
            <View style={[styles.td, { flex: 2.2 }]}>
              <Text>{it.descripcion || ""}</Text>
              {it.datasheet_url ? <Text style={{ fontSize: 5.5, color: "#94a3b8" }}>{it.datasheet_url}</Text> : null}
            </View>
            <Text style={[styles.td, { flex: 1.3, color: "#94a3b8" }]}>{it.modelo || ""}</Text>
            <Text style={[styles.td, { flex: 0.7, textAlign: "center" }]}>{cantLabel}</Text>
            {isInterno && <Text style={[styles.td, { flex: 0.9, textAlign: "right" }]}>{precioUnitDisplay}</Text>}
            {isInterno && <Text style={[styles.td, { flex: 0.9, textAlign: "right" }]}>{netoUnitDisplay}</Text>}
            {isInterno && <Text style={[styles.td, { flex: 0.6, textAlign: "center" }]}>{it.margen}%</Text>}
            {isInterno && <Text style={[styles.td, { flex: 0.9, textAlign: "right" }]}>{fmt(it.costoNeto)}</Text>}
            {isInterno && <Text style={[styles.td, { flex: 0.9, textAlign: "right", color: "#10b981" }]}>{fmt(it.margenTotal)}</Text>}
            <Text style={[styles.td, { flex: 0.9, textAlign: "right" }]}>{fmt(it.ventaNeta)}</Text>
            {!isInterno && <Text style={[styles.td, { flex: 0.9, textAlign: "right", color: "#64748b" }]}>{it.ivaVenta > 0 ? fmt(it.ivaVenta) : "-"}</Text>}
            <Text style={[styles.td, { flex: 0.9, textAlign: "right", fontWeight: 700, color: "#096da3" }]}>{fmt(it.ventaBruta)}</Text>
          </View>
        );
      })}
      <View style={styles.subtotalRow} wrap={false}>
        <Text style={{ flex: descColSpan, padding: 3 }}>Subtotal {fase.nombre}</Text>
        {isInterno && <Text style={{ flex: 0.9, textAlign: "right", padding: 3 }}>{fmt(fase.costoNeto)}</Text>}
        {isInterno && <Text style={{ flex: 0.9, textAlign: "right", padding: 3, color: "#10b981" }}>{fmt(fase.margenTotal)}</Text>}
        <Text style={{ flex: 0.9, textAlign: "right", padding: 3 }}>{fmt(fase.ventaNeta)}</Text>
        {!isInterno && <Text style={{ flex: 0.9, textAlign: "right", padding: 3, color: "#64748b" }}>{fmt(fase.ventaBruta - fase.ventaNeta)}</Text>}
        <Text style={{ flex: 0.9, textAlign: "right", padding: 3, color: "#096da3" }}>{fmt(fase.ventaBruta)}</Text>
      </View>
      {fase.descPct > 0 && (
        <>
          <View style={styles.descRow} wrap={false}>
            <Text style={{ flex: totalColSpan, padding: 3, color: "#92400e" }}>Descuento {fase.descPct}%</Text>
            <Text style={{ flex: 0.9, textAlign: "right", padding: 3, color: "#b45309", fontWeight: 700 }}>− {fmt(fase.descMonto)}</Text>
          </View>
          <View style={styles.totalRow} wrap={false}>
            <Text style={{ flex: totalColSpan, padding: 3, color: "#78350f" }}>TOTAL FASE CON DESCUENTO</Text>
            <Text style={{ flex: 0.9, textAlign: "right", padding: 3, color: "#096da3" }}>{fmt(fase.ventaConDesc)}</Text>
          </View>
        </>
      )}
      {pagadoPct > 0 && (
        <View style={[styles.descRow, { backgroundColor: etapaPagada ? "#dcfce7" : "#fef3c7" }]} wrap={false}>
          <Text style={{ flex: totalColSpan, padding: 3, fontWeight: 700, color: etapaPagada ? "#166534" : "#92400e" }}>
            {etapaPagada ? "ETAPA PAGADA" : `PAGADO ${pagadoPct}% (saldo pendiente ${fmt(saldoFase)})`}
          </Text>
          <Text style={{ flex: 0.9, textAlign: "right", padding: 3, fontWeight: 700, color: etapaPagada ? "#166534" : "#b45309" }}>
            {fmt(montoPagado)}
          </Text>
        </View>
      )}
    </>
  );

  return isAtomic ? <View style={styles.faseBlock} wrap={false}>{body}</View> : body;
}

export function CosteoInternoDoc({ proyecto, fasesCalc, codigosPorFaseArr, totales, partidas, logoDataUri }) {
  // Control de partidas de pago (conciliación): una fila por hito, con su base (fase o % del total).
  const hitos = (partidas || []).map((p) => {
    const monto = Math.round(Number(p.monto) || 0);
    const cobrado = Math.round(partidaCobrado(p));
    const fase = (fasesCalc || []).find((f) => String(f.id) === String(p.faseId));
    return {
      id: p.id, concepto: p.concepto || "Hito",
      base: p.faseId === BASE_TOTAL ? `${Number(p.pctTotal) || 0}% del total del proyecto` : (fase ? fase.nombre : "Sin fase"),
      monto, cobrado, saldo: monto - cobrado,
      ant: (monto * (Number(p.pctAnticipo) || 0)) / 100,
      par: (monto * (Number(p.pctParcial) || 0)) / 100,
      fin: (monto * (Number(p.pctFinalizar) || 0)) / 100,
    };
  });
  const hSum = (k) => hitos.reduce((s, h) => s + h[k], 0);
  return (
    <Document>
      <Page size="A4" orientation="landscape" style={styles.page} wrap>
        <View style={styles.headerRow}>
          <View>
            {logoDataUri ? <Image src={logoDataUri} style={styles.logo} /> : null}
            <Text style={styles.headerSub}>{`RUT: ${EMPRESA.rut} · ${EMPRESA.email} · ${TITULAR.telefono}`}</Text>
          </View>
          <View style={styles.titleBox}>
            <Text style={styles.titleText}>COSTEO INTERNO</Text>
            <Text style={styles.headerSub}>{proyecto.fecha || ""}</Text>
          </View>
        </View>
        <View style={styles.clienteBox}>
          <Text style={{ fontSize: 10, fontWeight: 700 }}>{proyecto.nombre}</Text>
          <Text style={{ fontSize: 8, marginTop: 2 }}>Cliente: {proyecto.clienteNombre || ""}   Empresa: {proyecto.clienteEmpresa || ""}</Text>
          <Text style={{ fontSize: 8 }}>RUT: {proyecto.clienteRut || ""}   Tel: {proyecto.clienteTelefono || ""}</Text>
        </View>
        {fasesCalc.map((f, fi) => (
          <FaseBlockPDF key={f.id} fase={f} variant="interno" codigoPorId={codigosPorFaseArr[fi]} />
        ))}
        <View style={styles.cardsRow} wrap={false}>
          <View style={styles.card}><Text style={styles.cardLabel}>COSTO NETO TOTAL</Text><Text style={styles.cardValue}>{fmt(totales.costo)}</Text></View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>MARGEN TOTAL</Text>
            <Text style={styles.cardValue}>{fmt(totales.margen)}</Text>
            <Text style={{ fontSize: 6, color: "#94a3b8" }}>{totales.margenPct}% s/costo neto</Text>
          </View>
          <View style={styles.card}><Text style={styles.cardLabel}>VENTA NETA</Text><Text style={styles.cardValue}>{fmt(totales.ventaNeta)}</Text></View>
          {totales.descuento > 0 ? (
            <>
              <View style={styles.card}><Text style={styles.cardLabel}>DESCUENTO</Text><Text style={styles.cardValue}>− {fmt(totales.descuento)}</Text></View>
              <View style={styles.card}><Text style={styles.cardLabel}>VENTA NETA C/DESC</Text><Text style={styles.cardValue}>{fmt(totales.ventaNetaConDesc)}</Text></View>
              <View style={styles.card}><Text style={styles.cardLabel}>IVA (19%)</Text><Text style={styles.cardValue}>{fmt(totales.ivaConDesc)}</Text></View>
              <View style={[styles.card, { borderWidth: 2, borderColor: "#00C2FF" }]}><Text style={styles.cardLabel}>TOTAL FINAL c/IVA</Text><Text style={styles.cardValue}>{fmt(totales.ventaFinal)}</Text></View>
            </>
          ) : (
            <View style={[styles.card, { borderWidth: 2, borderColor: "#00C2FF" }]}><Text style={styles.cardLabel}>VENTA c/IVA</Text><Text style={styles.cardValue}>{fmt(totales.ventaBruta)}</Text></View>
          )}
        </View>
        {hitos.length > 0 && (
          <View style={{ marginTop: 12 }} wrap={false}>
            <Text style={{ fontSize: 11, fontWeight: 700, marginBottom: 6 }}>Control de Partidas de Pago</Text>
            <View style={styles.tr}>
              <Text style={[styles.th, { flex: 2.4, textAlign: "left" }]}>HITO</Text>
              <Text style={[styles.th, { flex: 2, textAlign: "left" }]}>BASE</Text>
              <Text style={[styles.th, { flex: 1.1, textAlign: "right" }]}>MONTO</Text>
              <Text style={[styles.th, { flex: 1.1, textAlign: "right", color: "#3b82f6" }]}>ANTICIPO</Text>
              <Text style={[styles.th, { flex: 1.1, textAlign: "right", color: "#10b981" }]}>PARCIAL</Text>
              <Text style={[styles.th, { flex: 1.1, textAlign: "right", color: "#f59e0b" }]}>FINALIZAR</Text>
              <Text style={[styles.th, { flex: 1.1, textAlign: "right", color: "#0891b2" }]}>COBRADO</Text>
              <Text style={[styles.th, { flex: 1.1, textAlign: "right" }]}>SALDO</Text>
            </View>
            {hitos.map((h) => (
              <View key={h.id} style={styles.tr}>
                <Text style={[styles.td, { flex: 2.4 }]}>{h.concepto}</Text>
                <Text style={[styles.td, { flex: 2 }]}>{h.base}</Text>
                <Text style={[styles.td, { flex: 1.1, textAlign: "right" }]}>{fmt(h.monto)}</Text>
                <Text style={[styles.td, { flex: 1.1, textAlign: "right", color: "#3b82f6" }]}>{h.ant > 0 ? fmt(h.ant) : "-"}</Text>
                <Text style={[styles.td, { flex: 1.1, textAlign: "right", color: "#10b981" }]}>{h.par > 0 ? fmt(h.par) : "-"}</Text>
                <Text style={[styles.td, { flex: 1.1, textAlign: "right", color: "#f59e0b" }]}>{h.fin > 0 ? fmt(h.fin) : "-"}</Text>
                <Text style={[styles.td, { flex: 1.1, textAlign: "right", color: "#0891b2" }]}>{h.cobrado > 0 ? fmt(h.cobrado) : "-"}</Text>
                <Text style={[styles.td, { flex: 1.1, textAlign: "right", color: h.saldo > 0 ? "#b45309" : "#10b981" }]}>{h.saldo > 0 ? fmt(h.saldo) : "Saldado"}</Text>
              </View>
            ))}
            <View style={styles.subtotalRow}>
              <Text style={{ flex: 4.4, padding: 3 }}>TOTAL</Text>
              <Text style={{ flex: 1.1, textAlign: "right", padding: 3 }}>{fmt(hSum("monto"))}</Text>
              <Text style={{ flex: 1.1, textAlign: "right", padding: 3, color: "#3b82f6" }}>{fmt(hSum("ant"))}</Text>
              <Text style={{ flex: 1.1, textAlign: "right", padding: 3, color: "#10b981" }}>{fmt(hSum("par"))}</Text>
              <Text style={{ flex: 1.1, textAlign: "right", padding: 3, color: "#f59e0b" }}>{fmt(hSum("fin"))}</Text>
              <Text style={{ flex: 1.1, textAlign: "right", padding: 3, color: "#0891b2" }}>{fmt(hSum("cobrado"))}</Text>
              <Text style={{ flex: 1.1, textAlign: "right", padding: 3 }}>{fmt(hSum("saldo"))}</Text>
            </View>
          </View>
        )}
        <View style={{ position: "absolute", bottom: 10, left: 24 }} fixed>
          <Text style={{ fontSize: 6, color: "#0ea5e9" }}>CLAUDE ERP</Text>
          <Text style={{ fontSize: 8, fontWeight: 900, color: "#0f172a" }}>Polygonos 360</Text>
        </View>
      </Page>
    </Document>
  );
}

export function CosteoClienteDoc({ proyecto, fasesCalc, codigosPorFaseArr, totales, partidas, logoDataUri, sinIva }) {
  const tPartidas = (partidas || []).reduce((s, p) => s + Number(p.monto || 0), 0);
  const tAnticipo = (partidas || []).reduce((s, p) => s + (Number(p.monto || 0) * (Number(p.pctAnticipo) || 0)) / 100, 0);
  const tParcial = (partidas || []).reduce((s, p) => s + (Number(p.monto || 0) * (Number(p.pctParcial) || 0)) / 100, 0);
  const tFinalizar = (partidas || []).reduce((s, p) => s + (Number(p.monto || 0) * (Number(p.pctFinalizar) || 0)) / 100, 0);

  // Resumen de pagos (mismo cálculo que el avance bajo cada fase del Costeo).
  // Con hitos sobre el total del proyecto, cada hito es una fila; las etapas
  // solo aparecen si tienen partidas propias.
  const hitosTotal = (partidas || []).filter((p) => p.faseId === BASE_TOTAL);
  const filaResumen = (id, nombre, base, cobrado) => {
    const pagado = Math.min(base, Math.round(cobrado));
    return { id, nombre, base, pagado, pendiente: base - pagado, pct: base > 0 ? Math.round((pagado / base) * 100) : 0 };
  };
  const resumenEtapas = fasesCalc
    .filter((f) => hitosTotal.length === 0 || (partidas || []).some((p) => String(p.faseId) === String(f.id)))
    .map((f) => filaResumen(
      f.id, f.nombre, Math.round(f.descPct > 0 ? f.ventaConDesc : f.ventaBruta),
      (partidas || []).filter((p) => String(p.faseId) === String(f.id)).reduce((s, p) => s + partidaCobrado(p), 0),
    ));
  const resumenHitos = hitosTotal.map((p) => filaResumen(p.id, `${p.concepto || "Hito"} (${Number(p.pctTotal) || 0}% del total)`, Math.round(Number(p.monto) || 0), partidaCobrado(p)));
  const resumenPagos = [...resumenEtapas, ...resumenHitos];
  const rTotal = resumenPagos.reduce((s, r) => s + r.base, 0);
  const rPagado = resumenPagos.reduce((s, r) => s + r.pagado, 0);
  const rPendiente = rTotal - rPagado;
  const rPct = rTotal > 0 ? Math.round((rPagado / rTotal) * 100) : 0;
  const hayPagos = rPagado > 0;

  return (
    <Document>
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.headerRow}>
          <View>
            {logoDataUri ? <Image src={logoDataUri} style={styles.logo} /> : null}
          </View>
          <View style={[styles.titleBox, { borderColor: "#1e40af" }]}>
            <Text style={[styles.titleText, { color: "#1e40af" }]}>PRESUPUESTO</Text>
            <Text style={styles.headerSub}>{proyecto.fecha || ""}</Text>
          </View>
        </View>
        <View style={styles.clienteBox}>
          <Text style={{ fontSize: 11, fontWeight: 700 }}>{proyecto.nombre}</Text>
          <Text style={{ fontSize: 8, marginTop: 2 }}>Cliente: {proyecto.clienteNombre || ""}   Empresa: {proyecto.clienteEmpresa || ""}</Text>
          <Text style={{ fontSize: 8 }}>RUT: {proyecto.clienteRut || ""}</Text>
        </View>
        {fasesCalc.map((f, fi) => (
          <FaseBlockPDF key={f.id} fase={f} variant="cliente" codigoPorId={codigosPorFaseArr[fi]} sinIva={sinIva} partidas={partidas} />
        ))}
        <View style={styles.cardsRow} wrap={false}>
          <View style={styles.card}><Text style={styles.cardLabel}>TOTAL NETO</Text><Text style={styles.cardValue}>{fmt(totales.ventaNeta)}</Text></View>
          {sinIva ? (
            totales.descuento > 0 && (
              <>
                <View style={styles.card}><Text style={styles.cardLabel}>DESCUENTO</Text><Text style={styles.cardValue}>− {fmt(totales.descuento)}</Text></View>
                <View style={[styles.card, { borderWidth: 2, borderColor: "#00C2FF" }]}><Text style={styles.cardLabel}>TOTAL FINAL</Text><Text style={styles.cardValue}>{fmt(totales.ventaNetaConDesc)}</Text></View>
              </>
            )
          ) : totales.descuento > 0 ? (
            <>
              <View style={styles.card}><Text style={styles.cardLabel}>DESCUENTO</Text><Text style={styles.cardValue}>− {fmt(totales.descuento)}</Text></View>
              <View style={styles.card}><Text style={styles.cardLabel}>NETO C/DESC</Text><Text style={styles.cardValue}>{fmt(totales.ventaNetaConDesc)}</Text></View>
              <View style={styles.card}><Text style={styles.cardLabel}>IVA (19%)</Text><Text style={styles.cardValue}>{fmt(totales.ivaConDesc)}</Text></View>
              <View style={[styles.card, { borderWidth: 2, borderColor: "#00C2FF" }]}><Text style={styles.cardLabel}>TOTAL FINAL c/IVA</Text><Text style={styles.cardValue}>{fmt(totales.ventaFinal)}</Text></View>
            </>
          ) : (
            <>
              <View style={styles.card}><Text style={styles.cardLabel}>IVA (19%)</Text><Text style={styles.cardValue}>{fmt(totales.ventaBruta - totales.ventaNeta)}</Text></View>
              <View style={[styles.card, { borderWidth: 2, borderColor: "#00C2FF" }]}><Text style={styles.cardLabel}>TOTAL c/IVA</Text><Text style={styles.cardValue}>{fmt(totales.ventaBruta)}</Text></View>
            </>
          )}
        </View>
        {(partidas || []).length > 0 && (
          <>
            <Text style={{ fontSize: 11, fontWeight: 700, marginTop: 12, marginBottom: 6 }}>Partidas de Pago</Text>
            <View style={styles.tr} wrap={false}>
              <Text style={[styles.th, { flex: 3, textAlign: "left" }]}>CONCEPTO</Text>
              <Text style={[styles.th, { flex: 1.2, textAlign: "right" }]}>MONTO</Text>
              <Text style={[styles.th, { flex: 1.2, textAlign: "right", color: "#3b82f6" }]}>ANTICIPO</Text>
              <Text style={[styles.th, { flex: 1.2, textAlign: "right", color: "#10b981" }]}>PARCIAL</Text>
              <Text style={[styles.th, { flex: 1.2, textAlign: "right", color: "#f59e0b" }]}>AL FINALIZAR</Text>
            </View>
            {(partidas || []).map((p) => {
              const m = Number(p.monto || 0), a = (m * (Number(p.pctAnticipo) || 0)) / 100, pa = (m * (Number(p.pctParcial) || 0)) / 100, fi = (m * (Number(p.pctFinalizar) || 0)) / 100;
              return (
                <View key={p.id} style={styles.tr} wrap={false}>
                  <Text style={[styles.td, { flex: 3 }]}>{p.concepto || ""}{p.faseId === BASE_TOTAL ? ` (${Number(p.pctTotal) || 0}% del total)` : ""}</Text>
                  <Text style={[styles.td, { flex: 1.2, textAlign: "right" }]}>{fmt(m)}</Text>
                  <Text style={[styles.td, { flex: 1.2, textAlign: "right", color: "#3b82f6" }]}>{a > 0 ? fmt(a) : "-"}</Text>
                  <Text style={[styles.td, { flex: 1.2, textAlign: "right", color: "#10b981" }]}>{pa > 0 ? fmt(pa) : "-"}</Text>
                  <Text style={[styles.td, { flex: 1.2, textAlign: "right", color: "#f59e0b" }]}>{fi > 0 ? fmt(fi) : "-"}</Text>
                </View>
              );
            })}
            <View style={styles.subtotalRow} wrap={false}>
              <Text style={{ flex: 3, padding: 3 }}>TOTAL</Text>
              <Text style={{ flex: 1.2, textAlign: "right", padding: 3 }}>{fmt(tPartidas)}</Text>
              <Text style={{ flex: 1.2, textAlign: "right", padding: 3, color: "#3b82f6" }}>{fmt(tAnticipo)}</Text>
              <Text style={{ flex: 1.2, textAlign: "right", padding: 3, color: "#10b981" }}>{fmt(tParcial)}</Text>
              <Text style={{ flex: 1.2, textAlign: "right", padding: 3, color: "#f59e0b" }}>{fmt(tFinalizar)}</Text>
            </View>
          </>
        )}
        {hayPagos && (
          <View style={{ marginTop: 12 }} wrap={false}>
            <Text style={{ fontSize: 11, fontWeight: 700, marginBottom: 6 }}>{hitosTotal.length > 0 ? "Resumen de Pagos" : "Resumen de Pagos por Etapa"}</Text>
            <View style={styles.tr}>
              <Text style={[styles.th, { flex: 3, textAlign: "left" }]}>{hitosTotal.length > 0 ? "HITO / ETAPA" : "ETAPA"}</Text>
              <Text style={[styles.th, { flex: 1.2, textAlign: "right" }]}>TOTAL</Text>
              <Text style={[styles.th, { flex: 1.2, textAlign: "right", color: "#10b981" }]}>PAGADO</Text>
              <Text style={[styles.th, { flex: 0.7, textAlign: "right" }]}>%</Text>
              <Text style={[styles.th, { flex: 1.2, textAlign: "right", color: "#f59e0b" }]}>PENDIENTE</Text>
            </View>
            {resumenPagos.map((r) => (
              <View key={r.id} style={styles.tr}>
                <Text style={[styles.td, { flex: 3 }]}>{r.nombre}</Text>
                <Text style={[styles.td, { flex: 1.2, textAlign: "right" }]}>{fmt(r.base)}</Text>
                <Text style={[styles.td, { flex: 1.2, textAlign: "right", color: "#10b981" }]}>{r.pagado > 0 ? fmt(r.pagado) : "-"}</Text>
                <Text style={[styles.td, { flex: 0.7, textAlign: "right" }]}>{r.pct}%</Text>
                <Text style={[styles.td, { flex: 1.2, textAlign: "right", color: r.pendiente > 0 ? "#f59e0b" : "#10b981" }]}>{r.pendiente > 0 ? fmt(r.pendiente) : "Pagada"}</Text>
              </View>
            ))}
            <View style={styles.subtotalRow}>
              <Text style={{ flex: 3, padding: 3 }}>TOTAL</Text>
              <Text style={{ flex: 1.2, textAlign: "right", padding: 3 }}>{fmt(rTotal)}</Text>
              <Text style={{ flex: 1.2, textAlign: "right", padding: 3, color: "#10b981" }}>{fmt(rPagado)}</Text>
              <Text style={{ flex: 0.7, textAlign: "right", padding: 3 }}>{rPct}%</Text>
              <Text style={{ flex: 1.2, textAlign: "right", padding: 3, color: "#f59e0b" }}>{fmt(rPendiente)}</Text>
            </View>
          </View>
        )}
        <View style={{ marginTop: 16, borderTopWidth: 1, borderTopColor: "#e2e8f0", paddingTop: 8 }} wrap={false}>
          <Text style={{ fontSize: 8, fontWeight: 700, marginBottom: 3 }}>Datos de Pago</Text>
          <Text style={{ fontSize: 7.5, color: "#334155" }}>{datosPago(sinIva ? "personal" : "empresa")}</Text>
        </View>
        <View style={{ marginTop: 16, alignItems: "flex-end" }} wrap={false}>
          <Text style={{ fontSize: 8, fontWeight: 700 }}>Firmado digitalmente por</Text>
          <Text style={{ fontSize: 8, fontWeight: 700 }}>MAXIMO MANUEL HUDSON BLANCO</Text>
          <Text style={{ fontSize: 7, color: "#64748b" }}>{EMPRESA_RUT}</Text>
        </View>
      </Page>
    </Document>
  );
}
