import { useState } from "react";
import { Download, FileSpreadsheet, FileText, Calendar } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import dayjs from "dayjs";

export function ReporteContainer({
  titulo,
  logoUrl,
  nombreGranja,
  children,
  onFiltro,
  datosParaExportar = [],
  columnasExportar = [],
}) {
  const hoy = dayjs();
  const [fechaDesde, setFechaDesde] = useState(hoy.subtract(30, "day").format("YYYY-MM-DD"));
  const [fechaHasta, setFechaHasta] = useState(hoy.format("YYYY-MM-DD"));

  const aplicarFiltro = () => {
    if (onFiltro) onFiltro(fechaDesde, fechaHasta);
  };

  const exportarPDF = () => {
    const doc = new jsPDF();
    if (logoUrl) {
      try {
        doc.addImage(logoUrl, "PNG", 14, 10, 25, 25);
      } catch (e) {
        console.warn("No se pudo cargar el logo en el PDF:", e);
      }
    }

    doc.setFontSize(16);
    doc.setFont(undefined, "bold");
    doc.text(nombreGranja || "AVICONTROL", logoUrl ? 45 : 14, 20);

    doc.setFontSize(12);
    doc.text(titulo, 14, 45);

    doc.setFontSize(9);
    doc.setFont(undefined, "normal");
    doc.text(
      `Periodo: ${dayjs(fechaDesde).format("DD/MM/YYYY")} al ${dayjs(fechaHasta).format("DD/MM/YYYY")}`,
      14,
      52
    );

    if (columnasExportar.length > 0 && datosParaExportar.length > 0) {
      autoTable(doc, {
        startY: 60,
        head: [columnasExportar.map((c) => c.titulo)],
        body: datosParaExportar.map((row) =>
          columnasExportar.map((c) => c.valor(row))
        ),
        theme: "grid",
        headStyles: { fillColor: [59, 130, 246], fontSize: 9 },
        styles: { fontSize: 8 },
      });
    }

    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(
      `Generado el ${dayjs().format("DD/MM/YYYY HH:mm")}`,
      14,
      doc.internal.pageSize.height - 10
    );

    doc.save(`${titulo.toLowerCase().replace(/\s+/g, "-")}-${dayjs().format("YYYYMMDD")}.pdf`);
  };

  const exportarExcel = () => {
    if (columnasExportar.length === 0 || datosParaExportar.length === 0) {
      alert("No hay datos para exportar aún.");
      return;
    }
    const filas = datosParaExportar.map((row) => {
      const fila = {};
      columnasExportar.forEach((c) => {
        fila[c.titulo] = c.valor(row);
      });
      return fila;
    });

    const ws = XLSX.utils.json_to_sheet(filas);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reporte");
    XLSX.writeFile(
      wb,
      `${titulo.toLowerCase().replace(/\s+/g, "-")}-${dayjs().format("YYYYMMDD")}.xlsx`
    );
  };

  return (
    <div className="space-y-6">
      {/* Filtros y exportación */}
      <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex flex-col lg:flex-row justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--text-secondary)]" />
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              />
              <span className="text-sm text-[var(--text-secondary)]">al</span>
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              />
              <button
                onClick={aplicarFiltro}
                className="bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2 rounded-xl text-sm font-bold hover:opacity-90 transition-opacity"
              >
                Aplicar
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={exportarPDF}
              className="flex items-center gap-2 bg-[var(--bg-main)] border border-[var(--border-color)] px-3 py-2 rounded-xl text-sm font-bold hover:bg-[var(--bg-secondary)] transition-colors"
            >
              <FileText className="w-4 h-4" /> PDF
            </button>
            <button
              onClick={exportarExcel}
              className="flex items-center gap-2 bg-[var(--bg-main)] border border-[var(--border-color)] px-3 py-2 rounded-xl text-sm font-bold hover:bg-[var(--bg-secondary)] transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" /> Excel
            </button>
          </div>
        </div>
      </div>

      {children}
    </div>
  );
}