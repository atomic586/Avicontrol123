// src/pages/Sanidad.jsx
import { useState, useEffect } from "react";
import { gql } from "@apollo/client";
import { useQuery, useMutation } from "@apollo/client/react";
import { ModuloGate } from "../components/ModuloGate";
import {
  AlertTriangle, Syringe, Pill, Sparkles, Rat,
  Plus, CheckCircle2, Clock, X, ShieldAlert,
  Filter, ChevronLeft, ChevronRight,
  Thermometer, Droplets, Calendar, AlertCircle,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { useAuth } from "../auth/AuthContext";

// ============================================================
// QUERIES COMUNES
// ============================================================
const GRANJAS_QUERY = gql`
  query GranjasParaSanidad {
    granjas { id nombre codigo }
  }
`;

const GALPONES_QUERY = gql`
  query GalponesParaSanidad($granjaId: ID!) {
    galpones(granjaId: $granjaId) { id codigo granjaId }
  }
`;

const LOTES_QUERY = gql`
  query LotesParaSanidad($granjaId: ID, $galponId: ID) {
    lotesConAves(granjaId: $granjaId, galponId: $galponId) {
      id codigo etapa avesActuales galpon { codigo } granjaId
    }
  }
`;

const VACUNAS_INSUMOS_QUERY = gql`
  query VacunasInsumos {
    insumos(tipo: "vacuna") { id nombre presentacion stock }
  }
`;

const MEDICAMENTOS_QUERY = gql`
  query MedicamentosDisponibles {
    insumos(tipo: "medicamento") { id nombre stock presentacion }
  }
`;

const ALERTAS_QUERY = gql`
  query AlertasSanitarias {
    alertasSanitarias {
      tipo severidad mensaje referenciaId fechaReferencia
    }
  }
`;

const PLAN_QUERY = gql`
  query PlanSanitarioLote($loteId: ID!, $soloPendientes: Boolean) {
    planSanitarioLote(loteId: $loteId, soloPendientes: $soloPendientes) {
      id fechaProgramada dosis aplicada fechaAplicacion responsable observaciones
      insumo { id nombre presentacion stock }
      vacuna { id nombre enfermedad }
    }
  }
`;

const TRATAMIENTOS_QUERY = gql`
  query TratamientosLote($loteId: ID!, $soloActivos: Boolean) {
    tratamientosLote(loteId: $loteId, soloActivos: $soloActivos) {
      id dosis cantidadUsada fechaInicio fechaFin periodoRetiroDias motivo completado
      medicamento { id nombre stock }
    }
  }
`;

const LIMPIEZAS_QUERY = gql`
  query LimpiezasGalpon($galponId: ID!, $dias: Int) {
    limpiezasGalpon(galponId: $galponId, dias: $dias) {
      id fecha tipo productosUsados responsable
    }
  }
`;

const ROEDORES_QUERY = gql`
  query ControlesRoedores($dias: Int) {
    controlesRoedores(dias: $dias) {
      id fecha tipo ubicacion productosUsados responsable observaciones
    }
  }
`;

// ---- AMBIENTE ----
const REGISTROS_AMBIENTE_QUERY = gql`
  query GetRegistrosAmbiente($galponId: ID, $dias: Int) {
    registrosAmbiente(galponId: $galponId, dias: $dias) {
      id galponId fecha temperaturaC humedadPct consumoAguaL observaciones
    }
  }
`;

// ============================================================
// MUTATIONS
// ============================================================
const CREAR_PLAN = gql`
  mutation CrearPlanSanitario(
    $loteId: ID!, $insumoId: ID!, $fechaProgramada: Date!,
    $dosis: String, $responsable: String, $observaciones: String
  ) {
    crearPlanSanitario(
      loteId: $loteId, insumoId: $insumoId, fechaProgramada: $fechaProgramada,
      dosis: $dosis, responsable: $responsable, observaciones: $observaciones
    ) { id }
  }
`;

const APLICAR_VACUNA = gql`
  mutation AplicarVacuna($planId: ID!, $fechaAplicacion: Date, $responsable: String, $cantidadUsada: Decimal) {
    aplicarVacuna(planId: $planId, fechaAplicacion: $fechaAplicacion, responsable: $responsable, cantidadUsada: $cantidadUsada) {
      id aplicada fechaAplicacion
    }
  }
`;

const CREAR_TRATAMIENTO = gql`
  mutation CrearTratamiento(
    $loteId: ID!, $medicamentoId: ID!, $dosis: String!,
    $cantidadUsada: Decimal, $fechaInicio: Date!, $fechaFin: Date,
    $periodoRetiroDias: Int, $motivo: String
  ) {
    crearTratamiento(
      loteId: $loteId, medicamentoId: $medicamentoId, dosis: $dosis,
      cantidadUsada: $cantidadUsada, fechaInicio: $fechaInicio,
      fechaFin: $fechaFin, periodoRetiroDias: $periodoRetiroDias,
      motivo: $motivo
    ) { id }
  }
`;

const COMPLETAR_TRATAMIENTO = gql`
  mutation CompletarTratamiento($id: ID!, $fechaFin: Date) {
    completarTratamiento(id: $id, fechaFin: $fechaFin) { id completado }
  }
`;

const REGISTRAR_LIMPIEZA = gql`
  mutation RegistrarLimpieza(
    $galponId: ID!, $fecha: Date!, $tipo: String!,
    $productosUsados: String, $responsable: String
  ) {
    crearLimpiezaGalpon(
      galponId: $galponId, fecha: $fecha, tipo: $tipo,
      productosUsados: $productosUsados, responsable: $responsable
    ) { id }
  }
`;

const REGISTRAR_ROEDORES = gql`
  mutation RegistrarControlRoedores(
    $fecha: Date!, $ubicacion: String!, $tipo: String,
    $productosUsados: String, $responsable: String, $observaciones: String
  ) {
    crearControlRoedores(
      fecha: $fecha, ubicacion: $ubicacion, tipo: $tipo,
      productosUsados: $productosUsados, responsable: $responsable,
      observaciones: $observaciones
    ) { id }
  }
`;

// ✅ PASO 3: mutation renombrada a registrarAmbienteManual
const REGISTRAR_AMBIENTE_MANUAL = gql`
  mutation RegistrarAmbienteManual(
    $galponId: ID!
    $fecha: Date!
    $temperaturaC: Decimal
    $humedadPct: Decimal
    $consumoAguaL: Decimal
    $observaciones: String
  ) {
    registrarAmbienteManual(
      galponId: $galponId
      fecha: $fecha
      temperaturaC: $temperaturaC
      humedadPct: $humedadPct
      consumoAguaL: $consumoAguaL
      observaciones: $observaciones
    ) {
      id
      fecha
      temperaturaC
      humedadPct
      observaciones
    }
  }
`;

// ============================================================
// CONSTANTES
// ============================================================
const TABS = [
  { key: "alertas",       label: "Alertas",              icon: AlertTriangle },
  { key: "plan",          label: "Plan Sanitario",       icon: Syringe },
  { key: "tratamientos",  label: "Tratamientos",         icon: Pill },
  { key: "limpieza",      label: "Limpieza",             icon: Sparkles },
  { key: "roedores",      label: "Control de Roedores",  icon: Rat },
  { key: "ambiente",      label: "Ambiente",             icon: Thermometer },
];

const SEVERIDAD_CONFIG = {
  alta:  { bg: "bg-red-500/10",    text: "text-red-600",    border: "border-red-500/30" },
  media: { bg: "bg-yellow-500/10", text: "text-yellow-600", border: "border-yellow-500/30" },
  baja:  { bg: "bg-blue-500/10",   text: "text-blue-600",   border: "border-blue-500/30" },
};

const REGISTROS_POR_PAGINA = 10;
const TEMP_IDEAL_MIN = 18;
const TEMP_IDEAL_MAX = 28;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Sanidad() {
  const { tieneRol, usuario } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);
  const [tab, setTab] = useState("alertas");

  // --- FILTROS GLOBALES (aplican a TODOS los tabs) ---
  const [filtroGranja, setFiltroGranja] = useState("");
  const [filtroGalpon, setFiltroGalpon] = useState("");
  const [filtroLote, setFiltroLote] = useState("");
  const [dias, setDias] = useState(30); // para gráficos/tablas (limpieza, roedores, ambiente)

  useEffect(() => {
    if (!esSuperadmin && usuario?.granjaId) setFiltroGranja(usuario.granjaId);
  }, [esSuperadmin, usuario]);

  const { data: dataGranjas } = useQuery(GRANJAS_QUERY, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];

  const { data: dataGalpones } = useQuery(GALPONES_QUERY, {
    variables: { granjaId: filtroGranja },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const galpones = dataGalpones?.galpones ?? [];

  const { data: dataLotes } = useQuery(LOTES_QUERY, {
    variables: { granjaId: filtroGranja || null, galponId: filtroGalpon || null },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const lotes = dataLotes?.lotesConAves ?? [];

  useEffect(() => { setFiltroGalpon(""); setFiltroLote(""); }, [filtroGranja]);
  useEffect(() => { setFiltroLote(""); }, [filtroGalpon]);

  return (
    <ModuloGate codigo="sanidad">
      <div className="space-y-6">
        {/* HEADER */}
        <div className="relative overflow-hidden rounded-3xl bg-[var(--bg-sidebar)] p-8 shadow-lg">
          <div className="relative z-10 flex items-center gap-4">
            <div className="p-4 bg-[var(--accent)] rounded-2xl shadow-lg">
              <ShieldAlert className="w-10 h-10 text-black" />
            </div>
            <div>
              <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">
                Sanidad + Bioseguridad y Ambiente
              </h1>
              <p className="text-white/80 text-lg mt-1">
                Plan sanitario, tratamientos, limpieza, roedores y ambiente por galpón
              </p>
            </div>
          </div>
        </div>

        {/* FILTROS GLOBALES */}
        <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[var(--text-secondary)]" />
              <span className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                Filtros:
              </span>
            </div>

            {esSuperadmin && (
              <select
                className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
                value={filtroGranja}
                onChange={(e) => setFiltroGranja(e.target.value)}
              >
                <option value="">Todas las granjas</option>
                {granjas.map((g) => (
                  <option key={g.id} value={g.id}>{g.codigo} - {g.nombre}</option>
                ))}
              </select>
            )}

            <select
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              value={filtroGalpon}
              onChange={(e) => setFiltroGalpon(e.target.value)}
              disabled={!filtroGranja}
            >
              <option value="">Todos los galpones</option>
              {galpones.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}
            </select>

            <select
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              value={filtroLote}
              onChange={(e) => setFiltroLote(e.target.value)}
              disabled={!filtroGalpon}
            >
              <option value="">Todos los lotes</option>
              {lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}
            </select>

            {/* Selector de días: aplica a Limpieza, Roedores y Ambiente */}
            <select
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              value={dias}
              onChange={(e) => setDias(parseInt(e.target.value))}
            >
              <option value={7}>Últimos 7 días</option>
              <option value={15}>Últimos 15 días</option>
              <option value={30}>Últimos 30 días</option>
              <option value={90}>Últimos 90 días</option>
            </select>
          </div>
        </div>

        {/* TABS */}
        <div className="flex gap-2 overflow-x-auto border-b border-[var(--border-color)] pb-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl font-bold text-sm whitespace-nowrap transition-colors ${
                  tab === t.key
                    ? "bg-[var(--accent)] text-[var(--accent-text)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-card)]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* CONTENIDO */}
        {tab === "alertas" && <TabAlertas />}

        {tab === "plan" && (
          <TabPlanSanitario
            filtroGranja={filtroGranja}
            filtroGalpon={filtroGalpon}
            filtroLote={filtroLote}
          />
        )}

        {tab === "tratamientos" && (
          <TabTratamientos
            filtroGranja={filtroGranja}
            filtroGalpon={filtroGalpon}
            filtroLote={filtroLote}
          />
        )}

        {tab === "limpieza" && (
          <TabLimpieza
            filtroGranja={filtroGranja}
            filtroGalpon={filtroGalpon}
            dias={dias}
          />
        )}

        {tab === "roedores" && (
          <TabRoedores filtroGranja={filtroGranja} dias={dias} />
        )}

        {tab === "ambiente" && (
          <TabAmbiente
            galpones={galpones}
            filtroGalpon={filtroGalpon}
            dias={dias}
          />
        )}
      </div>
    </ModuloGate>
  );
}

// ============================================================
// TAB 1: ALERTAS
// ============================================================
function TabAlertas() {
  const { data, loading, error, refetch } = useQuery(ALERTAS_QUERY, {
    fetchPolicy: "network-only",
  });

  if (loading) return <p className="text-[var(--text-secondary)]">Cargando alertas…</p>;
  if (error) return <p className="text-red-500">Error: {error.message}</p>;

  const alertas = data?.alertasSanitarias || [];
  const grouped = alertas.reduce((acc, a) => {
    if (!acc[a.severidad]) acc[a.severidad] = [];
    acc[a.severidad].push(a);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--text-secondary)]">
          {alertas.length} alerta{alertas.length !== 1 ? "s" : ""} activa{alertas.length !== 1 ? "s" : ""}
        </p>
        <button
          onClick={() => refetch()}
          className="text-sm font-bold text-[var(--accent)] hover:underline"
        >
          Refrescar
        </button>
      </div>

      {alertas.length === 0 && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-2xl p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <p className="text-lg font-bold text-green-600">Sin alertas pendientes</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Todos los protocolos sanitarios están al día
          </p>
        </div>
      )}

      {["alta", "media", "baja"].map((sev) => {
        const items = grouped[sev] || [];
        if (items.length === 0) return null;
        const cfg = SEVERIDAD_CONFIG[sev];
        return (
          <div key={sev} className="space-y-2">
            <h3 className={`text-sm font-black uppercase tracking-wider ${cfg.text}`}>
              Severidad {sev} ({items.length})
            </h3>
            {items.map((a, idx) => (
              <div
                key={`${a.tipo}-${a.referenciaId}-${idx}`}
                className={`${cfg.bg} ${cfg.border} border rounded-xl p-4 flex items-start gap-3`}
              >
                <AlertTriangle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${cfg.text}`} />
                <div className="flex-1">
                  <p className="text-sm font-bold text-[var(--text-primary)]">{a.mensaje}</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 capitalize">
                    {a.tipo.replaceAll("_", " ")}
                    {a.fechaReferencia && ` · ${a.fechaReferencia}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// ============================================================
// TAB 2: PLAN SANITARIO
// ============================================================
function TabPlanSanitario({ filtroGranja, filtroGalpon, filtroLote }) {
  const [loteId, setLoteId] = useState(filtroLote || "");
  const [soloPendientes, setSoloPendientes] = useState(false);
  const [modalPlanOpen, setModalPlanOpen] = useState(false);
  const [pagina, setPagina] = useState(1);

  useEffect(() => { if (filtroLote) setLoteId(filtroLote); }, [filtroLote]);

  const { data: dataLotes } = useQuery(LOTES_QUERY, {
    variables: { granjaId: filtroGranja || null, galponId: filtroGalpon || null },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const lotes = dataLotes?.lotesConAves || [];

  const { data: vacunasData } = useQuery(VACUNAS_INSUMOS_QUERY, { fetchPolicy: "network-only" });
  const insumosVacuna = vacunasData?.insumos || [];

  const { data, loading, refetch } = useQuery(PLAN_QUERY, {
    variables: { loteId, soloPendientes },
    skip: !loteId,
    fetchPolicy: "network-only",
  });

  const [aplicarVacuna] = useMutation(APLICAR_VACUNA, {
    refetchQueries: ["AlertasSanitarias"],
  });

  const planes = data?.planSanitarioLote || [];

  useEffect(() => { setPagina(1); }, [loteId, soloPendientes]);

  const handleAplicar = async (plan) => {
    const nombre = plan.insumo?.nombre || plan.vacuna?.nombre || "Vacuna";
    const cantidad = window.prompt(`¿Cuántas dosis de "${nombre}" se usaron?`, "1");
    if (cantidad === null) return;
    try {
      await aplicarVacuna({
        variables: {
          planId: plan.id,
          fechaAplicacion: new Date().toISOString().split("T")[0],
          cantidadUsada: parseFloat(cantidad) || 0,
        },
      });
      refetch();
    } catch (err) {
      alert(err.message);
    }
  };

  const totalPaginas = Math.ceil(planes.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = planes.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <select
          value={loteId}
          onChange={(e) => setLoteId(e.target.value)}
          className="flex-1 input-field"
        >
          <option value="">— Selecciona lote —</option>
          {lotes.map((l) => (
            <option key={l.id} value={l.id}>
              {l.codigo} ({l.etapa}) · {l.avesActuales} aves
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm font-bold text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={soloPendientes}
            onChange={(e) => setSoloPendientes(e.target.checked)}
            className="w-4 h-4"
          />
          Solo pendientes
        </label>
        <button
          onClick={() => setModalPlanOpen(true)}
          disabled={!loteId}
          className="btn-primary flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> Programar vacuna
        </button>
      </div>

      {!loteId ? (
        <p className="text-[var(--text-secondary)] text-center py-8">
          Selecciona un lote para ver su plan sanitario
        </p>
      ) : loading ? (
        <p className="text-[var(--text-secondary)]">Cargando…</p>
      ) : planes.length === 0 ? (
        <p className="text-[var(--text-secondary)] text-center py-8">
          No hay vacunas programadas para este lote
        </p>
      ) : (
        <>
          <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-main)] text-[var(--text-secondary)] text-xs uppercase">
                <tr>
                  <th className="text-left p-3 font-bold">Fecha prog.</th>
                  <th className="text-left p-3 font-bold">Vacuna</th>
                  <th className="text-left p-3 font-bold">Stock</th>
                  <th className="text-left p-3 font-bold">Estado</th>
                  <th className="text-right p-3 font-bold">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {paginadas.map((p) => {
                  const nombre = p.insumo?.nombre || p.vacuna?.nombre || "—";
                  const stock = p.insumo?.stock ?? "—";
                  return (
                    <tr key={p.id} className="hover:bg-[var(--bg-secondary)]/50">
                      <td className="p-3">{p.fechaProgramada}</td>
                      <td className="p-3 font-bold">{nombre}</td>
                      <td className="p-3 text-[var(--text-secondary)]">{stock}</td>
                      <td className="p-3">
                        {p.aplicada ? (
                          <span className="inline-flex items-center gap-1 text-green-600 font-bold text-xs bg-green-500/10 px-2 py-1 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Aplicada
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-yellow-600 font-bold text-xs bg-yellow-500/10 px-2 py-1 rounded-full">
                            <Clock className="w-3 h-3" /> Pendiente
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {!p.aplicada && (
                          <button
                            onClick={() => handleAplicar(p)}
                            className="text-xs font-bold text-[var(--accent)] hover:underline"
                          >
                            Marcar aplicada
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPaginas > 1 && (
            <div className="flex justify-between items-center mt-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Página {pagina} de {totalPaginas}
              </p>
              <div className="flex gap-1">
                <button
                  onClick={() => setPagina(pagina - 1)}
                  disabled={pagina === 1}
                  className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPagina(pagina + 1)}
                  disabled={pagina === totalPaginas}
                  className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] disabled:opacity-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {modalPlanOpen && (
        <ModalNuevoPlan
          loteId={loteId}
          insumos={insumosVacuna}
          onClose={() => setModalPlanOpen(false)}
          onSaved={() => { setModalPlanOpen(false); refetch(); }}
        />
      )}
    </div>
  );
}

// ============================================================
// TAB 3: TRATAMIENTOS
// ============================================================
function TabTratamientos({ filtroGranja, filtroGalpon, filtroLote }) {
  const [loteId, setLoteId] = useState(filtroLote || "");
  const [soloActivos, setSoloActivos] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [pagina, setPagina] = useState(1);

  useEffect(() => { if (filtroLote) setLoteId(filtroLote); }, [filtroLote]);

  const { data: dataLotes } = useQuery(LOTES_QUERY, {
    variables: { granjaId: filtroGranja || null, galponId: filtroGalpon || null },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const lotes = dataLotes?.lotesConAves || [];

  const { data: medsData } = useQuery(MEDICAMENTOS_QUERY, { fetchPolicy: "network-only" });
  const medicamentos = medsData?.insumos || [];

  const { data, loading, refetch } = useQuery(TRATAMIENTOS_QUERY, {
    variables: { loteId, soloActivos },
    skip: !loteId,
    fetchPolicy: "network-only",
  });

  const [completar] = useMutation(COMPLETAR_TRATAMIENTO, {
    refetchQueries: ["AlertasSanitarias"],
  });

  const tratamientos = data?.tratamientosLote || [];

  useEffect(() => { setPagina(1); }, [loteId, soloActivos]);

  const handleCompletar = async (id) => {
    if (!window.confirm("¿Marcar este tratamiento como completado?")) return;
    try {
      await completar({ variables: { id } });
      refetch();
    } catch (err) { alert(err.message); }
  };

  const totalPaginas = Math.ceil(tratamientos.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = tratamientos.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <select
          value={loteId}
          onChange={(e) => setLoteId(e.target.value)}
          className="flex-1 input-field"
        >
          <option value="">— Selecciona lote —</option>
          {lotes.map((l) => (
            <option key={l.id} value={l.id}>{l.codigo} ({l.etapa})</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm font-bold text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={soloActivos}
            onChange={(e) => setSoloActivos(e.target.checked)}
            className="w-4 h-4"
          />
          Solo activos
        </label>
        <button
          onClick={() => setModalOpen(true)}
          disabled={!loteId}
          className="btn-primary flex items-center gap-2 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> Nuevo tratamiento
        </button>
      </div>

      {!loteId ? (
        <p className="text-[var(--text-secondary)] text-center py-8">Selecciona un lote</p>
      ) : loading ? (
        <p className="text-[var(--text-secondary)]">Cargando…</p>
      ) : tratamientos.length === 0 ? (
        <p className="text-[var(--text-secondary)] text-center py-8">
          Sin tratamientos registrados
        </p>
      ) : (
        <>
          <div className="grid gap-3">
            {paginadas.map((t) => {
              const enRetiro = !t.completado && t.periodoRetiroDias > 0;
              return (
                <div
                  key={t.id}
                  className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Pill className="w-4 h-4 text-[var(--accent)]" />
                        <h3 className="font-bold text-[var(--text-primary)]">
                          {t.medicamento.nombre}
                        </h3>
                        {t.completado ? (
                          <span className="text-xs bg-green-500/10 text-green-600 px-2 py-0.5 rounded-full font-bold">
                            Completado
                          </span>
                        ) : enRetiro ? (
                          <span className="text-xs bg-red-500/10 text-red-600 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> En retiro ({t.periodoRetiroDias}d)
                          </span>
                        ) : (
                          <span className="text-xs bg-yellow-500/10 text-yellow-600 px-2 py-0.5 rounded-full font-bold">
                            Activo
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[var(--text-secondary)]">
                        Dosis: <strong>{t.dosis}</strong> · Cantidad: <strong>{t.cantidadUsada}</strong> · Desde {t.fechaInicio}
                        {t.fechaFin && ` · Hasta ${t.fechaFin}`}
                      </p>
                      {t.motivo && (
                        <p className="text-xs text-[var(--text-secondary)] mt-1 italic">
                          Motivo: {t.motivo}
                        </p>
                      )}
                    </div>
                    {!t.completado && (
                      <button
                        onClick={() => handleCompletar(t.id)}
                        className="text-xs font-bold text-[var(--accent)] hover:underline whitespace-nowrap"
                      >
                        Completar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {totalPaginas > 1 && (
            <div className="flex justify-between items-center mt-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Página {pagina} de {totalPaginas}
              </p>
              <div className="flex gap-1">
                <button
                  onClick={() => setPagina(pagina - 1)}
                  disabled={pagina === 1}
                  className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPagina(pagina + 1)}
                  disabled={pagina === totalPaginas}
                  className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] disabled:opacity-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {modalOpen && (
        <ModalNuevoTratamiento
          loteId={loteId}
          medicamentos={medicamentos}
          onClose={() => setModalOpen(false)}
          onSaved={() => { setModalOpen(false); refetch(); }}
        />
      )}
    </div>
  );
}

// ============================================================
// TAB 4: LIMPIEZA
// ============================================================
function TabLimpieza({ filtroGranja, filtroGalpon, dias }) {
  const [galponId, setGalponId] = useState(filtroGalpon || "");
  const [modalOpen, setModalOpen] = useState(false);
  const [pagina, setPagina] = useState(1);

  useEffect(() => { if (filtroGalpon) setGalponId(filtroGalpon); }, [filtroGalpon]);

  const { data: galponesData } = useQuery(GALPONES_QUERY, {
    variables: { granjaId: filtroGranja },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const galpones = galponesData?.galpones || [];

  const { data, loading, refetch } = useQuery(LIMPIEZAS_QUERY, {
    variables: { galponId, dias },
    skip: !galponId,
    fetchPolicy: "network-only",
  });

  const limpiezas = data?.limpiezasGalpon || [];
  useEffect(() => { setPagina(1); }, [galponId, dias]);

  const totalPaginas = Math.ceil(limpiezas.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = limpiezas.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <select
          value={galponId}
          onChange={(e) => setGalponId(e.target.value)}
          className="flex-1 input-field"
        >
          <option value="">— Selecciona galpón —</option>
          {galpones.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}
        </select>
        <button
          onClick={() => setModalOpen(true)}
          disabled={!galponId}
          className="btn-primary flex items-center gap-2 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> Registrar limpieza
        </button>
      </div>

      {!galponId ? (
        <p className="text-[var(--text-secondary)] text-center py-8">Selecciona un galpón</p>
      ) : loading ? (
        <p className="text-[var(--text-secondary)]">Cargando…</p>
      ) : limpiezas.length === 0 ? (
        <p className="text-[var(--text-secondary)] text-center py-8">
          Sin registros en los últimos {dias} días
        </p>
      ) : (
        <>
          <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-main)] text-[var(--text-secondary)] text-xs uppercase">
                <tr>
                  <th className="text-left p-3">Fecha</th>
                  <th className="text-left p-3">Tipo</th>
                  <th className="text-left p-3">Productos</th>
                  <th className="text-left p-3">Responsable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {paginadas.map((l) => (
                  <tr key={l.id} className="hover:bg-[var(--bg-secondary)]/50">
                    <td className="p-3">{l.fecha}</td>
                    <td className="p-3 capitalize font-bold">{l.tipo.replaceAll("_", " ")}</td>
                    <td className="p-3 text-[var(--text-secondary)]">{l.productosUsados || "—"}</td>
                    <td className="p-3">{l.responsable || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPaginas > 1 && (
            <div className="flex justify-between items-center mt-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Página {pagina} de {totalPaginas}
              </p>
              <div className="flex gap-1">
                <button
                  onClick={() => setPagina(pagina - 1)}
                  disabled={pagina === 1}
                  className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPagina(pagina + 1)}
                  disabled={pagina === totalPaginas}
                  className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] disabled:opacity-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {modalOpen && (
        <ModalLimpieza
          galponId={galponId}
          onClose={() => setModalOpen(false)}
          onSaved={() => { setModalOpen(false); refetch(); }}
        />
      )}
    </div>
  );
}

// ============================================================
// TAB 5: ROEDORES
// ============================================================
function TabRoedores({ filtroGranja, dias }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [pagina, setPagina] = useState(1);

  const { data, loading, refetch } = useQuery(ROEDORES_QUERY, {
    variables: { dias },
    fetchPolicy: "network-only",
  });

  const controles = data?.controlesRoedores || [];
  useEffect(() => { setPagina(1); }, [filtroGranja, dias]);

  const totalPaginas = Math.ceil(controles.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = controles.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setModalOpen(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Registrar control
        </button>
      </div>

      {loading ? (
        <p className="text-[var(--text-secondary)]">Cargando…</p>
      ) : controles.length === 0 ? (
        <p className="text-[var(--text-secondary)] text-center py-8">
          Sin controles en los últimos {dias} días
        </p>
      ) : (
        <>
          <div className="grid gap-3">
            {paginadas.map((c) => (
              <div
                key={c.id}
                className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Rat className="w-4 h-4 text-[var(--accent)]" />
                      <h3 className="font-bold">{c.ubicacion}</h3>
                    </div>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {c.fecha} {c.tipo && `· ${c.tipo}`} {c.responsable && `· ${c.responsable}`}
                    </p>
                    {c.productosUsados && (
                      <p className="text-xs text-[var(--text-secondary)] mt-1">
                        Productos: {c.productosUsados}
                      </p>
                    )}
                    {c.observaciones && (
                      <p className="text-xs text-[var(--text-secondary)] mt-1 italic">
                        {c.observaciones}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {totalPaginas > 1 && (
            <div className="flex justify-between items-center mt-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Página {pagina} de {totalPaginas}
              </p>
              <div className="flex gap-1">
                <button
                  onClick={() => setPagina(pagina - 1)}
                  disabled={pagina === 1}
                  className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPagina(pagina + 1)}
                  disabled={pagina === totalPaginas}
                  className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] disabled:opacity-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {modalOpen && (
        <ModalRoedores
          onClose={() => setModalOpen(false)}
          onSaved={() => { setModalOpen(false); refetch(); }}
        />
      )}
    </div>
  );
}

// ============================================================
// TAB 6: AMBIENTE
// ============================================================
function TabAmbiente({ galpones, filtroGalpon, dias }) {
  // ✅ PASO 3: leer rol para esconder el botón de carga manual
  const { tieneRol } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);

  const [selectedGalponId, setSelectedGalponId] = useState(filtroGalpon || "");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Sincroniza con el filtro global de galpón
  useEffect(() => {
    setSelectedGalponId(filtroGalpon || "");
  }, [filtroGalpon]);

  const { data, loading, refetch } = useQuery(REGISTROS_AMBIENTE_QUERY, {
    variables: { galponId: selectedGalponId || null, dias },
    fetchPolicy: "cache-and-network",
  });

  const registros = data?.registrosAmbiente || [];

  // Datos para el gráfico (más antiguo → más reciente)
  const chartData = [...registros].reverse().map((r) => ({
    fecha: r.fecha,
    temperatura: r.temperaturaC != null ? parseFloat(r.temperaturaC) : null,
    humedad: r.humedadPct != null ? parseFloat(r.humedadPct) : null,
    agua: r.consumoAguaL ? parseFloat(r.consumoAguaL) : null,
  }));

  // Promedios
  const conTemp = registros.filter((r) => r.temperaturaC != null);
  const conHum = registros.filter((r) => r.humedadPct != null);
  const promedioTemp = conTemp.length
    ? conTemp.reduce((acc, r) => acc + parseFloat(r.temperaturaC), 0) / conTemp.length
    : 0;
  const promedioHum = conHum.length
    ? conHum.reduce((acc, r) => acc + parseFloat(r.humedadPct), 0) / conHum.length
    : 0;

  const lecturasFueraRango = conTemp.filter(
    (r) =>
      parseFloat(r.temperaturaC) < TEMP_IDEAL_MIN ||
      parseFloat(r.temperaturaC) > TEMP_IDEAL_MAX
  );

  return (
    <div className="space-y-6">
      {/* ✅ PASO 3: botón solo visible para superadmin */}
      {esSuperadmin && (
        <div className="flex justify-end">
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" /> Registrar Ambiente (debug)
          </button>
        </div>
      )}

      {/* KPIs */}
      {registros.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
            <div className="flex items-center gap-2 mb-2">
              <Thermometer className="w-4 h-4 text-red-500" />
              <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                Temp. Promedio
              </p>
            </div>
            <p className="text-2xl font-black text-[var(--text-primary)]">
              {promedioTemp.toFixed(1)} °C
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Ideal: {TEMP_IDEAL_MIN}–{TEMP_IDEAL_MAX} °C
            </p>
          </div>

          <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
            <div className="flex items-center gap-2 mb-2">
              <Droplets className="w-4 h-4 text-blue-500" />
              <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                Humedad Promedio
              </p>
            </div>
            <p className="text-2xl font-black text-[var(--text-primary)]">
              {promedioHum.toFixed(1)} %
            </p>
          </div>

          <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-4 h-4 text-orange-500" />
              <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                Fuera de Rango
              </p>
            </div>
            <p className="text-2xl font-black text-orange-500">
              {lecturasFueraRango.length}
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Lecturas con temp. extrema
            </p>
          </div>
        </div>
      )}

      {/* Gráfico */}
      {registros.length > 0 && (
        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]">
          <h3 className="font-bold text-[var(--text-primary)] mb-4">
            Temperatura y Humedad
          </h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="fecha" tick={{ fontSize: 12 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 12 }} domain={[0, "auto"]} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 12 }}
                  domain={[0, 100]}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "none",
                    boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
                  }}
                />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="temperatura"
                  stroke="#ef4444"
                  strokeWidth={2}
                  name="Temperatura (°C)"
                  dot={{ r: 3 }}
                  connectNulls
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="humedad"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  name="Humedad (%)"
                  dot={{ r: 3 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Tabla */}
      {loading && registros.length === 0 ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">
          Cargando registros...
        </div>
      ) : registros.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Thermometer className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">
            No hay registros de ambiente
          </p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Registra el primero para ver el historial y gráficos.
          </p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">
                    Fecha
                  </th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">
                    Temperatura
                  </th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">
                    Humedad
                  </th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">
                    Consumo Agua
                  </th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">
                    Observaciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {registros.map((r) => {
                  const temp = r.temperaturaC != null ? parseFloat(r.temperaturaC) : null;
                  const tempFueraRango =
                    temp != null && (temp < TEMP_IDEAL_MIN || temp > TEMP_IDEAL_MAX);
                  const esManual = (r.observaciones || "").startsWith("[MANUAL]");
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-[var(--border-color)] last:border-0 hover:bg-[var(--bg-secondary)] transition-colors"
                    >
                      <td className="px-4 py-3 font-medium">{r.fecha}</td>
                      <td
                        className={`px-4 py-3 font-bold ${
                          tempFueraRango ? "text-orange-500" : ""
                        }`}
                      >
                        {r.temperaturaC != null ? `${r.temperaturaC} °C` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {r.humedadPct != null ? `${r.humedadPct} %` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {r.consumoAguaL ? `${r.consumoAguaL} L` : "—"}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] max-w-xs truncate">
                        {esManual ? (
                          <span className="inline-flex items-center gap-1">
                            <span className="text-[10px] font-bold uppercase bg-yellow-500/10 text-yellow-600 px-1.5 py-0.5 rounded">
                              MANUAL
                            </span>
                            {r.observaciones.replace("[MANUAL]", "").trim() || "—"}
                          </span>
                        ) : (
                          r.observaciones || "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <ModalRegistrarAmbiente
          galpones={galpones}
          galponDefault={selectedGalponId}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            setIsModalOpen(false);
            refetch();
          }}
        />
      )}
    </div>
  );
}

// ============================================================
// MODALES
// ============================================================
function ModalNuevoPlan({ loteId, insumos, onClose, onSaved }) {
  const [crear, { loading }] = useMutation(CREAR_PLAN);
  const [form, setForm] = useState({
    insumoId: "", fechaProgramada: "", dosis: "", responsable: "", observaciones: "",
  });
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.insumoId) return setError("Selecciona una vacuna.");
    if (!form.fechaProgramada) return setError("La fecha es obligatoria.");
    try {
      await crear({
        variables: {
          loteId,
          insumoId: form.insumoId,
          fechaProgramada: form.fechaProgramada,
          dosis: form.dosis,
          responsable: form.responsable,
          observaciones: form.observaciones,
        },
      });
      onSaved();
    } catch (err) { setError(err.message); }
  };

  return (
    <ModalBase title="Programar vacuna" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Vacuna (del inventario) *</label>
          <select
            required
            className="input-field"
            value={form.insumoId}
            onChange={(e) => setForm({ ...form, insumoId: e.target.value })}
          >
            <option value="">— Selecciona —</option>
            {insumos.map((i) => (
              <option key={i.id} value={i.id}>{i.nombre} (stock: {i.stock})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Fecha programada *</label>
          <input
            required
            type="date"
            className="input-field"
            value={form.fechaProgramada}
            onChange={(e) => setForm({ ...form, fechaProgramada: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Dosis</label>
          <input
            className="input-field"
            value={form.dosis}
            onChange={(e) => setForm({ ...form, dosis: e.target.value })}
            placeholder="Ej: 0.5 ml"
          />
        </div>
        <div>
          <label className="label">Responsable</label>
          <input
            className="input-field"
            value={form.responsable}
            onChange={(e) => setForm({ ...form, responsable: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Observaciones</label>
          <textarea
            className="input-field"
            rows={2}
            value={form.observaciones}
            onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
          />
        </div>
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? "Guardando…" : "Programar"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

function ModalNuevoTratamiento({ loteId, medicamentos, onClose, onSaved }) {
  const [crear, { loading }] = useMutation(CREAR_TRATAMIENTO);
  const [form, setForm] = useState({
    medicamentoId: "", dosis: "", cantidadUsada: "",
    fechaInicio: "", fechaFin: "", periodoRetiroDias: 0, motivo: "",
  });
  const [error, setError] = useState("");

  const medicamentoSeleccionado = medicamentos.find((m) => m.id === form.medicamentoId);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.medicamentoId) return setError("Selecciona un medicamento.");
    if (!form.dosis.trim()) return setError("La dosis es obligatoria.");
    if (!form.cantidadUsada || parseFloat(form.cantidadUsada) <= 0)
      return setError("La cantidad usada debe ser mayor a 0.");
    if (!form.fechaInicio) return setError("La fecha de inicio es obligatoria.");
    if (medicamentoSeleccionado && parseFloat(form.cantidadUsada) > medicamentoSeleccionado.stock) {
      return setError(
        `Stock insuficiente. Disponible: ${medicamentoSeleccionado.stock}, solicitado: ${form.cantidadUsada}.`
      );
    }
    try {
      await crear({
        variables: {
          loteId,
          medicamentoId: form.medicamentoId,
          dosis: form.dosis,
          cantidadUsada: parseFloat(form.cantidadUsada),
          fechaInicio: form.fechaInicio,
          fechaFin: form.fechaFin || null,
          periodoRetiroDias: parseInt(form.periodoRetiroDias) || 0,
          motivo: form.motivo,
        },
      });
      onSaved();
    } catch (err) { setError(err.message); }
  };

  return (
    <ModalBase title="Nuevo tratamiento" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Medicamento *</label>
          <select
            required
            className="input-field"
            value={form.medicamentoId}
            onChange={(e) => setForm({ ...form, medicamentoId: e.target.value })}
          >
            <option value="">— Selecciona —</option>
            {medicamentos.map((m) => (
              <option key={m.id} value={m.id}>{m.nombre} (stock: {m.stock})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Dosis *</label>
          <input
            required
            className="input-field"
            value={form.dosis}
            onChange={(e) => setForm({ ...form, dosis: e.target.value })}
            placeholder="Ej: 1 ml/L de agua"
          />
        </div>
        <div>
          <label className="label">Cantidad usada (unidades) *</label>
          <input
            required
            type="number"
            step="0.01"
            className="input-field"
            value={form.cantidadUsada}
            onChange={(e) => setForm({ ...form, cantidadUsada: e.target.value })}
            placeholder="Ej: 10"
          />
          {medicamentoSeleccionado && (
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Stock disponible: <strong>{medicamentoSeleccionado.stock}</strong>
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">Inicio *</label>
            <input
              required
              type="date"
              className="input-field"
              value={form.fechaInicio}
              onChange={(e) => setForm({ ...form, fechaInicio: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Fin</label>
            <input
              type="date"
              className="input-field"
              value={form.fechaFin}
              onChange={(e) => setForm({ ...form, fechaFin: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className="label">Período de retiro (días)</label>
          <input
            type="number"
            className="input-field"
            value={form.periodoRetiroDias}
            onChange={(e) => setForm({ ...form, periodoRetiroDias: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Motivo</label>
          <input
            className="input-field"
            value={form.motivo}
            onChange={(e) => setForm({ ...form, motivo: e.target.value })}
          />
        </div>
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? "Guardando…" : "Crear tratamiento"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

function ModalLimpieza({ galponId, onClose, onSaved }) {
  const [crear, { loading }] = useMutation(REGISTRAR_LIMPIEZA);
  const [form, setForm] = useState({
    fecha: "", tipo: "limpieza", productosUsados: "", responsable: "",
  });
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.fecha) return setError("La fecha es obligatoria.");
    try {
      await crear({ variables: { galponId, ...form } });
      onSaved();
    } catch (err) { setError(err.message); }
  };

  return (
    <ModalBase title="Registrar limpieza" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Fecha *</label>
          <input
            required
            type="date"
            className="input-field"
            value={form.fecha}
            onChange={(e) => setForm({ ...form, fecha: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Tipo</label>
          <select
            className="input-field"
            value={form.tipo}
            onChange={(e) => setForm({ ...form, tipo: e.target.value })}
          >
            <option value="limpieza">Limpieza</option>
            <option value="desinfeccion">Desinfección</option>
            <option value="vacio_sanitario">Vacío sanitario</option>
          </select>
        </div>
        <div>
          <label className="label">Productos usados</label>
          <textarea
            className="input-field"
            rows={2}
            value={form.productosUsados}
            onChange={(e) => setForm({ ...form, productosUsados: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Responsable</label>
          <input
            className="input-field"
            value={form.responsable}
            onChange={(e) => setForm({ ...form, responsable: e.target.value })}
          />
        </div>
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? "Guardando…" : "Registrar"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

function ModalRoedores({ onClose, onSaved }) {
  const [crear, { loading }] = useMutation(REGISTRAR_ROEDORES);
  const [form, setForm] = useState({
    fecha: "", ubicacion: "", tipo: "",
    productosUsados: "", responsable: "", observaciones: "",
  });
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.fecha) return setError("La fecha es obligatoria.");
    if (!form.ubicacion.trim()) return setError("La ubicación es obligatoria.");
    try {
      await crear({ variables: form });
      onSaved();
    } catch (err) { setError(err.message); }
  };

  return (
    <ModalBase title="Registrar control de roedores" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Fecha *</label>
          <input
            required
            type="date"
            className="input-field"
            value={form.fecha}
            onChange={(e) => setForm({ ...form, fecha: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Ubicación *</label>
          <input
            required
            className="input-field"
            value={form.ubicacion}
            onChange={(e) => setForm({ ...form, ubicacion: e.target.value })}
            placeholder="Ej: Galpón 1, perímetro, bodega"
          />
        </div>
        <div>
          <label className="label">Tipo</label>
          <input
            className="input-field"
            value={form.tipo}
            onChange={(e) => setForm({ ...form, tipo: e.target.value })}
            placeholder="Ej: cebos, trampas"
          />
        </div>
        <div>
          <label className="label">Productos usados</label>
          <textarea
            className="input-field"
            rows={2}
            value={form.productosUsados}
            onChange={(e) => setForm({ ...form, productosUsados: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Responsable</label>
          <input
            className="input-field"
            value={form.responsable}
            onChange={(e) => setForm({ ...form, responsable: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Observaciones</label>
          <textarea
            className="input-field"
            rows={2}
            value={form.observaciones}
            onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
          />
        </div>
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? "Guardando…" : "Registrar"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

function ModalRegistrarAmbiente({ galpones, galponDefault, onClose, onSuccess }) {
  const [galponId, setGalponId] = useState(galponDefault || "");
  const [fecha, setFecha] = useState(new Date().toISOString().split("T")[0]);
  const [temperatura, setTemperatura] = useState("");
  const [humedad, setHumedad] = useState("");
  const [consumoAgua, setConsumoAgua] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // ✅ PASO 3: mutation renombrada
  const [registrar, { loading }] = useMutation(REGISTRAR_AMBIENTE_MANUAL, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!galponId) return setErrorMsg("Selecciona un galpón.");
    if (!temperatura && !humedad && !consumoAgua)
      return setErrorMsg("Registra al menos temperatura, humedad o consumo de agua.");

    registrar({
      variables: {
        galponId,
        fecha,
        temperaturaC: temperatura ? parseFloat(temperatura) : null,
        humedadPct: humedad ? parseFloat(humedad) : null,
        consumoAguaL: consumoAgua ? parseFloat(consumoAgua) : null,
        observaciones,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">
            Registrar Ambiente (manual)
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              Galpón
            </label>
            <select
              value={galponId}
              onChange={(e) => setGalponId(e.target.value)}
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              required
            >
              <option value="">-- Selecciona un galpón --</option>
              {galpones.map((g) => (
                <option key={g.id} value={g.id}>{g.codigo}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              Fecha
            </label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
                Temperatura (°C)
              </label>
              <input
                type="number"
                step="0.01"
                value={temperatura}
                onChange={(e) => setTemperatura(e.target.value)}
                placeholder="Ej: 24.5"
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
                Humedad (%)
              </label>
              <input
                type="number"
                step="0.01"
                value={humedad}
                onChange={(e) => setHumedad(e.target.value)}
                placeholder="Ej: 60"
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              Consumo de Agua (L) — opcional
            </label>
            <input
              type="number"
              step="0.01"
              value={consumoAgua}
              onChange={(e) => setConsumoAgua(e.target.value)}
              placeholder="Ej: 250"
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              Observaciones
            </label>
            <textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              rows="2"
              placeholder="Opcional..."
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none resize-none"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalBase({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-[var(--bg-card)] rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-[var(--text-primary)]">{title}</h2>
          <button onClick={onClose} className="p-1 hover:bg-[var(--bg-main)] rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}