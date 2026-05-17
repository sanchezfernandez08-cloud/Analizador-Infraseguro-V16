const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  AlignmentType, HeadingLevel, BorderStyle, WidthType, ShadingType,
  VerticalAlign, PageNumber, Header, Footer
} = require('docx');
const fs = require('fs');

// Leer datos del JSON pasado como argumento
const datos = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

// ── Helpers ──
const border = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
const borders = { top: border, bottom: border, left: border, right: border };
const borderNone = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const bordersNone = { top: borderNone, bottom: borderNone, left: borderNone, right: borderNone };

function cell(text, opts = {}) {
  const { bold = false, shade = null, align = AlignmentType.LEFT, w = 4500 } = opts;
  return new TableCell({
    borders,
    width: { size: w, type: WidthType.DXA },
    shading: shade ? { fill: shade, type: ShadingType.CLEAR } : undefined,
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    children: [new Paragraph({
      alignment: align,
      children: [new TextRun({ text: String(text), bold, font: "Arial", size: 20 })]
    })]
  });
}

function heading1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 240, after: 120 },
    children: [new TextRun({ text, bold: true, size: 28, font: "Arial", color: "1F3864" })]
  });
}

function heading2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 100 },
    children: [new TextRun({ text, bold: true, size: 24, font: "Arial", color: "2E5D8E" })]
  });
}

function para(text, opts = {}) {
  const { bold = false, size = 20, color = "333333", spacing = { before: 60, after: 60 } } = opts;
  return new Paragraph({
    spacing,
    children: [new TextRun({ text, bold, size, font: "Arial", color })]
  });
}

function tablaDesglose(filas) {
  return new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: [500, 5500, 3000],
    rows: [
      new TableRow({
        children: [
          cell("#", { bold: true, shade: "1F3864", w: 500, align: AlignmentType.CENTER }),
          cell("Concepto", { bold: true, shade: "1F3864", w: 5500 }),
          cell("Valor", { bold: true, shade: "1F3864", w: 3000, align: AlignmentType.RIGHT }),
        ]
      }),
      ...filas.map((f, i) => new TableRow({
        children: [
          cell(f[0], { shade: i % 2 === 0 ? "F5F8FF" : "FFFFFF", w: 500, align: AlignmentType.CENTER }),
          cell(f[1], { shade: i % 2 === 0 ? "F5F8FF" : "FFFFFF", w: 5500 }),
          cell(f[2], { shade: i % 2 === 0 ? "F5F8FF" : "FFFFFF", w: 3000, align: AlignmentType.RIGHT }),
        ]
      }))
    ]
  });
}

function tablaInfoPar(pares) {
  return new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: [3600, 5400],
    rows: pares.map((p, i) => new TableRow({
      children: [
        cell(p[0], { bold: true, shade: i % 2 === 0 ? "EEF3FB" : "FFFFFF", w: 3600 }),
        cell(p[1], { shade: i % 2 === 0 ? "EEF3FB" : "FFFFFF", w: 5400 }),
      ]
    }))
  });
}

function tablaPoliza(filas_poliza) {
  const shade_warn = "FFF3CD";
  const shade_ok   = "D4EDDA";
  return new Table({
    width: { size: 9000, type: WidthType.DXA },
    columnWidths: [4500, 4500],
    rows: filas_poliza.map(([k, v, tipo]) => new TableRow({
      children: [
        cell(k, { bold: true, shade: "F5F8FF", w: 4500 }),
        cell(v, { shade: tipo === "warn" ? shade_warn : tipo === "ok" ? shade_ok : "FFFFFF", w: 4500 }),
      ]
    }))
  });
}

