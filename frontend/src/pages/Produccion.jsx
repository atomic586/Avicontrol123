// src/pages/Produccion.jsx
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  Egg, Plus, Calendar, RefreshCw, ChevronLeft, ChevronRight,
  Bird, Utensils, Skull, ArrowRightLeft, Trash2, TrendingDown,
  Filter, AlertCircle
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";

// ============================================================
// QUERIES
// ============================================================
const GRANJAS_QUERY = gql`
  query GranjasParaProduccion {
    granjas { id nombre codigo }
  }
`;

const GALPONES_QUERY = gql`
  query GalponesParaProduccion($granjaId: ID!) {
    galpones(granjaId: $granjaId) { id codigo capacidadAves }
  }
`;

const LOTES_POR_GALPON_QUERY = gql`
  query LotesPorGalpon($galponId: ID!) {
    lotesGalpon(galponId: $galponId) { id codigo raza etapa estado }
  }
`;

const PRODUCCIONES_FILTRADAS_QUERY = gql`
  query ProduccionesFiltradas($granjaId: ID, $loteId: ID, $fechaDesde: Date, $fechaHasta: Date) {
    producciones(granjaId: $granjaId, loteId: $loteId, fechaDesde: $fechaDesde, fechaHasta: $fechaHasta) {
      id fecha huevosPrimera huevosSegunda huevosTercera huevosDescartados total
      loteId granjaId loteCodigo granjaCodigo galponCodigo
    }
  }
`;

const MOVIMIENTOS_AVES_QUERY = gql`
  query MovimientosAves($loteId: ID!) {
    movimientosAvesLote(loteId: $loteId) {
      id loteId galponId tipo cantidad fecha motivo creadoEn
      loteCodigo
      galponCodigo
    }
  }
`;

const CONSUMOS_QUERY = gql`
  query ConsumosGranja {
    consumosGranja {
      id granjaId loteId insumo { id nombre tipo presentacion } fecha cantidad observaciones
      loteCodigo
      galponCodigo
    }
  }
`;

const INSUMOS_ALIMENTO_QUERY = gql`
  query InsumosAlimento {
    insumos(tipo: "alimento") { id nombre presentacion stock unidadMedida }
  }
`;

// ✅ CORREGIDO: $fecha era String!, ahora Date!
const REGISTRAR_MOVIMIENTO_AVE = gql`
  mutation RegistrarMovimientoAve(
    $loteId: ID!, $tipo: String!, $cantidad: Int!, $fecha: Date!,
    $motivo: String, $loteDestinoId: ID
  ) {
    registrarMovimientoAve(
      loteId: $loteId, tipo: $tipo, cantidad: $cantidad, fecha: $fecha,
      motivo: $motivo, loteDestinoId: $loteDestinoId
    ) { id tipo cantidad fecha }
  }
`;

const REGISTRAR_CONSUMO = gql`
  mutation RegistrarConsumo(
    $loteId: ID!, $insumoId: ID!, $fecha: Date!, $cantidad: Decimal!, $observaciones: String
  ) {
    registrarConsumo(
      loteId: $loteId, insumoId: $insumoId, fecha: $fecha,
      cantidad: $cantidad, observaciones: $observaciones
    ) { id cantidad fecha }
  }
`;

const ELIMINAR_CONSUMO = gql`
  mutation EliminarConsumo($id: ID!) {
    eliminarConsumo(id: $id)
  }
`;

const REGISTRAR_PRODUCCION = gql`
  mutation RegistrarProduccion($loteId: ID!, $fecha: Date!, $huevosPrimera: Int, $huevosSegunda: Int, $huevosTercera: Int, $huevosDescartados: Int) {
    registrarProduccion(loteId: $loteId, fecha: $fecha, huevosPrimera: $huevosPrimera, huevosSegunda: $huevosSegunda, huevosTercera: $huevosTercera, huevosDescartados: $huevosDescartados) { id }
  }
`;

// ============================================================
// HELPERS
// ============================================================
const getHoy = () => new Date().toISOString().split("T")[0];
const REGISTROS_POR_PAGINA = 10;

const FORM_HUEVOS_VACIO = {
  granjaId: "", galponId: "", loteId: "", fecha: getHoy(),
  huevosPrimera: "", huevosSegunda: "", huevosTercera: "", huevosDescartados: "",
};

