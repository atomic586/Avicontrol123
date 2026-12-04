import { useState, useCallback } from "react";
import { useQuery } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  BarChart2, Egg, DollarSign, ShoppingCart, Activity, Shield, Package,
  Building2, TrendingUp, TrendingDown, Users, Truck, AlertTriangle,
  Calendar, Wallet, Receipt,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend,
} from "recharts";
import dayjs from "dayjs";
import { ReporteContainer } from "../components/ReporteContainer";
import { useGranja } from "../context/GranjaContext";
import { useAuth } from "../auth/AuthContext";

// ============================================================
// QUERIES (sin cambios, están bien)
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
      id fecha huevosPrimera huevosSegunda huevosTercera huevosDescartados total loteId
    }
  }
`;

const GET_REPORTE_VENTAS = gql`
  query GetReporteVentas($granjaId: ID, $fechaDesde: Date, $fechaHasta: Date, $todasGranjas: Boolean) {
    reporteVentasDetallado(
      granjaId: $granjaId fechaDesde: $fechaDesde fechaHasta: $fechaHasta todasGranjas: $todasGranjas
    ) {
      fechaDesde fechaHasta totalVentas montoTotal ticketPromedio
      topProductos { productoId nombre tipo cantidadTotal montoTotal numVentas }
      menosVendidos { productoId nombre tipo cantidadTotal montoTotal numVentas }
      topClientes { clienteId nombre montoTotal numCompras }
      porFormaPago { formaPago monto cantidad }
      porDia { fecha monto cantidad }
      porGranja { granjaId granjaNombre monto cantidad }
    }
  }
`;

const GET_REPORTE_COMPRAS = gql`
  query GetReporteCompras($granjaId: ID, $fechaDesde: Date, $fechaHasta: Date, $todasGranjas: Boolean) {
    reporteComprasDetallado(
      granjaId: $granjaId fechaDesde: $fechaDesde fechaHasta: $fechaHasta todasGranjas: $todasGranjas
    ) {
      fechaDesde fechaHasta totalCompras montoTotal ticketPromedio
      topInsumos { insumoId nombre tipo cantidadTotal montoTotal numCompras }
      topProductos { productoId nombre tipo cantidadTotal montoTotal numCompras }
      topProveedores { proveedorId nombre montoTotal numCompras }
      porDia { fecha monto cantidad }
    }
  }
`;

const GET_REPORTE_MORTALIDAD = gql`
  query GetReporteMortalidad($fechaDesde: Date, $fechaHasta: Date, $granjaId: ID, $todasGranjas: Boolean) {
    reporteMortalidad(
      fechaDesde: $fechaDesde fechaHasta: $fechaHasta granjaId: $granjaId todasGranjas: $todasGranjas
    ) { fecha muertes }
  }
`;

const GET_REPORTE_SANIDAD = gql`
  query GetReporteSanidad($fechaDesde: Date, $fechaHasta: Date, $granjaId: ID, $todasGranjas: Boolean) {
    reporteSanidad(
      fechaDesde: $fechaDesde fechaHasta: $fechaHasta granjaId: $granjaId todasGranjas: $todasGranjas
    ) { id fecha tipo descripcion loteCodigo }
  }
`;

const GET_REPORTE_INVENTARIO = gql`
  query GetReporteInventario($granjaId: ID, $todasGranjas: Boolean) {
    reporteInventarioDetallado(granjaId: $granjaId todasGranjas: $todasGranjas) {
      totalInsumos totalProductos valorTotalInsumos valorTotalProductos
      porTipo { tipo label cantidad valorTotal bajoStock }
      itemsBajoStock { id nombre tipo stock stockMinimo esInsumo }
      itemsPorVencer { id nombre tipo stock fechaVencimiento diasRestantes }
    }
  }
