import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { FileText, Plus, X, Download, Filter } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import dayjs from "dayjs";

// ============================================================
// QUERIES Y MUTACIONES
// ============================================================
const GET_RECIBOS = gql`
  query GetRecibos($tipo: String, $fechaDesde: Date, $fechaHasta: Date) {
    recibos(tipo: $tipo, fechaDesde: $fechaDesde, fechaHasta: $fechaHasta) {
      id
      tipo
      numero
      fecha
      clienteOProveedor
      nit
      detalle
      total
      formaPago
      observaciones
    }
  }
`;

const GET_GRANJA_ACTUAL = gql`
  query GetGranjaActual {
    granjaActual {
      id
      nombre
      codigo
      razonSocial
      nit
      logoFinal
    }
  }
`;

const CREAR_RECIBO = gql`
  mutation CrearRecibo(
    $tipo: String!
    $numero: String!
    $fecha: Date!
    $clienteOProveedor: String!
    $total: Decimal!
    $formaPago: String!
    $nit: String
    $observaciones: String
    $detalle: JSON
  ) {
    crearRecibo(
      tipo: $tipo
      numero: $numero
      fecha: $fecha
      clienteOProveedor: $clienteOProveedor
      total: $total
      formaPago: $formaPago
      nit: $nit
      observaciones: $observaciones
      detalle: $detalle
    ) {
      id
      numero
      fecha
      total
    }
  }
`;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Recibos() {
  const [filtroTipo, setFiltroTipo] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data, loading, refetch } = useQuery(GET_RECIBOS, {
    variables: { tipo: filtroTipo || null },
    fetchPolicy: "cache-and-network",
  });

  const { data: dataGranja } = useQuery(GET_GRANJA_ACTUAL);
  const granja = dataGranja?.granjaActual;

  const recibos = data?.recibos || [];

  const generarPDF = (recibo) => {
    const doc = new jsPDF();

    // --- Encabezado con logo ---
    if (granja?.logoFinal) {
      try {
        // jspdf puede cargar imágenes remotas con addImage pero requiere configurar CORS.
        // Para simplificar, mostramos solo texto si falla.
        doc.addImage(granja.logoFinal, "PNG", 14, 10, 30, 30);
      } catch (e) {
        console.warn("No se pudo cargar el logo:", e);
      }
    }

    // --- Datos de la granja ---
    doc.setFontSize(16);
    doc.setFont(undefined, "bold");
    doc.text(granja?.nombre || "AVICONTROL", 50, 20);

    doc.setFontSize(9);
    doc.setFont(undefined, "normal");
    if (granja?.razonSocial) doc.text(`Razón Social: ${granja.razonSocial}`, 50, 26);
    if (granja?.nit) doc.text(`NIT: ${granja.nit}`, 50, 31);
    if (granja?.codigo) doc.text(`Código: ${granja.codigo}`, 50, 36);

    // --- Título del recibo ---
    doc.setFontSize(14);
    doc.setFont(undefined, "bold");
    doc.text(`RECIBO DE ${recibo.tipo.toUpperCase()}`, 14, 55);

    // --- Datos del recibo ---
    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    doc.text(`N°: ${recibo.numero}`, 14, 65);
    doc.text(`Fecha: ${dayjs(recibo.fecha).format("DD/MM/YYYY")}`, 14, 71);
    doc.text(`${recibo.tipo === "venta" ? "Cliente" : "Proveedor"}: ${recibo.clienteOProveedor}`, 14, 77);
    if (recibo.nit) doc.text(`NIT: ${recibo.nit}`, 14, 83);
    doc.text(`Forma de Pago: ${recibo.formaPago}`, 14, 89);

    // --- Tabla de detalle ---
    let detalleArray = [];
    try {
      detalleArray = typeof recibo.detalle === "string"
        ? JSON.parse(recibo.detalle)
        : recibo.detalle || [];
    } catch {
      detalleArray = [];
    }

    if (detalleArray.length > 0) {
      autoTable(doc, {
        startY: 95,
        head: [["Producto", "Cantidad", "Precio Unit.", "Subtotal"]],
        body: detalleArray.map((d) => [
          d.producto || d.nombre || "-",
          d.cantidad || 0,
          `Bs. ${parseFloat(d.precio || 0).toFixed(2)}`,
          `Bs. ${parseFloat(d.subtotal || 0).toFixed(2)}`,
        ]),
        theme: "grid",
        headStyles: { fillColor: [59, 130, 246] },
      });
    }

    // --- Total ---
    const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : 105;
    doc.setFontSize(12);
    doc.setFont(undefined, "bold");
    doc.text(`TOTAL: Bs. ${parseFloat(recibo.total).toFixed(2)}`, 14, finalY);

    // --- Observaciones ---
    if (recibo.observaciones) {
      doc.setFontSize(9);
      doc.setFont(undefined, "normal");
      doc.text(`Observaciones: ${recibo.observaciones}`, 14, finalY + 10);
    }

    // --- Pie ---
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text("Este recibo es un comprobante interno y no constituye factura fiscal.", 14, 285);

    doc.save(`recibo-${recibo.numero}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-[var(--text-primary)]">Recibos</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Comprobantes internos de ventas y compras (con logo de la granja).
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" /> Nuevo Recibo
        </button>
      </div>

      {/* Filtros */}
      <div className="flex gap-2 items-center bg-[var(--bg-card)] p-3 rounded-2xl border border-[var(--border-color)]">
        <Filter className="w-4 h-4 text-[var(--text-secondary)]" />
        <span className="text-sm font-bold text-[var(--text-secondary)]">Filtrar:</span>
        <select
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value)}
          className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-lg px-3 py-1.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
        >
          <option value="">Todos</option>
          <option value="venta">Solo ventas</option>
          <option value="compra">Solo compras</option>
        </select>
      </div>

      {/* Tabla */}
      {loading && recibos.length === 0 ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando recibos...</div>
      ) : recibos.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <FileText className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay recibos</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Crea tu primer recibo para comenzar.
          </p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Número</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Tipo</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Cliente/Prov.</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Total</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Forma Pago</th>
                  <th className="px-4 py-3 text-right font-bold text-[var(--text-secondary)] uppercase text-xs">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {recibos.map((r) => (
                  <tr key={r.id} className="border-b border-[var(--border-color)] last:border-0 hover:bg-[var(--bg-secondary)] transition-colors">
                    <td className="px-4 py-3 font-bold">{r.numero}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold capitalize ${
                        r.tipo === "venta"
                          ? "bg-green-100 text-green-700"
                          : "bg-blue-100 text-blue-700"
                      }`}>
                        {r.tipo}
                      </span>
                    </td>
                    <td className="px-4 py-3">{dayjs(r.fecha).format("DD/MM/YYYY")}</td>
                    <td className="px-4 py-3">{r.clienteOProveedor}</td>
                    <td className="px-4 py-3 font-bold">Bs. {parseFloat(r.total).toFixed(2)}</td>
                    <td className="px-4 py-3 capitalize">{r.formaPago}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => generarPDF(r)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-lg text-xs font-bold hover:bg-[var(--bg-secondary)] transition-colors"
                        title="Descargar PDF"
                      >
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <ModalCrearRecibo
          granja={granja}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            setIsModalOpen(false);
            refetch();
          }}
        />
      )}
    </div>
  );
}

