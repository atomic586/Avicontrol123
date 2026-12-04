// src/pages/Dashboard.jsx
import { useState } from "react";
import { useQuery } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { Link } from "react-router-dom";
import {
  Egg, ShoppingCart, Users, DollarSign,
  AlertTriangle, TrendingUp, Activity, Bird, Package,
  ChevronRight, Calendar, Sun, Moon, Sunrise, Clock
} from "lucide-react";
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar,
  PieChart, Pie, Cell, AreaChart, Area
} from "recharts";
import dayjs from "dayjs";
import "dayjs/locale/es";
import { useGranja } from "../context/GranjaContext";
import { useAuth } from "../auth/AuthContext";

dayjs.locale("es");

// ============================================================
// QUERIES
// ============================================================
const GET_DASHBOARD = gql`
  query GetDashboard($granjaId: ID, $todasGranjas: Boolean!) {
    dashboard(granjaId: $granjaId, todasGranjas: $todasGranjas) {
      totalClientes
      pedidosHoy
      pedidosSemana
      pedidosMes
      ingresosTotales
      productoMasVendido
      productoMasVendidoCantidad
      abonoGeneradoMesKg
      abonoVendidoMesKg
      insumosStockBajo { id nombre stock stockMinimo tipo }
      insumosPorVencer { id nombre fechaVencimiento tipo }
    }
  }
`;

const GET_PRODUCCION_DIARIA = gql`
  query GetProduccionDiaria($granjaId: ID, $todasGranjas: Boolean!, $dias: Int) {
    produccionDiariaGranja(granjaId: $granjaId, todasGranjas: $todasGranjas, dias: $dias) {
      fecha
      total
      primera
      segunda
      tercera
      descartados
    }
  }
`;

const GET_ALERTAS = gql`
  query GetAlertas($granjaId: ID, $todasGranjas: Boolean!) {
    alertasSanitarias(granjaId: $granjaId, todasGranjas: $todasGranjas) {
      tipo
      severidad
      mensaje
      fechaReferencia
    }
  }
`;

const GET_LOTES = gql`
  query GetLotes($granjaId: ID, $todasGranjas: Boolean!) {
    lotesConAves(granjaId: $granjaId, todasGranjas: $todasGranjas) {
      id
      codigo
      raza
      etapa
      avesActuales
    }
  }
`;

