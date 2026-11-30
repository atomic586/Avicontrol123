import { useState } from "react";
import { useQuery } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { BarChart2, Egg, DollarSign, ShoppingCart, Activity, Shield, Package, Building2 } from "lucide-react";
import { ReporteContainer } from "../components/ReporteContainer";
import { useGranja } from "../context/GranjaContext";
import { useAuth } from "../auth/AuthContext";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import dayjs from "dayjs";

// ============================================================
// QUERIES
// ============================================================
const GET_GRANJAS = gql`
  query GetGranjasReportes {
    granjas { id nombre codigo logoFinal }
  }
`;

const GET_GRANJA_ACTUAL = gql`
  query GetGranjaActual {
    granjaActual { id nombre codigo logoFinal }
  }
`;

const GET_PRODUCCIONES = gql`
  query GetProducciones($fechaDesde: Date, $fechaHasta: Date, $granjaId: ID) {
    producciones(fechaDesde: $fechaDesde, fechaHasta: $fechaHasta, granjaId: $granjaId) {
      id
      fecha
      huevosPrimera
      huevosSegunda
      huevosTercera
      huevosDescartados
      total
      loteId
    }
  }
`;

const GET_VENTAS = gql`
  query GetVentas($granjaId: ID) {
    ventas(granjaId: $granjaId) {
      id
      fecha
      montoTotal
      formaPago
      pedido {
        cliente { nombres apellidos }
      }
    }
  }
`;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Reportes() {
  const [activeTab, setActiveTab] = useState("produccion");
  const { usuario } = useAuth();
  const { granjaActiva, setGranjaActiva } = useGranja();

  const roles = usuario?.roles?.map((r) => r.codigo) || [];
  const esSuperadmin = roles.includes("superadmin") || usuario?.esSuperadmin;

  const { data: dataGranjas } = useQuery(GET_GRANJAS, { skip: !esSuperadmin });
  const { data: dataGranjaActual } = useQuery(GET_GRANJA_ACTUAL, { skip: esSuperadmin });

  const granjaParaReporte = esSuperadmin
    ? granjaActiva || null
    : dataGranjaActual?.granjaActual;

  const tabs = [
    { id: "produccion", label: "Producción", icon: Egg },
    { id: "financiero", label: "Financiero", icon: DollarSign },
    { id: "comprasventas", label: "Compras/Ventas", icon: ShoppingCart },
    { id: "mortalidad", label: "Mortalidad", icon: Activity },
    { id: "sanidad", label: "Sanidad", icon: Shield },
    { id: "inventario", label: "Inventario", icon: Package },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-[var(--text-primary)] flex items-center gap-2">
            <BarChart2 className="w-7 h-7 text-[var(--accent)]" />
            Reportes
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            KPIs, filtros y exportación a PDF/Excel.
            {granjaParaReporte && (
              <span className="ml-2 font-bold text-[var(--accent)]">
                · {granjaParaReporte.nombre}
              </span>
            )}
            {esSuperadmin && !granjaParaReporte && (
              <span className="ml-2 font-bold text-[var(--text-secondary)]">
                · Todas las granjas (consolidado)
              </span>
            )}
          </p>
        </div>

        {esSuperadmin && (
          <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border-color)] px-4 py-2.5 rounded-2xl">
            <Building2 className="w-4 h-4 text-[var(--text-secondary)]" />
            <label className="text-sm font-bold text-[var(--text-secondary)] whitespace-nowrap">
              Granja:
            </label>
            <select
              value={granjaActiva?.id || ""}
              onChange={(e) => {
                const id = e.target.value;
                if (!id) {
                  setGranjaActiva(null);
                } else {
                  const granja = dataGranjas?.granjas?.find((g) => g.id === id);
                  setGranjaActiva(granja || null);
                }
              }}
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl px-3 py-1.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            >
              <option value="">Todas las granjas</option>
              {dataGranjas?.granjas?.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.codigo} - {g.nombre}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="border-b border-[var(--border-color)]">
        <nav className="flex space-x-1 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 font-bold text-sm border-b-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="w-4 h-4" /> {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6">
        {activeTab === "produccion" && <ReporteProduccion granja={granjaParaReporte} />}
        {activeTab === "financiero" && <ReporteFinanciero granja={granjaParaReporte} />}
        {activeTab === "comprasventas" && <ReporteComprasVentas granja={granjaParaReporte} />}
        {activeTab === "mortalidad" && <Placeholder titulo="Reporte de Mortalidad" />}
        {activeTab === "sanidad" && <Placeholder titulo="Reporte de Sanidad" />}
        {activeTab === "inventario" && <Placeholder titulo="Reporte de Inventario" />}
      </div>
    </div>
  );
}