// ============================================================
// MODAL CREAR RECIBO
// ============================================================
function ModalCrearRecibo({ granja: _granja, onClose, onSuccess }) {
  const [tipo, setTipo] = useState("venta");
  const [numero, setNumero] = useState("");
  const [fecha, setFecha] = useState(new Date().toISOString().split("T")[0]);
  const [clienteOProveedor, setClienteOProveedor] = useState("");
  const [nit, setNit] = useState("");
  const [formaPago, setFormaPago] = useState("efectivo");
  const [total, setTotal] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Genera número sugerido automáticamente al abrir el modal
  useState(() => {
    const year = new Date().getFullYear();
    const prefix = tipo === "venta" ? "REC" : "REC-C";
    // Contador simple basado en timestamp para evitar duplicados
    const seq = String(Date.now()).slice(-4);
    setNumero(`${prefix}-${year}-${seq}`);
  }, []);

  const [crearRecibo, { loading }] = useMutation(CREAR_RECIBO, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!numero.trim()) return setErrorMsg("El número es obligatorio.");
    if (!clienteOProveedor.trim()) return setErrorMsg("Cliente o proveedor es obligatorio.");
    if (!total || parseFloat(total) < 0) return setErrorMsg("Ingresa un total válido.");

    crearRecibo({
      variables: {
        tipo,
        numero: numero.trim(),
        fecha,
        clienteOProveedor: clienteOProveedor.trim(),
        total: parseFloat(total),
        formaPago,
        nit: nit.trim() || "",
        observaciones,
        detalle: [], // Puedes extenderlo para capturar líneas
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-[var(--bg-card)] w-full max-w-lg max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)] flex flex-col">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Nuevo Recibo</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Tipo</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              >
                <option value="venta">Venta</option>
                <option value="compra">Compra</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Número</label>
              <input
                type="text"
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                placeholder="REC-2026-0001"
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Fecha</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              {tipo === "venta" ? "Cliente" : "Proveedor"}
            </label>
            <input
              type="text"
              value={clienteOProveedor}
              onChange={(e) => setClienteOProveedor(e.target.value)}
              placeholder="Nombre completo o razón social"
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">NIT (opcional)</label>
            <input
              type="text"
              value={nit}
              onChange={(e) => setNit(e.target.value)}
              placeholder="Ej: 1234567890"
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Total (Bs)</label>
              <input
                type="number"
                step="0.01"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Forma de Pago</label>
              <select
                value={formaPago}
                onChange={(e) => setFormaPago(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              >
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
                <option value="qr">QR</option>
                <option value="tarjeta">Tarjeta</option>
                <option value="credito">Crédito</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Observaciones</label>
            <textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              rows="2"
              placeholder="Opcional..."
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none resize-none"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
