import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { Pill, Plus, Trash2, ShieldAlert, Filter, ChevronLeft, ChevronRight, Search, X, AlertCircle } from "lucide-react";
import { useAuth } from "../auth/AuthContext";

// ============================================================
// QUERIES
// ============================================================
const GRANJAS_QUERY = gql`
  query GranjasParaMedicamentos {
    granjas { id nombre codigo }
  }
`;

const GALPONES_QUERY = gql`
  query GalponesParaMedicamentos($granjaId: ID!) {
    galpones(granjaId: $granjaId) { id codigo }
  }
`;

const LOTES_QUERY = gql`
  query LotesParaMedicamentos($granjaId: ID, $galponId: ID) {
    lotesConAves(granjaId: $granjaId, galponId: $galponId) {
      id codigo etapa avesActuales
    }
  }
`;

const INSUMOS_QUERY = gql`
  query InsumosParaMedicamentos {
    insumos {
      id nombre tipo stock presentacion
    }
  }
`;

const MEDICAMENTOS_ALIMENTO_QUERY = gql`
  query MedicamentosAlimento($granjaId: ID, $loteId: ID) {
    medicamentosAlimento(granjaId: $granjaId, loteId: $loteId) {
      id
      alimento { id nombre }
      medicamento { id nombre }
      dosisPorKg
      fechaInicio
      fechaFin
      periodoRetiroDias
      observaciones
    }
  }
`;

// ============================================================
// MUTATIONS
// ============================================================
const CREAR_MEDICAMENTO_ALIMENTO = gql`
  mutation CrearMedicamentoAlimento(
    $alimentoId: ID!, $medicamentoId: ID!, $dosisPorKg: Decimal!,
    $fechaInicio: Date!, $fechaFin: Date, $periodoRetiroDias: Int, $observaciones: String
  ) {
    crearMedicamentoAlimento(
      alimentoId: $alimentoId, medicamentoId: $medicamentoId, dosisPorKg: $dosisPorKg,
      fechaInicio: $fechaInicio, fechaFin: $fechaFin, periodoRetiroDias: $periodoRetiroDias,
      observaciones: $observaciones
    ) { id }
  }
`;

const ELIMINAR_MEDICAMENTO_ALIMENTO = gql`
  mutation EliminarMedicamentoAlimento($id: ID!) {
    eliminarMedicamentoAlimento(id: $id)
  }
`;

// ============================================================
// HELPERS
// ============================================================
const getHoy = () => new Date().toISOString().split("T")[0];
const REGISTROS_POR_PAGINA = 10;

