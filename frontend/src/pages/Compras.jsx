import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import {
  ShoppingCart, Plus, Search, X, AlertCircle, Download,
  Trash2, Ban, Eye, Calendar, Filter, Building2, Check, Package,
} from "lucide-react";
import dayjs from "dayjs";
import Modal from "../components/Modal";
import {
  COMPRAS_QUERY, CREAR_COMPRA, ANULAR_COMPRA, ELIMINAR_COMPRA,
  GET_PROVEEDORES_PARA_COMPRA, GET_INSUMOS_PARA_COMPRA,
  GET_PRODUCTOS_PARA_COMPRA, GET_GRANJAS_PARA_COMPRA,
} from "../graphql/compras";

export default function Compras() {
  // Filtros
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [filtroProveedor, setFiltroProveedor] = useState("");
  const [filtroGranja, setFiltroGranja] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [mostrarFiltrosAvanzados, setMostrarFiltrosAvanzados] = useState(false);

  // Modales
  const [modalCrear, setModalCrear] = useState(false);
  const [modalDetalle, setModalDetalle] = useState(false);
  const [compraDetalle, setCompraDetalle] = useState(null);

  // Queries auxiliares
  const { data: proveedoresData } = useQuery(GET_PROVEEDORES_PARA_COMPRA, {
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });
  const proveedores = proveedoresData?.proveedores || [];

  const { data: granjasData } = useQuery(GET_GRANJAS_PARA_COMPRA, {
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });
  const granjas = granjasData?.granjas || [];

  // Query principal
  const variables = useMemo(
    () => ({
      busqueda: busqueda || null,
      estado: filtroEstado || null,
      proveedorId: filtroProveedor || null,
      granjaId: filtroGranja || null,
      fechaDesde: fechaDesde || null,
      fechaHasta: fechaHasta || null,
      todasGranjas: !filtroGranja,
      limite: 200,
    }),
    [busqueda, filtroEstado, filtroProveedor, filtroGranja, fechaDesde, fechaHasta]
  );

  const { data, loading, error, refetch } = useQuery(COMPRAS_QUERY, {
    variables,
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });

  const compras = data?.compras || [];

  // Mutations
  const [anularCompra] = useMutation(ANULAR_COMPRA, {
    onCompleted: () => refetch(),
  });
  const [eliminarCompra] = useMutation(ELIMINAR_COMPRA, {
    onCompleted: () => refetch(),
  });

  // Handlers
  const limpiarFiltros = () => {
    setBusqueda("");
    setFiltroEstado("");
    setFiltroProveedor("");
    setFiltroGranja("");
    setFechaDesde("");
    setFechaHasta("");
  };

  const hayFiltrosActivos =
    busqueda || filtroEstado || filtroProveedor || filtroGranja || fechaDesde || fechaHasta;

  const handleAnular = (c) => {
    if (!window.confirm(`¿Anular la compra #${c.id}? Se revertirá el stock.`)) return;
    anularCompra({ variables: { id: c.id } });
  };

  const handleEliminar = (c) => {
    if (c.estado === "recibida") {
      alert("No puedes eliminar una compra recibida. Anúlala primero.");
      return;
    }
    if (!window.confirm(`¿Eliminar la compra #${c.id}? Esta acción no se puede deshacer.`)) return;
    eliminarCompra({ variables: { id: c.id } });
  };

  const abrirDetalle = (c) => {
    setCompraDetalle(c);
    setModalDetalle(true);
  };

  // Stats
  const stats = useMemo(() => {
    const total = compras.length;
    const recibidas = compras.filter((c) => c.estado === "recibida").length;
    const pendientes = compras.filter((c) => c.estado === "pendiente").length;
    const montoTotal = compras.reduce((sum, c) => sum + parseFloat(c.total || 0), 0);
    return { total, recibidas, pendientes, montoTotal };
  }, [compras]);

  // Exportar CSV
  const exportarCSV = () => {
    const headers = ["ID", "Fecha", "Proveedor", "Factura", "Estado", "Items", "Total"];
    const rows = compras.map((c) => [
      c.id,
      c.fecha,
      c.proveedor?.nombre || "",
      c.numeroFactura || "",
      c.estado,
      c.detalles?.length || 0,
      c.total,
    ]);
    const csv = [
      headers.join(","),
      ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")),
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `compras-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-dark tracking-tight flex items-center gap-3">
            <ShoppingCart className="w-8 h-8 text-brand-500" /> Compras
          </h1>
          <p className="text-gray-500 text-base mt-1 font-medium">
            Registro de compras a proveedores
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportarCSV} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" /> CSV
          </button>
          <button onClick={() => setModalCrear(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" /> Nueva compra
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total" value={stats.total} color="blue" />
        <StatCard label="Recibidas" value={stats.recibidas} color="green" />
        <StatCard label="Pendientes" value={stats.pendientes} color="yellow" />
        <StatCard label="Monto total" value={`Bs. ${stats.montoTotal.toFixed(2)}`} color="purple" />
      </div>

      {/* Filtros */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por factura o proveedor..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="input-field w-full"
            />
          </div>

          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="input-field min-w-[140px]"
          >
            <option value="">Todos los estados</option>
            <option value="pendiente">Pendiente</option>
            <option value="recibida">Recibida</option>
            <option value="anulada">Anulada</option>
          </select>

          <select
            value={filtroProveedor}
            onChange={(e) => setFiltroProveedor(e.target.value)}
            className="input-field min-w-[180px]"
          >
            <option value="">Todos los proveedores</option>
            {proveedores.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>

          {granjas.length > 1 && (
            <select
              value={filtroGranja}
              onChange={(e) => setFiltroGranja(e.target.value)}
              className="input-field min-w-[180px]"
            >
              <option value="">Todas las granjas</option>
              {granjas.map((g) => (
                <option key={g.id} value={g.id}>{g.nombre} ({g.codigo})</option>
              ))}
            </select>
          )}

          <button
            onClick={() => setMostrarFiltrosAvanzados(!mostrarFiltrosAvanzados)}
            className="flex items-center gap-1 px-3 py-2 text-sm font-bold text-gray-500 hover:text-gray-700 transition-colors"
          >
            <Filter className="w-4 h-4" />
            {mostrarFiltrosAvanzados ? "▲" : "▼"} Filtros
          </button>

          {hayFiltrosActivos && (
            <button
              onClick={limpiarFiltros}
              className="flex items-center gap-1 text-red-500 hover:text-red-600 font-bold text-sm"
            >
              <X className="w-4 h-4" /> Limpiar
            </button>
          )}
        </div>

        {mostrarFiltrosAvanzados && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-gray-200">
            <div>
              <label className="text-xs font-bold text-gray-600 uppercase mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Fecha desde
              </label>
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="input-field w-full"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-600 uppercase mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Fecha hasta
              </label>
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="input-field w-full"
              />
            </div>
          </div>
        )}

        <p className="text-xs text-gray-500 font-medium">
          {compras.length} compra(s) encontrada(s)
        </p>
      </div>

      {error && (
        <div className="card bg-red-50 text-red-700 p-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5" /> {error.message}
        </div>
      )}

      {/* Tabla */}
      {loading && compras.length === 0 ? (
        <div className="card text-center py-12 text-gray-500">Cargando compras...</div>
      ) : compras.length === 0 ? (
        <div className="card text-center py-12">
          <ShoppingCart className="w-16 h-16 mx-auto text-gray-300 mb-3" />
          <p className="text-gray-700 font-bold">
            {hayFiltrosActivos ? "No hay compras con esos filtros" : "No hay compras"}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {hayFiltrosActivos
              ? "Probá limpiando algunos filtros."
              : "Registrá tu primera compra para comenzar."}
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-gray-600 uppercase text-xs">ID</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-600 uppercase text-xs">Fecha</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-600 uppercase text-xs">Proveedor</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-600 uppercase text-xs">Factura</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-600 uppercase text-xs">Estado</th>
                  <th className="px-4 py-3 text-right font-bold text-gray-600 uppercase text-xs">Items</th>
                  <th className="px-4 py-3 text-right font-bold text-gray-600 uppercase text-xs">Total</th>
                  <th className="px-4 py-3 text-right font-bold text-gray-600 uppercase text-xs">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {compras.map((c) => (
                  <tr key={c.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold">#{c.id}</td>
                    <td className="px-4 py-3">{dayjs(c.fecha).format("DD/MM/YYYY")}</td>
                    <td className="px-4 py-3 font-bold">{c.proveedor?.nombre || "—"}</td>
                    <td className="px-4 py-3 font-mono text-gray-500">{c.numeroFactura || "—"}</td>
                    <td className="px-4 py-3">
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
                    <td className="px-4 py-3 text-right">{c.detalles?.length || 0}</td>
                    <td className="px-4 py-3 text-right font-bold">Bs. {parseFloat(c.total).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => abrirDetalle(c)}
                          className="p-1.5 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                          title="Ver detalle"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {c.estado !== "anulada" && (
                          <button
                            onClick={() => handleAnular(c)}
                            className="p-1.5 text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                            title="Anular"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}
                        {c.estado !== "recibida" && (
                          <button
                            onClick={() => handleEliminar(c)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Crear */}
      <ModalCrearCompra
        open={modalCrear}
        onClose={() => setModalCrear(false)}
        onSuccess={() => {
          setModalCrear(false);
          refetch();
        }}
        proveedores={proveedores}
      />

      {/* Modal Detalle */}
      {modalDetalle && compraDetalle && (
        <ModalDetalleCompra
          compra={compraDetalle}
          onClose={() => {
            setModalDetalle(false);
            setCompraDetalle(null);
          }}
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
    yellow: "bg-yellow-50 text-yellow-700 border-yellow-200",
    purple: "bg-purple-50 text-purple-700 border-purple-200",
  };
  return (
    <div className={`rounded-xl border p-3 ${colors[color] || colors.blue}`}>
      <p className="text-xs font-bold uppercase opacity-75">{label}</p>
      <p className="text-lg font-black mt-1 truncate">{value}</p>
    </div>
  );
}

function ModalDetalleCompra({ compra, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white w-full max-w-3xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex justify-between items-center p-5 border-b border-gray-200">
          <div>
            <h3 className="text-lg font-black text-dark">Compra #{compra.id}</h3>
            <p className="text-sm text-gray-500">
              {compra.proveedor?.nombre} · {dayjs(compra.fecha).format("DD/MM/YYYY")}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-xs font-bold text-gray-500 uppercase">Factura</p>
              <p className="font-mono text-dark">{compra.numeroFactura || "—"}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-xs font-bold text-gray-500 uppercase">Estado</p>
              <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                compra.estado === "recibida"
                  ? "bg-green-100 text-green-700"
                  : compra.estado === "pendiente"
                  ? "bg-yellow-100 text-yellow-700"
                  : "bg-gray-100 text-gray-600"
              }`}>
                {compra.estado}
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-black uppercase text-gray-700 mb-2 flex items-center gap-2">
              <Package className="w-4 h-4" /> Items ({compra.detalles?.length || 0})
            </h4>
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Artículo</th>
                    <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Tipo</th>
                    <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Cantidad</th>
                    <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Precio Unit.</th>
                    <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {(compra.detalles || []).map((d) => (
                    <tr key={d.id} className="border-b border-gray-100 last:border-0">
                      <td className="px-3 py-2 font-bold">
                        {d.insumo?.nombre || d.producto?.nombre || "—"}
                      </td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          d.insumo ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"
                        }`}>
                          {d.insumo ? "insumo" : "producto"}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">{parseFloat(d.cantidad).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">Bs. {parseFloat(d.precioUnitario).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right font-bold">Bs. {parseFloat(d.subtotal).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end">
            <div className="bg-gray-50 rounded-xl p-3 min-w-[200px]">
              <div className="flex justify-between gap-6">
                <span className="text-sm font-bold text-gray-600">TOTAL:</span>
                <span className="text-lg font-black text-dark">Bs. {parseFloat(compra.total).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-gray-200 flex justify-end">
          <button onClick={onClose} className="btn-secondary">Cerrar</button>
        </div>
      </div>
    </div>
  );
}

function ModalCrearCompra({ open, onClose, onSuccess, proveedores }) {
  const [proveedorId, setProveedorId] = useState("");
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [numeroFactura, setNumeroFactura] = useState("");
  const [estado, setEstado] = useState("recibida");
  const [lineas, setLineas] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [tipoItem, setTipoItem] = useState("insumo");
  const [itemId, setItemId] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [precio, setPrecio] = useState("");

  const { data: insumosData } = useQuery(GET_INSUMOS_PARA_COMPRA, {
    fetchPolicy: "cache-and-network",
    skip: !open,
  });
  const { data: productosData } = useQuery(GET_PRODUCTOS_PARA_COMPRA, {
    fetchPolicy: "cache-and-network",
    skip: !open,
  });

  const insumos = insumosData?.insumos || [];
  const productos = productosData?.productos || [];
  const itemsDisponibles = tipoItem === "insumo" ? insumos : productos;

  const [crearCompra, { loading }] = useMutation(CREAR_COMPRA, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const agregarLinea = () => {
    setErrorMsg("");
    if (!itemId) return setErrorMsg("Selecciona un artículo.");
    if (!cantidad || parseFloat(cantidad) <= 0) return setErrorMsg("Cantidad inválida.");
    if (!precio || parseFloat(precio) < 0) return setErrorMsg("Precio inválido.");

    const item = itemsDisponibles.find((i) => i.id === itemId);
    if (!item) return setErrorMsg("Artículo no encontrado.");
    if (lineas.some((l) => l.itemId === itemId && l.tipo === tipoItem)) {
      return setErrorMsg("Ese artículo ya está en la lista.");
    }

    setLineas([
      ...lineas,
      {
        tipo: tipoItem,
        itemId,
        nombre: item.nombre,
        cantidad: parseFloat(cantidad),
        precioUnitario: parseFloat(precio),
      },
    ]);
    setItemId("");
    setCantidad("");
    setPrecio("");
  };

  const quitarLinea = (idx) => {
    setLineas(lineas.filter((_, i) => i !== idx));
  };

  const total = lineas.reduce((s, l) => s + l.cantidad * l.precioUnitario, 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!proveedorId) return setErrorMsg("Selecciona un proveedor.");
    if (lineas.length === 0) return setErrorMsg("Agrega al menos un artículo.");

    crearCompra({
      variables: {
        proveedorId,
        fecha,
        numeroFactura: numeroFactura.trim(),
        estado,
        detalles: lineas.map((l) => ({
          insumoId: l.tipo === "insumo" ? l.itemId : null,
          productoId: l.tipo === "producto" ? l.itemId : null,
          cantidad: l.cantidad,
          precioUnitario: l.precioUnitario,
        })),
      },
    });
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white w-full max-w-3xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex justify-between items-center p-5 border-b border-gray-200">
          <h3 className="text-lg font-black text-dark">Nueva Compra</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div className="bg-red-50 text-red-700 p-3 rounded-lg text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-bold text-gray-700 mb-1 block">Proveedor *</label>
              <select value={proveedorId} onChange={(e) => setProveedorId(e.target.value)} className="input-field w-full" required>
                <option value="">Seleccionar...</option>
                {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-bold text-gray-700 mb-1 block">Fecha *</label>
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="input-field w-full" required />
            </div>
            <div>
              <label className="text-sm font-bold text-gray-700 mb-1 block">Factura</label>
              <input type="text" value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} className="input-field w-full" placeholder="F-001" />
            </div>
            <div>
              <label className="text-sm font-bold text-gray-700 mb-1 block">Estado</label>
              <select value={estado} onChange={(e) => setEstado(e.target.value)} className="input-field w-full">
                <option value="pendiente">Pendiente</option>
                <option value="recibida">Recibida</option>
              </select>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-4">
            <h4 className="text-sm font-black uppercase text-gray-700 mb-3">Agregar artículo</h4>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <select value={tipoItem} onChange={(e) => { setTipoItem(e.target.value); setItemId(""); }} className="input-field">
                <option value="insumo">Insumo</option>
                <option value="producto">Producto</option>
              </select>
              <select value={itemId} onChange={(e) => {
                setItemId(e.target.value);
                const item = itemsDisponibles.find((i) => i.id === e.target.value);
                if (item) setPrecio(item.precioUnitario || "");
              }} className="input-field sm:col-span-2">
                <option value="">Artículo...</option>
                {itemsDisponibles.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
              </select>
              <input type="number" step="0.01" placeholder="Cantidad" value={cantidad} onChange={(e) => setCantidad(e.target.value)} className="input-field" />
              <input type="number" step="0.01" placeholder="Precio" value={precio} onChange={(e) => setPrecio(e.target.value)} className="input-field" />
            </div>
            <button type="button" onClick={agregarLinea} className="btn-secondary mt-2 flex items-center gap-2">
              <Plus className="w-4 h-4" /> Agregar
            </button>
          </div>

          {lineas.length > 0 && (
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Artículo</th>
                    <th className="px-3 py-2 text-left font-bold text-gray-600 uppercase text-xs">Tipo</th>
                    <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Cantidad</th>
                    <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Precio</th>
                    <th className="px-3 py-2 text-right font-bold text-gray-600 uppercase text-xs">Subtotal</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {lineas.map((l, idx) => (
                    <tr key={idx} className="border-t border-gray-100">
                      <td className="px-3 py-2 font-bold">{l.nombre}</td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          l.tipo === "insumo" ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"
                        }`}>
                          {l.tipo}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">{l.cantidad}</td>
                      <td className="px-3 py-2 text-right">Bs. {l.precioUnitario.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right font-bold">Bs. {(l.cantidad * l.precioUnitario).toFixed(2)}</td>
                      <td className="px-3 py-2">
                        <button type="button" onClick={() => quitarLinea(idx)} className="text-red-500 hover:text-red-700">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end">
            <div className="bg-gray-50 rounded-xl p-3 min-w-[200px]">
              <div className="flex justify-between gap-6">
                <span className="text-sm font-bold text-gray-600">TOTAL:</span>
                <span className="text-lg font-black text-dark">Bs. {total.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-200">
            <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? "Guardando..." : "Guardar Compra"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}