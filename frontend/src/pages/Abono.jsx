import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { 
  Wheat, Plus, Package, Filter, ChevronLeft, ChevronRight, X, AlertCircle, 
  CheckCircle2, Info, TrendingUp, Box, Tag 
} from "lucide-react";
import {
  PRODUCTOS_GALLINAZA_QUERY,
  GUARDAR_PRODUCTO_GALLINAZA,
  ABONO_QUERY,
  REGISTRAR_ABONO,
  GRANJAS_QUERY,
  GALPONES_QUERY,
} from "../graphql/abono";
import { useAuth } from "../auth/AuthContext";

const TABS = [
  { key: "produccion", label: "Producción de Abono", icon: Wheat },
  { key: "productos", label: "Catálogo de Productos", icon: Package },
];

const ESTADOS = [
  { value: "fresco", label: "Fresco", color: "bg-green-100 text-green-700" },
  { value: "en_tratamiento", label: "En tratamiento", color: "bg-yellow-100 text-yellow-700" },
  { value: "seco", label: "Seco", color: "bg-amber-100 text-amber-700" },
  { value: "listo", label: "Listo para vender", color: "bg-blue-100 text-blue-700" },
  { value: "descartado", label: "Descartado", color: "bg-red-100 text-red-700" },
];

const REGISTROS_POR_PAGINA = 10;
const getHoy = () => new Date().toISOString().split("T")[0];

export default function Abono() {
  const { tieneRol, usuario } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);
  const [tab, setTab] = useState("produccion");
  const [filtroGranja, setFiltroGranja] = useState("");
  const [filtroGalpon, setFiltroGalpon] = useState("");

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

  useEffect(() => { setFiltroGalpon(""); }, [filtroGranja]);

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div>
        <h1 className="text-3xl md:text-4xl font-black text-dark tracking-tight flex items-center gap-3">
          <Wheat className="w-8 h-8 text-brand-500" /> Abono y Subproductos
        </h1>
        <p className="text-gray-500 text-base mt-1 font-medium">
          Producción y catálogo de productos de abono.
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
        </div>
      </div>

      {/* TABS */}
      <div className="flex gap-2 border-b border-gray-200">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-3 font-bold text-sm flex items-center gap-2 border-b-2 transition-colors ${
                tab === t.key ? "border-brand-500 text-brand-700" : "border-transparent text-gray-500 hover:text-gray-900"
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "produccion" && <TabProduccion filtroGranja={filtroGranja} filtroGalpon={filtroGalpon} />}
      {tab === "productos" && <TabProductos filtroGranja={filtroGranja} />}
    </div>
  );
}