const FORM_MOVIMIENTO_VACIO = {
  granjaId: "", galponId: "", loteId: "", tipo: "muerte",
  cantidad: "", fecha: getHoy(), motivo: "", loteDestinoId: "",
};

const FORM_CONSUMO_VACIO = {
  granjaId: "", galponId: "", loteId: "", insumoId: "",
  fecha: getHoy(), cantidad: "", observaciones: "",
};

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Produccion() {
  const { tieneRol, usuario } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);
  const puedeRegistrar = tieneRol(["superadmin", "admin_granja", "encargado_produccion"]);
  const puedeAlmacen = tieneRol(["superadmin", "admin_granja", "encargado_produccion", "encargado_almacen"]);

  const [activeTab, setActiveTab] = useState("huevos");

  // --- FILTROS GLOBALES ---
  const [filtroGranja, setFiltroGranja] = useState("");
  const [filtroGalpon, setFiltroGalpon] = useState("");
  const [filtroLote, setFiltroLote] = useState("");

  const { data: dataGranjas } = useQuery(GRANJAS_QUERY, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];

  const { data: dataGalpones } = useQuery(GALPONES_QUERY, {
    variables: { granjaId: filtroGranja },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const galpones = dataGalpones?.galpones ?? [];

  const { data: dataLotes } = useQuery(LOTES_POR_GALPON_QUERY, {
    variables: { galponId: filtroGalpon },
    skip: !filtroGalpon,
    fetchPolicy: "network-only",
  });
  const lotes = dataLotes?.lotesGalpon ?? [];

  useEffect(() => {
    if (!esSuperadmin && usuario?.granjaId) {
      setFiltroGranja(usuario.granjaId);
    }
  }, [esSuperadmin, usuario]);

  useEffect(() => { setFiltroGalpon(""); setFiltroLote(""); }, [filtroGranja]);
  useEffect(() => { setFiltroLote(""); }, [filtroGalpon]);

  const tabs = [
    { id: "huevos", label: "Registro de Huevos", icon: Egg },
    { id: "movimientos", label: "Movimientos de Aves", icon: Bird },
    { id: "consumo", label: "Consumo de Alimento", icon: Utensils },
  ];

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-3xl md:text-4xl font-black text-dark tracking-tight flex items-center gap-3">
          <Egg className="w-8 h-8 text-brand-500" /> Producción
        </h1>
        <p className="text-gray-500 text-base mt-1 font-medium">
          Registro de huevos, movimientos de aves y consumo de alimento.
        </p>
      </div>

      {/* FILTROS GLOBALES */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <span className="text-xs font-bold text-gray-500 uppercase">Filtros:</span>
          </div>
          {esSuperadmin && (
            <select className="input-field text-sm py-2 w-auto min-w-[180px]" value={filtroGranja} onChange={(e) => setFiltroGranja(e.target.value)}>
              <option value="">Todas las granjas</option>
              {granjas.map((g) => <option key={g.id} value={g.id}>{g.codigo} - {g.nombre}</option>)}
            </select>
          )}
          <select className="input-field text-sm py-2 w-auto min-w-[160px]" value={filtroGalpon} onChange={(e) => setFiltroGalpon(e.target.value)} disabled={!filtroGranja}>
            <option value="">Todos los galpones</option>
            {galpones.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}
          </select>
          <select className="input-field text-sm py-2 w-auto min-w-[160px]" value={filtroLote} onChange={(e) => setFiltroLote(e.target.value)} disabled={!filtroGalpon}>
            <option value="">Todos los lotes</option>
            {lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}
          </select>
        </div>
      </div>

      {/* TABS */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-1 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-3 font-bold text-sm border-b-2 transition-all whitespace-nowrap ${
                  isActive ? "border-brand-500 text-brand-600" : "border-transparent text-gray-500 hover:text-gray-900"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6">
        {activeTab === "huevos" && (
          <TabHuevos
            filtroGranja={filtroGranja}
            filtroLote={filtroLote}
            esSuperadmin={esSuperadmin}
            puedeRegistrar={puedeRegistrar}
            usuario={usuario}
          />
        )}
        {activeTab === "movimientos" && (
          <TabMovimientos
            filtroGranja={filtroGranja}
            filtroLote={filtroLote}
            esSuperadmin={esSuperadmin}
            puedeRegistrar={puedeRegistrar}
            usuario={usuario}
          />
        )}
        {activeTab === "consumo" && (
          <TabConsumo
            filtroGranja={filtroGranja}
            filtroLote={filtroLote}
            esSuperadmin={esSuperadmin}
            puedeAlmacen={puedeAlmacen}
            usuario={usuario}
          />
        )}
      </div>
    </div>
  );
}

// ============================================================
// TAB 1: REGISTRO DE HUEVOS
// ============================================================
function TabHuevos({ filtroGranja, filtroLote, esSuperadmin, puedeRegistrar, usuario }) {
  const [form, setForm] = useState(FORM_HUEVOS_VACIO);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [pagina, setPagina] = useState(1);

  const { data: dataGranjas } = useQuery(GRANJAS_QUERY, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];
  const { data: dataGalpones } = useQuery(GALPONES_QUERY, { variables: { granjaId: form.granjaId }, skip: !form.granjaId, fetchPolicy: "network-only" });
  const galpones = dataGalpones?.galpones ?? [];
  const { data: dataLotes } = useQuery(LOTES_POR_GALPON_QUERY, { variables: { galponId: form.galponId }, skip: !form.galponId, fetchPolicy: "network-only" });
  const lotes = dataLotes?.lotesGalpon ?? [];

  const { data: dataProducciones, loading, refetch } = useQuery(PRODUCCIONES_FILTRADAS_QUERY, {
    variables: { granjaId: filtroGranja || null, loteId: filtroLote || null, fechaDesde: fechaDesde || null, fechaHasta: fechaHasta || null },
    fetchPolicy: "network-only",
  });
  const producciones = dataProducciones?.producciones ?? [];
  const [registrar, { loading: guardando }] = useMutation(REGISTRAR_PRODUCCION);

  // ✅ FIX: auto-asignar granjaId para no-superadmin
  useEffect(() => {
    if (!esSuperadmin && usuario?.granjaId && !form.granjaId) {
      setForm((p) => ({ ...p, granjaId: usuario.granjaId }));
    }
  }, [esSuperadmin, usuario]);

  useEffect(() => { setForm((p) => ({ ...p, galponId: "", loteId: "" })); }, [form.granjaId]);
  useEffect(() => { setForm((p) => ({ ...p, loteId: "" })); }, [form.galponId]);
  useEffect(() => { setPagina(1); }, [filtroGranja, filtroLote, fechaDesde, fechaHasta]);

  const onChange = (e) => {
    const { name, value } = e.target;
    const camposTexto = ["granjaId", "galponId", "loteId", "fecha", "huevosPrimera", "huevosSegunda", "huevosTercera", "huevosDescartados"];
    setForm({ ...form, [name]: camposTexto.includes(name) ? value : value === "" ? "" : parseInt(value, 10) || 0 });
  };

  const handleFocus = (e) => { if (e.target.value === 0 || e.target.value === "0") e.target.value = ""; };
  const handleBlur = (e) => { if (e.target.value === "") setForm((p) => ({ ...p, [e.target.name]: 0 })); };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError(""); setExito("");
    if (!form.granjaId || !form.galponId || !form.loteId) return setError("Completa granja, galpón y lote.");
    const cantidades = [form.huevosPrimera, form.huevosSegunda, form.huevosTercera, form.huevosDescartados].map((v) => Number(v || 0));
    if (cantidades.some((v) => !Number.isSafeInteger(v) || v < 0 || v > 2147483647)) {
      return setError("Ingresa cantidades enteras entre 0 y 2.147.483.647.");
    }
    try {
      await registrar({ variables: { loteId: form.loteId, fecha: getHoy(), huevosPrimera: cantidades[0], huevosSegunda: cantidades[1], huevosTercera: cantidades[2], huevosDescartados: cantidades[3] } });
      setExito("Registro guardado.");
      setForm({ ...FORM_HUEVOS_VACIO, fecha: getHoy(), granjaId: form.granjaId, galponId: form.galponId, loteId: form.loteId });
      refetch(); setTimeout(() => setExito(""), 4000);
    } catch (err) { setError(err.message); }
  };

  const total = [form.huevosPrimera, form.huevosSegunda, form.huevosTercera, form.huevosDescartados].reduce((sum, value) => sum + (Number(value) || 0), 0);
  const totalHuevos = producciones.reduce((a, p) => a + (p.total || 0), 0);
  const totalPaginas = Math.ceil(producciones.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = producciones.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {puedeRegistrar && (
        <div className="card lg:col-span-1 h-fit bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
          <h2 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2"><Plus className="w-5 h-5 text-brand-500" /> Nuevo Registro</h2>
          <form onSubmit={onSubmit} className="space-y-4">
            {esSuperadmin && (
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Granja</label>
                <select name="granjaId" className="input-field" value={form.granjaId} onChange={onChange} required>
                  <option value="">Selecciona granja</option>
                  {granjas.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Galpón</label>
              <select name="galponId" className="input-field" value={form.galponId} onChange={onChange} disabled={!form.granjaId} required>
                <option value="">Selecciona galpón</option>
                {galpones.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Lote</label>
              <select name="loteId" className="input-field" value={form.loteId} onChange={onChange} disabled={!form.galponId} required>
                <option value="">Selecciona lote</option>
                {lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Fecha</label>
              <input type="date" name="fecha" className="input-field" value={form.fecha} onChange={onChange} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">1ra</label><input type="number" step="1" max="2147483647" name="huevosPrimera" className="input-field text-center font-bold" value={form.huevosPrimera} onChange={onChange} onFocus={handleFocus} onBlur={handleBlur} min="0" placeholder="0" /></div>
              <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">2da</label><input type="number" step="1" max="2147483647" name="huevosSegunda" className="input-field text-center font-bold" value={form.huevosSegunda} onChange={onChange} onFocus={handleFocus} onBlur={handleBlur} min="0" placeholder="0" /></div>
              <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">3ra</label><input type="number" step="1" max="2147483647" name="huevosTercera" className="input-field text-center font-bold" value={form.huevosTercera} onChange={onChange} onFocus={handleFocus} onBlur={handleBlur} min="0" placeholder="0" /></div>
              <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Desc.</label><input type="number" step="1" max="2147483647" name="huevosDescartados" className="input-field text-center font-bold" value={form.huevosDescartados} onChange={onChange} onFocus={handleFocus} onBlur={handleBlur} min="0" placeholder="0" /></div>
            </div>
            <div className="bg-brand-50 p-4 rounded-xl border border-brand-100">
              <p className="text-xs font-bold text-brand-700 uppercase">Total</p>
              <p className="text-3xl font-black text-brand-800">{total.toLocaleString()}</p>
            </div>
            {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200">{error}</div>}
            {exito && <div className="bg-green-50 text-green-700 text-sm p-3 rounded-lg border border-green-200 font-bold">{exito}</div>}
            <button type="submit" disabled={guardando} className="btn-primary w-full py-3">{guardando ? "Guardando..." : "Guardar"}</button>
          </form>
        </div>
      )}

      <div className={puedeRegistrar ? "lg:col-span-2" : "lg:col-span-3"}>
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-black text-gray-800 flex items-center gap-2"><Calendar className="w-5 h-5 text-gray-400" /> Historial</h2>
            <div className="bg-gray-100 px-4 py-2 rounded-lg">
              <p className="text-xs font-bold text-gray-500 uppercase">Total</p>
              <p className="text-lg font-black text-gray-800">{totalHuevos.toLocaleString()} huevos</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4 p-3 bg-gray-50 rounded-xl">
            <div><label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Desde</label><input type="date" className="input-field text-sm py-1.5" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} /></div>
            <div><label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Hasta</label><input type="date" className="input-field text-sm py-1.5" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} /></div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider font-bold">
                <tr><th className="p-3 text-left">Fecha</th><th className="p-3 text-left">Ubicación</th><th className="p-3 text-left">Lote</th><th className="p-3 text-right">1ra</th><th className="p-3 text-right">2da</th><th className="p-3 text-right">3ra</th><th className="p-3 text-right text-red-500">Desc.</th><th className="p-3 text-right">Total</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? <tr><td colSpan={8} className="p-6 text-center text-gray-400">Cargando...</td></tr>
                : paginadas.length === 0 ? <tr><td colSpan={8} className="p-6 text-center text-gray-400">Sin registros.</td></tr>
                : paginadas.map((p) => (
                  <tr key={p.id} className="hover:bg-brand-50/40">
                    <td className="p-3 font-bold text-gray-800">{new Date(p.fecha).toLocaleDateString("es-BO")}</td>
                    <td className="p-3"><p className="font-bold text-gray-700">{p.granjaCodigo}</p><p className="text-xs text-gray-400">Galpón: {p.galponCodigo}</p></td>
                    <td className="p-3 font-black text-brand-700">{p.loteCodigo}</td>
                    <td className="p-3 text-right">{p.huevosPrimera}</td>
                    <td className="p-3 text-right">{p.huevosSegunda}</td>
                    <td className="p-3 text-right">{p.huevosTercera}</td>
                    <td className="p-3 text-right text-red-500">{p.huevosDescartados}</td>
                    <td className="p-3 text-right font-black text-gray-800">{p.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPaginas > 1 && (
            <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-100">
              <p className="text-xs text-gray-500">Página {pagina} de {totalPaginas}</p>
              <div className="flex gap-1">
                <button onClick={() => setPagina(pagina - 1)} disabled={pagina === 1} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronLeft className="w-4 h-4" /></button>
                <button onClick={() => setPagina(pagina + 1)} disabled={pagina === totalPaginas} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// TAB 2: MOVIMIENTOS DE AVES
// ============================================================
function TabMovimientos({ filtroGranja: _filtroGranja, filtroLote, esSuperadmin, puedeRegistrar, usuario }) {
  const [form, setForm] = useState(FORM_MOVIMIENTO_VACIO);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [pagina, setPagina] = useState(1);

  const { data: dataGranjas } = useQuery(GRANJAS_QUERY, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];
  const { data: dataGalpones } = useQuery(GALPONES_QUERY, { variables: { granjaId: form.granjaId }, skip: !form.granjaId, fetchPolicy: "network-only" });
  const galpones = dataGalpones?.galpones ?? [];
  const { data: dataLotes } = useQuery(LOTES_POR_GALPON_QUERY, { variables: { galponId: form.galponId }, skip: !form.galponId, fetchPolicy: "network-only" });
  const lotes = dataLotes?.lotesGalpon ?? [];

  const { data: dataMovimientos, loading, refetch } = useQuery(MOVIMIENTOS_AVES_QUERY, {
    variables: { loteId: filtroLote || form.loteId || "" },
    skip: !filtroLote && !form.loteId,
    fetchPolicy: "network-only",
  });
  const movimientos = dataMovimientos?.movimientosAvesLote ?? [];

  const [registrar, { loading: guardando }] = useMutation(REGISTRAR_MOVIMIENTO_AVE);

  // ✅ FIX: auto-asignar granjaId para no-superadmin
  useEffect(() => {
    if (!esSuperadmin && usuario?.granjaId && !form.granjaId) {
      setForm((p) => ({ ...p, granjaId: usuario.granjaId }));
    }
  }, [esSuperadmin, usuario]);

  useEffect(() => { setForm((p) => ({ ...p, galponId: "", loteId: "" })); }, [form.granjaId]);
  useEffect(() => { setForm((p) => ({ ...p, loteId: "" })); }, [form.galponId]);
  useEffect(() => { setPagina(1); }, [filtroLote]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: ["granjaId", "galponId", "loteId", "tipo", "fecha", "loteDestinoId", "motivo"].includes(name) ? value : parseInt(value) || 0 });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError(""); setExito("");
    if (!form.loteId) return setError("Selecciona un lote.");
    if (!form.cantidad || parseInt(form.cantidad) <= 0) return setError("Cantidad inválida.");
    try {
      await registrar({ variables: { loteId: form.loteId, tipo: form.tipo, cantidad: parseInt(form.cantidad), fecha: form.fecha, motivo: form.motivo, loteDestinoId: form.loteDestinoId || null } });
      setExito("Movimiento registrado.");
      setForm({ ...FORM_MOVIMIENTO_VACIO, fecha: getHoy(), granjaId: form.granjaId, galponId: form.galponId, loteId: form.loteId });
      refetch(); setTimeout(() => setExito(""), 4000);
    } catch (err) { setError(err.message); }
  };

  const totalPaginas = Math.ceil(movimientos.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = movimientos.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  // ✅ FIX: agregado "faena"
  const TIPO_LABEL = {
    ingreso: "Ingreso",
    muerte: "Muerte",
    venta: "Venta",
    faena: "Faena",
    traslado_salida: "Traslado (sale)",
    traslado_entrada: "Traslado (entra)",
    descarte: "Descarte",
    ajuste_positivo: "Ajuste (+)",
    ajuste_negativo: "Ajuste (-)",
  };
  const TIPO_COLOR = {
    ingreso: "text-green-600",
    muerte: "text-red-600",
    venta: "text-blue-600",
    faena: "text-purple-600",
    traslado_salida: "text-amber-600",
    traslado_entrada: "text-amber-600",
    descarte: "text-gray-600",
    ajuste_positivo: "text-purple-600",
    ajuste_negativo: "text-purple-600",
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {puedeRegistrar && (
        <div className="card lg:col-span-1 h-fit bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
          <h2 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2"><Skull className="w-5 h-5 text-red-500" /> Registrar Movimiento</h2>
          <form onSubmit={onSubmit} className="space-y-4">
            {esSuperadmin && (
              <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Granja</label><select name="granjaId" className="input-field" value={form.granjaId} onChange={onChange} required><option value="">Selecciona granja</option>{granjas.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}</select></div>
            )}
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Galpón</label><select name="galponId" className="input-field" value={form.galponId} onChange={onChange} disabled={!form.granjaId} required><option value="">Selecciona galpón</option>{galpones.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}</select></div>
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Lote</label><select name="loteId" className="input-field" value={form.loteId} onChange={onChange} disabled={!form.galponId} required><option value="">Selecciona lote</option>{lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}</select></div>
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Tipo</label>
              <select name="tipo" className="input-field" value={form.tipo} onChange={onChange}>
                <option value="muerte">Muerte</option>
                <option value="traslado_salida">Traslado (sale)</option>
                <option value="descarte">Descarte</option>
                <option value="ajuste_positivo">Ajuste (+)</option>
                <option value="ajuste_negativo">Ajuste (-)</option>
              </select>
            </div>
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Cantidad</label><input type="number" name="cantidad" className="input-field" value={form.cantidad} onChange={onChange} min="1" required /></div>
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Fecha</label><input type="date" name="fecha" className="input-field" value={form.fecha} onChange={onChange} required /></div>
            {form.tipo === "traslado_salida" && (
              <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Lote Destino</label><select name="loteDestinoId" className="input-field" value={form.loteDestinoId} onChange={onChange}><option value="">Selecciona destino</option>{lotes.filter(l => l.id !== form.loteId).map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}</select></div>
            )}
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Motivo</label><input type="text" name="motivo" className="input-field" value={form.motivo} onChange={onChange} placeholder="Opcional..." /></div>
            {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200">{error}</div>}
            {exito && <div className="bg-green-50 text-green-700 text-sm p-3 rounded-lg border border-green-200 font-bold">{exito}</div>}
            <button type="submit" disabled={guardando} className="btn-primary w-full py-3">{guardando ? "Guardando..." : "Registrar"}</button>
          </form>
        </div>
      )}

      <div className={puedeRegistrar ? "lg:col-span-2" : "lg:col-span-3"}>
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-black text-gray-800 flex items-center gap-2"><ArrowRightLeft className="w-5 h-5 text-gray-400" /> Historial de Movimientos</h2>
            <p className="text-sm text-gray-500">{movimientos.length} registros</p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider font-bold">
                <tr>
                  <th className="p-3 text-left">Fecha</th>
                  <th className="p-3 text-left">Lote / Galpón</th>
                  <th className="p-3 text-left">Tipo</th>
                  <th className="p-3 text-right">Cantidad</th>
                  <th className="p-3 text-left">Motivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? <tr><td colSpan={5} className="p-6 text-center text-gray-400">Cargando...</td></tr>
                : paginadas.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-gray-400">Selecciona un lote para ver movimientos.</td></tr>
                : paginadas.map((m) => (
                  <tr key={m.id} className="hover:bg-gray-50">
                    <td className="p-3 font-bold text-gray-800">{new Date(m.fecha).toLocaleDateString("es-BO")}</td>
                    <td className="p-3">
                      <p className="font-bold text-gray-700">{m.loteCodigo || m.loteId}</p>
                      <p className="text-xs text-gray-400">Galpón: {m.galponCodigo || m.galponId}</p>
                    </td>
                    <td className={`p-3 font-bold ${TIPO_COLOR[m.tipo] || "text-gray-700"}`}>{TIPO_LABEL[m.tipo] || m.tipo}</td>
                    <td className="p-3 text-right font-black">{m.cantidad}</td>
                    <td className="p-3 text-gray-500 text-xs">{m.motivo || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPaginas > 1 && (
            <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-100">
              <p className="text-xs text-gray-500">Página {pagina} de {totalPaginas}</p>
              <div className="flex gap-1">
                <button onClick={() => setPagina(pagina - 1)} disabled={pagina === 1} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronLeft className="w-4 h-4" /></button>
                <button onClick={() => setPagina(pagina + 1)} disabled={pagina === totalPaginas} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// TAB 3: CONSUMO DE ALIMENTO
// ============================================================
function TabConsumo({ filtroGranja, filtroLote, esSuperadmin, puedeAlmacen, usuario }) {
  const [form, setForm] = useState(FORM_CONSUMO_VACIO);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [pagina, setPagina] = useState(1);

  const { data: dataGranjas } = useQuery(GRANJAS_QUERY, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];
  const { data: dataGalpones } = useQuery(GALPONES_QUERY, { variables: { granjaId: form.granjaId }, skip: !form.granjaId, fetchPolicy: "network-only" });
  const galpones = dataGalpones?.galpones ?? [];
  const { data: dataLotes } = useQuery(LOTES_POR_GALPON_QUERY, { variables: { galponId: form.galponId }, skip: !form.galponId, fetchPolicy: "network-only" });
  const lotes = dataLotes?.lotesGalpon ?? [];

  const { data: dataInsumos } = useQuery(INSUMOS_ALIMENTO_QUERY, { fetchPolicy: "network-only" });
  const insumos = dataInsumos?.insumos ?? [];

  const { data: dataConsumos, loading, refetch } = useQuery(CONSUMOS_QUERY, { fetchPolicy: "network-only" });
  const consumos = (dataConsumos?.consumosGranja ?? []).filter(c => 
    (!filtroGranja || c.granjaId === filtroGranja) && 
    (!filtroLote || c.loteId === filtroLote)
  );

  const [registrar, { loading: guardando }] = useMutation(REGISTRAR_CONSUMO);
  const [eliminar] = useMutation(ELIMINAR_CONSUMO);

  // ✅ FIX: auto-asignar granjaId para no-superadmin
  useEffect(() => {
    if (!esSuperadmin && usuario?.granjaId && !form.granjaId) {
      setForm((p) => ({ ...p, granjaId: usuario.granjaId }));
    }
  }, [esSuperadmin, usuario]);

  useEffect(() => { setForm((p) => ({ ...p, galponId: "", loteId: "" })); }, [form.granjaId]);
  useEffect(() => { setForm((p) => ({ ...p, loteId: "" })); }, [form.galponId]);
  useEffect(() => { setPagina(1); }, [filtroLote, filtroGranja]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: ["granjaId", "galponId", "loteId", "insumoId", "fecha", "observaciones"].includes(name) ? value : value });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError(""); setExito("");
    if (!form.loteId || !form.insumoId) return setError("Selecciona lote e insumo.");
    if (!form.cantidad || parseFloat(form.cantidad) <= 0) return setError("Cantidad inválida.");
    try {
      await registrar({ variables: { loteId: form.loteId, insumoId: form.insumoId, fecha: form.fecha, cantidad: parseFloat(form.cantidad), observaciones: form.observaciones } });
      setExito("Consumo registrado. Stock descontado.");
      setForm({ ...FORM_CONSUMO_VACIO, fecha: getHoy(), granjaId: form.granjaId, galponId: form.galponId, loteId: form.loteId });
      refetch(); setTimeout(() => setExito(""), 4000);
    } catch (err) { setError(err.message); }
  };

  const onEliminar = async (id) => {
    if (!window.confirm("¿Eliminar? El stock será devuelto.")) return;
    try { await eliminar({ variables: { id } }); refetch(); } catch (err) { alert(err.message); }
  };

  const totalPaginas = Math.ceil(consumos.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = consumos.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {puedeAlmacen && (
        <div className="card lg:col-span-1 h-fit bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
          <h2 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2"><Utensils className="w-5 h-5 text-brand-500" /> Registrar Consumo</h2>
          <form onSubmit={onSubmit} className="space-y-4">
            {esSuperadmin && (
              <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Granja</label><select name="granjaId" className="input-field" value={form.granjaId} onChange={onChange} required><option value="">Selecciona granja</option>{granjas.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}</select></div>
            )}
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Galpón</label><select name="galponId" className="input-field" value={form.galponId} onChange={onChange} disabled={!form.granjaId} required><option value="">Selecciona galpón</option>{galpones.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}</select></div>
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Lote</label><select name="loteId" className="input-field" value={form.loteId} onChange={onChange} disabled={!form.galponId} required><option value="">Selecciona lote</option>{lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}</select></div>
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Alimento</label><select name="insumoId" className="input-field" value={form.insumoId} onChange={onChange} required><option value="">Selecciona alimento</option>{insumos.map((i) => <option key={i.id} value={i.id}>{i.nombre} (Stock: {i.stock})</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Cantidad (kg)</label><input type="number" step="0.01" name="cantidad" className="input-field" value={form.cantidad} onChange={onChange} required min="0.01" /></div>
              <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Fecha</label><input type="date" name="fecha" className="input-field" value={form.fecha} onChange={onChange} required /></div>
            </div>
            <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Observaciones</label><input type="text" name="observaciones" className="input-field" value={form.observaciones} onChange={onChange} placeholder="Opcional..." /></div>
            {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200">{error}</div>}
            {exito && <div className="bg-green-50 text-green-700 text-sm p-3 rounded-lg border border-green-200 font-bold">{exito}</div>}
            <button type="submit" disabled={guardando} className="btn-primary w-full py-3">{guardando ? "Guardando..." : "Registrar y descontar"}</button>
          </form>
        </div>
      )}

      <div className={puedeAlmacen ? "lg:col-span-2" : "lg:col-span-3"}>
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-black text-gray-800 flex items-center gap-2"><TrendingDown className="w-5 h-5 text-gray-400" /> Historial de Consumo</h2>
            <p className="text-sm text-gray-500">{consumos.length} registros</p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider font-bold">
                <tr>
                  <th className="p-3 text-left">Fecha</th>
                  <th className="p-3 text-left">Lote / Galpón</th>
                  <th className="p-3 text-left">Alimento</th>
                  <th className="p-3 text-right">Cantidad</th>
                  <th className="p-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? <tr><td colSpan={5} className="p-6 text-center text-gray-400">Cargando...</td></tr>
                : paginadas.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-gray-400">Sin consumos registrados.</td></tr>
                : paginadas.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="p-3 font-bold text-gray-800">{new Date(c.fecha).toLocaleDateString("es-BO")}</td>
                    <td className="p-3">
                      <p className="font-bold text-gray-700">{c.loteCodigo || c.loteId}</p>
                      <p className="text-xs text-gray-400">Galpón: {c.galponCodigo || "N/A"}</p>
                    </td>
                    <td className="p-3 text-gray-600">{c.insumo?.nombre || c.insumoId}</td>
                    <td className="p-3 text-right font-black text-brand-700">{Number(c.cantidad).toLocaleString()} kg</td>
                    <td className="p-3 text-center">
                      {puedeAlmacen && <button onClick={() => onEliminar(c.id)} className="text-red-500 hover:text-red-700 p-1"><Trash2 className="w-4 h-4" /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPaginas > 1 && (
            <div className="flex justify-between items-center mt-4 pt-4 border-t border-gray-100">
              <p className="text-xs text-gray-500">Página {pagina} de {totalPaginas}</p>
              <div className="flex gap-1">
                <button onClick={() => setPagina(pagina - 1)} disabled={pagina === 1} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronLeft className="w-4 h-4" /></button>
                <button onClick={() => setPagina(pagina + 1)} disabled={pagina === totalPaginas} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