`;

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899"];

// ============================================================
// HELPERS
// ============================================================
const n = (v) => {
  const x = parseFloat(v);
  return Number.isFinite(x) ? x : 0;
};
const fmtMoney = (v) => `Bs. ${n(v).toFixed(2)}`;
const fmtNum = (v) => n(v).toLocaleString();

// ============================================================
// COMPONENTE PRINCIPAL — ahora dueño del filtro global
// ============================================================
export default function Reportes() {
  const [activeTab, setActiveTab] = useState("produccion");
  // 🔑 FILTRO GLOBAL — vive aquí y se pasa a todos los hijos
  const [rango, setRango] = useState({
    desde: dayjs().subtract(30, "day").format("YYYY-MM-DD"),
    hasta: dayjs().format("YYYY-MM-DD"),
  });

  const { usuario } = useAuth();
  const { granjaActiva, setGranjaActiva } = useGranja();

  const roles = usuario?.roles?.map((r) => r.codigo) || [];
  const esSuperadmin = roles.includes("superadmin") || usuario?.esSuperadmin;

  const { data: dataGranjas } = useQuery(GET_GRANJAS, { skip: !esSuperadmin });
  const { data: dataGranjaActual } = useQuery(GET_GRANJA_ACTUAL, { skip: esSuperadmin });

  const granjaParaReporte = esSuperadmin
    ? granjaActiva || null
    : dataGranjaActual?.granjaActual;

  const onRangoChange = useCallback((desde, hasta) => {
    if (!desde || !hasta) return;
    if (dayjs(desde).isAfter(dayjs(hasta))) {
      alert("La fecha 'Desde' no puede ser mayor que 'Hasta'.");
      return;
    }
    setRango({ desde, hasta });
  }, []);

  const tabs = [
    { id: "produccion", label: "Producción", icon: Egg },
    { id: "financiero", label: "Financiero", icon: Wallet },
    { id: "ventas", label: "Ventas", icon: TrendingUp },
    { id: "compras", label: "Compras", icon: ShoppingCart },
    { id: "mortalidad", label: "Mortalidad", icon: Activity },
    { id: "sanidad", label: "Sanidad", icon: Shield },
    { id: "inventario", label: "Inventario", icon: Package },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-[var(--text-primary)] flex items-center gap-2">
            <BarChart2 className="w-7 h-7 text-[var(--accent)]" /> Reportes Avanzados
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            KPIs, filtros globales, gráficos y exportación
            {granjaParaReporte && (
              <span className="ml-2 font-bold text-[var(--accent)]">· {granjaParaReporte.nombre}</span>
            )}
            <span className="ml-2 text-xs">
              ({rango.desde} → {rango.hasta})
            </span>
          </p>
        </div>
        {esSuperadmin && (
          <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border-color)] px-4 py-2.5 rounded-2xl">
            <Building2 className="w-4 h-4 text-[var(--text-secondary)]" />
            <select
              value={granjaActiva?.id || ""}
              onChange={(e) => {
                const id = e.target.value;
                if (!id) setGranjaActiva(null);
                else setGranjaActiva(dataGranjas?.granjas?.find((g) => g.id === id) || null);
              }}
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl px-3 py-1.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            >
              <option value="">Todas las granjas</option>
              {dataGranjas?.granjas?.map((g) => (
                <option key={g.id} value={g.id}>{g.codigo} - {g.nombre}</option>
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
        {activeTab === "produccion" && <ReporteProduccion granja={granjaParaReporte} rango={rango} onRangoChange={onRangoChange} />}
        {activeTab === "financiero" && <ReporteFinanciero granja={granjaParaReporte} esSuperadmin={esSuperadmin} rango={rango} onRangoChange={onRangoChange} />}
        {activeTab === "ventas" && <ReporteVentas granja={granjaParaReporte} esSuperadmin={esSuperadmin} rango={rango} onRangoChange={onRangoChange} />}
        {activeTab === "compras" && <ReporteCompras granja={granjaParaReporte} esSuperadmin={esSuperadmin} rango={rango} onRangoChange={onRangoChange} />}
        {activeTab === "mortalidad" && <ReporteMortalidad granja={granjaParaReporte} esSuperadmin={esSuperadmin} rango={rango} onRangoChange={onRangoChange} />}
        {activeTab === "sanidad" && <ReporteSanidad granja={granjaParaReporte} esSuperadmin={esSuperadmin} rango={rango} onRangoChange={onRangoChange} />}
        {activeTab === "inventario" && <ReporteInventario granja={granjaParaReporte} esSuperadmin={esSuperadmin} rango={rango} onRangoChange={onRangoChange} />}
      </div>
    </div>
  );
}

// ============================================================
// REPORTE: PRODUCCIÓN
// ============================================================
function ReporteProduccion({ granja, rango, onRangoChange }) {
  const { data, loading, error } = useQuery(GET_PRODUCCIONES, {
    variables: {
      fechaDesde: rango.desde,
      fechaHasta: rango.hasta,
      granjaId: granja?.id || null,
    },
  });

  const producciones = data?.producciones || [];

  const porFecha = {};
  producciones.forEach((p) => {
    if (!porFecha[p.fecha]) {
      porFecha[p.fecha] = { fecha: p.fecha, total: 0, primera: 0, segunda: 0, tercera: 0, descartados: 0 };
    }
    porFecha[p.fecha].total += p.total || 0;
    porFecha[p.fecha].primera += p.huevosPrimera || 0;
    porFecha[p.fecha].segunda += p.huevosSegunda || 0;
    porFecha[p.fecha].tercera += p.huevosTercera || 0;
    porFecha[p.fecha].descartados += p.huevosDescartados || 0;
  });

  const chartData = Object.values(porFecha).sort((a, b) => a.fecha.localeCompare(b.fecha));

  const totales = {
    total: chartData.reduce((a, r) => a + r.total, 0),
    primera: chartData.reduce((a, r) => a + r.primera, 0),
    segunda: chartData.reduce((a, r) => a + r.segunda, 0),
    tercera: chartData.reduce((a, r) => a + r.tercera, 0),
    descartados: chartData.reduce((a, r) => a + r.descartados, 0),
  };

  const calidadData = [
    { name: "Primera", value: totales.primera },
    { name: "Segunda", value: totales.segunda },
    { name: "Tercera", value: totales.tercera },
    { name: "Descartados", value: totales.descartados },
  ].filter((d) => d.value > 0);

  return (
    <ReporteContainer
      titulo="Reporte de Producción"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      rango={rango}
      onRangoChange={onRangoChange}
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
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <KPI label="Total Huevos" value={fmtNum(totales.total)} accent />
            <KPI label="Primera" value={fmtNum(totales.primera)} />
            <KPI label="Segunda" value={fmtNum(totales.segunda)} />
            <KPI label="Tercera" value={fmtNum(totales.tercera)} />
            <KPI label="Descartados" value={fmtNum(totales.descartados)} danger />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Producción Diaria">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="total" stroke="#3b82f6" strokeWidth={3} name="Total" />
                  </LineChart>
                </ResponsiveContainer>
              ) : <EmptyState />}
            </Card>
            <Card title="Distribución por Calidad">
              {calidadData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={calidadData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                      {calidadData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <EmptyState />}
            </Card>
          </div>

          <Card title={`Detalle Diario (${chartData.length} días)`} noPadding>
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
                    <td className="px-4 py-2">{r.fecha}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.primera)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.segunda)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.tercera)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.descartados)}</td>
                    <td className="px-4 py-2 text-right font-bold">{fmtNum(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// REPORTE: FINANCIERO (usa la misma data que Ventas + KPIs extra)
// ============================================================
function ReporteFinanciero({ granja, esSuperadmin, rango, onRangoChange }) {
  const { data, loading, error } = useQuery(GET_REPORTE_VENTAS, {
    variables: {
      granjaId: granja?.id || null,
      fechaDesde: rango.desde,
      fechaHasta: rango.hasta,
      todasGranjas: esSuperadmin && !granja,
    },
  });

  const rep = data?.reporteVentasDetallado;
  const porDia = (rep?.porDia || []).map((d) => ({ ...d, monto: n(d.monto), cantidad: n(d.cantidad) }));

  return (
    <ReporteContainer
      titulo="Reporte Financiero"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      rango={rango}
      onRangoChange={onRangoChange}
      datosParaExportar={porDia}
      columnasExportar={[
        { titulo: "Fecha", valor: (r) => r.fecha },
        { titulo: "Ventas", valor: (r) => r.cantidad },
        { titulo: "Monto", valor: (r) => fmtMoney(r.monto) },
      ]}
    >
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !rep ? <EmptyState /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <KPI label="Total Ventas" value={fmtNum(rep.totalVentas)} accent />
            <KPI label="Monto Total" value={fmtMoney(rep.montoTotal)} accent />
            <KPI label="Ticket Promedio" value={fmtMoney(rep.ticketPromedio)} />
            <KPI label="Días con ventas" value={porDia.length} />
          </div>

          <Card title="Ingresos por Día">
            {porDia.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={porDia}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => fmtMoney(v)} />
                  <Line type="monotone" dataKey="monto" stroke="#10b981" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            ) : <EmptyState />}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <RankingCard
              title="Top Productos por Ingreso"
              icon={TrendingUp}
              color="green"
              items={rep.topProductos || []}
              renderItem={(p) => ({
                label: p.nombre,
                sub: `${n(p.numVentas)} ventas · ${n(p.cantidadTotal).toFixed(2)} unidades`,
                value: fmtMoney(p.montoTotal),
              })}
            />
            <RankingCard
              title="Top Clientes por Ingreso"
              icon={Users}
              color="blue"
              items={rep.topClientes || []}
              renderItem={(c) => ({
                label: c.nombre || "Sin nombre",
                sub: `${n(c.numCompras)} compras`,
                value: fmtMoney(c.montoTotal),
              })}
            />
          </div>
        </div>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// REPORTE: VENTAS
// ============================================================
function ReporteVentas({ granja, esSuperadmin, rango, onRangoChange }) {
  const { data, loading, error } = useQuery(GET_REPORTE_VENTAS, {
    variables: {
      granjaId: granja?.id || null,
      fechaDesde: rango.desde,
      fechaHasta: rango.hasta,
      todasGranjas: esSuperadmin && !granja,
    },
  });

  const rep = data?.reporteVentasDetallado;
  const porDia = (rep?.porDia || []).map((d) => ({ ...d, monto: n(d.monto), cantidad: n(d.cantidad) }));
  const porFormaPago = (rep?.porFormaPago || []).map((f) => ({ ...f, monto: n(f.monto) }));

  return (
    <ReporteContainer
      titulo="Reporte de Ventas"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      rango={rango}
      onRangoChange={onRangoChange}
      datosParaExportar={porDia}
      columnasExportar={[
        { titulo: "Fecha", valor: (r) => r.fecha },
        { titulo: "Ventas", valor: (r) => r.cantidad },
        { titulo: "Monto", valor: (r) => fmtMoney(r.monto) },
      ]}
    >
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !rep ? <EmptyState /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KPI label="Total Ventas" value={fmtNum(rep.totalVentas)} accent />
            <KPI label="Monto Total" value={fmtMoney(rep.montoTotal)} accent />
            <KPI label="Ticket Promedio" value={fmtMoney(rep.ticketPromedio)} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Ventas por Día">
              {porDia.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={porDia}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => fmtMoney(v)} />
                    <Line type="monotone" dataKey="monto" stroke="#10b981" strokeWidth={3} />
                  </LineChart>
                </ResponsiveContainer>
              ) : <EmptyState />}
            </Card>
            <Card title="Ventas por Forma de Pago">
              {porFormaPago.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={porFormaPago} dataKey="monto" nameKey="formaPago" cx="50%" cy="50%" outerRadius={100} label>
                      {porFormaPago.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => fmtMoney(v)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <EmptyState />}
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <RankingCard
              title="Top 10 Productos Más Vendidos"
              icon={TrendingUp}
              color="green"
              items={rep.topProductos || []}
              renderItem={(p) => ({
                label: p.nombre,
                sub: `${n(p.numVentas)} ventas · ${n(p.cantidadTotal).toFixed(2)} unidades`,
                value: fmtMoney(p.montoTotal),
              })}
            />
            <RankingCard
              title="Top 10 Productos Menos Vendidos"
              icon={TrendingDown}
              color="red"
              items={rep.menosVendidos || []}
              renderItem={(p) => ({
                label: p.nombre,
                sub: `${n(p.numVentas)} ventas · ${n(p.cantidadTotal).toFixed(2)} unidades`,
                value: fmtMoney(p.montoTotal),
              })}
            />
          </div>

          <RankingCard
            title="Top 10 Clientes"
            icon={Users}
            color="blue"
            items={rep.topClientes || []}
            renderItem={(c) => ({
              label: c.nombre || "Sin nombre",
              sub: `${n(c.numCompras)} compras`,
              value: fmtMoney(c.montoTotal),
            })}
          />
        </div>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// REPORTE: COMPRAS
// ============================================================
function ReporteCompras({ granja, esSuperadmin, rango, onRangoChange }) {
  const { data, loading, error } = useQuery(GET_REPORTE_COMPRAS, {
    variables: {
      granjaId: granja?.id || null,
      fechaDesde: rango.desde,
      fechaHasta: rango.hasta,
      todasGranjas: esSuperadmin && !granja,
    },
  });

  const rep = data?.reporteComprasDetallado;
  const porDia = (rep?.porDia || []).map((d) => ({ ...d, monto: n(d.monto), cantidad: n(d.cantidad) }));

  return (
    <ReporteContainer
      titulo="Reporte de Compras"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      rango={rango}
      onRangoChange={onRangoChange}
      datosParaExportar={porDia}
      columnasExportar={[
        { titulo: "Fecha", valor: (r) => r.fecha },
        { titulo: "Compras", valor: (r) => r.cantidad },
        { titulo: "Monto", valor: (r) => fmtMoney(r.monto) },
      ]}
    >
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !rep ? <EmptyState /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KPI label="Total Compras" value={fmtNum(rep.totalCompras)} accent />
            <KPI label="Monto Total" value={fmtMoney(rep.montoTotal)} accent />
            <KPI label="Ticket Promedio" value={fmtMoney(rep.ticketPromedio)} />
          </div>

          <Card title="Compras por Día">
            {porDia.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={porDia}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => fmtMoney(v)} />
                  <Bar dataKey="monto" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <EmptyState />}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <RankingCard
              title="Top 10 Insumos Comprados"
              icon={Package}
              color="blue"
              items={rep.topInsumos || []}
              renderItem={(i) => ({
                label: i.nombre,
                sub: `${n(i.numCompras)} compras · ${n(i.cantidadTotal).toFixed(2)} unidades`,
                value: fmtMoney(i.montoTotal),
              })}
            />
            <RankingCard
              title="Top 10 Proveedores"
              icon={Truck}
              color="purple"
              items={rep.topProveedores || []}
              renderItem={(p) => ({
                label: p.nombre,
                sub: `${n(p.numCompras)} compras`,
                value: fmtMoney(p.montoTotal),
              })}
            />
          </div>
        </div>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// REPORTE: MORTALIDAD
// ============================================================
function ReporteMortalidad({ granja, esSuperadmin, rango, onRangoChange }) {
  const { data, loading, error } = useQuery(GET_REPORTE_MORTALIDAD, {
    variables: {
      fechaDesde: rango.desde,
      fechaHasta: rango.hasta,
      granjaId: granja?.id || null,
      todasGranjas: esSuperadmin && !granja,
    },
  });

  const mortalidad = data?.reporteMortalidad || [];
  const totalMuertes = mortalidad.reduce((a, m) => a + n(m.muertes), 0);
  const promedioDiario = mortalidad.length > 0 ? (totalMuertes / mortalidad.length).toFixed(1) : 0;

  return (
    <ReporteContainer
      titulo="Reporte de Mortalidad"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      rango={rango}
      onRangoChange={onRangoChange}
      datosParaExportar={mortalidad}
      columnasExportar={[
        { titulo: "Fecha", valor: (r) => r.fecha },
        { titulo: "Muertes", valor: (r) => r.muertes },
      ]}
    >
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KPI label="Total Muertes" value={fmtNum(totalMuertes)} danger />
            <KPI label="Días Registrados" value={mortalidad.length} />
            <KPI label="Promedio Diario" value={promedioDiario} />
          </div>

          <Card title="Mortalidad Diaria">
            {mortalidad.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mortalidad}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="muertes" fill="#ef4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <EmptyState />}
          </Card>
        </div>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// REPORTE: SANIDAD
// ============================================================
function ReporteSanidad({ granja, esSuperadmin, rango, onRangoChange }) {
  const { data, loading, error } = useQuery(GET_REPORTE_SANIDAD, {
    variables: {
      fechaDesde: rango.desde,
      fechaHasta: rango.hasta,
      granjaId: granja?.id || null,
      todasGranjas: esSuperadmin && !granja,
    },
  });

  const eventos = data?.reporteSanidad || [];

  return (
    <ReporteContainer
      titulo="Reporte de Sanidad"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      rango={rango}
      onRangoChange={onRangoChange}
      datosParaExportar={eventos}
      columnasExportar={[
        { titulo: "Fecha", valor: (r) => r.fecha },
        { titulo: "Tipo", valor: (r) => r.tipo },
        { titulo: "Descripción", valor: (r) => r.descripcion },
        { titulo: "Lote", valor: (r) => r.loteCodigo },
      ]}
    >
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : eventos.length === 0 ? <EmptyState /> : (
        <Card title={`Eventos (${eventos.length})`} noPadding>
          <table className="w-full text-sm">
            <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
              <tr>
                <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha</th>
                <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Tipo</th>
                <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Descripción</th>
                <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Lote</th>
              </tr>
            </thead>
            <tbody>
              {eventos.map((e) => (
                <tr key={e.id} className="border-b border-[var(--border-color)] last:border-0">
                  <td className="px-4 py-2">{e.fecha}</td>
                  <td className="px-4 py-2">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      e.tipo === "vacuna" ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"
                    }`}>{e.tipo}</span>
                  </td>
                  <td className="px-4 py-2">{e.descripcion}</td>
                  <td className="px-4 py-2 font-mono">{e.loteCodigo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// REPORTE: INVENTARIO
// ============================================================
function ReporteInventario({ granja, esSuperadmin, rango, onRangoChange }) {
  const { data, loading, error } = useQuery(GET_REPORTE_INVENTARIO, {
    variables: {
      granjaId: granja?.id || null,
      todasGranjas: esSuperadmin && !granja,
    },
  });

  const rep = data?.reporteInventarioDetallado;
  const porTipo = (rep?.porTipo || []).map((t) => ({ ...t, valorTotal: n(t.valorTotal) }));

  return (
    <ReporteContainer
      titulo="Reporte de Inventario"
      logoUrl={granja?.logoFinal}
      nombreGranja={granja?.nombre || "Todas las granjas"}
      rango={rango}
      onRangoChange={onRangoChange}
      datosParaExportar={rep?.itemsBajoStock || []}
      columnasExportar={[
        { titulo: "Nombre", valor: (r) => r.nombre },
        { titulo: "Tipo", valor: (r) => r.tipo },
        { titulo: "Stock", valor: (r) => r.stock },
        { titulo: "Mínimo", valor: (r) => r.stockMinimo },
      ]}
    >
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : !rep ? <EmptyState /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <KPI label="Total Insumos" value={fmtNum(rep.totalInsumos)} accent />
            <KPI label="Total Productos" value={fmtNum(rep.totalProductos)} accent />
            <KPI label="Valor Insumos" value={fmtMoney(rep.valorTotalInsumos)} />
            <KPI label="Valor Productos" value={fmtMoney(rep.valorTotalProductos)} />
          </div>

          <Card title="Valor por Tipo">
            {porTipo.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={porTipo} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="label" type="category" tick={{ fontSize: 11 }} width={120} />
                  <Tooltip formatter={(v) => fmtMoney(v)} />
                  <Bar dataKey="valorTotal" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <EmptyState />}
          </Card>

          {rep.itemsBajoStock?.length > 0 && (
            <Card title={`Items Bajo Stock (${rep.itemsBajoStock.length})`} noPadding red>
              <table className="w-full text-sm">
                <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                  <tr>
                    <th className="px-4 py-2 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Nombre</th>
                    <th className="px-4 py-2 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Tipo</th>
                    <th className="px-4 py-2 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Stock</th>
                    <th className="px-4 py-2 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Mínimo</th>
                  </tr>
                </thead>
                <tbody>
                  {rep.itemsBajoStock.map((i) => (
                    <tr key={i.id} className="border-b border-[var(--border-color)] last:border-0">
                      <td className="px-4 py-2 font-bold">{i.nombre}</td>
                      <td className="px-4 py-2 capitalize">{i.tipo}</td>
                      <td className="px-4 py-2 text-right text-red-600 font-bold">{n(i.stock).toFixed(2)}</td>
                      <td className="px-4 py-2 text-right text-[var(--text-secondary)]">{n(i.stockMinimo).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {rep.itemsPorVencer?.length > 0 && (
            <Card title={`Items por Vencer (${rep.itemsPorVencer.length})`} noPadding yellow>
              <table className="w-full text-sm">
                <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                  <tr>
                    <th className="px-4 py-2 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Nombre</th>
                    <th className="px-4 py-2 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Vence</th>
                    <th className="px-4 py-2 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Días</th>
                  </tr>
                </thead>
                <tbody>
                  {rep.itemsPorVencer.map((i) => (
                    <tr key={i.id} className="border-b border-[var(--border-color)] last:border-0">
                      <td className="px-4 py-2 font-bold">{i.nombre}</td>
                      <td className="px-4 py-2">{i.fechaVencimiento}</td>
                      <td className="px-4 py-2 text-right font-bold text-yellow-700">{i.diasRestantes} días</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}
    </ReporteContainer>
  );
}

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================
function KPI({ label, value, accent, danger }) {
  const color = accent ? "text-[var(--accent)]" : danger ? "text-red-500" : "text-[var(--text-primary)]";
  return (
    <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
      <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">{label}</p>
      <p className={`text-2xl font-black mt-1 ${color}`}>{value}</p>
    </div>
  );
}

function Card({ title, children, noPadding, red, yellow }) {
  const border = red ? "border-red-200" : yellow ? "border-yellow-200" : "border-[var(--border-color)]";
  const bg = red ? "bg-red-50" : yellow ? "bg-yellow-50" : "bg-[var(--bg-card)]";
  return (
    <div className={`${bg} rounded-2xl border ${border} overflow-hidden`}>
      <div className={`${noPadding ? "p-3" : "p-5 pb-3"} border-b ${border}`}>
        <h3 className="font-bold text-[var(--text-primary)]">{title}</h3>
      </div>
      <div className={noPadding ? "" : "p-5"} style={noPadding ? {} : { height: "20rem" }}>
        {children}
      </div>
    </div>
  );
}

function RankingCard({ title, icon: Icon, color, items, renderItem }) {
  const colors = {
    green: "text-green-600",
    red: "text-red-600",
    blue: "text-blue-600",
    purple: "text-purple-600",
  };
  return (
    <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]">
      <h3 className="font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
        <Icon className={`w-5 h-5 ${colors[color]}`} /> {title}
      </h3>
      {!items || items.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)] text-center py-4">Sin datos en el rango</p>
      ) : (
        <div className="space-y-2">
          {items.map((item, idx) => {
            const data = renderItem(item);
            return (
              <div key={idx} className="flex items-center gap-3 p-2 rounded-lg hover:bg-[var(--bg-secondary)] transition-colors">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                  idx === 0 ? "bg-yellow-400 text-yellow-900" :
                  idx === 1 ? "bg-gray-300 text-gray-700" :
                  idx === 2 ? "bg-orange-400 text-orange-900" :
                  "bg-gray-100 text-gray-500"
                }`}>{idx + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-[var(--text-primary)] truncate">{data.label}</p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{data.sub}</p>
                </div>
                <p className="font-black text-sm text-[var(--text-primary)] whitespace-nowrap">{data.value}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Loading() {
  return <div className="p-8 text-center text-[var(--text-secondary)]">Cargando...</div>;
}

function ErrorBox({ error }) {
  return (
    <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-sm">
      <p className="font-bold mb-1">Error al cargar los datos</p>
      <p className="font-mono text-xs">{error?.message || String(error)}</p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="h-full flex flex-col items-center justify-center text-[var(--text-secondary)]">
      <BarChart2 className="w-12 h-12 mb-2 opacity-30" />
      <p className="text-sm">Sin datos en el rango seleccionado</p>
    </div>
  );
}