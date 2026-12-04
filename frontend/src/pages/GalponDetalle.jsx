import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  Home, Egg, LayoutDashboard, Activity, ClipboardList,
  ChevronRight, Plus,
} from "lucide-react";
import { CREAR_LOTE } from "../graphql/lotes";

const GALPON_DETALLE_QUERY = gql`
  query GalponDetalle($id: ID!) {
    galpon(id: $id) {
      id
      codigo
      capacidadAves
      activo
      avesActuales
      granjaId
    }
    lotesGalpon(galponId: $id) {
      id
      galponId
      codigo
      raza
      fechaIngreso
      cantidadAves
      estado
      etapa
      avesActuales
      porcentajeMortalidad
      edadSemanas
    }
  }
`;

const ETAPAS = [
  { value: "cria", label: "Cría (0-6 semanas)" },
  { value: "recria", label: "Recría (6-18 semanas)" },
  { value: "postura", label: "Postura (18-80 semanas)" },
  { value: "descarte", label: "Descarte (>80 semanas)" },
];

const RAZAS = ["Hy-Line Brown", "Lohmann Brown", "Isa Brown", "Babcock Brown", "Otra"];

export default function GalponDetalle() {
  const { id } = useParams();
  const [tab, setTab] = useState("resumen");
  const [modalLote, setModalLote] = useState(false);

  const { data, loading, error, refetch } = useQuery(GALPON_DETALLE_QUERY, {
    variables: { id },
    fetchPolicy: "network-only",
  });

  if (loading) return <div className="p-12 text-center text-gray-500">Cargando galpón...</div>;
  if (error) return <div className="card text-red-600 p-4">Error: {error.message}</div>;

  const galpon = data?.galpon;
  if (!galpon) return <div className="card text-center py-12 text-gray-500">Galpón no encontrado.</div>;

  const lotesDelGalpon = data?.lotesGalpon ?? [];
  const lotesActivos = lotesDelGalpon.filter((l) => l.estado !== "baja");
  const totalAves = lotesDelGalpon.reduce((sum, l) => sum + (l.avesActuales || 0), 0);

  const ocupacion = galpon.capacidadAves > 0
    ? Math.round((totalAves / galpon.capacidadAves) * 100)
    : 0;

  return (
    <div className="space-y-6 pb-10">
      {/* BREADCRUMB */}
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 font-medium">
        <Link to="/granjas" className="hover:text-orange-600">Granjas</Link>
        <span>/</span>
        <Link to={`/granjas/${galpon.granjaId}`} className="hover:text-orange-600">Granja</Link>
        <span>/</span>
        <span className="text-gray-900 dark:text-white font-bold">Galpón {galpon.codigo}</span>
      </div>

      {/* HERO */}
      <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-soft border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="h-48 w-full bg-gradient-to-br from-orange-400 via-orange-500 to-amber-600 relative">
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"></div>
          <div className="absolute bottom-0 left-0 w-full p-6 sm:p-8 flex items-end justify-between gap-4">
            <div className="text-white">
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md border ${
                galpon.activo ? "bg-green-500/20 text-green-100 border-green-400/30" : "bg-red-500/20 text-red-100 border-red-400/30"
              }`}>
                {galpon.activo ? "Activo" : "Inactivo"}
              </span>
              <h1 className="text-3xl sm:text-4xl font-black mt-2">Galpón {galpon.codigo}</h1>
            </div>
            <div className="text-right text-white">
              <p className="text-xs uppercase tracking-wider opacity-70 font-bold">Ocupación</p>
              <p className="text-3xl font-black">{ocupacion}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-soft">
          <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Capacidad</p>
          <p className="text-2xl font-black text-dark dark:text-white mt-1">{Number(galpon.capacidadAves).toLocaleString()}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-soft">
          <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Aves actuales</p>
          <p className="text-2xl font-black text-orange-600 mt-1">{Number(totalAves).toLocaleString()}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-soft">
          <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Disponibles</p>
          <p className="text-2xl font-black text-green-600 mt-1">{Math.max(0, galpon.capacidadAves - totalAves).toLocaleString()}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-soft">
          <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Lotes</p>
          <p className="text-2xl font-black text-blue-600 mt-1">{lotesActivos.length}</p>
        </div>
      </div>

      {/* TABS */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "resumen", label: "Resumen", icon: LayoutDashboard },
          { key: "lotes", label: `Lotes (${lotesDelGalpon.length})`, icon: Egg },
          { key: "movimientos", label: "Movimientos", icon: Activity },
          { key: "produccion", label: "Producción", icon: ClipboardList },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-5 py-3 rounded-2xl font-bold text-sm flex items-center gap-2 transition-all ${
                active
                  ? "bg-dark dark:bg-white text-white dark:text-dark shadow-md"
                  : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700"
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? "text-white dark:text-dark" : "text-gray-400"}`} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* RESUMEN */}
      {tab === "resumen" && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 border border-gray-100 dark:border-gray-700 shadow-soft">
            <h3 className="text-xl font-black text-dark dark:text-white mb-4 flex items-center gap-2">
              <Home className="w-5 h-5 text-orange-500" /> Información del Galpón
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase">Código</p>
                <p className="font-bold text-dark dark:text-white mt-1">{galpon.codigo}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase">Estado</p>
                <p className={`font-bold mt-1 ${galpon.activo ? "text-green-600" : "text-red-500"}`}>
                  {galpon.activo ? "Activo" : "Inactivo"}
                </p>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase">Capacidad</p>
                <p className="font-bold text-dark dark:text-white mt-1">{Number(galpon.capacidadAves).toLocaleString()} aves</p>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase">Ocupación</p>
                <p className="font-bold text-orange-600 mt-1">{ocupacion}%</p>
              </div>
            </div>
          </div>

          {lotesDelGalpon.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 border border-gray-100 dark:border-gray-700 shadow-soft">
              <h3 className="text-xl font-black text-dark dark:text-white mb-4 flex items-center gap-2">
                <Egg className="w-5 h-5 text-orange-500" /> Lotes activos en este galpón
              </h3>
              <div className="space-y-2">
                {lotesActivos.map((l) => (
                  <Link
                    key={l.id}
                    to={`/lotes/${l.id}`}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-xl hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors"
                  >
                    <div>
                      <p className="font-bold text-dark dark:text-white">Lote {l.codigo}</p>
                      <p className="text-sm text-gray-500">{l.raza} · {l.etapa}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-orange-600">{l.avesActuales} aves</p>
                      <p className="text-xs text-gray-500">{l.edadSemanas || 0} semanas</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* LOTES - con botón Nuevo Lote */}
      {tab === "lotes" && (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex justify-between items-center">
            <h3 className="text-xl font-black text-dark dark:text-white">
              Lotes del Galpón {galpon.codigo}
            </h3>
            <button onClick={() => setModalLote(true)} className="btn-primary">
              <Plus className="w-5 h-5" /> Nuevo Lote
            </button>
          </div>

          {lotesDelGalpon.length === 0 ? (
            <div className="card text-center py-16 text-gray-500 dark:text-gray-400">
              <Egg className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="font-bold mb-1">Este galpón no tiene lotes registrados.</p>
              <p className="text-sm">Crea el primero para empezar a registrar producción.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {lotesDelGalpon.map((l) => (
                <Link
                  key={l.id}
                  to={`/lotes/${l.id}`}
                  className="bg-white dark:bg-gray-800 rounded-3xl p-6 border border-gray-100 dark:border-gray-700 hover:border-orange-300 dark:hover:border-orange-500 shadow-soft transition-all block group"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center">
                      <Egg className="w-6 h-6" />
                    </div>
                    <span className="badge-info uppercase">{l.etapa}</span>
                  </div>
                  <h3 className="text-xl font-black text-dark dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                    Lote {l.codigo}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 font-bold mb-3">{l.raza}</p>
                  <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
                    <p>Aves: <strong>{Number(l.avesActuales).toLocaleString()}</strong></p>
                    <p>Mortalidad: <strong className={l.porcentajeMortalidad > 5 ? "text-red-500" : ""}>{l.porcentajeMortalidad}%</strong></p>
                    <p>Edad: <strong>{l.edadSemanas || 0} semanas</strong></p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MOVIMIENTOS */}
      {tab === "movimientos" && (
        <div className="card text-center py-12 text-gray-500 dark:text-gray-400">
          <Activity className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <p className="font-bold">Movimientos consolidados del galpón</p>
          <p className="text-sm mt-1">Revisa los movimientos dentro de cada lote.</p>
        </div>
      )}

      {/* PRODUCCIÓN */}
      {tab === "produccion" && (
        <div className="card text-center py-12 text-gray-500 dark:text-gray-400">
          <ClipboardList className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <p className="font-bold">Producción consolidada del galpón</p>
          <p className="text-sm mt-1">Revisa la producción dentro de cada lote.</p>
        </div>
      )}

      {/* MODAL CREAR LOTE */}
      <ModalLoteRapido
        open={modalLote}
        onClose={() => setModalLote(false)}
        galponId={id}
        capacidadDisponible={Math.max(0, galpon.capacidadAves - totalAves)}
        onSuccess={() => refetch()}
      />
    </div>
  );
}

// ============================================================
// MODAL CREAR LOTE
// ============================================================
function ModalLoteRapido({ open, onClose, galponId, capacidadDisponible, onSuccess }) {
  const [form, setForm] = useState({
    codigo: "",
    raza: "Hy-Line Brown",
    fechaIngreso: new Date().toISOString().split("T")[0],
    cantidadAves: "",
    etapa: "cria",
  });
  const [error, setError] = useState("");
  const [crearLote, { loading }] = useMutation(CREAR_LOTE);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.codigo.trim()) { setError("El código es obligatorio."); return; }
    if (!form.cantidadAves || parseInt(form.cantidadAves) <= 0) {
      setError("La cantidad debe ser mayor a cero."); return;
    }
    if (parseInt(form.cantidadAves, 10) > capacidadDisponible) {
      setError(`La capacidad disponible de este galpón es ${capacidadDisponible} aves.`); return;
    }

    try {
      await crearLote({
        variables: {
          galponId,
          codigo: form.codigo.trim(),
          raza: form.raza,
          fechaIngreso: form.fechaIngreso,
          cantidadAves: parseInt(form.cantidadAves, 10),
          etapa: form.etapa,
        },
      });
      onSuccess?.();
      onClose();
      setForm({
        codigo: "",
        raza: "Hy-Line Brown",
        fechaIngreso: new Date().toISOString().split("T")[0],
        cantidadAves: "",
        etapa: "cria",
      });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-5 border-b border-gray-100 dark:border-gray-700">
          <h3 className="text-lg font-black text-dark dark:text-white">Nuevo Lote</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <span className="text-xl">×</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3">
          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Código *</label>
            <input className="input-field" placeholder="Ej: L-01" value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} autoFocus />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Raza *</label>
            <select className="input-field" value={form.raza} onChange={(e) => setForm({ ...form, raza: e.target.value })}>
              {RAZAS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Fecha de ingreso *</label>
            <input type="date" className="input-field" value={form.fechaIngreso} onChange={(e) => setForm({ ...form, fechaIngreso: e.target.value })} />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Cantidad de aves * (disponibles: {capacidadDisponible})</label>
            <input type="number" className="input-field" placeholder="Ej: 500" value={form.cantidadAves} onChange={(e) => setForm({ ...form, cantidadAves: e.target.value })} min="1" max={capacidadDisponible} />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Etapa *</label>
            <select className="input-field" value={form.etapa} onChange={(e) => setForm({ ...form, etapa: e.target.value })}>
              {ETAPAS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
            </select>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-sm p-3 rounded-lg border border-red-200 dark:border-red-800">{error}</div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={loading} className="btn-primary">
              <Plus className="w-4 h-4" />
              {loading ? "Creando..." : "Crear Lote"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
