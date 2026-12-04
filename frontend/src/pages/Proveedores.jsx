import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import {
  Truck, Plus, Mail, Phone, MapPin, Search,
  Pencil, Trash2, Power, Building2, DollarSign, ShoppingCart,
  Calendar, X, AlertCircle, Download, Eye, Package, Wheat, Egg,
} from "lucide-react";
import Modal from "../components/Modal";
import {
  PROVEEDORES_QUERY, CREAR_PROVEEDOR, ACTUALIZAR_PROVEEDOR,
  TOGGLE_PROVEEDOR, ELIMINAR_PROVEEDOR, GET_GRANJAS,
  PROVEEDOR_DETALLE_QUERY,
  GET_INSUMOS_PARA_PROVEEDOR, GET_PRODUCTOS_PARA_PROVEEDOR,
} from "../graphql/proveedores";

const FORM_VACIO = {
  nombre: "", telefono: "", email: "", contacto: "", direccion: "",
  insumosIds: [], productosIds: [],
};

export default function Proveedores() {
  // Filtros
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroGranja, setFiltroGranja] = useState("");

  // Modales
  const [modalOpen, setModalOpen] = useState(false);
  const [modalEditar, setModalEditar] = useState(false);
  const [proveedorEditar, setProveedorEditar] = useState(null);
  const [modalDetalle, setModalDetalle] = useState(false);
  const [proveedorDetalle, setProveedorDetalle] = useState(null);

  // Form
  const [form, setForm] = useState(FORM_VACIO);
  const [error, setError] = useState("");

  // Queries
  const { data: granjasData } = useQuery(GET_GRANJAS, {
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });
  const granjas = granjasData?.granjas || [];

  // ✅ Catálogos para "qué provee"
  const { data: insumosData } = useQuery(GET_INSUMOS_PARA_PROVEEDOR, {
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });
  const insumosDisponibles = insumosData?.insumos || [];

  const { data: productosData } = useQuery(GET_PRODUCTOS_PARA_PROVEEDOR, {
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });
  const productosDisponibles = productosData?.productos || [];

  const variables = useMemo(
    () => ({
      granjaId: filtroGranja || null,
      busqueda: busqueda || null,
      soloActivos: filtroEstado === "activos",
      incluirInactivos: filtroEstado !== "activos",
      todasGranjas: !filtroGranja,
      limite: 200,
    }),
    [filtroGranja, busqueda, filtroEstado]
  );

  const { data, loading, error: qError, refetch } = useQuery(PROVEEDORES_QUERY, {
    variables,
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });

  // ✅ Query del detalle (solo cuando se abre el modal)
  const { data: detalleData, loading: detalleLoading } = useQuery(
    PROVEEDOR_DETALLE_QUERY,
    {
      variables: { id: proveedorDetalle?.id },
      skip: !proveedorDetalle,
      fetchPolicy: "network-only",
    }
  );

  // Mutations
  const [crearProveedor, { loading: creando }] = useMutation(CREAR_PROVEEDOR);
  const [actualizarProveedor, { loading: actualizando }] = useMutation(ACTUALIZAR_PROVEEDOR);
  const [toggleProveedor] = useMutation(TOGGLE_PROVEEDOR, {
    onCompleted: () => refetch(),
  });
  const [eliminarProveedor, { loading: eliminando }] = useMutation(ELIMINAR_PROVEEDOR, {
    onCompleted: () => refetch(),
  });

  const proveedores = data?.proveedores ?? [];

  // ---- Helpers ----
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const limpiarForm = () => {
    setForm(FORM_VACIO);
    setError("");
  };

  const abrirCrear = () => {
    limpiarForm();
    setModalOpen(true);
  };

  const abrirEditar = (p) => {
    setProveedorEditar(p);
    setForm({
      nombre: p.nombre || "",
      contacto: p.contacto || "",
      telefono: p.telefono || "",
      email: p.email || "",
      direccion: p.direccion || "",
      insumosIds: (p.insumosQueProvee || []).map((i) => i.id),
      productosIds: (p.productosQueProvee || []).map((pr) => pr.id),
    });
    setError("");
    setModalEditar(true);
  };

  const abrirDetalle = (p) => {
    setProveedorDetalle(p);
    setModalDetalle(true);
  };

  const cerrarDetalle = () => {
    setModalDetalle(false);
    setProveedorDetalle(null);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (modalEditar && proveedorEditar) {
        await actualizarProveedor({
          variables: {
            id: proveedorEditar.id,
            nombre: form.nombre,
            contacto: form.contacto || "",
            telefono: form.telefono || "",
            email: form.email || null,
            direccion: form.direccion || "",
            insumosIds: form.insumosIds,
            productosIds: form.productosIds,
          },
        });
        setModalEditar(false);
        setProveedorEditar(null);
      } else {
        await crearProveedor({
          variables: {
            nombre: form.nombre,
            telefono: form.telefono || "",
            email: form.email || null,
            contacto: form.contacto || "",
            direccion: form.direccion || "",
            granjaId: filtroGranja || null,
            insumosIds: form.insumosIds,
            productosIds: form.productosIds,
          },
        });
        setModalOpen(false);
      }
      limpiarForm();
      refetch();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEliminar = (p) => {
    if (!window.confirm(`¿Eliminar el proveedor "${p.nombre}"? Esta acción no se puede deshacer.`)) return;
    eliminarProveedor({ variables: { id: p.id } });
  };

  const limpiarFiltros = () => {
    setBusqueda("");
    setFiltroEstado("todos");
    setFiltroGranja("");
  };

  const hayFiltrosActivos = busqueda || filtroEstado !== "todos" || filtroGranja;

  // ---- Exportar CSV ----
  const exportarCSV = () => {
    const headers = ["Nombre", "Contacto", "Teléfono", "Email", "Dirección", "Estado", "Compras", "Total", "Provee"];
    const rows = proveedores.map((p) => [
      p.nombre,
      p.contacto || "",
      p.telefono || "",
      p.email || "",
      p.direccion || "",
      p.activo ? "Activo" : "Inactivo",
      p.cantidadCompras,
      p.totalCompras,
      [
        ...(p.insumosQueProvee || []).map((i) => i.nombre),
        ...(p.productosQueProvee || []).map((pr) => pr.nombre),
      ].join(" | "),
    ]);
    const csv = [
      headers.join(","),
      ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")),
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `proveedores-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  // ---- Estadísticas ----
  const stats = useMemo(() => {
    const total = proveedores.length;
    const activos = proveedores.filter((p) => p.activo).length;
    const inactivos = total - activos;
    const totalCompras = proveedores.reduce(
      (sum, p) => sum + parseFloat(p.totalCompras || 0), 0
    );
    const saldoPendiente = proveedores.reduce(
      (sum, p) => sum + parseFloat(p.saldoPendiente || 0), 0
    );
    return { total, activos, inactivos, totalCompras, saldoPendiente };
  }, [proveedores]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-dark tracking-tight flex items-center gap-3">
            <Truck className="w-8 h-8 text-brand-500" /> Proveedores
          </h1>
          <p className="text-gray-500 text-base mt-1 font-medium">
            Gestión de proveedores de insumos
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportarCSV} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" /> CSV
          </button>
          <button onClick={abrirCrear} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" /> Nuevo proveedor
          </button>
        </div>
      </div>

      {/* Estadísticas */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Total" value={stats.total} color="blue" />
        <StatCard label="Activos" value={stats.activos} color="green" />
        <StatCard label="Inactivos" value={stats.inactivos} color="gray" />
        <StatCard
          label="Total compras"
          value={`Bs. ${stats.totalCompras.toFixed(2)}`}
          color="purple"
        />
        <StatCard
          label="Saldo pendiente"
          value={`Bs. ${stats.saldoPendiente.toFixed(2)}`}
          color="red"
        />
      </div>

      {/* Panel de filtros */}
      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por nombre, contacto, teléfono, email..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="input-field w-full"
            />
          </div>

          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="input-field min-w-[150px]"
          >
            <option value="todos">Todos</option>
            <option value="activos">Solo activos</option>
            <option value="inactivos">Solo inactivos</option>
          </select>

          {granjas.length > 1 && (
            <select
              value={filtroGranja}
              onChange={(e) => setFiltroGranja(e.target.value)}
              className="input-field min-w-[180px]"
            >
              <option value="">Todas las granjas</option>
              {granjas.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre} ({g.codigo})
                </option>
              ))}
            </select>
          )}

          {hayFiltrosActivos && (
            <button
              onClick={limpiarFiltros}
              className="flex items-center gap-1 text-red-500 hover:text-red-600 font-bold text-sm"
            >
              <X className="w-4 h-4" /> Limpiar
            </button>
          )}
        </div>
        <p className="text-xs text-gray-500 mt-3 font-medium">
          {proveedores.length} proveedor(es) encontrado(s)
        </p>
      </div>

      {qError && (
        <div className="card bg-red-50 text-red-700 p-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5" /> {qError.message}
        </div>
      )}

      {/* Listado */}
      {loading && proveedores.length === 0 ? (
        <div className="card text-center py-12 text-gray-500">Cargando proveedores...</div>
      ) : proveedores.length === 0 ? (
        <div className="card text-center py-12">
          <Truck className="w-16 h-16 mx-auto text-gray-300 mb-3" />
          <p className="text-gray-700 font-bold">
            {hayFiltrosActivos ? "No hay proveedores con esos filtros" : "No hay proveedores"}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {hayFiltrosActivos
              ? "Probá limpiando algunos filtros."
              : "Creá tu primer proveedor para comenzar."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {proveedores.map((p) => (
            <ProveedorCard
              key={p.id}
              proveedor={p}
              onVerDetalle={() => abrirDetalle(p)}
              onEditar={() => abrirEditar(p)}
              onToggle={() => toggleProveedor({ variables: { id: p.id } })}
              onEliminar={() => handleEliminar(p)}
              eliminando={eliminando}
            />
          ))}
        </div>
      )}

      {/* Modal Crear / Editar */}
      <Modal
        open={modalOpen || modalEditar}
        onClose={() => {
          setModalOpen(false);
          setModalEditar(false);
          setProveedorEditar(null);
          limpiarForm();
        }}
        title={modalEditar ? "Editar proveedor" : "Nuevo proveedor"}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Nombre *</label>
            <input
              name="nombre"
              className="input-field"
              value={form.nombre}
              onChange={onChange}
              required
            />
          </div>
          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Contacto</label>
            <input
              name="contacto"
              className="input-field"
              value={form.contacto}
              onChange={onChange}
            />
          </div>
          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Teléfono</label>
            <input
              name="telefono"
              className="input-field"
              value={form.telefono}
              onChange={onChange}
            />
          </div>
          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Email</label>
            <input
              name="email"
              type="email"
              className="input-field"
              value={form.email}
              onChange={onChange}
            />
          </div>
          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Dirección</label>
            <input
              name="direccion"
              className="input-field"
              value={form.direccion}
              onChange={onChange}
            />
          </div>

          {/* ✅ Insumos que provee */}
          <div>
            <label className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
              <Wheat className="w-4 h-4 text-amber-600" /> Insumos que provee
            </label>
            {insumosDisponibles.length === 0 ? (
              <p className="text-xs text-gray-500">No hay insumos registrados.</p>
            ) : (
              <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-1">
                {insumosDisponibles.map((ins) => (
                  <label
                    key={ins.id}
                    className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={form.insumosIds.includes(ins.id)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setForm((f) => ({
                          ...f,
                          insumosIds: checked
                            ? [...f.insumosIds, ins.id]
                            : f.insumosIds.filter((id) => id !== ins.id),
                        }));
                      }}
                      className="w-4 h-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                    />
                    <span className="text-sm text-gray-700 flex-1">
                      {ins.nombre}
                      <span className="text-xs text-gray-500 ml-2">({ins.tipo})</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* ✅ Productos que provee */}
          <div>
            <label className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
              <Egg className="w-4 h-4 text-yellow-600" /> Productos que provee
            </label>
            {productosDisponibles.length === 0 ? (
              <p className="text-xs text-gray-500">No hay productos registrados.</p>
            ) : (
              <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-1">
                {productosDisponibles.map((pr) => (
                  <label
                    key={pr.id}
                    className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={form.productosIds.includes(pr.id)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setForm((f) => ({
                          ...f,
                          productosIds: checked
                            ? [...f.productosIds, pr.id]
                            : f.productosIds.filter((id) => id !== pr.id),
                        }));
                      }}
                      className="w-4 h-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                    />
                    <span className="text-sm text-gray-700 flex-1">
                      {pr.nombre}
                      <span className="text-xs text-gray-500 ml-2">
                        ({pr.tipo} · {pr.calidad})
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {error}
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                setModalEditar(false);
                setProveedorEditar(null);
                limpiarForm();
              }}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creando || actualizando}
              className="btn-primary"
            >
              {creando || actualizando
                ? "Guardando..."
                : modalEditar
                ? "Guardar cambios"
                : "Guardar"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ✅ Modal Detalle */}
      {modalDetalle && proveedorDetalle && (
        <ModalDetalleProveedor
          data={detalleData?.proveedorDetalle}
          loading={detalleLoading}
          onClose={cerrarDetalle}
        />
      )}
    </div>
  );
}

// ============================================================
// SUBCOMPONENTES
// ============================================================
function StatCard({ label, value, color }) {
  const colors = {
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    green: "bg-green-50 text-green-700 border-green-200",
    gray: "bg-gray-50 text-gray-700 border-gray-200",
    purple: "bg-purple-50 text-purple-700 border-purple-200",
    red: "bg-red-50 text-red-700 border-red-200",
  };
  return (
    <div className={`rounded-xl border p-3 ${colors[color] || colors.blue}`}>
      <p className="text-xs font-bold uppercase opacity-75">{label}</p>
      <p className="text-lg font-black mt-1 truncate">{value}</p>
    </div>
  );
}

function ProveedorCard({ proveedor: p, onVerDetalle, onEditar, onToggle, onEliminar, eliminando }) {
  return (
    <div className="card relative group">
      <div className="flex items-start justify-between mb-3">
        <div className="w-12 h-12 rounded-2xl bg-brand-100 text-brand-700 flex items-center justify-center font-black text-lg">
          {p.nombre.charAt(0).toUpperCase()}
        </div>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={onVerDetalle}
            className="p-1.5 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
            title="Ver detalle"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={onToggle}
            className={`p-1.5 rounded-lg transition-colors ${
              p.activo
                ? "text-green-600 hover:bg-green-50"
                : "text-gray-400 hover:bg-gray-50"
            }`}
            title={p.activo ? "Desactivar" : "Activar"}
          >
            <Power className="w-4 h-4" />
          </button>
          <button
            onClick={onEditar}
            className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Editar"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={onEliminar}
            disabled={eliminando}
            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
            title="Eliminar"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-1">
        <h3 className="text-xl font-black text-dark truncate">{p.nombre}</h3>
      </div>
      <span
        className={`inline-block text-xs font-bold px-2 py-0.5 rounded-full mb-3 ${
          p.activo ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
        }`}
      >
        {p.activo ? "Activo" : "Inactivo"}
      </span>

      <div className="space-y-1 text-sm text-gray-600 mb-3">
        {p.contacto && (
          <p className="flex items-center gap-2 truncate">
            <Building2 className="w-4 h-4 text-gray-400 flex-shrink-0" /> {p.contacto}
          </p>
        )}
        {p.telefono && (
          <p className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-gray-400 flex-shrink-0" /> {p.telefono}
          </p>
        )}
        {p.email && (
          <p className="flex items-center gap-2 truncate">
            <Mail className="w-4 h-4 text-gray-400 flex-shrink-0" /> {p.email}
          </p>
        )}
        {p.direccion && (
          <p className="flex items-center gap-2 truncate">
            <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" /> {p.direccion}
          </p>
        )}
      </div>

      {/* ✅ Qué provee */}
      {(p.insumosQueProvee?.length > 0 || p.productosQueProvee?.length > 0) && (
        <div className="pt-2 border-t border-gray-100 mb-2">
          <p className="text-xs text-gray-500 font-bold uppercase mb-1">Provee</p>
          <div className="flex flex-wrap gap-1">
            {p.insumosQueProvee?.slice(0, 3).map((ins) => (
              <span
                key={ins.id}
                className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs rounded-full font-bold"
              >
                {ins.nombre}
              </span>
            ))}
            {p.productosQueProvee?.slice(0, 3).map((pr) => (
              <span
                key={pr.id}
                className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full font-bold"
              >
                {pr.nombre}
              </span>
            ))}
            {(p.insumosQueProvee?.length || 0) + (p.productosQueProvee?.length || 0) > 6 && (
              <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full font-bold">
                +{(p.insumosQueProvee?.length || 0) + (p.productosQueProvee?.length || 0) - 6}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Mini stats */}
      <div className="grid grid-cols-2 gap-2 pt-3 border-t border-gray-100">
        <div>
          <p className="text-xs text-gray-500 font-bold uppercase flex items-center gap-1">
            <ShoppingCart className="w-3 h-3" /> Compras
          </p>
          <p className="text-sm font-black text-dark">{p.cantidadCompras}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500 font-bold uppercase flex items-center gap-1">
            <DollarSign className="w-3 h-3" /> Total
          </p>
          <p className="text-sm font-black text-dark">
            Bs. {parseFloat(p.totalCompras || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {p.ultimaCompraFecha && (
        <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
          <Calendar className="w-3 h-3" /> Última compra: {p.ultimaCompraFecha}
        </p>
      )}
      {parseFloat(p.saldoPendiente || 0) > 0 && (
        <p className="text-xs font-bold text-red-600 mt-1">
          Deuda: Bs. {parseFloat(p.saldoPendiente).toFixed(2)}
        </p>
      )}
    </div>
  );
}

// ============================================================
// MODAL DE DETALLE DEL PROVEEDOR
// ============================================================
function ModalDetalleProveedor({ data, loading, onClose }) {
  if (loading || !data) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <div className="relative bg-white rounded-2xl p-8 text-gray-600 font-medium">
          Cargando detalle...
        </div>
      </div>
    );
  }

  const {
    proveedor, compras, articulos,
    totalCompras, cantidadCompras, saldoPendiente,
    ultimaCompraFecha, primeraCompraFecha,
  } = data;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-white w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center p-5 border-b border-gray-200">
          <div>
            <h3 className="text-lg font-black text-dark">{proveedor.nombre}</h3>
            <p className="text-sm text-gray-500">
              {proveedor.granja?.nombre} · {proveedor.telefono || "Sin teléfono"}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatBox label="Total comprado" value={`Bs. ${parseFloat(totalCompras).toFixed(2)}`} color="blue" />
            <StatBox label="Compras" value={cantidadCompras} color="purple" />
            <StatBox label="Saldo pendiente" value={`Bs. ${parseFloat(saldoPendiente).toFixed(2)}`} color="red" />
            <StatBox label="Última compra" value={ultimaCompraFecha || "—"} color="green" />
          </div>

          {primeraCompraFecha && (
            <p className="text-xs text-gray-500">
              Primera compra registrada: <strong>{primeraCompraFecha}</strong>
            </p>
          )}

          {/* ✅ Provee habitualmente (M2M) */}
          {(proveedor.insumosQueProvee?.length > 0 || proveedor.productosQueProvee?.length > 0) && (
            <div>
              <h4 className="text-sm font-black uppercase text-gray-700 mb-2">Provee habitualmente</h4>
              <div className="flex flex-wrap gap-2">
                {proveedor.insumosQueProvee?.map((ins) => (
                  <span
                    key={ins.id}
                    className="px-3 py-1 bg-amber-50 text-amber-700 text-sm rounded-lg font-bold border border-amber-200"
                  >
                    {ins.nombre}
                  </span>
                ))}
                {proveedor.productosQueProvee?.map((pr) => (
                  <span
                    key={pr.id}
                    className="px-3 py-1 bg-yellow-50 text-yellow-700 text-sm rounded-lg font-bold border border-yellow-200"
                  >
                    {pr.nombre}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Artículos comprados (histórico real) */}
          <div>
            <h4 className="text-sm font-black uppercase text-gray-700 mb-3 flex items-center gap-2">
              <Package className="w-4 h-4" /> Artículos comprados
            </h4>
            {articulos.length === 0 ? (
              <p className="text-sm text-gray-500">No hay artículos registrados.</p>
            ) : (
              <div className="overflow-x-auto border border-gray-200 rounded-xl">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Nombre</th>
                      <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Tipo</th>
                      <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Cantidad</th>
                      <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Total</th>
                      <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Precio Prom.</th>
                      <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Compras</th>
                      <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Última</th>
                    </tr>
                  </thead>
                  <tbody>
                    {articulos.map((a, idx) => (
                      <tr key={`${a.nombre}-${idx}`} className="border-b border-gray-100 last:border-0">
                        <td className="px-3 py-2 font-bold">{a.nombre}</td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            a.tipo === "insumo"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-purple-100 text-purple-700"
                          }`}>
                            {a.tipo}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">{parseFloat(a.cantidadTotal).toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-bold">Bs. {parseFloat(a.totalGastado).toFixed(2)}</td>
                        <td className="px-3 py-2 text-right">Bs. {parseFloat(a.precioPromedio).toFixed(2)}</td>
                        <td className="px-3 py-2 text-right">{a.cantidadCompras}</td>
                        <td className="px-3 py-2 text-gray-500">{a.ultimaCompraFecha || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Historial de compras */}
          <div>
            <h4 className="text-sm font-black uppercase text-gray-700 mb-3">Historial de compras</h4>
            {compras.length === 0 ? (
              <p className="text-sm text-gray-500">No hay compras registradas.</p>
            ) : (
              <div className="overflow-x-auto border border-gray-200 rounded-xl">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Fecha</th>
                      <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Factura</th>
                      <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Estado</th>
                      <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Items</th>
                      <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compras.map((c) => (
                      <tr key={c.id} className="border-b border-gray-100 last:border-0">
                        <td className="px-3 py-2">{c.fecha}</td>
                        <td className="px-3 py-2 font-mono">{c.numeroFactura || "—"}</td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            c.estado === "recibida"
                              ? "bg-green-100 text-green-700"
                              : c.estado === "pendiente"
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-gray-100 text-gray-600"
                          }`}>
                            {c.estado}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">{c.items}</td>
                        <td className="px-3 py-2 text-right font-bold">Bs. {parseFloat(c.total).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 flex justify-end">
          <button onClick={onClose} className="btn-secondary">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value, color }) {
  const colors = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-green-50 text-green-700",
    purple: "bg-purple-50 text-purple-700",
    red: "bg-red-50 text-red-700",
  };
  return (
    <div className={`rounded-xl p-3 ${colors[color] || colors.blue}`}>
      <p className="text-xs font-bold uppercase opacity-75">{label}</p>
      <p className="text-lg font-black mt-1 truncate">{value}</p>
    </div>
  );
}