function bloqueComponente(etiq, comp, danio_pct, perdida_real) {
  const res   = comp.res;
  const vr    = res.vr;
  const monto = comp.monto || 0;
  const ratio = monto > 0 ? monto / vr : 0;
  const infra = monto > 0 && ratio < 1;
  const pcts  = res.pcts || {};

  // Daño
  let danio = null, origen_danio = "";
  if (perdida_real && perdida_real > 0) {
    danio = perdida_real;
    origen_danio = `Pérdida real ingresada`;
  } else if (danio_pct > 0) {
    danio = vr * danio_pct / 100;
    origen_danio = `Simulación ${danio_pct}% del VR`;
  }
  const indemn = danio !== null ? (infra ? danio * ratio : danio) : null;

  const filas_desglose = [
    ["1", `VUB ingresado (sin IVA) — ${comp.tipo}/${comp.sis}/${comp.niv}`, `${fmt(res.vub,1)} UF/m²`],
    ["2", "× Factor geográfico", `${fmt(res.fg,2)}`],
    ["3", `× Factor normativo (año ${comp.anio})`, `${fmt(res.fn,2)}`],
    ["4", `× Factor altura (${comp.pisos} pisos)`, `${fmt(res.fa,2)}`],
    ["5", `Costo directo (${fmtI(comp.sup)} m²)`, `${fmt(res.cd,2)} UF`],
    ["6a", `+ Diseño del proyecto (${((pcts.diseno||0.03)*100).toFixed(1)}%)`, `${fmt(res.ind_det["Diseño del proyecto"],2)} UF`],
    ["6b", `+ Gastos generales de obra (${((pcts.gg||0.06)*100).toFixed(1)}%)`, `${fmt(res.ind_det["Gastos generales de obra"],2)} UF`],
    ["6c", `+ Utilidad del contratista (${((pcts.utilidad||0.12)*100).toFixed(1)}%)`, `${fmt(res.ind_det["Utilidad del contratista"],2)} UF`],
    ["6d", `+ Imprevistos (${((pcts.imprevistos||0.10)*100).toFixed(1)}%)`, `${fmt(res.ind_det["Imprevistos"],2)} UF`],
    ["7", "Subtotal sin IVA", `${fmt(res.st,2)} UF`],
    ["8", `+ IVA 19% (sobre subtotal neto)`, `${fmt(res.iv,2)} UF`],
    ["✓", "VALOR DE RECONSTRUCCIÓN", `${fmt(vr,2)} UF`],
  ];

  const filas_poliza = [
    ["Valor de reconstrucción", `${fmt(vr,2)} UF`, ""],
    ["Monto asegurado en póliza", monto > 0 ? `${fmt(monto,2)} UF` : "No indicado", ""],
    ["Cobertura", monto > 0 ? `${(ratio*100).toFixed(1)}%` : "—", ""],
    ["Infraseguro", infra ? "SÍ ⚠" : (monto > 0 ? "NO ✓" : "—"), infra ? "warn" : "ok"],
  ];
  if (infra) filas_poliza.push(["Brecha sin cubrir", `${fmt(vr - monto,2)} UF`, "warn"]);

  const children = [
    heading2(etiq),
    tablaDesglose(filas_desglose),
    new Paragraph({ spacing: { before: 160, after: 80 }, children: [new TextRun({ text: "Análisis de póliza", bold: true, size: 22, font: "Arial", color: "1F3864" })] }),
    tablaPoliza(filas_poliza),
  ];

  if (danio !== null && danio > 0) {
    const fila_sim = [
      ["Origen del siniestro", origen_danio, ""],
      ["Daño / Pérdida", `${fmt(danio,2)} UF`, ""],
      ["Indemnización real", monto > 0 ? `${fmt(indemn,2)} UF` : "Ver VR", ""],
    ];
    if (infra) fila_sim.push(["Pérdida no cubierta", `${fmt(danio - indemn,2)} UF`, "warn"]);
    children.push(
      new Paragraph({ spacing: { before: 160, after: 80 }, children: [new TextRun({ text: "Simulación de siniestro", bold: true, size: 22, font: "Arial", color: "1F3864" })] }),
      tablaPoliza(fila_sim)
    );
  }

  return children;
}

