import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { Link } from "react-router-dom";
import {
  ShoppingCart, Plus, Search, Truck, Package, CheckCircle, Clock,
  MapPin, Phone, Calendar, ChevronRight, AlertCircle, Play, Flag,
  X, User, DollarSign, ListOrdered, ArrowRight
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import dayjs from "dayjs";

// ============================================================
// QUERIES
// ============================================================
const GRANJAS_QUERY = gql`
  query GranjasParaPedidos {
    granjas { id nombre codigo }
  }
`;

const PEDIDOS_QUERY = gql`
  query Pedidos($granjaId: ID, $fecha: Date) {
    pedidos(granjaId: $granjaId, fecha: $fecha) {
      id fechaPedido estado estadoEntrega total
      cliente { id nombres apellidos dni telefono direccion }
      detalles { id cantidad producto { nombre } }
    }
  }
`;

const CLIENTES_QUERY = gql`
  query ClientesParaPedido {
    clientes { id nombres apellidos dni telefono direccion }
  }
`;

const PRODUCTOS_QUERY = gql`
  query ProductosParaPedido {
    productos(soloActivos: true) { id nombre tipo presentacion calidad precioUnitario stock }
  }
`;

const CREAR_PEDIDO = gql`
  mutation CrearPedido($clienteId: ID!, $fechaPedido: Date!, $detalles: [DetalleInput!]!) {
    crearPedido(clienteId: $clienteId, fechaPedido: $fechaPedido, detalles: $detalles) {
      id estado total
    }
  }
`;

const CAMBIAR_ESTADO_PEDIDO = gql`
  mutation CambiarEstadoPedido($id: ID!, $estado: String!) {
    cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
  }
`;

const CAMBIAR_ESTADO_ENTREGA = gql`
  mutation CambiarEstadoEntrega($id: ID!, $estadoEntrega: String!) {
    cambiarEstadoEntrega(id: $id, estadoEntrega: $estadoEntrega) { id estadoEntrega }
  }
`;

// ---- RUTAS ----
const GET_RUTAS_REPARTO = gql`
  query RutasReparto($granjaId: ID) {
    rutasReparto(granjaId: $granjaId) {
      id fecha nombre vehiculo estado totalParadas entregasCompletadas montoTotalCobrado
      puntoPartida puntoLlegada
      repartidor { id username nombres apellidos }
    }
  }
`;

const GET_PARADAS_RUTA = gql`
  query ParadasRuta($rutaId: ID!) {
    paradasRuta(rutaId: $rutaId) {
      id orden estado horaEstimada horaEntregaReal montoCobrado observaciones firmaUrl
      pedido {
        id fechaPedido total estado
        cliente { id nombres apellidos telefono direccion }
      }
    }
  }
`;

const GET_PEDIDOS_SIN_RUTA = gql`
  query PedidosSinRuta($granjaId: ID) {
    pedidosSinRuta(granjaId: $granjaId) {
      id fechaPedido total estado
      cliente { id nombres apellidos telefono direccion }
    }
  }
`;

const CREAR_RUTA = gql`
  mutation CrearRuta($fecha: Date!, $nombre: String!, $repartidorId: ID, $vehiculo: String, $puntoPartida: String, $puntoLlegada: String) {
    crearRutaReparto(fecha: $fecha, nombre: $nombre, repartidorId: $repartidorId, vehiculo: $vehiculo, puntoPartida: $puntoPartida, puntoLlegada: $puntoLlegada) {
      id nombre fecha estado
    }
  }
`;

const AGREGAR_PARADA = gql`
  mutation AgregarParada($rutaId: ID!, $pedidoId: ID!, $orden: Int) {
    agregarParadaRuta(rutaId: $rutaId, pedidoId: $pedidoId, orden: $orden) { id orden estado }
  }
`;

const INICIAR_RUTA = gql`
  mutation IniciarRuta($rutaId: ID!) {
    iniciarRuta(rutaId: $rutaId) { id estado }
  }
`;

const MARCAR_ENTREGA = gql`
  mutation MarcarEntrega($paradaId: ID!, $entregado: Boolean!, $montoCobrado: Decimal, $observaciones: String) {
    marcarEntrega(paradaId: $paradaId, entregado: $entregado, montoCobrado: $montoCobrado, observaciones: $observaciones) {
      id estado montoCobrado
    }
  }
`;

const COMPLETAR_RUTA = gql`
  mutation CompletarRuta($rutaId: ID!) {
    completarRuta(rutaId: $rutaId) { id estado }
  }
`;

// ============================================================
// CONSTANTES
// ============================================================
const ESTADOS_PEDIDO = [
  { value: "pendiente", label: "Pendiente", color: "bg-yellow-100 text-yellow-800" },
  { value: "confirmado", label: "Confirmado", color: "bg-blue-100 text-blue-800" },
  { value: "entregado", label: "Entregado", color: "bg-green-100 text-green-800" },
  { value: "anulado", label: "Anulado", color: "bg-red-100 text-red-800" },
];

const ESTADOS_ENTREGA = {
  pendiente: { label: "Pendiente", icon: Clock, color: "text-gray-500", bg: "bg-gray-100", border: "border-gray-300", next: "preparando" },
  preparando: { label: "Preparando", icon: Package, color: "text-blue-500", bg: "bg-blue-50", border: "border-blue-300", next: "en_ruta" },
  en_ruta: { label: "En Ruta", icon: Truck, color: "text-orange-500", bg: "bg-orange-50", border: "border-orange-300", next: "entregado" },
  entregado: { label: "Entregado", icon: CheckCircle, color: "text-green-500", bg: "bg-green-50", border: "border-green-300", next: null },
};

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function PedidosEntregas() {
  const { tieneRol, usuario } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);
  const puedeEditar = tieneRol(["superadmin", "admin_granja", "encargado_ventas"]);

  const [tab, setTab] = useState("pedidos");
  const [filtroGranja, setFiltroGranja] = useState("");
  const [filtroFecha, setFiltroFecha] = useState("");

  const { data: dataGranjas } = useQuery(GRANJAS_QUERY, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];

  const tabs = [
    { id: "pedidos", label: "Pedidos", icon: ShoppingCart },
    { id: "entregas", label: "Entregas", icon: Truck },
    { id: "rutas", label: "Rutas de Reparto", icon: MapPin },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-black text-[var(--text-primary)] flex items-center gap-2">
          <ShoppingCart className="w-7 h-7 text-[var(--accent)]" /> Pedidos y Entregas
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Gestiona pedidos, entregas y rutas de reparto en un solo lugar.
        </p>
      </div>

      {/* FILTROS GLOBALES */}
      <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--text-secondary)]" />
            <span className="text-xs font-bold text-[var(--text-secondary)] uppercase">Filtros:</span>
          </div>
          {esSuperadmin && (
            <select
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              value={filtroGranja}
              onChange={(e) => setFiltroGranja(e.target.value)}
            >
              <option value="">Todas las granjas</option>
              {granjas.map((g) => <option key={g.id} value={g.id}>{g.codigo} - {g.nombre}</option>)}
            </select>
          )}
          <input
            type="date"
            className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            value={filtroFecha}
            onChange={(e) => setFiltroFecha(e.target.value)}
          />
          {filtroFecha && (
            <button
              onClick={() => setFiltroFecha("")}
              className="text-xs font-bold text-[var(--accent)] hover:underline"
            >
              Limpiar fecha
            </button>
          )}
        </div>
      </div>

      {/* TABS */}
      <div className="border-b border-[var(--border-color)]">
        <nav className="flex space-x-1 overflow-x-auto">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isActive = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-5 py-3 font-bold text-sm border-b-2 transition-all whitespace-nowrap ${
                  isActive
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-gray-300"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6">
        {tab === "pedidos" && <TabPedidos granjaId={filtroGranja} fecha={filtroFecha} puedeEditar={puedeEditar} />}
        {tab === "entregas" && <TabEntregas granjaId={filtroGranja} fecha={filtroFecha} />}
        {tab === "rutas" && <TabRutas granjaId={filtroGranja} fecha={filtroFecha} />}
      </div>
    </div>
  );
}

