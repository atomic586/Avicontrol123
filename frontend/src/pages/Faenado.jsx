// src/pages/Faenado.jsx
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  Bird, Plus, X, Calendar, Filter,
  ChevronLeft, ChevronRight, AlertCircle, CheckCircle2,
} from "lucide-react";
import dayjs from "dayjs";
import { ModuloGate } from "../components/ModuloGate";
import { useAuth } from "../auth/AuthContext";

// ============================================================
// QUERIES
// ============================================================
const GET_GRANJAS = gql`
  query GranjasParaFaenado {
    granjas { id nombre codigo }
  }
`;

const GET_GALPONES = gql`
  query GalponesParaFaenado($granjaId: ID!) {
    galpones(granjaId: $granjaId) { id codigo }
  }
`;

const GET_LOTES = gql`
  query GetLotesFaenado($granjaId: ID, $galponId: ID) {
    lotesConAves(granjaId: $granjaId, galponId: $galponId) {
      id
      codigo
      raza
      etapa
      avesActuales
    }
  }
`;

const GET_REGISTROS_FAENA = gql`
  query GetRegistrosFaena($loteId: ID, $fechaDesde: Date, $fechaHasta: Date) {
    registrosFaena(loteId: $loteId, fechaDesde: $fechaDesde, fechaHasta: $fechaHasta) {
      id
      loteId
      lote { id codigo raza }
      fecha
      tipo
      cantidadAves
      pesoVivoKg
      pesoCanalKg
      rendimientoPct
      responsable
      observaciones
      creadoEn
    }
  }
`;

// ============================================================
// MUTATIONS
// ============================================================
const REGISTRAR_FAENA = gql`
  mutation RegistrarFaena(
    $loteId: ID!
    $fecha: Date!
    $cantidadAves: Int!
    $pesoVivoKg: Decimal!
    $pesoCanalKg: Decimal!
    $tipo: String
    $responsable: String
    $observaciones: String
  ) {
    registrarFaena(
      loteId: $loteId
      fecha: $fecha
      cantidadAves: $cantidadAves
      pesoVivoKg: $pesoVivoKg
      pesoCanalKg: $pesoCanalKg
      tipo: $tipo
      responsable: $responsable
      observaciones: $observaciones
    ) {
      id
      fecha
      cantidadAves
      pesoVivoKg
      pesoCanalKg
      rendimientoPct
    }
  }
`;