// ============================================================
// REPORTE: PRODUCCIÓN
// ============================================================
function ReporteProduccion({ granja }) {
  const [rango, setRango] = useState({ desde: null, hasta: null });

  const { data, loading } = useQuery(GET_PRODUCCIONES, {
    variables: {
      fechaDesde: rango.desde || dayjs().subtract(30, "day").format("YYYY-MM-DD"),
      fechaHasta: rango.hasta || dayjs().format("YYYY-MM-DD"),
      granjaId: granja?.id || null,
    },
  });

  const producciones = data?.producciones || [];

  const porFecha = {};
  producciones.forEach((p) => {
    if (!porFecha[p.fecha]) {
      porFecha[p.fecha] = { fecha: p.fecha, total: 0, primera: 0, segunda: 0, tercera: 0, descartados: 0 };
    }
    porFecha[p.fecha].total += p.total;
    porFecha[p.fecha].primera += p.huevosPrimera;
    porFecha[p.fecha].segunda += p.huevosSegunda;
    porFecha[p.fecha].tercera += p.huevosTercera;
    porFecha[p.fecha].descartados += p.huevosDescartados;
  });

  const chartData = Object.values(porFecha).sort((a, b) => a.fecha.localeCompare(b.fecha));

  const totales = {
    total: producciones.reduce((acc, p) => acc + p.total, 0),
    primera: producciones.reduce((acc, p) => acc + p.huevosPrimera, 0),
    segunda: producciones.reduce((acc, p) => acc + p.huevosSegunda, 0),
    tercera: producciones.reduce((acc, p) => acc + p.huevosTercera, 0),
    descartados: producciones.reduce((acc, p) => acc + p.huevosDescartados, 0),
  };

  return (
    <ReporteContainer
      titulo="Reporte de Producción"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      onFiltro={(desde, hasta) => setRango({ desde, hasta })}
      datosParaExportar={chartData}
      columnasExportar={[
        { titulo: "Fecha", valor: (r) => r.fecha },
        { titulo: "Primera", valor: (r) => r.primera },
        { titulo: "Segunda", valor: (r) => r.segunda },
        { titulo: "Tercera", valor: (r) => r.tercera },
        { titulo: "Descartados", valor: (r) => r.descartados },
        { titulo: "Total", valor: (r) => r.total },
      ]}
    >
      {loading ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando reporte...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <KPI label="Total Huevos" value={totales.total} accent />
            <KPI label="Primera" value={totales.primera} />
            <KPI label="Segunda" value={totales.segunda} />
            <KPI label="Tercera" value={totales.tercera} />
            <KPI label="Descartados" value={totales.descartados} danger />
          </div>

          <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]">
            <h3 className="font-bold text-[var(--text-primary)] mb-4">Producción Diaria</h3>
            {chartData.length > 0 ? (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="total" stroke="var(--accent)" strokeWidth={3} name="Total" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-80 flex items-center justify-center text-[var(--text-secondary)]">
                Sin datos en el rango seleccionado
              </div>
            )}
          </div>

          <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha</th>
                  <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Primera</th>
                  <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Segunda</th>
                  <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Tercera</th>
                  <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Descartados</th>
                  <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Total</th>
                </tr>
              </thead>
              <tbody>
                {chartData.map((r) => (
                  <tr key={r.fecha} className="border-b border-[var(--border-color)] last:border-0 hover:bg-[var(--bg-secondary)]">
                    <td className="px-4 py-2 font-medium">{r.fecha}</td>
                    <td className="px-4 py-2 text-right">{r.primera}</td>
                    <td className="px-4 py-2 text-right">{r.segunda}</td>
                    <td className="px-4 py-2 text-right">{r.tercera}</td>
                    <td className="px-4 py-2 text-right">{r.descartados}</td>
                    <td className="px-4 py-2 text-right font-bold">{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// REPORTE: FINANCIERO
// ============================================================
function ReporteFinanciero({ granja }) {
  const { data, loading } = useQuery(GET_VENTAS, {
    variables: { granjaId: granja?.id || null },
  });
  const ventas = data?.ventas || [];

  const porMes = {};
  ventas.forEach((v) => {
    const mes = v.fecha.slice(0, 7);
    if (!porMes[mes]) porMes[mes] = { mes, total: 0, count: 0 };
    porMes[mes].total += parseFloat(v.montoTotal);
    porMes[mes].count += 1;
  });

  const chartData = Object.values(porMes).sort((a, b) => a.mes.localeCompare(b.mes));
  const totalGeneral = ventas.reduce((acc, v) => acc + parseFloat(v.montoTotal), 0);

  return (
    <ReporteContainer
      titulo="Reporte Financiero"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      datosParaExportar={ventas.map((v) => ({ ...v, montoTotal: parseFloat(v.montoTotal) }))}
      columnasExportar={[
        { titulo: "Fecha", valor: (r) => r.fecha },
        { titulo: "Cliente", valor: (r) => `${r.pedido?.cliente?.nombres || ""} ${r.pedido?.cliente?.apellidos || ""}` },
        { titulo: "Forma Pago", valor: (r) => r.formaPago },
        { titulo: "Monto", valor: (r) => `Bs. ${r.montoTotal.toFixed(2)}` },
      ]}
    >
      {loading ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KPI label="Ingresos Totales" value={`Bs. ${totalGeneral.toFixed(2)}`} accent />
            <KPI label="N° de Ventas" value={ventas.length} />
            <KPI label="Promedio por Venta" value={`Bs. ${(totalGeneral / (ventas.length || 1)).toFixed(2)}`} />
          </div>

          <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]">
            <h3 className="font-bold text-[var(--text-primary)] mb-4">Ingresos por Mes</h3>
            {chartData.length > 0 ? (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value) => `Bs. ${parseFloat(value).toFixed(2)}`} />
                    <Bar dataKey="total" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-80 flex items-center justify-center text-[var(--text-secondary)]">Sin datos</div>
            )}
          </div>
        </div>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// REPORTE: COMPRAS/VENTAS
// ============================================================
function ReporteComprasVentas({ granja }) {
  const { data, loading } = useQuery(GET_VENTAS, {
    variables: { granjaId: granja?.id || null },
  });
  const ventas = data?.ventas || [];

  return (
    <ReporteContainer
      titulo="Reporte Compras / Ventas"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      datosParaExportar={ventas}
      columnasExportar={[
        { titulo: "Fecha", valor: (r) => r.fecha },
        { titulo: "Cliente", valor: (r) => `${r.pedido?.cliente?.nombres || ""} ${r.pedido?.cliente?.apellidos || ""}` },
        { titulo: "Forma Pago", valor: (r) => r.formaPago },
        { titulo: "Total", valor: (r) => `Bs. ${parseFloat(r.montoTotal).toFixed(2)}` },
      ]}
    >
      {loading ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando...</div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
              <tr>
                <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha</th>
                <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Cliente</th>
                <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Forma Pago</th>
                <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Total</th>
              </tr>
            </thead>
            <tbody>
              {ventas.map((v) => (
                <tr key={v.id} className="border-b border-[var(--border-color)] last:border-0">
                  <td className="px-4 py-2">{v.fecha}</td>
                  <td className="px-4 py-2">{v.pedido?.cliente?.nombres} {v.pedido?.cliente?.apellidos}</td>
                  <td className="px-4 py-2 capitalize">{v.formaPago}</td>
                  <td className="px-4 py-2 text-right font-bold">Bs. {parseFloat(v.montoTotal).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================
function KPI({ label, value, accent, danger }) {
  const color = accent
    ? "text-[var(--accent)]"
    : danger
    ? "text-red-500"
    : "text-[var(--text-primary)]";
  return (
    <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
      <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">{label}</p>
      <p className={`text-2xl font-black mt-1 ${color}`}>{value}</p>
    </div>
  );
}

function Placeholder({ titulo }) {
  return (
    <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
      <BarChart2 className="w-12 h-12 mx-auto text-gray-400 mb-3" />
      <p className="text-[var(--text-primary)] font-bold">{titulo}</p>
      <p className="text-sm text-[var(--text-secondary)] mt-1">
        Este reporte estará disponible próximamente.
      </p>
    </div>
  );
}