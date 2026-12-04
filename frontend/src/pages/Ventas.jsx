import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  DollarSign, Plus, Search, Filter, Calendar, CreditCard,
  TrendingUp, ShoppingCart, ChevronLeft, ChevronRight,
  X, AlertCircle, CheckCircle2, User, Package, Printer,
  Eye, Layers, Zap, FileText
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";

// ============================================================
// QUERIES
// ============================================================
const GRANJAS_QUERY = gql`
  query GranjasParaVentas {
    granjas { id nombre codigo }
  }
`;

const VENTAS_QUERY = gql`
  query GetVentas($granjaId: ID, $fechaDesde: Date, $fechaHasta: Date) {
    ventas(granjaId: $granjaId, fechaDesde: $fechaDesde, fechaHasta: $fechaHasta) {
      id
      fecha
      montoTotal
      formaPago
      pedido {
        id
        total
        fechaPedido
        cliente { nombres apellidos dni telefono direccion }
        detalles {
          id
          cantidad
          precioUnitario
          subtotal
          producto { id nombre tipo presentacion calidad }
        }
      }
    }
  }
`;

const PEDIDOS_COBRABLES_QUERY = gql`
  query PedidosCobrables($granjaId: ID) {
    pedidos(granjaId: $granjaId) {
      id
      estado
      total
      fechaPedido
      cliente { nombres apellidos dni }
      detalles { id cantidad producto { nombre tipo } }
    }
  }
`;

const CLIENTES_QUERY = gql`
  query ClientesParaVenta {
    clientes { id nombres apellidos dni }
  }
`;

const PRODUCTOS_QUERY = gql`
  query ProductosParaVenta {
    productos(soloActivos: true) {
      id nombre tipo presentacion calidad precioUnitario stock
    }
  }
`;

const REGISTRAR_VENTA = gql`
  mutation RegistrarVenta($pedidoId: ID!, $formaPago: String!, $fecha: Date!) {
    registrarVenta(pedidoId: $pedidoId, formaPago: $formaPago, fecha: $fecha) {
      id montoTotal formaPago fecha
    }
  }
`;

// Venta directa (sin pedido previo)
const VENTA_DIRECTA = gql`
  mutation VentaDirecta(
    $clienteId: ID!
    $fecha: Date!
    $formaPago: String!
    $detalles: [DetalleInput!]!
  ) {
    crearPedido(
      clienteId: $clienteId
      fechaPedido: $fecha
      detalles: $detalles
    ) {
      id
      total
      estado
    }
  }
`;

// ============================================================
// CONSTANTES
// ============================================================
const FORMAS_PAGO = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "qr", label: "QR" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "credito", label: "Crédito" },
];

const TIPOS_PRODUCTO = [
  { value: "todos", label: "Todos los productos" },
  { value: "huevo", label: "Huevos" },
  { value: "abono", label: "Abono" },
  { value: "ave", label: "Aves" },
  { value: "carne", label: "Carne" },
  { value: "otro", label: "Otros" },
];

