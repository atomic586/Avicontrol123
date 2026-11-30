import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  Truck, Package, CheckCircle, Clock, MapPin, User,
  Phone, Calendar, ChevronRight, AlertCircle
} from "lucide-react";
import dayjs from "dayjs";

// ============================================================
// QUERIES
// ============================================================
const GET_PEDIDOS_ENTREGA = gql`
  query GetPedidosEntrega($fecha: Date) {
    pedidos(fecha: $fecha) {
      id
      fechaPedido
      estado
      estadoEntrega
      total
      cliente {
        id
        nombres
        apellidos
        telefono
        direccion
      }
      detalles {
        id
        cantidad
        producto {
          nombre
        }
      }
    }
  }
`;

const CAMBIAR_ESTADO_ENTREGA = gql`
  mutation CambiarEstadoEntrega($id: ID!, $estadoEntrega: String!) {
    cambiarEstadoEntrega(id: $id, estadoEntrega: $estadoEntrega) {
      id
      estadoEntrega
    }
  }
`;

// ============================================================
// CONFIGURACIÓN DE ESTADOS
// ============================================================
const ESTADOS = {
  pendiente: {
    label: "Pendiente",
    icon: Clock,
    color: "text-gray-500",
    bg: "bg-gray-100",
    border: "border-gray-300",
    next: "preparando",
  },
  preparando: {
    label: "Preparando",
    icon: Package,
    color: "text-blue-500",
    bg: "bg-blue-50",
    border: "border-blue-300",
    next: "en_ruta",
  },
  en_ruta: {
    label: "En Ruta",
    icon: Truck,
    color: "text-orange-500",
    bg: "bg-orange-50",
    border: "border-orange-300",
    next: "entregado",
  },
  entregado: {
    label: "Entregado",
    icon: CheckCircle,
    color: "text-green-500",
    bg: "bg-green-50",
    border: "border-green-300",
    next: null,
  },
};

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Entregas() {
  const [fecha, setFecha] = useState(new Date().toISOString().split("T")[0]);
  const [filtroEstado, setFiltroEstado] = useState("todos");

  const { data, loading, refetch } = useQuery(GET_PEDIDOS_ENTREGA, {
    variables: { fecha },
    fetchPolicy: "cache-and-network",
  });

  const [cambiarEstado] = useMutation(CAMBIAR_ESTADO_ENTREGA, {
    onCompleted: () => refetch(),
  });

  const pedidos = data?.pedidos || [];

  const pedidosFiltrados = useMemo(() => {
    if (filtroEstado === "todos") return pedidos;
    return pedidos.filter((p) => p.estadoEntrega === filtroEstado);
  }, [pedidos, filtroEstado]);

  const conteos = {
    pendiente: pedidos.filter((p) => p.estadoEntrega === "pendiente").length,
    preparando: pedidos.filter((p) => p.estadoEntrega === "preparando").length,
    en_ruta: pedidos.filter((p) => p.estadoEntrega === "en_ruta").length,
    entregado: pedidos.filter((p) => p.estadoEntrega === "entregado").length,
  };

  const handleAvanzar = (pedido) => {
    const estadoActual = ESTADOS[pedido.estadoEntrega];
    if (!estadoActual?.next) return;
    if (
      window.confirm(
        `¿Marcar pedido de ${pedido.cliente.nombres} como "${ESTADOS[estadoActual.next].label}"?`
      )
    ) {
      cambiarEstado({
        variables: { id: pedido.id, estadoEntrega: estadoActual.next },
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-[var(--text-primary)] flex items-center gap-2">
            <Truck className="w-7 h-7 text-[var(--accent)]" />
            Reparto a Domicilio
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Gestiona las entregas del día: pendientes, en ruta y entregadas.
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--text-secondary)]" />
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            />
          </div>
          <div className="flex gap-2 ml-auto flex-wrap">
            <button
              onClick={() => setFiltroEstado("todos")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                filtroEstado === "todos"
                  ? "bg-[var(--accent)] text-[var(--accent-text)]"
                  : "bg-[var(--bg-main)] text-[var(--text-secondary)]"
              }`}
            >
              Todos ({pedidos.length})
            </button>
            {Object.entries(ESTADOS).map(([key, config]) => {
              const Icon = config.icon;
              return (
                <button
                  key={key}
                  onClick={() => setFiltroEstado(key)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    filtroEstado === key
                      ? "bg-[var(--accent)] text-[var(--accent-text)]"
                      : "bg-[var(--bg-main)] text-[var(--text-secondary)]"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {config.label} ({conteos[key]})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tablero */}
      {loading ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando entregas...</div>
      ) : pedidosFiltrados.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Truck className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="font-bold text-[var(--text-primary)]">
            {filtroEstado === "todos"
              ? "No hay pedidos para esta fecha"
              : `No hay pedidos en estado "${ESTADOS[filtroEstado]?.label}"`}
          </p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Cambia la fecha o el filtro para ver otros pedidos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {pedidosFiltrados.map((pedido) => {
            const config = ESTADOS[pedido.estadoEntrega] || ESTADOS.pendiente;
            const Icon = config.icon;
            return (
              <div
                key={pedido.id}
                className={`bg-[var(--bg-card)] rounded-2xl border-2 ${config.border} p-4 hover:shadow-md transition-shadow`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                      Pedido #{pedido.id}
                    </p>
                    <p className="font-black text-[var(--text-primary)]">
                      {pedido.cliente?.nombres} {pedido.cliente?.apellidos}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${config.bg} ${config.color}`}
                  >
                    <Icon className="w-3 h-3" />
                    {config.label}
                  </span>
                </div>

                <div className="space-y-2 text-sm mb-3">
                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <Phone className="w-3.5 h-3.5" />
                    <span>{pedido.cliente?.telefono || "—"}</span>
                  </div>

                  {pedido.cliente?.direccion ? (
                    <div className="flex items-start gap-2 p-2 bg-blue-50 border border-blue-200 rounded-lg">
                      <MapPin className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                      <span className="text-sm font-medium text-blue-900">
                        {pedido.cliente.direccion}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 p-2 bg-orange-50 border border-orange-200 rounded-lg">
                      <AlertCircle className="w-4 h-4 text-orange-600 flex-shrink-0 mt-0.5" />
                      <span className="text-sm font-medium text-orange-900">
                        Sin dirección — preguntar al cliente
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{dayjs(pedido.fechaPedido).format("DD/MM/YYYY")}</span>
                  </div>
                </div>

                <div className="mb-3 pb-3 border-t border-[var(--border-color)] pt-2">
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase mb-1">
                    Productos
                  </p>
                  <ul className="text-xs text-[var(--text-primary)] space-y-0.5">
                    {pedido.detalles.slice(0, 3).map((d) => (
                      <li key={d.id} className="flex justify-between">
                        <span className="truncate">{d.producto.nombre}</span>
                        <span className="font-bold ml-2">×{parseFloat(d.cantidad)}</span>
                      </li>
                    ))}
                    {pedido.detalles.length > 3 && (
                      <li className="text-[var(--text-secondary)] italic">
                        +{pedido.detalles.length - 3} más
                      </li>
                    )}
                  </ul>
                </div>

                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                    Total
                  </span>
                  <span className="font-black text-[var(--accent)]">
                    Bs. {parseFloat(pedido.total).toFixed(2)}
                  </span>
                </div>

                {config.next ? (
                  <button
                    onClick={() => handleAvanzar(pedido)}
                    className="w-full py-2 bg-[var(--accent)] text-[var(--accent-text)] font-bold text-sm rounded-xl hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
                  >
                    Marcar como {ESTADOS[config.next].label}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <div className="w-full py-2 bg-green-50 text-green-700 font-bold text-sm rounded-xl text-center flex items-center justify-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Completado
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}