// ── Formateo chileno ──
function fmt(n, decimales) {
  if (n == null) return "—";
  const s = Number(n).toFixed(decimales);
  const [entero, decimal] = s.split(".");
  const enteroFmt = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decimal !== undefined ? `${enteroFmt},${decimal}` : enteroFmt;
}
function fmtI(n) { return fmt(n, 0); }

// ── Construir documento ──
const modo = datos.modo;
const dp   = datos.danio_pct || 0;
const pr   = datos.perdida_real || null;
const children = [];

// Portada / cabecera
children.push(
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 480, after: 120 },
    children: [new TextRun({ text: "INFORME DE VALOR DE RECONSTRUCCIÓN", bold: true, size: 36, font: "Arial", color: "1F3864" })]
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 80 },
    children: [new TextRun({ text: "Conforme DFL 251 · DS 1055 · CCom art. 553 · Ley 21.442 · NCG 556 CMF", size: 18, font: "Arial", color: "666666" })]
  }),
  new Paragraph({ spacing: { before: 0, after: 400 }, children: [new TextRun({ text: " " })] }),
);

// Identificación
children.push(heading1("1. Identificación de la propiedad"));
children.push(tablaInfoPar([
  ["Nombre / Referencia", datos.nombre || "—"],
  ["Dirección", datos.direccion || "—"],
  ["Zona geográfica", datos.zona || "—"],
  ["Número de pisos", String(datos.pisos || "—")],
  ["Año de construcción", String(datos.anio || "—")],
  ["Fecha de cálculo", new Date().toLocaleDateString("es-CL")],
]));
children.push(new Paragraph({ spacing: { before: 200, after: 0 }, children: [new TextRun({ text: " " })] }));

// Contenido según modo
if (modo === "simple") {
  children.push(heading1("2. Cálculo — Inmueble completo"));
  bloqueComponente("Inmueble completo", datos.comp, dp, pr).forEach(c => children.push(c));

} else if (modo === "comunes") {
  children.push(heading1("2. Bienes y espacios comunes (Ley 21.442 art. 43)"));
  children.push(para("Seguro obligatorio de la comunidad. Independiente del seguro de cada unidad privada.", { color: "555555" }));
  if (datos.comp && datos.comp.sup_total) {
    children.push(para(
      `Superficie total del edificio: ${fmtI(datos.comp.sup_total)} m² · ` +
      `Porcentaje bienes comunes: ${Math.round((datos.comp.pct_comun||0)*100)}% · ` +
      `Superficie bienes comunes utilizada: ${fmtI(datos.comp.sup)} m²`,
      { color: "1F3864", bold: true }
    ));
  }
  bloqueComponente("Bienes y espacios comunes", datos.comp, dp, pr).forEach(c => children.push(c));

} else if (modo === "comunidad") {
  // Bloque 1
  children.push(heading1("2. Póliza colectiva — NCG 556 CMF"));
  children.push(heading2("Bloque 1 — Bienes y espacios comunes"));
  children.push(para("Asegurado: la comunidad / condominio. OBLIGATORIO (Ley 21.442 art. 43).", { color: "1F3864", bold: true }));
  if (datos.comp_comun) {
    bloqueComponente("Bienes comunes", datos.comp_comun, dp, pr).forEach(c => children.push(c));
  }
  children.push(new Paragraph({ spacing: { before: 240, after: 0 }, children: [new TextRun({ text: " " })] }));

  // Bloque 2
  children.push(heading2("Bloque 2 — Unidades privadas"));
  children.push(para("Asegurado: cada copropietario individualmente.", { color: "1F3864" }));
  if (datos.unidades && datos.unidades.length > 0) {
    datos.unidades.forEach(u => {
      bloqueComponente(u.nombre || "Unidad", u, dp, pr).forEach(c => children.push(c));
    });
  }

  // Consolidado
  const vr_t = datos.total_vr;
  const m_t  = datos.total_monto || 0;
  const r_t  = m_t > 0 ? m_t / vr_t : 0;
  const i_t  = m_t > 0 && r_t < 1;
  let d_t = null, origen_t = "";
  if (pr && pr > 0) { d_t = pr; origen_t = "Pérdida real ingresada"; }
  else if (dp > 0)   { d_t = vr_t * dp / 100; origen_t = `Simulación ${dp}%`; }
  const ind_t = d_t !== null ? (i_t ? d_t * r_t : d_t) : null;

  children.push(new Paragraph({ spacing: { before: 240, after: 0 }, children: [new TextRun({ text: " " })] }));
  children.push(heading1("3. Consolidado total de la comunidad"));
  const filas_cons = [
    ["VR bienes comunes", `${fmt(datos.vr_comun||0,2)} UF`, ""],
    ["VR unidades privadas", `${fmt(datos.vr_units||0,2)} UF`, ""],
    ["VR TOTAL COMUNIDAD", `${fmt(vr_t,2)} UF`, ""],
    ["Monto asegurado total", m_t > 0 ? `${fmt(m_t,2)} UF` : "No indicado", ""],
    ["Cobertura global", m_t > 0 ? `${(r_t*100).toFixed(1)}%` : "—", ""],
    ["Infraseguro global", i_t ? "SÍ ⚠" : (m_t > 0 ? "NO ✓" : "—"), i_t ? "warn" : "ok"],
  ];
  if (i_t) filas_cons.push(["Brecha total", `${fmt(vr_t - m_t,2)} UF`, "warn"]);
  if (d_t !== null && d_t > 0) {
    filas_cons.push(["Simulación / Pérdida", `${origen_t}: ${fmt(d_t,2)} UF`, ""]);
    if (m_t > 0) filas_cons.push(["Indemnización global", `${fmt(ind_t,2)} UF`, ""]);
    if (i_t && m_t > 0) filas_cons.push(["Pérdida no cubierta", `${fmt(d_t - ind_t,2)} UF`, "warn"]);
  }
  children.push(tablaPoliza(filas_cons));
}