const FORM_VACIO = {
  alimentoId: "",
  medicamentoId: "",
  dosisPorKg: "",
  fechaInicio: getHoy(),
  fechaFin: "",
  periodoRetiroDias: 0,
  observaciones: "",
};

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function MedicamentosAlimento() {
  const { tieneRol, usuario } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);
  const puedeEditar = tieneRol(["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"]);

  // --- FILTROS GLOBALES ---
  const [filtroGranja, setFiltroGranja] = useState("");
  const [filtroGalpon, setFiltroGalpon] = useState("");
  const [filtroLote, setFiltroLote] = useState("");

  // --- ESTADOS DEL FORMULARIO ---
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [error, setError] = useState("");
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    if (!esSuperadmin && usuario?.granjaId) setFiltroGranja(usuario.granjaId);
  }, [esSuperadmin, usuario]);

  // --- QUERIES ---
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

  const { data: dataInsumos } = useQuery(INSUMOS_QUERY, { fetchPolicy: "network-only" });
  const insumos = dataInsumos?.insumos ?? [];

  const { data, loading, refetch } = useQuery(MEDICAMENTOS_ALIMENTO_QUERY, {
    variables: { granjaId: filtroGranja || null, loteId: filtroLote || null },
    fetchPolicy: "network-only",
  });

  const [crear, { loading: guardando }] = useMutation(CREAR_MEDICAMENTO_ALIMENTO);
  const [eliminar] = useMutation(ELIMINAR_MEDICAMENTO_ALIMENTO);

  const asociaciones = data?.medicamentosAlimento ?? [];
  const alimentos = insumos.filter((i) => i.tipo === "alimento");
  const medicamentos = insumos.filter((i) => i.tipo === "medicamento");

  // Resetear cascada
  useEffect(() => { setFiltroGalpon(""); setFiltroLote(""); }, [filtroGranja]);
  useEffect(() => { setFiltroLote(""); }, [filtroGalpon]);
  useEffect(() => { setPagina(1); }, [filtroGranja, filtroLote]);

  // --- HANDLERS ---
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.alimentoId || !form.medicamentoId || !form.dosisPorKg) {
      return setError("Completa los campos obligatorios.");
    }
    try {
      await crear({
        variables: {
          alimentoId: form.alimentoId,
          medicamentoId: form.medicamentoId,
          dosisPorKg: parseFloat(form.dosisPorKg),
          fechaInicio: form.fechaInicio,
          fechaFin: form.fechaFin || null,
          periodoRetiroDias: parseInt(form.periodoRetiroDias) || 0,
          observaciones: form.observaciones,
        },
      });
      setModalOpen(false);
      setForm(FORM_VACIO);
      refetch();
    } catch (err) {
      setError(err.message);
    }
  };

  const onEliminar = async (id) => {
    if (!window.confirm("¿Eliminar esta asociación?")) return;
    try {
      await eliminar({ variables: { id } });
      refetch();
    } catch (err) {
      alert(err.message);
    }
  };

  // --- PAGINACIÓN ---
  const totalPaginas = Math.ceil(asociaciones.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = asociaciones.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-dark tracking-tight flex items-center gap-3">
            <Pill className="w-8 h-8 text-brand-500" /> Medicamentos en Alimento
          </h1>
          <p className="text-gray-500 text-base mt-1 font-medium">
            Controla qué medicamentos contienen tus alimentos y sus días de retiro.
          </p>
        </div>
        {puedeEditar && (
          <button onClick={() => setModalOpen(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" /> Asociar medicamento
          </button>
        )}
      </div>

      {/* FILTROS GLOBALES */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <span className="text-xs font-bold text-gray-500 uppercase">Filtros:</span>
          </div>
          {esSuperadmin && (
            <select
              className="input-field text-sm py-2 w-auto min-w-[180px]"
              value={filtroGranja}
              onChange={(e) => setFiltroGranja(e.target.value)}
            >
              <option value="">Todas las granjas</option>
              {granjas.map((g) => <option key={g.id} value={g.id}>{g.codigo} - {g.nombre}</option>)}
            </select>
          )}
          <select
            className="input-field text-sm py-2 w-auto min-w-[160px]"
            value={filtroGalpon}
            onChange={(e) => setFiltroGalpon(e.target.value)}
            disabled={!filtroGranja}
          >
            <option value="">Todos los galpones</option>
            {galpones.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}
          </select>
          <select
            className="input-field text-sm py-2 w-auto min-w-[160px]"
            value={filtroLote}
            onChange={(e) => setFiltroLote(e.target.value)}
            disabled={!filtroGalpon}
          >
            <option value="">Todos los lotes</option>
            {lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}
          </select>
        </div>
      </div>

      {/* TABLA */}
      <div className="card p-0 overflow-hidden bg-white rounded-2xl border border-gray-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider font-bold">
              <tr>
                <th className="text-left p-4">Alimento</th>
                <th className="text-left p-4">Medicamento</th>
                <th className="text-right p-4">Dosis (g/kg)</th>
                <th className="text-left p-4">Fechas</th>
                <th className="text-right p-4">Días Retiro</th>
                <th className="text-center p-4">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={6} className="p-6 text-center text-gray-400">Cargando...</td></tr>
              ) : paginadas.length === 0 ? (
                <tr><td colSpan={6} className="p-6 text-center text-gray-400">No hay asociaciones registradas.</td></tr>
              ) : (
                paginadas.map((m) => (
                  <tr key={m.id} className="hover:bg-brand-50/30 transition-colors">
                    <td className="p-4 font-bold text-dark">{m.alimento?.nombre || "—"}</td>
                    <td className="p-4 text-gray-700">{m.medicamento?.nombre || "—"}</td>
                    <td className="p-4 text-right font-bold">{m.dosisPorKg}</td>
                    <td className="p-4 text-sm text-gray-600">
                      {new Date(m.fechaInicio).toLocaleDateString()} — {m.fechaFin ? new Date(m.fechaFin).toLocaleDateString() : "Sin fin"}
                    </td>
                    <td className="p-4 text-right">
                      <span className={`px-2 py-1 rounded-lg font-bold text-xs ${m.periodoRetiroDias > 0 ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"}`}>
                        {m.periodoRetiroDias} días
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      {puedeEditar && (
                        <button
                          onClick={() => onEliminar(m.id)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {totalPaginas > 1 && (
          <div className="flex justify-between items-center p-4 border-t border-gray-100">
            <p className="text-xs text-gray-500">Página {pagina} de {totalPaginas}</p>
            <div className="flex gap-1">
              <button onClick={() => setPagina(pagina - 1)} disabled={pagina === 1} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setPagina(pagina + 1)} disabled={pagina === totalPaginas} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <div className="relative bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-gray-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-5 border-b border-gray-200 bg-gray-50 sticky top-0 z-10">
              <h3 className="text-lg font-black text-dark flex items-center gap-2">
                <Pill className="w-5 h-5 text-brand-500" /> Asociar medicamento a alimento
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <form onSubmit={onSubmit} className="p-5 space-y-4">
              {error && (
                <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" /> {error}
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Alimento *</label>
                <select name="alimentoId" className="input-field" value={form.alimentoId} onChange={onChange} required>
                  <option value="">Selecciona un alimento</option>
                  {alimentos.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Medicamento *</label>
                <select name="medicamentoId" className="input-field" value={form.medicamentoId} onChange={onChange} required>
                  <option value="">Selecciona un medicamento</option>
                  {medicamentos.map((m) => <option key={m.id} value={m.id}>{m.nombre} (stock: {m.stock})</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Dosis (g/kg) *</label>
                  <input type="number" step="0.001" name="dosisPorKg" className="input-field" value={form.dosisPorKg} onChange={onChange} required />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Días de retiro *</label>
                  <input type="number" name="periodoRetiroDias" className="input-field" value={form.periodoRetiroDias} onChange={onChange} required min="0" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Desde *</label>
                  <input type="date" name="fechaInicio" className="input-field" value={form.fechaInicio} onChange={onChange} required />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Hasta (opcional)</label>
                  <input type="date" name="fechaFin" className="input-field" value={form.fechaFin} onChange={onChange} />
                </div>
              </div>

              {form.periodoRetiroDias > 0 && (
                <div className="bg-amber-50 text-amber-800 text-sm p-3 rounded-lg border border-amber-200 flex items-start gap-2">
                  <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <p>Alerta: Este alimento tendrá un período de retiro de {form.periodoRetiroDias} días. No se podrán vender huevos durante ese tiempo.</p>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Observaciones</label>
                <textarea name="observaciones" className="input-field" rows="2" value={form.observaciones} onChange={onChange} placeholder="Opcional..." />
              </div>

              <div className="pt-2 flex gap-3 sticky bottom-0 bg-white pb-1">
                <button type="button" onClick={() => setModalOpen(false)} className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-opacity">Cancelar</button>
                <button type="submit" disabled={guardando} className="flex-1 py-2.5 bg-brand-500 text-white font-bold rounded-xl hover:bg-brand-600 transition-opacity disabled:opacity-50">
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}