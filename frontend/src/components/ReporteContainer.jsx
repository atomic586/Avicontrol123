import { useState } from "react";
import { Download, FileSpreadsheet, Filter, X, Calendar } from "lucide-react";
import dayjs from "dayjs";

export function ReporteContainer({
  titulo,
  logoUrl,
  nombreGranja,
  rango,
  onRangoChange,
  datosParaExportar = [],
  columnasExportar = [],
  children,
}) {
  // 🔑 Filtro controlado por el padre (global)
  const [mostrarFiltros, setMostrarFiltros] = useState(true);
  const [desdeLocal, setDesdeLocal] = useState(rango?.desde || dayjs().subtract(30, "day").format("YYYY-MM-DD"));
  const [hastaLocal, setHastaLocal] = useState(rango?.hasta || dayjs().format("YYYY-MM-DD"));

  const aplicarFiltro = () => {
    if (!desdeLocal || !hastaLocal) {
      alert("Completá ambas fechas.");
      return;
    }
    if (dayjs(desdeLocal).isAfter(dayjs(hastaLocal))) {
      alert("La fecha 'Desde' no puede ser mayor que 'Hasta'.");
      return;
    }
    if (onRangoChange) onRangoChange(desdeLocal, hastaLocal);
  };

  const exportarCSV = () => {
    if (!datosParaExportar.length || !columnasExportar.length) {
      alert("No hay datos para exportar.");
      return;
    }
    const headers = columnasExportar.map((c) => c.titulo);
    const rows = datosParaExportar.map((row) =>
      columnasExportar.map((c) => c.valor(row))
    );
    const csv = [
      headers.join(","),
      ...rows.map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${titulo.toLowerCase().replace(/\s+/g, "-")}-${dayjs().format("YYYY-MM-DD")}.csv`;
    document.body.appendChild(link); // ✅ fix Firefox
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportarPDF = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex items-center gap-3">
          {logoUrl && (
            <img src={logoUrl} alt="Logo" className="w-12 h-12 object-contain rounded-lg" />
          )}
          <div>
            <h3 className="font-black text-[var(--text-primary)]">{titulo}</h3>
            <p className="text-xs text-[var(--text-secondary)]">{nombreGranja}</p>
            {rango && (
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                <Calendar className="w-3 h-3 inline mr-1" />
                {rango.desde} → {rango.hasta}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setMostrarFiltros(!mostrarFiltros)}
            className="flex items-center gap-1 px-3 py-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <Filter className="w-4 h-4" /> Filtros
          </button>
          <button
            onClick={exportarCSV}
            className="flex items-center gap-1 px-3 py-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" /> CSV
          </button>
          <button
            onClick={exportarPDF}
            className="flex items-center gap-1 px-3 py-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <Download className="w-4 h-4" /> PDF
          </button>
        </div>
      </div>

      {/* Filtros */}
      {mostrarFiltros && (
        <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase block mb-1">
                Desde
              </label>
              <input
                type="date"
                value={desdeLocal}
                onChange={(e) => setDesdeLocal(e.target.value)}
                className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[var(--accent)] outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase block mb-1">
                Hasta
              </label>
              <input
                type="date"
                value={hastaLocal}
                onChange={(e) => setHastaLocal(e.target.value)}
                className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[var(--accent)] outline-none"
              />
            </div>
            <button
              onClick={aplicarFiltro}
              className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-text)] rounded-lg text-sm font-bold hover:opacity-90 transition-opacity"
            >
              Aplicar
            </button>
            <button
              onClick={() => {
                const d = dayjs().subtract(30, "day").format("YYYY-MM-DD");
                const h = dayjs().format("YYYY-MM-DD");
                setDesdeLocal(d);
                setHastaLocal(h);
                if (onRangoChange) onRangoChange(d, h);
              }}
              className="px-4 py-2 border border-[var(--border-color)] rounded-lg text-sm font-bold hover:bg-[var(--bg-secondary)] transition-colors"
            >
              Últimos 30 días
            </button>
            <button
              onClick={() => {
                const d = dayjs().startOf("month").format("YYYY-MM-DD");
                const h = dayjs().format("YYYY-MM-DD");
                setDesdeLocal(d);
                setHastaLocal(h);
                if (onRangoChange) onRangoChange(d, h);
              }}
              className="px-4 py-2 border border-[var(--border-color)] rounded-lg text-sm font-bold hover:bg-[var(--bg-secondary)] transition-colors"
            >
              Este mes
            </button>
          </div>
        </div>
      )}

      <div>{children}</div>
    </div>
  );
}