// Pie legal
children.push(new Paragraph({ spacing: { before: 400, after: 80 }, children: [new TextRun({ text: " " })] }));
children.push(new Paragraph({
  border: { top: { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" } },
  spacing: { before: 120, after: 60 },
  children: [new TextRun({ text: "Nota: Este informe es referencial. Los valores deben verificarse con un tasador habilitado y confrontarse con la póliza vigente.", size: 16, font: "Arial", color: "888888", italics: true })]
}));
children.push(para("Normativa aplicable: DFL 251 · DS 1055 · CCom art. 553 · Ley 21.442 · NCG 556 CMF (dic. 2025)", { size: 16, color: "888888" }));
children.push(para("VUB ingresado por el usuario. Tabla MINVU oficial (en pesos, trimestral): www.minvu.gob.cl", { size: 16, color: "888888" }));

// ── Documento final ──
const doc = new Document({
  styles: {
    default: { document: { run: { font: "Arial", size: 20 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 28, bold: true, font: "Arial" },
        paragraph: { spacing: { before: 240, after: 120 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 24, bold: true, font: "Arial" },
        paragraph: { spacing: { before: 200, after: 100 }, outlineLevel: 1 } },
    ]
  },
  sections: [{
    properties: {
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 }
      }
    },
    headers: {
      default: new Header({
        children: [new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ text: "Informe de Valor de Reconstrucción · Seguros Chile", size: 16, font: "Arial", color: "888888" })]
        })]
      })
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: "Página ", size: 16, font: "Arial", color: "888888" }),
            new TextRun({ text: "Informe generado automáticamente", size: 16, font: "Arial", color: "888888" }),
          ]
        })]
      })
    },
    children
  }]
});

Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync(process.argv[3], buffer);
  console.log("OK");
}).catch(e => { console.error(e); process.exit(1); });