const POR_PAGINA = 10;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Ventas() {
  const { tieneRol } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);
  const puedeRegistrar = tieneRol(["superadmin", "admin_granja", "encargado_ventas"]);

  // Filtros
  const [filtroGranja, setFiltroGranja] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [filtroFormaPago, setFiltroFormaPago] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);

  // Modales
  const [modalVenta, setModalVenta] = useState(false);
  const [modalDirecta, setModalDirecta] = useState(false);
  const [modalDetalle, setModalDetalle] = useState(null);
  const [error, setError] = useState("");

  // Venta desde pedido
  const [pedidoId, setPedidoId] = useState("");
  const [formaPago, setFormaPago] = useState("efectivo");
  const [fecha, setFecha] = useState(new Date().toISOString().split("T")[0]);

  // Venta directa
  const [clienteId, setClienteId] = useState("");
  const [directaFecha, setDirectaFecha] = useState(new Date().toISOString().split("T")[0]);
  const [directaFormaPago, setDirectaFormaPago] = useState("efectivo");
  const [directaDetalles, setDirectaDetalles] = useState([{ productoId: "", cantidad: 1 }]);

  // Queries
  const { data: dataGranjas } = useQuery(GRANJAS_QUERY, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];

  const { data, loading, error: qError, refetch } = useQuery(VENTAS_QUERY, {
    variables: {
      granjaId: filtroGranja || null,
      fechaDesde: fechaDesde || null,
      fechaHasta: fechaHasta || null,
    },
    fetchPolicy: "network-only",
  });

  const { data: dataPedidos } = useQuery(PEDIDOS_COBRABLES_QUERY, {
    variables: { granjaId: filtroGranja || null },
    fetchPolicy: "network-only",
  });

  const { data: dataClientes } = useQuery(CLIENTES_QUERY);
  const { data: dataProductos } = useQuery(PRODUCTOS_QUERY);

  const [registrarVenta, { loading: guardando }] = useMutation(REGISTRAR_VENTA);
  const [ventaDirecta, { loading: guardandoDirecta }] = useMutation(VENTA_DIRECTA);

  const ventas = data?.ventas ?? [];
  const pedidosCobrables = (dataPedidos?.pedidos ?? []).filter(
    (p) => p.estado !== "entregado" && p.estado !== "anulado"
  );
  const clientes = dataClientes?.clientes ?? [];
  const productos = dataProductos?.productos ?? [];
  const pedidoSeleccionado = pedidosCobrables.find((p) => p.id === pedidoId);

  // Filtros locales (tipo de producto + forma de pago + búsqueda)
  const ventasFiltradas = useMemo(() => {
    return ventas.filter((v) => {
      const coincideFormaPago = !filtroFormaPago || v.formaPago === filtroFormaPago;

      const tiposProductos = (v.pedido?.detalles ?? []).map((d) => d.producto?.tipo);
      const coincideTipo = filtroTipo === "todos" || tiposProductos.includes(filtroTipo);

      const nombreCliente = `${v.pedido?.cliente?.nombres ?? ""} ${v.pedido?.cliente?.apellidos ?? ""}`.toLowerCase();
      const coincideBusqueda = !busqueda ||
        nombreCliente.includes(busqueda.toLowerCase()) ||
        String(v.pedido?.id).includes(busqueda) ||
        (v.pedido?.cliente?.dni ?? "").includes(busqueda);

      return coincideFormaPago && coincideTipo && coincideBusqueda;
    });
  }, [ventas, filtroFormaPago, filtroTipo, busqueda]);

  // Paginación
  const totalPaginas = Math.ceil(ventasFiltradas.length / POR_PAGINA);
  const inicio = (pagina - 1) * POR_PAGINA;
  const paginadas = ventasFiltradas.slice(inicio, inicio + POR_PAGINA);

  // Resumen
  const ingresosTotales = ventasFiltradas.reduce((a, v) => a + parseFloat(v.montoTotal), 0);
  const ticketPromedio = ventasFiltradas.length > 0 ? ingresosTotales / ventasFiltradas.length : 0;

  // Handlers
  const onSubmitVenta = async (e) => {
    e.preventDefault();
    setError("");
    if (!pedidoId) return setError("Selecciona un pedido.");
    try {
      await registrarVenta({ variables: { pedidoId, formaPago, fecha } });
      setModalVenta(false);
      setPedidoId("");
      refetch();
    } catch (err) {
      setError(err.message);
    }
  };

  const onSubmitDirecta = async (e) => {
    e.preventDefault();
    setError("");
    if (!clienteId) return setError("Selecciona un cliente.");
    const validos = directaDetalles.filter((d) => d.productoId && d.cantidad > 0);
    if (validos.length === 0) return setError("Agrega al menos un producto.");

    try {
      const res = await ventaDirecta({
        variables: {
          clienteId,
          fecha: directaFecha,
          formaPago: directaFormaPago,
          detalles: validos.map((d) => ({ productoId: d.productoId, cantidad: d.cantidad })),
        },
      });
      // Después de crear el pedido, registrar la venta
      await registrarVenta({
        variables: {
          pedidoId: res.data.crearPedido.id,
          formaPago: directaFormaPago,
          fecha: directaFecha,
        },
      });
      setModalDirecta(false);
      setClienteId("");
      setDirectaDetalles([{ productoId: "", cantidad: 1 }]);
      refetch();
    } catch (err) {
      setError(err.message);
    }
  };

  const cambiarFiltro = (setter, valor) => {
    setter(valor);
    setPagina(1);
  };

  const calcularTotalDirecta = () => {
    return directaDetalles.reduce((acc, d) => {
      const prod = productos.find((p) => p.id === d.productoId);
      if (!prod) return acc;
      return acc + parseFloat(prod.precioUnitario) * d.cantidad;
    }, 0);
  };

  // Generar HTML del recibo
  const generarReciboHTML = (venta) => {
    const pedido = venta.pedido;
    const cliente = pedido?.cliente;
    const detalles = pedido?.detalles ?? [];

    return `
      <html>
        <head>
          <title>Recibo Venta #${venta.id}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 40px; max-width: 600px; margin: 0 auto; }
            h1 { color: #333; border-bottom: 2px solid #333; padding-bottom: 10px; }
            .header { display: flex; justify-content: space-between; margin-bottom: 20px; }
            .info { margin: 10px 0; }
            .label { color: #666; font-size: 12px; text-transform: uppercase; }
            .value { font-weight: bold; font-size: 14px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background: #f5f5f5; }
            .total { font-size: 18px; font-weight: bold; text-align: right; margin-top: 20px; }
            .footer { margin-top: 40px; text-align: center; font-size: 12px; color: #999; }
          </style>
        </head>
        <body>
          <h1>Recibo de Venta</h1>
          <div class="header">
            <div><div class="label">Recibo N°</div><div class="value">VENTA-${String(venta.id).padStart(6, "0")}</div></div>
            <div><div class="label">Fecha</div><div class="value">${new Date(venta.fecha).toLocaleDateString("es-BO")}</div></div>
          </div>
          <div class="info"><div class="label">Cliente</div><div class="value">${cliente?.nombres || ""} ${cliente?.apellidos || ""}</div></div>
          <div class="info"><div class="label">DNI</div><div class="value">${cliente?.dni || "—"}</div></div>
          <div class="info"><div class="label">Forma de Pago</div><div class="value">${venta.formaPago}</div></div>
          <table>
            <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Subtotal</th></tr></thead>
            <tbody>
              ${detalles.map((d) => `
                <tr>
                  <td>${d.producto?.nombre || ""}</td>
                  <td>${parseFloat(d.cantidad)}</td>
                  <td>Bs. ${parseFloat(d.precioUnitario).toFixed(2)}</td>
                  <td>Bs. ${parseFloat(d.subtotal).toFixed(2)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
          <div class="total">Total: Bs. ${parseFloat(venta.montoTotal).toFixed(2)}</div>
          <div class="footer">Gracias por su compra</div>
        </body>
      </html>
    `;
  };

  const imprimirRecibo = (venta) => {
    const win = window.open("", "_blank");
    win.document.write(generarReciboHTML(venta));
    win.document.close();
    win.print();
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div>
        <h1 className="text-2xl md:text-3xl font-black text-[var(--text-primary)] flex items-center gap-2">
          <DollarSign className="w-7 h-7 text-[var(--accent)]" /> Ventas
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Cobra pedidos, registra ventas directas y consulta el historial.
        </p>
      </div>

      {/* FILTROS */}
      <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[var(--text-secondary)]" />
            <span className="text-xs font-bold text-[var(--text-secondary)] uppercase">Filtros:</span>
          </div>
          {esSuperadmin && (
            <select
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              value={filtroGranja}
              onChange={(e) => cambiarFiltro(setFiltroGranja, e.target.value)}
            >
              <option value="">Todas las granjas</option>
              {granjas.map((g) => <option key={g.id} value={g.id}>{g.codigo} - {g.nombre}</option>)}
            </select>
          )}
          <select
            className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            value={filtroTipo}
            onChange={(e) => cambiarFiltro(setFiltroTipo, e.target.value)}
          >
            {TIPOS_PRODUCTO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <select
            className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            value={filtroFormaPago}
            onChange={(e) => cambiarFiltro(setFiltroFormaPago, e.target.value)}
          >
            <option value="">Todas las formas de pago</option>
            {FORMAS_PAGO.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--text-secondary)]" />
            <input
              type="date"
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              value={fechaDesde}
              onChange={(e) => cambiarFiltro(setFechaDesde, e.target.value)}
            />
            <span className="text-xs text-[var(--text-secondary)]">a</span>
            <input
              type="date"
              className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              value={fechaHasta}
              onChange={(e) => cambiarFiltro(setFechaHasta, e.target.value)}
            />
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="w-full bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl pl-9 pr-3 py-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              placeholder="Buscar por cliente, DNI o pedido..."
              value={busqueda}
              onChange={(e) => cambiarFiltro(setBusqueda, e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* BOTONES DE ACCIÓN */}
      {puedeRegistrar && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setModalVenta(true)}
            className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2 rounded-xl font-bold text-sm hover:opacity-90"
          >
            <FileText className="w-4 h-4" /> Cobrar Pedido
          </button>
          <button
            onClick={() => setModalDirecta(true)}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-xl font-bold text-sm hover:bg-green-700"
          >
            <Zap className="w-4 h-4" /> Venta Directa
          </button>
        </div>
      )}

      {/* ERROR */}
      {qError && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200">
          <p className="font-bold mb-1">Error al cargar ventas:</p>
          <p className="text-sm font-mono bg-white p-2 rounded border border-red-200">{qError.message}</p>
        </div>
      )}

      {/* TARJETAS DE RESUMEN */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Ingresos Totales</p>
          </div>
          <p className="text-3xl font-black text-[var(--accent)]">
            Bs. {ingresosTotales.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Total Ventas</p>
          </div>
          <p className="text-3xl font-black text-[var(--text-primary)]">{ventasFiltradas.length}</p>
        </div>
        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-green-500/10 text-green-500 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Ticket Promedio</p>
          </div>
          <p className="text-3xl font-black text-green-600">
            Bs. {ticketPromedio.toLocaleString("es-BO", { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* TABLA */}
      {loading ? (
        <div className="p-12 text-center text-[var(--text-secondary)]">Cargando ventas...</div>
      ) : ventasFiltradas.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <DollarSign className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay ventas registradas</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {busqueda ? "No se encontraron ventas con esa búsqueda." : "Registra tu primera venta para verla aquí."}
          </p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-main)] border-b border-[var(--border-color)] sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Pedido</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Cliente</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Productos</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Pago</th>
                  <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Monto</th>
                  <th className="px-4 py-3 text-center font-bold text-[var(--text-secondary)] uppercase text-xs">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {paginadas.map((v) => (
                  <tr key={v.id} className="hover:bg-[var(--bg-secondary)]/50 transition-colors">
                    <td className="px-4 py-3 font-bold text-[var(--text-primary)]">#{v.pedido?.id}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[var(--text-primary)]">
                        {v.pedido?.cliente?.nombres} {v.pedido?.cliente?.apellidos}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">CI: {v.pedido?.cliente?.dni || "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(v.pedido?.detalles ?? []).slice(0, 2).map((d) => (
                          <span key={d.id} className="text-xs px-2 py-0.5 rounded bg-[var(--bg-main)] text-[var(--text-secondary)]">
                            {d.producto?.nombre}
                          </span>
                        ))}
                        {(v.pedido?.detalles ?? []).length > 2 && (
                          <span className="text-xs px-2 py-0.5 rounded bg-[var(--bg-main)] text-[var(--text-secondary)]">
                            +{v.pedido.detalles.length - 2}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {new Date(v.fecha).toLocaleDateString("es-BO")}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded-lg text-xs font-bold bg-[var(--bg-main)] text-[var(--text-secondary)] capitalize">
                        {v.formaPago}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-black text-[var(--accent)]">
                      Bs. {parseFloat(v.montoTotal).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <button
                        onClick={() => setModalDetalle(v)}
                        className="text-[var(--accent)] hover:bg-[var(--accent)]/10 p-2 rounded-lg transition-colors mr-1"
                        title="Ver detalle"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => imprimirRecibo(v)}
                        className="text-blue-500 hover:bg-blue-50 p-2 rounded-lg transition-colors"
                        title="Imprimir recibo"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* PAGINACIÓN */}
          {totalPaginas > 1 && (
            <div className="flex justify-between items-center px-4 py-3 border-t border-[var(--border-color)]">
              <p className="text-xs text-[var(--text-secondary)]">
                Página {pagina} de {totalPaginas} · {ventasFiltradas.length} ventas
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
        </div>
      )}

      {/* MODAL: COBRAR PEDIDO */}
      {modalVenta && (
        <Modal onClose={() => setModalVenta(false)} title="Cobrar Pedido">
          <form onSubmit={onSubmitVenta} className="space-y-4">
            <Field label="Pedido *">
              <select
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                value={pedidoId}
                onChange={(e) => setPedidoId(e.target.value)}
                required
              >
                <option value="">Selecciona un pedido</option>
                {pedidosCobrables.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.id} — {p.cliente?.nombres} {p.cliente?.apellidos} — Bs. {parseFloat(p.total).toFixed(2)}
                  </option>
                ))}
              </select>
              {pedidosCobrables.length === 0 && (
                <p className="text-xs text-amber-700 mt-2 bg-amber-50 p-2 rounded border border-amber-200">
                  No hay pedidos pendientes de cobro. Usa "Venta Directa" para cobrar sin pedido previo.
                </p>
              )}
            </Field>
            {pedidoSeleccionado && (
              <div className="bg-[var(--accent)]/10 p-4 rounded-xl border border-[var(--accent)]/20">
                <p className="text-xs font-bold text-[var(--accent)] uppercase mb-2">Monto a cobrar</p>
                <p className="text-3xl font-black text-[var(--accent)]">
                  Bs. {parseFloat(pedidoSeleccionado.total).toFixed(2)}
                </p>
              </div>
            )}
            <Field label="Forma de Pago *">
              <select
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                value={formaPago}
                onChange={(e) => setFormaPago(e.target.value)}
              >
                {FORMAS_PAGO.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </Field>
            <Field label="Fecha">
              <input
                type="date"
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </Field>
            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" /> {error}
              </div>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModalVenta(false)} className="px-4 py-2 bg-[var(--bg-secondary)] text-[var(--text-primary)] rounded-xl font-bold text-sm">
                Cancelar
              </button>
              <button type="submit" disabled={guardando} className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-text)] rounded-xl font-bold text-sm disabled:opacity-50">
                {guardando ? "Cobrando..." : "Cobrar"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: VENTA DIRECTA */}
      {modalDirecta && (
        <Modal onClose={() => setModalDirecta(false)} title="Venta Directa" ancho="max-w-2xl">
          <form onSubmit={onSubmitDirecta} className="space-y-4">
            <Field label="Cliente *">
              <select
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
                required
              >
                <option value="">Selecciona un cliente</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombres} {c.apellidos} — {c.dni}</option>
                ))}
              </select>
            </Field>

            <Field label="Productos *">
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {directaDetalles.map((d, idx) => (
                  <div key={idx} className="flex gap-2">
                    <select
                      className="flex-1 px-3 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                      value={d.productoId}
                      onChange={(e) => {
                        const copia = [...directaDetalles];
                        copia[idx].productoId = e.target.value;
                        setDirectaDetalles(copia);
                      }}
                    >
                      <option value="">Producto</option>
                      {productos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} — Bs. {parseFloat(p.precioUnitario).toFixed(2)} (stock: {p.stock})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      className="w-20 px-2 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm text-center"
                      value={d.cantidad}
                      onChange={(e) => {
                        const copia = [...directaDetalles];
                        copia[idx].cantidad = parseInt(e.target.value) || 1;
                        setDirectaDetalles(copia);
                      }}
                      min="1"
                    />
                    {directaDetalles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDirectaDetalles(directaDetalles.filter((_, i) => i !== idx))}
                        className="text-red-500 px-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setDirectaDetalles([...directaDetalles, { productoId: "", cantidad: 1 }])}
                  className="text-[var(--accent)] text-sm font-bold hover:underline"
                >
                  + Agregar producto
                </button>
              </div>
            </Field>

            <div className="bg-green-50 p-4 rounded-xl border border-green-200">
              <p className="text-xs font-bold text-green-700 uppercase">Total a cobrar</p>
              <p className="text-2xl font-black text-green-700">Bs. {calcularTotalDirecta().toFixed(2)}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Forma de Pago *">
                <select
                  className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                  value={directaFormaPago}
                  onChange={(e) => setDirectaFormaPago(e.target.value)}
                >
                  {FORMAS_PAGO.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
              </Field>
              <Field label="Fecha">
                <input
                  type="date"
                  className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                  value={directaFecha}
                  onChange={(e) => setDirectaFecha(e.target.value)}
                />
              </Field>
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" /> {error}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModalDirecta(false)} className="px-4 py-2 bg-[var(--bg-secondary)] text-[var(--text-primary)] rounded-xl font-bold text-sm">
                Cancelar
              </button>
              <button type="submit" disabled={guardandoDirecta} className="px-4 py-2 bg-green-600 text-white rounded-xl font-bold text-sm disabled:opacity-50 flex items-center gap-2">
                {guardandoDirecta ? "Procesando..." : <><Zap className="w-4 h-4" /> Cobrar Venta</>}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: DETALLE DE VENTA */}
      {modalDetalle && (
        <Modal onClose={() => setModalDetalle(null)} title={`Detalle de Venta #${modalDetalle.id}`} ancho="max-w-2xl">
          <div className="space-y-4">
            <div className="bg-[var(--bg-main)] p-4 rounded-xl border border-[var(--border-color)]">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Cliente</p>
                  <p className="font-bold text-[var(--text-primary)]">
                    {modalDetalle.pedido?.cliente?.nombres} {modalDetalle.pedido?.cliente?.apellidos}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">CI: {modalDetalle.pedido?.cliente?.dni || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Fecha</p>
                  <p className="font-bold text-[var(--text-primary)]">
                    {new Date(modalDetalle.fecha).toLocaleDateString("es-BO")}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Forma de Pago</p>
                  <p className="font-bold text-[var(--text-primary)] capitalize">{modalDetalle.formaPago}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Pedido</p>
                  <p className="font-bold text-[var(--text-primary)]">#{modalDetalle.pedido?.id}</p>
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[var(--text-secondary)] uppercase mb-2">Productos</p>
              <div className="space-y-2">
                {(modalDetalle.pedido?.detalles ?? []).map((d) => (
                  <div key={d.id} className="flex justify-between items-center p-3 bg-[var(--bg-main)] rounded-lg">
                    <div>
                      <p className="font-bold text-[var(--text-primary)]">{d.producto?.nombre}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {d.producto?.tipo} · {d.producto?.presentacion} · {d.producto?.calidad}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[var(--text-primary)]">×{parseFloat(d.cantidad)}</p>
                      <p className="text-xs text-[var(--text-secondary)]">Bs. {parseFloat(d.precioUnitario).toFixed(2)} c/u</p>
                      <p className="font-black text-[var(--accent)]">Bs. {parseFloat(d.subtotal).toFixed(2)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[var(--accent)]/10 p-4 rounded-xl border border-[var(--accent)]/20">
              <div className="flex justify-between items-center">
                <span className="text-sm font-bold text-[var(--accent)] uppercase">Total</span>
                <span className="text-2xl font-black text-[var(--accent)]">
                  Bs. {parseFloat(modalDetalle.montoTotal).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => { imprimirRecibo(modalDetalle); }}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-sm flex items-center gap-2"
              >
                <Printer className="w-4 h-4" /> Imprimir Recibo
              </button>
              <button
                onClick={() => setModalDetalle(null)}
                className="px-4 py-2 bg-[var(--bg-secondary)] text-[var(--text-primary)] rounded-xl font-bold text-sm"
              >
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================
function Modal({ children, onClose, title, ancho = "max-w-lg" }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-[var(--bg-card)] w-full ${ancho} rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]`}>
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)] bg-[var(--bg-main)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">{title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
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