// ============================================================
// HELPERS
// ============================================================
const getHoy = () => new Date().toISOString().split("T")[0];
const REGISTROS_POR_PAGINA = 10;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Faenado() {
  const { tieneRol, usuario } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);

  // --- FILTROS GLOBALES ---
  const [filtroGranja, setFiltroGranja] = useState("");
  const [filtroGalpon, setFiltroGalpon] = useState("");
  const [filtroLote, setFiltroLote] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  // --- UI ---
  const [modalOpen, setModalOpen] = useState(false);
  const [pagina, setPagina] = useState(1);

  // Auto-asignar granja si no es superadmin
  useEffect(() => {
    if (!esSuperadmin && usuario?.granjaId) setFiltroGranja(usuario.granjaId);
  }, [esSuperadmin, usuario]);

  // Reset en cascada
  useEffect(() => { setFiltroGalpon(""); setFiltroLote(""); }, [filtroGranja]);
  useEffect(() => { setFiltroLote(""); }, [filtroGalpon]);
  useEffect(() => { setPagina(1); }, [filtroGranja, filtroGalpon, filtroLote, fechaDesde, fechaHasta]);

  // --- QUERIES DE FILTROS ---
  const { data: dataGranjas } = useQuery(GET_GRANJAS, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];

  const { data: dataGalpones } = useQuery(GET_GALPONES, {
    variables: { granjaId: filtroGranja },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const galpones = dataGalpones?.galpones ?? [];

  const { data: dataLotes } = useQuery(GET_LOTES, {
    variables: {
      granjaId: filtroGranja || null,
      galponId: filtroGalpon || null,
    },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const lotes = dataLotes?.lotesConAves ?? [];

  // --- QUERY DE REGISTROS ---
  const { data: dataRegistros, loading, refetch } = useQuery(GET_REGISTROS_FAENA, {
    variables: {
      loteId: filtroLote || null,
      fechaDesde: fechaDesde || null,
      fechaHasta: fechaHasta || null,
    },
    fetchPolicy: "network-only",
  });

  const registros = dataRegistros?.registrosFaena ?? [];

  // --- KPIs calculados sobre los registros filtrados ---
  const totalAves = registros.reduce((acc, r) => acc + r.cantidadAves, 0);
  const totalVivoKg = registros.reduce((acc, r) => acc + parseFloat(r.pesoVivoKg || 0), 0);
  const totalCanalKg = registros.reduce((acc, r) => acc + parseFloat(r.pesoCanalKg || 0), 0);
  const rendimientoPromedio = totalVivoKg > 0 ? (totalCanalKg / totalVivoKg) * 100 : 0;

  // --- Paginación ---
  const totalPaginas = Math.ceil(registros.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = registros.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <ModuloGate codigo="faenado">
      <div className="space-y-6">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
          <div>
            <h1 className="text-2xl font-black text-[var(--text-primary)] flex items-center gap-2">
              <Bird className="w-7 h-7 text-[var(--accent)]" />
              Faenado
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Registra faenas, calcula rendimiento y controla la salida de aves.
            </p>
          </div>
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" /> Nueva Faena
          </button>
        </div>

        {/* FILTROS GLOBALES */}
        <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
          <div className="flex flex-wrap items-center gap-3">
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
              {lotes.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.codigo} ({l.avesActuales} aves)
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--text-secondary)]" />
              <input
                type="date"
                className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                placeholder="Desde"
              />
              <span className="text-xs text-[var(--text-secondary)]">→</span>
              <input
                type="date"
                className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                placeholder="Hasta"
              />
            </div>

            {(fechaDesde || fechaHasta) && (
              <button
                onClick={() => { setFechaDesde(""); setFechaHasta(""); }}
                className="text-xs font-bold text-[var(--accent)] hover:underline"
              >
                Limpiar fechas
              </button>
            )}
          </div>
        </div>

        {/* KPIs */}
        {registros.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KPI label="Faenas" value={registros.length} />
            <KPI label="Aves Faenadas" value={totalAves.toLocaleString()} />
            <KPI label="Peso Vivo Total" value={`${totalVivoKg.toFixed(2)} kg`} />
            <KPI label="Rendimiento Promedio" value={`${rendimientoPromedio.toFixed(1)}%`} accent />
          </div>
        )}

        {/* TABLA */}
        {loading ? (
          <div className="p-8 text-center text-[var(--text-secondary)]">Cargando faenas...</div>
        ) : registros.length === 0 ? (
          <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
            <Bird className="w-12 h-12 mx-auto text-gray-400 mb-3" />
            <p className="font-bold text-[var(--text-primary)]">No hay faenas registradas</p>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              {fechaDesde || fechaHasta || filtroLote || filtroGalpon
                ? "Prueba cambiando los filtros."
                : "Registra tu primera faena para comenzar."}
            </p>
          </div>
        ) : (
          <>
            <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                    <tr>
                      <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha</th>
                      <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Lote</th>
                      <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Tipo</th>
                      <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Aves</th>
                      <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Peso Vivo</th>
                      <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Peso Canal</th>
                      <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Rendimiento</th>
                      <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Responsable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginadas.map((r) => (
                      <tr
                        key={r.id}
                        className="border-b border-[var(--border-color)] last:border-0 hover:bg-[var(--bg-secondary)]"
                      >
                        <td className="px-4 py-3 font-medium">
                          {dayjs(r.fecha).format("DD/MM/YYYY")}
                        </td>
                        <td className="px-4 py-3 font-bold">{r.lote?.codigo || "—"}</td>
                        <td className="px-4 py-3 capitalize">{r.tipo}</td>
                        <td className="px-4 py-3 text-right font-bold">{r.cantidadAves}</td>
                        <td className="px-4 py-3 text-right">{parseFloat(r.pesoVivoKg).toFixed(2)} kg</td>
                        <td className="px-4 py-3 text-right">{parseFloat(r.pesoCanalKg).toFixed(2)} kg</td>
                        <td className="px-4 py-3 text-right">
                          <span className="font-black text-[var(--accent)]">{r.rendimientoPct}%</span>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{r.responsable || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {totalPaginas > 1 && (
              <div className="flex justify-between items-center">
                <p className="text-xs text-[var(--text-secondary)]">
                  Página {pagina} de {totalPaginas} · {registros.length} registros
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

        {/* MODAL */}
        {modalOpen && (
          <ModalRegistrarFaena
            lotes={lotes}
            loteDefault={filtroLote}
            onClose={() => setModalOpen(false)}
            onSuccess={() => {
              setModalOpen(false);
              refetch();
            }}
          />
        )}
      </div>
    </ModuloGate>
  );
}

// ============================================================
// KPI
// ============================================================
function KPI({ label, value, accent }) {
  return (
    <div className={`bg-[var(--bg-card)] p-4 rounded-2xl border ${accent ? "border-[var(--accent)]" : "border-[var(--border-color)]"}`}>
      <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">{label}</p>
      <p className={`text-2xl font-black mt-1 ${accent ? "text-[var(--accent)]" : "text-[var(--text-primary)]"}`}>
        {value}
      </p>
    </div>
  );
}

// ============================================================
// MODAL REGISTRAR FAENA
// ============================================================
function ModalRegistrarFaena({ lotes, loteDefault, onClose, onSuccess }) {
  const [loteId, setLoteId] = useState(loteDefault || "");
  const [fecha, setFecha] = useState(getHoy());
  const [tipo, setTipo] = useState("parcial");
  const [cantidadAves, setCantidadAves] = useState("");
  const [pesoVivo, setPesoVivo] = useState("");
  const [pesoCanal, setPesoCanal] = useState("");
  const [responsable, setResponsable] = useState("");
  const [obs, setObs] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [registrarFaena, { loading }] = useMutation(REGISTRAR_FAENA, {
    onCompleted: (data) => {
      const r = data?.registrarFaena;
      if (r) {
        setSuccessMsg(`Faena registrada. Rendimiento oficial: ${r.rendimientoPct}%`);
      }
      setTimeout(() => {
        onSuccess();
      }, 900);
    },
    onError: (err) => setErrorMsg(err.message),
  });

  const loteActual = lotes.find((l) => l.id === loteId);

  // Preview local de rendimiento (el backend lo recalcula)
  const rendimientoPreview =
    pesoVivo && pesoCanal && parseFloat(pesoVivo) > 0
      ? ((parseFloat(pesoCanal) / parseFloat(pesoVivo)) * 100).toFixed(1)
      : null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!loteId) return setErrorMsg("Selecciona un lote.");
    if (!cantidadAves || parseInt(cantidadAves) <= 0)
      return setErrorMsg("La cantidad de aves debe ser mayor a 0.");

    if (loteActual && parseInt(cantidadAves) > loteActual.avesActuales) {
      return setErrorMsg(
        `No puedes faenar ${cantidadAves} aves del lote '${loteActual.codigo}'. ` +
        `Solo hay ${loteActual.avesActuales} disponibles.`
      );
    }

    if (!pesoVivo || parseFloat(pesoVivo) <= 0)
      return setErrorMsg("El peso vivo debe ser mayor a 0.");
    if (!pesoCanal || parseFloat(pesoCanal) <= 0)
      return setErrorMsg("El peso canal debe ser mayor a 0.");
    if (parseFloat(pesoCanal) > parseFloat(pesoVivo))
      return setErrorMsg("El peso canal no puede ser mayor al peso vivo.");

    // ✅ Responsable obligatorio
    if (!responsable.trim())
      return setErrorMsg("El responsable de la faena es obligatorio.");

    registrarFaena({
      variables: {
        loteId,
        fecha,
        tipo,
        cantidadAves: parseInt(cantidadAves),
        pesoVivoKg: parseFloat(pesoVivo),
        pesoCanalKg: parseFloat(pesoCanal),
        responsable: responsable.trim(),         // ✅ nunca vacío (ya validado)
        observaciones: obs.trim() || null,       // ✅ null si vacío
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-lg max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)] flex flex-col">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Nueva Faena</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" /> {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="bg-green-50 text-green-700 p-3 rounded-lg text-sm font-medium border border-green-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> {successMsg}
            </div>
          )}

          {/* Lote */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              Lote *
            </label>
            <select
              value={loteId}
              onChange={(e) => setLoteId(e.target.value)}
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
              required
            >
              <option value="">-- Selecciona un lote --</option>
              {lotes.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.codigo} ({l.avesActuales} aves)
                </option>
              ))}
            </select>
            {loteActual && (
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Disponibles: <strong>{loteActual.avesActuales}</strong> aves
              </p>
            )}
          </div>

          {/* Fecha + Tipo */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
                Fecha *
              </label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
                Tipo
              </label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
              >
                <option value="parcial">Parcial</option>
                <option value="total">Total</option>
              </select>
            </div>
          </div>

          {/* Cantidad */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              Cantidad de Aves *
            </label>
            <input
              type="number"
              value={cantidadAves}
              onChange={(e) => setCantidadAves(e.target.value)}
              placeholder="Ej: 50"
              min="1"
              max={loteActual?.avesActuales || undefined}
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
              required
            />
          </div>

          {/* Pesos */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
                Peso Vivo (kg) *
              </label>
              <input
                type="number"
                step="0.01"
                value={pesoVivo}
                onChange={(e) => setPesoVivo(e.target.value)}
                placeholder="Ej: 100"
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
                Peso Canal (kg) *
              </label>
              <input
                type="number"
                step="0.01"
                value={pesoCanal}
                onChange={(e) => setPesoCanal(e.target.value)}
                placeholder="Ej: 75"
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
                required
              />
            </div>
          </div>

          {/* Preview rendimiento */}
          {rendimientoPreview && (
            <div className="p-3 bg-[var(--accent)]/10 border border-[var(--accent)] rounded-xl">
              <p className="text-xs font-bold text-[var(--accent)] uppercase mb-1">
                Rendimiento calculado (preview)
              </p>
              <p className="text-2xl font-black text-[var(--accent)]">{rendimientoPreview}%</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                El backend recalculará con precisión al guardar.
              </p>
            </div>
          )}

          {/* Responsable — OBLIGATORIO */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              Responsable *
            </label>
            <input
              type="text"
              value={responsable}
              onChange={(e) => setResponsable(e.target.value)}
              placeholder="Ej: Juan Pérez"
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
              required
            />
          </div>

          {/* Observaciones — OPCIONAL */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              Observaciones
            </label>
            <textarea
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              rows="2"
              placeholder="Opcional..."
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium resize-none"
            />
          </div>

          {/* Botones */}
          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 bg-[var(--bg-secondary)] font-bold rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl disabled:opacity-50"
            >
              {loading ? "Guardando..." : "Registrar Faena"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}