// ============================================================
// TAB 1: PEDIDOS
// ============================================================
function TabPedidos({ granjaId, fecha, puedeEditar }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [clienteId, setClienteId] = useState("");
  const [fechaPedido, setFechaPedido] = useState(new Date().toISOString().split("T")[0]);
  const [detalles, setDetalles] = useState([{ productoId: "", cantidad: 1 }]);
  const [error, setError] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("");
  const [busqueda, setBusqueda] = useState("");

  const { data, loading, error: qError, refetch } = useQuery(PEDIDOS_QUERY, {
    variables: { granjaId: granjaId || null, fecha: fecha || null },
    fetchPolicy: "network-only",
  });
  const { data: dataClientes } = useQuery(CLIENTES_QUERY);
  const { data: dataProductos } = useQuery(PRODUCTOS_QUERY);

  const [crearPedido, { loading: creando }] = useMutation(CREAR_PEDIDO, { onCompleted: () => { setModalOpen(false); refetch(); } });
  const [cambiarEstado, { loading: cambiandoEstado }] = useMutation(CAMBIAR_ESTADO_PEDIDO, { onCompleted: () => refetch() });

  const pedidos = data?.pedidos ?? [];
  const clientes = dataClientes?.clientes ?? [];
  const productos = dataProductos?.productos ?? [];

  const pedidosFiltrados = useMemo(() => {
    return pedidos.filter((p) => {
      const coincideEstado = !estadoFiltro || p.estado === estadoFiltro;
      const nombre = `${p.cliente?.nombres ?? ""} ${p.cliente?.apellidos ?? ""}`.toLowerCase();
      const coincideBusqueda = !busqueda || nombre.includes(busqueda.toLowerCase()) || String(p.id).includes(busqueda);
      return coincideEstado && coincideBusqueda;
    });
  }, [pedidos, estadoFiltro, busqueda]);

  const abrirModal = () => {
    setClienteId("");
    setFechaPedido(new Date().toISOString().split("T")[0]);
    setDetalles([{ productoId: "", cantidad: 1 }]);
    setError("");
    setModalOpen(true);
  };

  const calcularTotal = () => {
    return detalles.reduce((acc, d) => {
      const prod = productos.find((p) => p.id === d.productoId);
      if (!prod) return acc;
      return acc + parseFloat(prod.precioUnitario) * d.cantidad;
    }, 0);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!clienteId) return setError("Selecciona un cliente");
    const validos = detalles.filter((d) => d.productoId && d.cantidad > 0);
    if (validos.length === 0) return setError("Agrega al menos un producto");
    try {
      await crearPedido({
        variables: {
          clienteId,
          fechaPedido,
          detalles: validos.map((d) => ({ productoId: d.productoId, cantidad: d.cantidad })),
        },
      });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setEstadoFiltro("")}
            className={`px-3 py-2 rounded-lg text-sm font-bold transition-colors ${estadoFiltro === "" ? "bg-[var(--accent)] text-[var(--accent-text)]" : "bg-[var(--bg-main)] text-[var(--text-secondary)]"}`}
          >
            Todos ({pedidos.length})
          </button>
          {ESTADOS_PEDIDO.map((e) => (
            <button
              key={e.value}
              onClick={() => setEstadoFiltro(e.value)}
              className={`px-3 py-2 rounded-lg text-sm font-bold transition-colors ${estadoFiltro === e.value ? "bg-[var(--accent)] text-[var(--accent-text)]" : "bg-[var(--bg-main)] text-[var(--text-secondary)]"}`}
            >
              {e.label} ({pedidos.filter((p) => p.estado === e.value).length})
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="w-full bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl pl-9 pr-3 py-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              placeholder="Buscar por cliente o ID..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          {puedeEditar && (
            <button onClick={abrirModal} className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2 rounded-xl font-bold text-sm hover:opacity-90 transition-all whitespace-nowrap">
              <Plus className="w-4 h-4" /> Nuevo
            </button>
          )}
        </div>
      </div>

      {qError && <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200">{qError.message}</div>}

      {loading ? (
        <div className="p-12 text-center text-[var(--text-secondary)]">Cargando pedidos...</div>
      ) : pedidosFiltrados.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <ShoppingCart className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay pedidos</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Crea tu primer pedido para verlo aquí.</p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-main)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Cliente</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Productos</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Estado</th>
                  <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Total</th>
                  <th className="px-4 py-3 text-center font-bold text-[var(--text-secondary)] uppercase text-xs">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {pedidosFiltrados.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--bg-secondary)]/50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[var(--text-primary)]">{p.cliente?.nombres} {p.cliente?.apellidos}</p>
                      <p className="text-xs text-[var(--text-secondary)]">CI: {p.cliente?.dni || "—"}</p>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{dayjs(p.fechaPedido).format("DD/MM/YYYY")}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {p.detalles?.slice(0, 2).map((d) => (
                        <p key={d.id} className="text-xs truncate max-w-[150px]">{d.producto?.nombre} ×{parseFloat(d.cantidad)}</p>
                      ))}
                      {p.detalles?.length > 2 && <p className="text-xs text-[var(--text-secondary)] italic">+{p.detalles.length - 2} más</p>}
                    </td>
                    <td className="px-4 py-3">
                      {puedeEditar ? (
                        <select
                          className={`px-2 py-1 rounded-lg text-xs font-bold border-0 outline-none cursor-pointer ${ESTADOS_PEDIDO.find((e) => e.value === p.estado)?.color || "bg-gray-100 text-gray-700"}`}
                          value={p.estado}
                          disabled={cambiandoEstado}
                          onChange={(e) => cambiarEstado({ variables: { id: p.id, estado: e.target.value } })}
                        >
                          {ESTADOS_PEDIDO.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
                        </select>
                      ) : (
                        <span className={`px-2 py-1 rounded-lg text-xs font-bold ${ESTADOS_PEDIDO.find((e) => e.value === p.estado)?.color || "bg-gray-100 text-gray-700"}`}>
                          {ESTADOS_PEDIDO.find((e) => e.value === p.estado)?.label || p.estado}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-[var(--accent)]">Bs. {parseFloat(p.total).toFixed(2)}</td>
                    <td className="px-4 py-3 text-center">
                      <Link to={`/pedidos/${p.id}`} className="text-xs font-bold text-[var(--accent)] hover:underline">
                        Ver detalle
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL NUEVO PEDIDO */}
      {modalOpen && (
        <Modal onClose={() => setModalOpen(false)} title="Nuevo Pedido">
          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="Cliente *">
              <select className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm" value={clienteId} onChange={(e) => setClienteId(e.target.value)} required>
                <option value="">Selecciona un cliente</option>
                {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombres} {c.apellidos} — {c.dni}</option>)}
              </select>
            </Field>
            <Field label="Fecha *">
              <input type="date" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm" value={fechaPedido} onChange={(e) => setFechaPedido(e.target.value)} required />
            </Field>
            <Field label="Productos *">
              <div className="space-y-2">
                {detalles.map((d, idx) => (
                  <div key={idx} className="flex gap-2">
                    <select className="flex-1 px-3 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm" value={d.productoId} onChange={(e) => { const copia = [...detalles]; copia[idx].productoId = e.target.value; setDetalles(copia); }}>
                      <option value="">Producto</option>
                      {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre} — Bs. {parseFloat(p.precioUnitario).toFixed(2)}</option>)}
                    </select>
                    <input type="number" className="w-20 px-2 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm text-center" value={d.cantidad} onChange={(e) => { const copia = [...detalles]; copia[idx].cantidad = parseInt(e.target.value) || 1; setDetalles(copia); }} min="1" />
                    {detalles.length > 1 && <button type="button" onClick={() => setDetalles(detalles.filter((_, i) => i !== idx))} className="text-red-500 px-1"><X className="w-4 h-4" /></button>}
                  </div>
                ))}
                <button type="button" onClick={() => setDetalles([...detalles, { productoId: "", cantidad: 1 }])} className="text-[var(--accent)] text-sm font-bold hover:underline">+ Agregar producto</button>
              </div>
            </Field>
            <div className="bg-[var(--accent)]/10 p-4 rounded-xl border border-[var(--accent)]/20">
              <p className="text-xs font-bold text-[var(--accent)] uppercase">Total</p>
              <p className="text-2xl font-black text-[var(--accent)]">Bs. {calcularTotal().toFixed(2)}</p>
            </div>
            {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-200">{error}</div>}
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 bg-[var(--bg-secondary)] text-[var(--text-primary)] rounded-xl font-bold text-sm">Cancelar</button>
              <button type="submit" disabled={creando} className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-text)] rounded-xl font-bold text-sm disabled:opacity-50">{creando ? "Guardando..." : "Crear Pedido"}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// TAB 2: ENTREGAS (KANBAN)
// ============================================================
function TabEntregas({ granjaId, fecha }) {
  const { data, loading, refetch } = useQuery(PEDIDOS_QUERY, {
    variables: { granjaId: granjaId || null, fecha: fecha || null },
    fetchPolicy: "network-only",
  });
  const [cambiarEstado] = useMutation(CAMBIAR_ESTADO_ENTREGA, { onCompleted: () => refetch() });

  const pedidos = data?.pedidos ?? [];

  const pedidosPorEstado = useMemo(() => {
    const agrupados = {};
    Object.keys(ESTADOS_ENTREGA).forEach((estado) => {
      agrupados[estado] = pedidos.filter((p) => p.estadoEntrega === estado);
    });
    return agrupados;
  }, [pedidos]);

  const handleAvanzar = (pedido) => {
    const config = ESTADOS_ENTREGA[pedido.estadoEntrega];
    if (!config?.next) return;
    if (window.confirm(`¿Marcar pedido de ${pedido.cliente?.nombres} como "${ESTADOS_ENTREGA[config.next].label}"?`)) {
      cambiarEstado({ variables: { id: pedido.id, estadoEntrega: config.next } });
    }
  };

  if (loading) return <div className="p-12 text-center text-[var(--text-secondary)]">Cargando entregas...</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {Object.entries(ESTADOS_ENTREGA).map(([key, config]) => {
          const Icon = config.icon;
          const pedidosEstado = pedidosPorEstado[key] || [];
          return (
            <div key={key} className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] p-4">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--border-color)]">
                <div className="flex items-center gap-2">
                  <Icon className={`w-5 h-5 ${config.color}`} />
                  <h3 className="font-black text-[var(--text-primary)]">{config.label}</h3>
                </div>
                <span className={`px-2 py-1 rounded-lg text-xs font-bold ${config.bg} ${config.color}`}>{pedidosEstado.length}</span>
              </div>
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                {pedidosEstado.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)] text-center py-4 italic">Sin pedidos</p>
                ) : (
                  pedidosEstado.map((pedido) => (
                    <div key={pedido.id} className={`bg-[var(--bg-main)] rounded-xl border-2 ${config.border} p-3`}>
                      <div className="flex justify-between items-start mb-2">
                        <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">#{pedido.id}</p>
                        <span className="text-sm font-black text-[var(--accent)]">Bs. {parseFloat(pedido.total).toFixed(2)}</span>
                      </div>
                      <p className="font-bold text-sm text-[var(--text-primary)] truncate">{pedido.cliente?.nombres} {pedido.cliente?.apellidos}</p>
                      <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] mt-1">
                        <Phone className="w-3 h-3" /> {pedido.cliente?.telefono || "—"}
                      </div>
                      {pedido.cliente?.direccion ? (
                        <div className="flex items-start gap-1.5 mt-2 p-1.5 bg-blue-50 rounded-lg">
                          <MapPin className="w-3 h-3 text-blue-600 mt-0.5 shrink-0" />
                          <span className="text-xs text-blue-900 line-clamp-2">{pedido.cliente.direccion}</span>
                        </div>
                      ) : (
                        <div className="flex items-start gap-1.5 mt-2 p-1.5 bg-orange-50 rounded-lg">
                          <AlertCircle className="w-3 h-3 text-orange-600 mt-0.5 shrink-0" />
                          <span className="text-xs text-orange-900">Sin dirección</span>
                        </div>
                      )}
                      {config.next && (
                        <button
                          onClick={() => handleAvanzar(pedido)}
                          className="mt-3 w-full py-1.5 bg-[var(--accent)] text-[var(--accent-text)] text-xs font-bold rounded-lg hover:opacity-90 flex items-center justify-center gap-1"
                        >
                          {ESTADOS_ENTREGA[config.next].label} <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// TAB 3: RUTAS
// ============================================================
function TabRutas({ granjaId, fecha }) {
  const { data, loading, error, refetch } = useQuery(GET_RUTAS_REPARTO, {
    variables: { granjaId: granjaId || null },
    fetchPolicy: "network-only",
  });
  const [modalCrear, setModalCrear] = useState(false);
  const [rutaAbierta, setRutaAbierta] = useState(null);

  const rutas = data?.rutasReparto ?? [];

  // Filtrar por fecha si está seteada
  const rutasFiltradas = fecha ? rutas.filter((r) => r.fecha === fecha) : rutas;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-black text-[var(--text-primary)]">Rutas de Reparto</h3>
          <p className="text-sm text-[var(--text-secondary)]">{rutasFiltradas.length} rutas registradas</p>
        </div>
        <button onClick={() => setModalCrear(true)} className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2 rounded-xl font-bold text-sm hover:opacity-90">
          <Plus className="w-4 h-4" /> Nueva Ruta
        </button>
      </div>

      {error && <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200">{error.message}</div>}

      {loading ? (
        <div className="p-12 text-center text-[var(--text-secondary)]">Cargando rutas...</div>
      ) : rutasFiltradas.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <MapPin className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay rutas creadas</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Crea tu primera ruta de reparto.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {rutasFiltradas.map((ruta) => (
            <div key={ruta.id} className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] p-4 hover:shadow-lg transition-shadow">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h4 className="font-black text-[var(--text-primary)]">{ruta.nombre}</h4>
                  <p className="text-xs text-[var(--text-secondary)]">{dayjs(ruta.fecha).format("DD/MM/YYYY")}</p>
                </div>
                <span className={`px-2 py-1 rounded-lg text-xs font-bold ${
                  ruta.estado === "completada" ? "bg-green-100 text-green-700" :
                  ruta.estado === "en_curso" ? "bg-yellow-100 text-yellow-700" :
                  "bg-gray-100 text-gray-600"
                }`}>
                  {ruta.estado}
                </span>
              </div>
              <div className="space-y-1.5 text-sm mb-3">
                <p className="text-[var(--text-secondary)] flex items-center gap-2">
                  <User className="w-3.5 h-3.5" /> {ruta.repartidor?.nombres || "Sin asignar"}
                </p>
                <p className="text-[var(--text-secondary)] flex items-center gap-2">
                  <Truck className="w-3.5 h-3.5" /> {ruta.vehiculo || "Sin vehículo"}
                </p>
                <p className="text-[var(--text-secondary)] flex items-center gap-2">
                  <ListOrdered className="w-3.5 h-3.5" /> {ruta.entregasCompletadas}/{ruta.totalParadas} entregas
                </p>
                <p className="text-[var(--accent)] font-black flex items-center gap-2">
                  <DollarSign className="w-3.5 h-3.5" /> Bs. {parseFloat(ruta.montoTotalCobrado || 0).toFixed(2)}
                </p>
              </div>
              <button onClick={() => setRutaAbierta(ruta)} className="w-full py-2 bg-[var(--accent)] text-[var(--accent-text)] rounded-xl font-bold text-sm hover:opacity-90 flex items-center justify-center gap-2">
                Ver paradas <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {modalCrear && <ModalCrearRuta onClose={() => setModalCrear(false)} onCreated={() => { refetch(); setModalCrear(false); }} />}
      {rutaAbierta && <ModalRuta ruta={rutaAbierta} onClose={() => setRutaAbierta(null)} onChanged={refetch} />}
    </div>
  );
}

// ============================================================
// MODAL CREAR RUTA (con ubicación)
// ============================================================
function ModalCrearRuta({ onClose, onCreated }) {
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [nombre, setNombre] = useState("");
  const [vehiculo, setVehiculo] = useState("");
  const [puntoPartida, setPuntoPartida] = useState("");
  const [puntoLlegada, setPuntoLlegada] = useState("");
  const [error, setError] = useState("");
  const [crear, { loading }] = useMutation(CREAR_RUTA, { onCompleted: onCreated, onError: (e) => setError(e.message) });

  return (
    <Modal onClose={onClose} title="Nueva Ruta de Reparto">
      <div className="space-y-4">
        <Field label="Fecha *"><input type="date" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
        <Field label="Nombre *"><input className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Ruta Norte" /></Field>
        <Field label="Vehículo"><input className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm" value={vehiculo} onChange={(e) => setVehiculo(e.target.value)} placeholder="Ej: Camión 1234ABC" /></Field>
        
        {/* 📍 CAMPOS DE UBICACIÓN */}
        <Field label="Punto de Partida">
          <input className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm" value={puntoPartida} onChange={(e) => setPuntoPartida(e.target.value)} placeholder="Ej: Granja Central" />
        </Field>
        <Field label="Punto de Llegada">
          <input className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm" value={puntoLlegada} onChange={(e) => setPuntoLlegada(e.target.value)} placeholder="Ej: Centro de Distribución" />
        </Field>

        {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-200">{error}</div>}
        <button onClick={() => crear({ variables: { fecha, nombre, vehiculo, puntoPartida, puntoLlegada } })} disabled={loading || !nombre} className="w-full py-2.5 bg-[var(--accent)] text-[var(--accent-text)] rounded-xl font-bold text-sm disabled:opacity-50">
          {loading ? "Creando..." : "Crear Ruta"}
        </button>
      </div>
    </Modal>
  );
}

// ============================================================
// MODAL RUTA (DETALLE + ASIGNAR PEDIDOS)
// ============================================================
function ModalRuta({ ruta, onClose, onChanged }) {
  const { data, loading, refetch } = useQuery(GET_PARADAS_RUTA, { variables: { rutaId: ruta.id }, fetchPolicy: "network-only" });
  const { data: dataSinRuta, refetch: refetchSinRuta } = useQuery(GET_PEDIDOS_SIN_RUTA, { fetchPolicy: "network-only" });
  const [showAsignar, setShowAsignar] = useState(false);

  const [iniciar] = useMutation(INICIAR_RUTA, { onCompleted: () => { refetch(); onChanged(); } });
  const [completar] = useMutation(COMPLETAR_RUTA, { onCompleted: () => { refetch(); onChanged(); } });
  const [marcar] = useMutation(MARCAR_ENTREGA, { onCompleted: () => { refetch(); onChanged(); } });
  const [agregarParada] = useMutation(AGREGAR_PARADA, { onCompleted: () => { refetch(); refetchSinRuta(); } });

  const paradas = data?.paradasRuta || [];
  const pedidosSinRuta = dataSinRuta?.pedidosSinRuta || [];

  return (
    <Modal onClose={onClose} title={`Ruta: ${ruta.nombre}`} ancho="max-w-2xl">
      <div className="space-y-4">
        <div className="flex gap-2">
          {ruta.estado === "planificada" && (
            <button onClick={() => iniciar({ variables: { rutaId: ruta.id } })} className="flex-1 py-2 bg-[var(--accent)] text-[var(--accent-text)] rounded-xl font-bold text-sm flex items-center justify-center gap-2">
              <Play className="w-4 h-4" /> Iniciar Ruta
            </button>
          )}
          {ruta.estado === "en_curso" && (
            <button onClick={() => completar({ variables: { rutaId: ruta.id } })} className="flex-1 py-2 bg-green-600 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2">
              <Flag className="w-4 h-4" /> Completar Ruta
            </button>
          )}
          {ruta.estado === "planificada" && (
            <button onClick={() => setShowAsignar(!showAsignar)} className="flex-1 py-2 bg-[var(--bg-secondary)] text-[var(--text-primary)] rounded-xl font-bold text-sm flex items-center justify-center gap-2">
              <Plus className="w-4 h-4" /> Asignar Pedidos
            </button>
          )}
        </div>

        {showAsignar && (
          <div className="bg-[var(--bg-main)] p-3 rounded-xl border border-[var(--border-color)] space-y-2 max-h-60 overflow-y-auto">
            <p className="text-xs font-bold text-[var(--text-secondary)] uppercase mb-2">Pedidos sin ruta</p>
            {pedidosSinRuta.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] text-center py-2">No hay pedidos pendientes.</p>
            ) : (
              pedidosSinRuta.map((p) => (
                <div key={p.id} className="flex justify-between items-center p-2 bg-[var(--bg-card)] rounded-lg">
                  <div>
                    <p className="text-sm font-bold">#{p.id} — {p.cliente?.nombres} {p.cliente?.apellidos}</p>
                    <p className="text-xs text-[var(--text-secondary)]">Bs. {parseFloat(p.total).toFixed(2)}</p>
                  </div>
                  <button onClick={() => agregarParada({ variables: { rutaId: ruta.id, pedidoId: p.id, orden: paradas.length + 1 } })} className="px-3 py-1 bg-[var(--accent)] text-[var(--accent-text)] rounded-lg text-xs font-bold">
                    + Agregar
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {loading ? (
          <p className="text-center text-[var(--text-secondary)]">Cargando paradas...</p>
        ) : paradas.length === 0 ? (
          <p className="text-center text-[var(--text-secondary)] py-4">Esta ruta no tiene paradas.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {paradas.map((p) => (
              <div key={p.id} className="bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)] p-3">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="font-bold text-sm text-[var(--text-primary)]">#{p.orden} — Pedido #{p.pedido.id}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{p.pedido.cliente?.nombres} {p.pedido.cliente?.apellidos}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{p.pedido.cliente?.direccion || "Sin dirección"}</p>
                    <p className="text-xs text-[var(--text-secondary)]">Tel: {p.pedido.cliente?.telefono}</p>
                  </div>
                  <span className="text-sm font-bold text-[var(--accent)]">Bs. {parseFloat(p.pedido.total).toFixed(2)}</span>
                </div>
                {ruta.estado === "en_curso" && p.estado === "en_ruta" && (
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => marcar({ variables: { paradaId: p.id, entregado: true, montoCobrado: p.pedido.total } })} className="flex-1 py-1.5 bg-green-600 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1">
                      <CheckCircle className="w-3 h-3" /> Entregado
                    </button>
                    <button onClick={() => marcar({ variables: { paradaId: p.id, entregado: false } })} className="flex-1 py-1.5 bg-red-600 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1">
                      <X className="w-3 h-3" /> Fallido
                    </button>
                  </div>
                )}
                {p.estado === "entregado" && <p className="text-green-600 text-xs font-bold mt-1">✅ Entregado · Bs. {parseFloat(p.montoCobrado || 0).toFixed(2)}</p>}
                {p.estado === "fallido" && <p className="text-red-600 text-xs font-bold mt-1">❌ Fallido</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================
function Modal({ children, onClose, title, ancho = "max-w-md" }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-[var(--bg-card)] w-full ${ancho} rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]`}>
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)] bg-[var(--bg-main)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">{title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg"><X className="w-5 h-5 text-[var(--text-secondary)]" /></button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">{label}</label>
      {children}
    </div>
  );
}