const GET_VENTAS_RECIENTES = gql`
  query GetVentasRecientes($granjaId: ID) {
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
// UTILIDADES
// ============================================================
function getSaludo() {
  const hora = new Date().getHours();
  if (hora < 12) return { texto: "Buenos días", icono: Sunrise, color: "text-amber-600" };
  if (hora < 19) return { texto: "Buenas tardes", icono: Sun, color: "text-amber-500" };
  return { texto: "Buenas noches", icono: Moon, color: "text-indigo-500" };
}

const COLORES_ETAPA = {
  cria: "#3b82f6",
  recria: "#8b5cf6",
  postura: "#10b981",
  descarte: "#f59e0b",
};

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Dashboard() {
  const { usuario } = useAuth();
  const { granjaActiva } = useGranja();
  const [diasProduccion, setDiasProduccion] = useState(30);
  const roles = usuario?.roles?.map((role) => role.codigo) || [];
  const esSuperadmin = roles.includes("superadmin") || usuario?.esSuperadmin;
  const puedeVerVentas = esSuperadmin || roles.some((r) => ["admin_granja", "encargado_ventas"].includes(r));
  const granjaId = granjaActiva?.id || null;
  const todasGranjas = Boolean(esSuperadmin && !granjaId);
  const variablesGranja = { granjaId, todasGranjas };

  const { data: dataDash, loading: loadingDash } = useQuery(GET_DASHBOARD, {
    variables: variablesGranja,
    fetchPolicy: "network-only",
  });
  const { data: dataProd } = useQuery(GET_PRODUCCION_DIARIA, {
    variables: { ...variablesGranja, dias: diasProduccion },
    fetchPolicy: "network-only",
  });
  const { data: dataAlertas } = useQuery(GET_ALERTAS, {
    variables: variablesGranja,
    fetchPolicy: "network-only",
  });
  const { data: dataLotes } = useQuery(GET_LOTES, {
    variables: variablesGranja,
    fetchPolicy: "network-only",
  });
  const { data: dataVentas } = useQuery(GET_VENTAS_RECIENTES, {
    variables: { granjaId },
    fetchPolicy: "network-only",
    skip: !puedeVerVentas,
  });

  const dash = dataDash?.dashboard;
  const produccion = dataProd?.produccionDiariaGranja || [];
  const alertas = dataAlertas?.alertasSanitarias || [];
  const lotes = dataLotes?.lotesConAves || [];
  const ventas = dataVentas?.ventas || [];

  const saludo = getSaludo();
  const SaludoIcon = saludo.icono;
  const userName = usuario?.nombres || usuario?.username || "Usuario";

  const totalAves = lotes.reduce((acc, l) => acc + l.avesActuales, 0);
  const totalHuevos = produccion.reduce((acc, p) => acc + p.total, 0);
  const promedioDiario = produccion.length ? totalHuevos / produccion.length : 0;
  const tasaPostura =
    totalAves > 0 && produccion.length > 0
      ? (totalHuevos / (totalAves * produccion.length)) * 100
      : 0;

  const totalesCalidad = produccion.reduce(
    (acc, p) => ({
      primera: acc.primera + p.primera,
      segunda: acc.segunda + p.segunda,
      tercera: acc.tercera + p.tercera,
      descartados: acc.descartados + p.descartados,
    }),
    { primera: 0, segunda: 0, tercera: 0, descartados: 0 }
  );

  const avesPorEtapa = lotes.reduce((acc, l) => {
    acc[l.etapa] = (acc[l.etapa] || 0) + l.avesActuales;
    return acc;
  }, {});
  const dataEtapas = Object.keys(avesPorEtapa).map((etapa) => ({
    name: etapa.charAt(0).toUpperCase() + etapa.slice(1),
    value: avesPorEtapa[etapa],
    etapa,
  }));

  const dataCalidad = [
    { calidad: "1ª", cantidad: totalesCalidad.primera },
    { calidad: "2ª", cantidad: totalesCalidad.segunda },
    { calidad: "3ª", cantidad: totalesCalidad.tercera },
    { calidad: "Desc.", cantidad: totalesCalidad.descartados },
  ];

  const ventasPorDia = {};
  const hoy = dayjs();
  for (let i = 6; i >= 0; i--) {
    const dia = hoy.subtract(i, "day").format("YYYY-MM-DD");
    ventasPorDia[dia] = 0;
  }
  ventas.forEach((v) => {
    const dia = (v.fecha || "").slice(0, 10);
    if (ventasPorDia[dia] !== undefined) {
      ventasPorDia[dia] += parseFloat(v.montoTotal || 0);
    }
  });
  const dataVentasSemana = Object.keys(ventasPorDia).map((fecha) => ({
    dia: dayjs(fecha).format("ddd"),
    monto: ventasPorDia[fecha],
  }));

  const alertasAltas = alertas.filter((a) => a.severidad === "alta");

  const hora = new Date().getHours();
  const minuto = new Date().getMinutes();
  const horaFormateada = `${hora.toString().padStart(2, "0")}:${minuto
    .toString()
    .padStart(2, "0")}`;

  return (
    <div className="space-y-7 pb-8">
      {/* ---- HEADER ---- */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-[var(--accent)] opacity-[0.12] blur-3xl" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-[var(--text-secondary)]">Resumen de operaciones</p>
          <h1 className="text-3xl md:text-4xl font-black text-[var(--text-primary)] flex items-center gap-3 tracking-tight">
            <SaludoIcon className={`h-8 w-8 ${saludo.color}`} />
            {saludo.texto}, {userName}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 flex items-center gap-2 flex-wrap">
            <Calendar className="w-4 h-4" />
            {dayjs().format("dddd, D [de] MMMM [de] YYYY")}
            <span className="text-[var(--border-color)]">·</span>
            <Clock className="w-4 h-4" />
            {horaFormateada}
            {granjaActiva && (
              <>
                <span className="text-[var(--border-color)]">·</span>
                <span className="font-bold text-[var(--accent)]">
                  {granjaActiva.nombre}
                </span>
              </>
            )}
            {todasGranjas && (
              <>
                <span className="text-[var(--border-color)]">·</span>
                <span className="font-bold text-[var(--accent)]">Todas las granjas</span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/produccion" className="btn-primary"><Egg className="h-4 w-4" /> Producción</Link>
          {puedeVerVentas && <Link to="/ventas" className="btn-secondary"><ShoppingCart className="h-4 w-4" /> Ventas</Link>}
        </div>
        </div>
      </div>

      {/* ---- Alerta crítica ---- */}
      {alertasAltas.length > 0 && (
        <div className="bg-[var(--bg-card)] border border-red-300 dark:border-red-800 p-4 rounded-2xl flex items-start gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-[var(--text-primary)]">
              {alertasAltas.length} alerta
              {alertasAltas.length !== 1 ? "s" : ""} crítica
              {alertasAltas.length !== 1 ? "s" : ""}
            </p>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              {alertasAltas[0].mensaje}
            </p>
            <Link
              to="/sanidad"
              className="text-sm font-bold text-[var(--accent)] hover:underline mt-2 inline-flex items-center gap-1"
            >
              Ver todas <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      )}

      {/* ---- KPIs principales ---- */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPI
          icon={Bird}
          label="Aves Activas"
          value={totalAves.toLocaleString("es")}
          subtitle={`${lotes.length} lotes`}
          color="blue"
        />
        <KPI
          icon={Egg}
          label="Huevos (30d)"
          value={totalHuevos.toLocaleString("es")}
          subtitle={`${promedioDiario.toFixed(0)}/día promedio`}
          color="amber"
        />
        <KPI
          icon={TrendingUp}
          label="Tasa Postura"
          value={`${tasaPostura.toFixed(1)}%`}
          subtitle="Hen-Day"
          color="green"
          accent
        />
        <KPI
          icon={DollarSign}
          label="Ingresos"
          value={`Bs. ${parseFloat(dash?.ingresosTotales || 0).toFixed(0)}`}
          subtitle="Totales"
          color="purple"
        />
      </div>

      {/* ---- Segunda fila KPIs ---- */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPI
          icon={Users}
          label="Clientes"
          value={dash?.totalClientes || 0}
          subtitle="Activos"
          color="indigo"
        />
        <KPI
          icon={ShoppingCart}
          label="Pedidos Hoy"
          value={dash?.pedidosHoy || 0}
          subtitle={`${dash?.pedidosSemana || 0} esta semana`}
          color="cyan"
        />
        <KPI
          icon={Package}
          label="Stock Bajo"
          value={dash?.insumosStockBajo?.length || 0}
          subtitle="Insumos"
          color="red"
          danger={(dash?.insumosStockBajo?.length || 0) > 0}
        />
        <KPI
          icon={Activity}
          label="Alertas"
          value={alertas.length}
          subtitle={`${alertasAltas.length} críticas`}
          color="orange"
          danger={alertasAltas.length > 0}
        />
      </div>

      {/* ---- Producción + Torta de etapas ---- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)] shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-[var(--text-primary)]">
              Tendencia de Producción
            </h3>
            <select
              value={diasProduccion}
              onChange={(e) => setDiasProduccion(parseInt(e.target.value))}
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-lg px-3 py-1.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            >
              <option value={7}>7 días</option>
              <option value={15}>15 días</option>
              <option value={30}>30 días</option>
              <option value={90}>90 días</option>
            </select>
          </div>
          {produccion.length > 0 ? (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={produccion}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--bg-card)",
                      border: "1px solid var(--border-color)",
                      borderRadius: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="var(--accent)"
                    strokeWidth={3}
                    fill="url(#colorTotal)"
                    name="Total huevos"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-80 flex items-center justify-center text-[var(--text-secondary)]">
              Sin datos de producción en el rango
            </div>
          )}
        </div>

        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)] shadow-sm">
          <h3 className="font-bold text-[var(--text-primary)] mb-4">
            Aves por Etapa
          </h3>
          {dataEtapas.length > 0 ? (
            <>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dataEtapas}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {dataEtapas.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORES_ETAPA[entry.etapa] || "#94a3b8"}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-card)",
                        border: "1px solid var(--border-color)",
                        borderRadius: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 mt-2">
                {dataEtapas.map((e) => (
                  <div key={e.etapa} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: COLORES_ETAPA[e.etapa] || "#94a3b8" }}
                      />
                      <span className="text-[var(--text-secondary)]">{e.name}</span>
                    </div>
                    <span className="font-bold text-[var(--text-primary)]">
                      {e.value.toLocaleString("es")}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-56 flex items-center justify-center text-sm text-[var(--text-secondary)]">
              Sin lotes activos
            </div>
          )}
        </div>
      </div>

      {/* ---- Calidad + Ventas ---- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)] shadow-sm">
          <h3 className="font-bold text-[var(--text-primary)] mb-4">
            Distribución por Calidad
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dataCalidad}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="calidad" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bg-card)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "12px",
                  }}
                />
                <Bar dataKey="cantidad" radius={[8, 8, 0, 0]} name="Huevos">
                  {dataCalidad.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={["#10b981", "#3b82f6", "#f59e0b", "#ef4444"][index]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)] shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-[var(--text-primary)]">
              Ventas Últimos 7 Días
            </h3>
            <Link to="/ventas" className="text-sm font-bold text-[var(--accent)] hover:underline">
              Ver todas
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dataVentasSemana}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="dia" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value) => `Bs. ${parseFloat(value).toFixed(2)}`}
                  contentStyle={{
                    backgroundColor: "var(--bg-card)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "12px",
                  }}
                />
                <Bar dataKey="monto" fill="var(--accent)" radius={[8, 8, 0, 0]} name="Monto" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ---- Alertas + Lotes ---- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)] shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-[var(--text-primary)]">Alertas Recientes</h3>
            <Link to="/sanidad" className="text-sm font-bold text-[var(--accent)] hover:underline">
              Ver todas
            </Link>
          </div>
          {alertas.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-4xl mb-2">✅</div>
              <p className="text-sm text-[var(--text-secondary)]">
                No hay alertas pendientes
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {alertas.slice(0, 5).map((a, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl border-l-4 bg-[var(--bg-main)] ${
                    a.severidad === "alta"
                      ? "border-red-500"
                      : a.severidad === "media"
                      ? "border-amber-500"
                      : "border-blue-500"
                  }`}
                >
                  <p className="text-sm font-medium text-[var(--text-primary)]">{a.mensaje}</p>
                  {a.fechaReferencia && (
                    <p className="text-xs text-[var(--text-secondary)] mt-1 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {dayjs(a.fechaReferencia).format("DD/MM/YYYY")}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)] shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-[var(--text-primary)]">Lotes Activos</h3>
            <Link to="/aves" className="text-sm font-bold text-[var(--accent)] hover:underline">
              Ver todos
            </Link>
          </div>
          {lotes.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] text-center py-8">
              No hay lotes activos
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {lotes.slice(0, 5).map((l) => (
                <div key={l.id} className="p-3 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2 h-8 rounded-full"
                        style={{ backgroundColor: COLORES_ETAPA[l.etapa] || "#94a3b8" }}
                      />
                      <div>
                        <p className="font-bold text-sm text-[var(--text-primary)]">Lote {l.codigo}</p>
                        <p className="text-xs text-[var(--text-secondary)] capitalize">
                          {l.raza} · {l.etapa}
                        </p>
                      </div>
                    </div>
                    <span className="font-black text-[var(--accent)] text-sm">
                      {l.avesActuales.toLocaleString("es")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ---- Alertas de insumos ---- */}
      {dash?.insumosPorVencer?.length > 0 && (
        <div className="bg-[var(--bg-card)] border border-amber-300 dark:border-amber-800 p-4 rounded-2xl shadow-sm">
          <p className="font-bold text-[var(--text-primary)] mb-2 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-600" />
            {dash.insumosPorVencer.length} insumo
            {dash.insumosPorVencer.length !== 1 ? "s" : ""} por vencer
          </p>
          <div className="flex flex-wrap gap-2">
            {dash.insumosPorVencer.slice(0, 5).map((i) => (
              <span
                key={i.id}
                className="bg-[var(--bg-main)] px-2 py-1 rounded-lg text-xs font-medium text-[var(--text-secondary)] border border-[var(--border-color)]"
              >
                {i.nombre} — {dayjs(i.fechaVencimiento).format("DD/MM")}
              </span>
            ))}
          </div>
        </div>
      )}

      {dash?.insumosStockBajo?.length > 0 && (
        <div className="bg-[var(--bg-card)] border border-red-300 dark:border-red-800 p-4 rounded-2xl shadow-sm">
          <p className="font-bold text-[var(--text-primary)] mb-2 flex items-center gap-2">
            <Package className="w-4 h-4 text-red-600" />
            {dash.insumosStockBajo.length} insumo
            {dash.insumosStockBajo.length !== 1 ? "s" : ""} con stock bajo
          </p>
          <div className="flex flex-wrap gap-2">
            {dash.insumosStockBajo.slice(0, 5).map((i) => (
              <span
                key={i.id}
                className="bg-[var(--bg-main)] px-2 py-1 rounded-lg text-xs font-medium text-[var(--text-secondary)] border border-[var(--border-color)]"
              >
                {i.nombre}: {i.stock}/{i.stockMinimo}
              </span>
            ))}
          </div>
        </div>
      )}

      {loadingDash && (
        <div className="text-center text-sm text-[var(--text-secondary)]">
          Cargando datos del dashboard...
        </div>
      )}
    </div>
  );
}

// ============================================================
// COMPONENTE KPI
// ============================================================
function KPI({ icon: Icon, label, value, subtitle, color, accent, danger }) {
  const colorClasses = {
    blue: "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400",
    amber: "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400",
    green: "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400",
    purple: "bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400",
    indigo: "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400",
    cyan: "bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400",
    red: "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400",
    orange: "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400",
  };

  const iconClass = colorClasses[color] || colorClasses.blue;

  return (
    <div
      className={`bg-[var(--bg-card)] p-5 rounded-2xl border shadow-sm transition-all hover:shadow-md ${
        accent ? "border-[var(--accent)]" : "border-[var(--border-color)]"
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconClass}`}>
          <Icon className="w-5 h-5" />
        </div>
        {danger && <AlertTriangle className="w-4 h-4 text-red-500" />}
      </div>
      <p className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1">
        {label}
      </p>
      <p
        className={`text-2xl font-black ${
          danger ? "text-red-500" : accent ? "text-[var(--accent)]" : "text-[var(--text-primary)]"
        }`}
      >
        {value}
      </p>
      {subtitle && (
        <p className="text-xs text-[var(--text-secondary)] mt-1">{subtitle}</p>
      )}
    </div>
  );
}