// ============================================================
// TAB 1: PRODUCCIÓN DE ABONO
// ============================================================
function TabProduccion({ filtroGranja, filtroGalpon: _filtroGalpon }) {
  const [pagina, setPagina] = useState(1);
  const [filtroEstado, setFiltroEstado] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [productoId, setProductoId] = useState("");

  const [form, setForm] = useState({
    galponId: "",
    fecha: getHoy(),
    cantidadKg: "",
    estado: "fresco",
    responsable: "",
    observaciones: "",
  });

  const { data: galponesData } = useQuery(GALPONES_QUERY, {
    variables: { granjaId: filtroGranja || null },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const galpones = galponesData?.galpones ?? [];

  const { data: dataProductos } = useQuery(PRODUCTOS_GALLINAZA_QUERY, {
    variables: { soloActivos: true, granjaId: filtroGranja || null },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const productosCatalogo = dataProductos?.productosGallinaza ?? [];

  const { data, loading, refetch } = useQuery(ABONO_QUERY, {
    variables: { estado: filtroEstado || null, granjaId: filtroGranja || null },
    fetchPolicy: "network-only",
  });

  const [registrar, { loading: guardando }] = useMutation(REGISTRAR_ABONO);
  const registros = data?.generacionesAbono ?? [];

  // Producto seleccionado (para vista previa)
  const productoSeleccionado = productosCatalogo.find((p) => p.id === productoId);

  useEffect(() => { setPagina(1); }, [filtroEstado, filtroGranja]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setExito("");
    if (!form.galponId) return setError("Selecciona un galpón.");
    if (!form.cantidadKg || parseFloat(form.cantidadKg) <= 0) return setError("Cantidad inválida.");

    try {
      const variables = {
        galponId: form.galponId,
        fecha: form.fecha,
        cantidadKg: parseFloat(form.cantidadKg),
        estado: form.estado,
        loteId: null,
        responsable: form.responsable,
        observaciones: form.observaciones,
        productoId: productoId || null,
      };

      await registrar({
        variables,
        refetchQueries: [
          {
            query: PRODUCTOS_GALLINAZA_QUERY,
            variables: { soloActivos: false, granjaId: filtroGranja || null }
          }
        ],
      });

      const mensaje = productoSeleccionado
        ? `✅ Se sumaron ${form.cantidadKg} kg al stock de "${productoSeleccionado.nombre}".`
        : "✅ Producción registrada (sin asignar a producto).";
      setExito(mensaje);

      setForm({
        galponId: form.galponId,
        fecha: getHoy(),
        cantidadKg: "",
        estado: "fresco",
        responsable: form.responsable,
        observaciones: "",
      });
      setProductoId("");
      refetch();
      setTimeout(() => setExito(""), 5000);
    } catch (err) {
      setError(err.message);
    }
  };

  const totalPaginas = Math.ceil(registros.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginadas = registros.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            className={`rounded-xl px-4 py-2 font-bold text-sm ${!filtroEstado ? "bg-brand-500 text-white" : "bg-white border border-gray-200"}`}
            onClick={() => setFiltroEstado("")}
          >
            Todos
          </button>
          {ESTADOS.map((e) => (
            <button
              key={e.value}
              className={`rounded-xl px-4 py-2 font-bold text-sm ${filtroEstado === e.value ? "bg-brand-500 text-white" : "bg-white border border-gray-200"}`}
              onClick={() => setFiltroEstado(e.value)}
            >
              {e.label}
            </button>
          ))}
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-5 h-5" /> Registrar producción
        </button>
      </div>

      {loading ? (
        <div className="card text-center py-12 text-gray-500">Cargando registros...</div>
      ) : registros.length === 0 ? (
        <div className="card text-center py-12 text-gray-500">No hay registros de producción.</div>
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider font-bold">
                <tr>
                  <th className="text-left p-4">Fecha</th>
                  <th className="text-left p-4">Galpón</th>
                  <th className="text-right p-4">Cantidad</th>
                  <th className="text-left p-4">Estado</th>
                  <th className="text-left p-4">Responsable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginadas.map((g) => (
                  <tr key={g.id} className="hover:bg-brand-50/30">
                    <td className="p-4 font-bold">{new Date(g.fecha).toLocaleDateString("es-BO")}</td>
                    <td className="p-4">Galpón #{g.galponId}</td>
                    <td className="p-4 text-right font-bold">{Number(g.cantidadKg).toFixed(2)} kg</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-md text-xs font-bold ${ESTADOS.find((e) => e.value === g.estado)?.color || "bg-gray-100 text-gray-700"}`}>
                        {ESTADOS.find((e) => e.value === g.estado)?.label || g.estado}
                      </span>
                    </td>
                    <td className="p-4 text-gray-600">{g.responsable || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPaginas > 1 && (
            <div className="flex justify-between items-center mt-4">
              <p className="text-xs text-gray-500">Página {pagina} de {totalPaginas}</p>
              <div className="flex gap-1">
                <button onClick={() => setPagina(pagina - 1)} disabled={pagina === 1} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronLeft className="w-4 h-4" /></button>
                <button onClick={() => setPagina(pagina + 1)} disabled={pagina === totalPaginas} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODAL DE REGISTRO */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <div className="relative bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-gray-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-5 border-b border-gray-200 bg-gray-50 sticky top-0 z-10">
              <h3 className="text-lg font-black text-dark flex items-center gap-2">
                <Wheat className="w-5 h-5 text-brand-500" /> Registrar Producción de Abono
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <form onSubmit={onSubmit} className="p-5 space-y-5">
              {error && (
                <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" /> {error}
                </div>
              )}
              {exito && (
                <div className="bg-green-50 text-green-700 p-3 rounded-lg text-sm font-medium border border-green-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> {exito}
                </div>
              )}

              {/* PASO 1: Galpón */}
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">1. Galpón de origen *</label>
                <select
                  className="input-field"
                  value={form.galponId}
                  onChange={(e) => setForm({ ...form, galponId: e.target.value })}
                  required
                >
                  <option value="">Selecciona un galpón</option>
                  {galpones.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}
                </select>
              </div>

              {/* PASO 2: Datos de la recolección */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">2. Fecha *</label>
                  <input
                    type="date"
                    className="input-field"
                    value={form.fecha}
                    onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Cantidad (kg) *</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input-field"
                    value={form.cantidadKg}
                    onChange={(e) => setForm({ ...form, cantidadKg: e.target.value })}
                    required
                    placeholder="Ej: 50"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Estado del abono *</label>
                <select
                  className="input-field"
                  value={form.estado}
                  onChange={(e) => setForm({ ...form, estado: e.target.value })}
                >
                  {ESTADOS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
                </select>
              </div>

              {/* PASO 3: Asignar a producto (Didáctico) */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center gap-2 mb-2">
                  <Box className="w-4 h-4 text-brand-500" />
                  <label className="text-xs font-bold text-gray-500 uppercase">3. Asignar a producto del catálogo</label>
                  <span className="text-[10px] text-gray-400">(Opcional)</span>
                </div>

                {productosCatalogo.length === 0 ? (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 flex items-start gap-2">
                    <Info className="w-4 h-4 mt-0.5 shrink-0" />
                    <div>
                      No tienes productos en el catálogo. Crea uno primero en la pestaña <strong>"Catálogo de Productos"</strong> para poder asignar el stock.
                    </div>
                  </div>
                ) : (
                  <>
                    <select
                      className="input-field"
                      value={productoId}
                      onChange={(e) => setProductoId(e.target.value)}
                    >
                      <option value="">Solo registrar recolección (no sumar stock)</option>
                      {productosCatalogo.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} — Stock: {Number(p.stockActualKg).toFixed(2)} kg
                        </option>
                      ))}
                    </select>

                    {/* Vista previa del producto seleccionado */}
                    {productoSeleccionado && (
                      <div className="mt-3 bg-brand-50 border border-brand-200 rounded-xl p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-black text-dark text-lg">{productoSeleccionado.nombre}</p>
                            <p className="text-xs text-gray-600 mt-0.5">
                              Tipo: {productoSeleccionado.tipo} · Unidad: {productoSeleccionado.unidadBase}
                            </p>
                          </div>
                          <Tag className="w-5 h-5 text-brand-500" />
                        </div>
                        <div className="grid grid-cols-3 gap-3 mt-3 text-sm">
                          <div className="bg-white rounded-lg p-2 border border-brand-100">
                            <p className="text-[10px] text-gray-500 uppercase font-bold">Stock actual</p>
                            <p className="font-black text-dark">{Number(productoSeleccionado.stockActualKg).toFixed(2)} kg</p>
                          </div>
                          <div className="bg-white rounded-lg p-2 border border-brand-100">
                            <p className="text-[10px] text-gray-500 uppercase font-bold">Precio / kg</p>
                            <p className="font-black text-dark">Bs. {Number(productoSeleccionado.precioKg).toFixed(2)}</p>
                          </div>
                          <div className="bg-white rounded-lg p-2 border border-brand-100">
                            <p className="text-[10px] text-gray-500 uppercase font-bold">Stock mínimo</p>
                            <p className="font-black text-dark">{Number(productoSeleccionado.stockMinimoKg).toFixed(2)} kg</p>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-xs text-green-700 bg-white rounded-lg p-2 border border-green-200">
                          <TrendingUp className="w-4 h-4" />
                          <span>
                            Al registrar, se sumarán <strong>{form.cantidadKg || "0"} kg</strong> al stock de este producto.
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Responsable</label>
                <input
                  className="input-field"
                  value={form.responsable}
                  onChange={(e) => setForm({ ...form, responsable: e.target.value })}
                  placeholder="Nombre del responsable"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Observaciones</label>
                <textarea
                  className="input-field"
                  rows={2}
                  value={form.observaciones}
                  onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
                  placeholder="Opcional..."
                />
              </div>

              <div className="pt-2 flex gap-3 sticky bottom-0 bg-white pb-1">
                <button type="button" onClick={() => setModalOpen(false)} className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200">
                  Cancelar
                </button>
                <button type="submit" disabled={guardando} className="flex-1 py-2.5 bg-brand-500 text-white font-bold rounded-xl hover:bg-brand-600 disabled:opacity-50">
                  {guardando ? "Guardando..." : "Registrar producción"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// TAB 2: CATÁLOGO DE PRODUCTOS (sin cambios, pero con badge de stock)
// ============================================================
function TabProductos({ filtroGranja }) {
  const [pagina, setPagina] = useState(1);
  const { data, loading, refetch } = useQuery(PRODUCTOS_GALLINAZA_QUERY, {
    variables: { soloActivos: false, granjaId: filtroGranja || null },
    fetchPolicy: "network-only",
  });
  const [guardarProducto, { loading: guardando }] = useMutation(GUARDAR_PRODUCTO_GALLINAZA);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    nombre: "",
    unidadBase: "kg",
    tipo: "listo",
    precioBulto: "0",
    precioKg: "0",
    precioTonelada: "0",
    stockMinimoKg: "0",
    activo: true,
  });
  const [error, setError] = useState("");

  useEffect(() => { setPagina(1); }, [filtroGranja]);

  const abrirNuevo = () => {
    setForm({
      nombre: "",
      unidadBase: "kg",
      tipo: "listo",
      precioBulto: "0",
      precioKg: "0",
      precioTonelada: "0",
      stockMinimoKg: "0",
      activo: true,
    });
    setError("");
    setModalOpen(true);
  };

  const editar = (producto) => {
    setForm({
      id: producto.id,
      nombre: producto.nombre,
      unidadBase: "kg",
      tipo: producto.tipo,
      precioBulto: String(producto.precioBulto),
      precioKg: String(producto.precioKg),
      precioTonelada: String(producto.precioTonelada),
      stockMinimoKg: String(producto.stockMinimoKg),
      activo: producto.activo,
    });
    setError("");
    setModalOpen(true);
  };

  const cambiarEstado = async (producto) => {
    setError("");
    try {
      await guardarProducto({ variables: {
        id: producto.id,
        nombre: producto.nombre,
        unidadBase: "kg",
        tipo: producto.tipo,
        precioBulto: producto.precioBulto,
        precioKg: producto.precioKg,
        precioTonelada: producto.precioTonelada,
        stockMinimoKg: producto.stockMinimoKg,
        activo: !producto.activo,
      } });
      await refetch();
    } catch (err) {
      setError(err.message);
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await guardarProducto({
        variables: {
          id: form.id,
          nombre: form.nombre,
          unidadBase: "kg",
          tipo: form.tipo,
          precioBulto: parseFloat(form.precioBulto) || 0,
          precioKg: parseFloat(form.precioKg) || 0,
          precioTonelada: parseFloat(form.precioTonelada) || 0,
          stockMinimoKg: parseFloat(form.stockMinimoKg) || 0,
          activo: form.activo,
        },
      });
      setModalOpen(false);
      setForm({
        nombre: "",
        unidadBase: "kg",
        tipo: "listo",
        precioBulto: "0",
        precioKg: "0",
        precioTonelada: "0",
        stockMinimoKg: "0",
        activo: true,
      });
      await refetch();
    } catch (err) {
      setError(err.message);
    }
  };

  const productos = data?.productosGallinaza ?? [];
  const totalPaginas = Math.ceil(productos.length / REGISTROS_POR_PAGINA);
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  const paginados = productos.slice(inicio, inicio + REGISTROS_POR_PAGINA);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={abrirNuevo} className="btn-primary flex items-center gap-2">
          <Plus className="w-5 h-5" /> Nuevo producto
        </button>
      </div>

      {error && !modalOpen && (
        <div className="card border-red-200 bg-red-50 text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="card text-center py-12 text-gray-500">Cargando productos...</div>
      ) : productos.length === 0 ? (
        <div className="card text-center py-12 text-gray-500">No hay productos de abono registrados.</div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginados.map((p) => (
              <div key={p.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-lg transition-all duration-200">
                <div className="flex items-start justify-between">
                  <h3 className="text-xl font-black text-dark mb-2">{p.nombre}</h3>
                  <span className={p.activo ? "badge-success" : "badge-danger"}>
                    {p.activo ? "Activo" : "Inactivo"}
                  </span>
                </div>
                <span className="badge-info">
                  {p.tipo === "en_tratamiento"
                    ? "En tratamiento"
                    : p.tipo === "listo"
                    ? "Listo para vender"
                    : p.tipo[0].toUpperCase() + p.tipo.slice(1)}
                </span>
                <p className="text-sm text-gray-500 mb-3 mt-2">Unidad base: {p.unidadBase}</p>
                <div className="space-y-1 text-sm text-gray-600">
                  <p>Stock actual: <strong className={Number(p.stockActualKg) < Number(p.stockMinimoKg) ? "text-red-600" : "text-green-700"}>{Number(p.stockActualKg).toFixed(2)} kg</strong></p>
                  <p>Stock mínimo: {Number(p.stockMinimoKg).toFixed(2)} kg</p>
                  <p>Precio kg: Bs. {Number(p.precioKg).toFixed(2)}</p>
                  <p>Precio tonelada: Bs. {Number(p.precioTonelada).toFixed(2)}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary" onClick={() => editar(p)}>Editar</button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      if (!p.activo || window.confirm(`¿Desactivar "${p.nombre}"?`)) cambiarEstado(p);
                    }}
                    disabled={guardando}
                  >
                    {p.activo ? "Desactivar" : "Reactivar"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPaginas > 1 && (
            <div className="flex justify-between items-center mt-4">
              <p className="text-xs text-gray-500">Página {pagina} de {totalPaginas}</p>
              <div className="flex gap-1">
                <button onClick={() => setPagina(pagina - 1)} disabled={pagina === 1} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronLeft className="w-4 h-4" /></button>
                <button onClick={() => setPagina(pagina + 1)} disabled={pagina === totalPaginas} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <div className="relative bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-gray-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-5 border-b border-gray-200 bg-gray-50 sticky top-0 z-10">
              <h3 className="text-lg font-black text-dark flex items-center gap-2">
                <Package className="w-5 h-5 text-brand-500" /> {form.id ? "Editar producto" : "Nuevo producto de abono"}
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
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Nombre *</label>
                <input
                  className="input-field"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  required
                  placeholder="Ej: Abono Seco Premium"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Tipo *</label>
                <select
                  className="input-field"
                  value={form.tipo}
                  onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                >
                  <option value="fresco">Fresco</option>
                  <option value="en_tratamiento">En tratamiento</option>
                  <option value="seco">Seco</option>
                  <option value="listo">Listo para vender</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Precio bulto</label>
                  <input type="number" step="0.01" className="input-field" value={form.precioBulto} onChange={(e) => setForm({ ...form, precioBulto: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Precio kg</label>
                  <input type="number" step="0.01" className="input-field" value={form.precioKg} onChange={(e) => setForm({ ...form, precioKg: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Precio tonelada</label>
                  <input type="number" step="0.01" className="input-field" value={form.precioTonelada} onChange={(e) => setForm({ ...form, precioTonelada: e.target.value })} />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Stock mínimo (kg)</label>
                <input type="number" step="0.01" className="input-field" value={form.stockMinimoKg} onChange={(e) => setForm({ ...form, stockMinimoKg: e.target.value })} />
              </div>

              <div className="pt-2 flex gap-3 sticky bottom-0 bg-white pb-1">
                <button type="button" onClick={() => setModalOpen(false)} className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200">
                  Cancelar
                </button>
                <button type="submit" disabled={guardando} className="flex-1 py-2.5 bg-brand-500 text-white font-bold rounded-xl hover:bg-brand-600 disabled:opacity-50">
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
