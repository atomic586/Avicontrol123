import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import {
  Package, Search, Filter, X, AlertCircle, AlertTriangle,
  Download, Building2, Boxes, Calendar, DollarSign, Plus,
  Pencil, Trash2, Wheat, Pill, Syringe, Apple, ShoppingBag, Save,
} from "lucide-react";
import dayjs from "dayjs";
import Modal from "../components/Modal";
import {
  INVENTARIO_QUERY, RESUMEN_INVENTARIO_QUERY,
  GET_GRANJAS_PARA_INVENTARIO,
  REGISTRAR_ITEM_INVENTARIO, ACTUALIZAR_ITEM_INVENTARIO,
  ELIMINAR_ITEM_INVENTARIO,
} from "../graphql/inventario";

const FORM_VACIO = {
  nombre: "", tipo: "alimento", presentacion: "",
  stock: "0", stock_minimo: "0", precio_unitario: "0",
  fecha_vencimiento: "",
};

const TIPOS_DISPONIBLES = [
  { value: "alimento", label: "Alimento", icon: Wheat, color: "amber" },
  { value: "medicamento", label: "Medicamento", icon: Pill, color: "blue" },
  { value: "vacuna", label: "Vacuna", icon: Syringe, color: "red" },
  { value: "vitamina", label: "Vitamina", icon: Apple, color: "green" },
  { value: "otro", label: "Otro insumo", icon: Boxes, color: "gray" },
  { value: "producto", label: "Producto", icon: ShoppingBag, color: "purple" },
];

const getTipoMeta = (tipo) => TIPOS_DISPONIBLES.find((t) => t.value === tipo) || TIPOS_DISPONIBLES[4];

export default function Inventario() {
  // Filtros
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroGranja, setFiltroGranja] = useState("");
  const [soloBajoStock, setSoloBajoStock] = useState(false);
  const [soloPorVencer, setSoloPorVencer] = useState(false);

  // Modales
  const [modalCrear, setModalCrear] = useState(false);
  const [modalEditar, setModalEditar] = useState(false);
  const [itemEditar, setItemEditar] = useState(null);
  const [form, setForm] = useState(FORM_VACIO);
  const [errorMsg, setErrorMsg] = useState("");

  // Queries
  const { data: granjasData } = useQuery(GET_GRANJAS_PARA_INVENTARIO, {
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });
  const granjas = granjasData?.granjas || [];

  const variables = useMemo(
    () => ({
      granjaId: filtroGranja || null,
      tipo: filtroTipo || null,
      busqueda: busqueda || null,
      soloBajoStock,
      soloPorVencer,
      todasGranjas: !filtroGranja,
      limite: 500,
    }),
    [filtroGranja, filtroTipo, busqueda, soloBajoStock, soloPorVencer]
  );

  const { data, loading, error, refetch } = useQuery(INVENTARIO_QUERY, {
    variables,
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });

  const { data: resumenData, refetch: refetchResumen } = useQuery(RESUMEN_INVENTARIO_QUERY, {
    variables: { granjaId: filtroGranja || null, todasGranjas: !filtroGranja },
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });

  // Mutations
  const [registrarItem, { loading: registrando }] = useMutation(REGISTRAR_ITEM_INVENTARIO);
  const [actualizarItem, { loading: actualizando }] = useMutation(ACTUALIZAR_ITEM_INVENTARIO);
  const [eliminarItem] = useMutation(ELIMINAR_ITEM_INVENTARIO);

  const items = data?.inventario || [];
  const resumen = resumenData?.resumenInventario || {
    totalAlimentos: 0, totalMedicamentos: 0, totalVacunas: 0,
    totalVitaminas: 0, totalOtros: 0, totalProductos: 0,
    totalInsumos: 0, insumosBajoStock: 0, productosBajoStock: 0,
    valorTotalInsumos: 0, valorTotalProductos: 0, insumosPorVencer: 0,
  };

  const hayFiltrosActivos = busqueda || filtroTipo || filtroGranja || soloBajoStock || soloPorVencer;

  const limpiarFiltros = () => {
    setBusqueda(""); setFiltroTipo(""); setFiltroGranja("");
    setSoloBajoStock(false); setSoloPorVencer(false);
  };

  // ---- Handlers ----
  const abrirCrear = () => { setForm(FORM_VACIO); setErrorMsg(""); setModalCrear(true); };

  const abrirEditar = (item) => {
    setItemEditar(item);
    setForm({
      nombre: item.nombre || "",
      tipo: item.tipo,
      presentacion: item.presentacion || "",
      stock: item.stock?.toString() || "0",
      stock_minimo: item.stockMinimo?.toString() || "0",
      precio_unitario: item.precioUnitario?.toString() || "0",
      fecha_vencimiento: item.fechaVencimiento || "",
    });
    setErrorMsg("");
    setModalEditar(true);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    try {
      if (modalEditar && itemEditar) {
        await actualizarItem({
          variables: {
            id: itemEditar.id,
            nombre: form.nombre,
            presentacion: form.presentacion || "",
            stock: parseFloat(form.stock || 0),
            stockMinimo: parseFloat(form.stock_minimo || 0),
            precioUnitario: parseFloat(form.precio_unitario || 0),
            fechaVencimiento: form.fecha_vencimiento || null,
          },
        });
        setModalEditar(false);
        setItemEditar(null);
      } else {
        await registrarItem({
          variables: {
            nombre: form.nombre,
            tipo: form.tipo,
            presentacion: form.presentacion || "",
            stock: parseFloat(form.stock || 0),
            stockMinimo: parseFloat(form.stock_minimo || 0),
            precioUnitario: parseFloat(form.precio_unitario || 0),
            fechaVencimiento: form.fecha_vencimiento || null,
            granjaId: filtroGranja || null,
          },
        });
        setModalCrear(false);
      }
      setForm(FORM_VACIO);
      refetch();
      refetchResumen();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleEliminar = (item) => {
    if (!window.confirm(`¿Eliminar "${item.nombre}"? Esta acción no se puede deshacer.`)) return;
    eliminarItem({ variables: { id: item.id } }).then(() => {
      refetch();
      refetchResumen();
    });
  };

  // ---- Exportar CSV ----
  const exportarCSV = () => {
    const headers = ["Tipo", "Nombre", "Presentación", "Stock", "Stock Mín.", "Precio Unit.", "Valor Total", "Bajo Stock", "Vence", "Granja"];
    const rows = items.map((i) => [
      i.tipo, i.nombre, i.presentacion || "", i.stock, i.stockMinimo,
      i.precioUnitario, i.valorTotal, i.stockBajo ? "SÍ" : "NO",
      i.fechaVencimiento || "", i.granjaNombre || "",
    ]);
    const csv = [
      headers.join(","),
      ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")),
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `inventario-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  const valorTotal = parseFloat(resumen.valorTotalInsumos) + parseFloat(resumen.valorTotalProductos);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-dark tracking-tight flex items-center gap-3">
            <Package className="w-8 h-8 text-brand-500" /> Inventario
          </h1>
          <p className="text-gray-500 text-base mt-1 font-medium">
            Insumos, medicamentos, vacunas y productos en un solo lugar
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportarCSV} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" /> CSV
          </button>
          <button onClick={abrirCrear} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" /> Registrar item
          </button>
        </div>
      </div>

      {/* Resumen por tipo */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <StatCard label="Alimentos" value={resumen.totalAlimentos} color="amber" icon={Wheat} />
        <StatCard label="Medicamentos" value={resumen.totalMedicamentos} color="blue" icon={Pill} />
        <StatCard label="Vacunas" value={resumen.totalVacunas} color="red" icon={Syringe} />
        <StatCard label="Vitaminas" value={resumen.totalVitaminas} color="green" icon={Apple} />
        <StatCard label="Productos" value={resumen.totalProductos} color="purple" icon={ShoppingBag} />
        <StatCard label="Bajo stock" value={resumen.insumosBajoStock + resumen.productosBajoStock} color="red" icon={AlertTriangle} />
        <StatCard label="Valor total" value={`Bs. ${valorTotal.toFixed(2)}`} color="green" icon={DollarSign} />
      </div>

      {/* Filtros */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por nombre..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="input-field w-full"
            />
          </div>

          <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} className="input-field min-w-[160px]">
            <option value="">Todos los tipos</option>
            {TIPOS_DISPONIBLES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>

          {granjas.length > 1 && (
            <select value={filtroGranja} onChange={(e) => setFiltroGranja(e.target.value)} className="input-field min-w-[180px]">
              <option value="">Todas las granjas</option>
              {granjas.map((g) => (
                <option key={g.id} value={g.id}>{g.nombre} ({g.codigo})</option>
              ))}
            </select>
          )}

          {hayFiltrosActivos && (
            <button onClick={limpiarFiltros} className="flex items-center gap-1 text-red-500 hover:text-red-600 font-bold text-sm">
              <X className="w-4 h-4" /> Limpiar
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
            <input type="checkbox" checked={soloBajoStock} onChange={(e) => setSoloBajoStock(e.target.checked)} className="w-4 h-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500" />
            <span className="text-sm font-bold text-gray-700 flex items-center gap-1">
              <AlertTriangle className="w-4 h-4 text-red-500" /> Solo bajo stock
            </span>
          </label>
          <label className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
            <input type="checkbox" checked={soloPorVencer} onChange={(e) => setSoloPorVencer(e.target.checked)} className="w-4 h-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500" />
            <span className="text-sm font-bold text-gray-700 flex items-center gap-1">
              <Calendar className="w-4 h-4 text-yellow-500" /> Por vencer (30 días)
            </span>
          </label>
        </div>

        <p className="text-xs text-gray-500 font-medium">
          {items.length} item(s) encontrado(s)
        </p>
      </div>

      {error && (
        <div className="card bg-red-50 text-red-700 p-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5" /> {error.message}
        </div>
      )}

      {/* Tabla */}
      {loading && items.length === 0 ? (
        <div className="card text-center py-12 text-gray-500">Cargando inventario...</div>
      ) : items.length === 0 ? (
        <div className="card text-center py-12">
          <Package className="w-16 h-16 mx-auto text-gray-300 mb-3" />
          <p className="text-gray-700 font-bold">
            {hayFiltrosActivos ? "No hay items con esos filtros" : "No hay items en inventario"}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {hayFiltrosActivos
              ? "Probá limpiando algunos filtros."
              : "Registrá tu primer item para comenzar."}
          </p>
          {!hayFiltrosActivos && (
            <button onClick={abrirCrear} className="btn-primary mt-4 flex items-center gap-2 mx-auto">
              <Plus className="w-4 h-4" /> Registrar primer item
            </button>
          )}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-3 py-3 text-left font-bold text-gray-600 uppercase text-xs">Tipo</th>
                  <th className="px-3 py-3 text-left font-bold text-gray-600 uppercase text-xs">Nombre</th>
                  <th className="px-3 py-3 text-left font-bold text-gray-600 uppercase text-xs">Presentación</th>
                  <th className="px-3 py-3 text-right font-bold text-gray-600 uppercase text-xs">Stock</th>
                  <th className="px-3 py-3 text-right font-bold text-gray-600 uppercase text-xs">Stock Mín.</th>
                  <th className="px-3 py-3 text-right font-bold text-gray-600 uppercase text-xs">Precio Unit.</th>
                  <th className="px-3 py-3 text-right font-bold text-gray-600 uppercase text-xs">Valor Total</th>
                  <th className="px-3 py-3 text-left font-bold text-gray-600 uppercase text-xs">Vence</th>
                  {granjas.length > 1 && (
                    <th className="px-3 py-3 text-left font-bold text-gray-600 uppercase text-xs">Granja</th>
                  )}
                  <th className="px-3 py-3 text-right font-bold text-gray-600 uppercase text-xs">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const meta = getTipoMeta(item.tipo);
                  const Icon = meta.icon;
                  return (
                    <tr
                      key={item.id}
                      className={`border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors ${
                        item.stockBajo ? "bg-red-50/40" : ""
                      }`}
                    >
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-${meta.color}-100 text-${meta.color}-700`}>
                          <Icon className="w-3 h-3" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-bold text-dark">{item.nombre}</td>
                      <td className="px-3 py-2 text-gray-500">{item.presentacion || "—"}</td>
                      <td className="px-3 py-2 text-right">
                        <span className={`font-bold ${item.stockBajo ? "text-red-600" : "text-dark"}`}>
                          {parseFloat(item.stock).toFixed(2)}
                          {item.stockBajo && <AlertTriangle className="w-4 h-4 inline ml-1" />}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right text-gray-500">{parseFloat(item.stockMinimo).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">Bs. {parseFloat(item.precioUnitario).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right font-bold">Bs. {parseFloat(item.valorTotal).toFixed(2)}</td>
                      <td className="px-3 py-2 text-gray-500">
                        {item.fechaVencimiento ? dayjs(item.fechaVencimiento).format("DD/MM/YYYY") : "—"}
                      </td>
                      {granjas.length > 1 && (
                        <td className="px-3 py-2 text-gray-500">{item.granjaNombre || "—"}</td>
                      )}
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => abrirEditar(item)}
                            className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Editar"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEliminar(item)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Crear/Editar */}
      <Modal
        open={modalCrear || modalEditar}
        onClose={() => {
          setModalCrear(false);
          setModalEditar(false);
          setItemEditar(null);
          setForm(FORM_VACIO);
          setErrorMsg("");
        }}
        title={modalEditar ? "Editar item" : "Registrar item de inventario"}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {errorMsg && (
            <div className="bg-red-50 text-red-700 p-3 rounded-lg text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {errorMsg}
            </div>
          )}

          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Tipo *</label>
            <select
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value })}
              className="input-field"
              disabled={modalEditar}
              required
            >
              {TIPOS_DISPONIBLES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            {modalEditar && (
              <p className="text-xs text-gray-500 mt-1">El tipo no se puede cambiar al editar.</p>
            )}
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Nombre *</label>
            <input
              className="input-field"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Presentación</label>
            <input
              className="input-field"
              value={form.presentacion}
              onChange={(e) => setForm({ ...form, presentacion: e.target.value })}
              placeholder="Ej: Saco de 40 kg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-bold text-gray-700 mb-1 block">Stock *</label>
              <input
                type="number"
                step="0.01"
                className="input-field"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-sm font-bold text-gray-700 mb-1 block">Stock mínimo *</label>
              <input
                type="number"
                step="0.01"
                className="input-field"
                value={form.stock_minimo}
                onChange={(e) => setForm({ ...form, stock_minimo: e.target.value })}
                required
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Precio unitario (Bs) *</label>
            <input
              type="number"
              step="0.01"
              className="input-field"
              value={form.precio_unitario}
              onChange={(e) => setForm({ ...form, precio_unitario: e.target.value })}
              required
            />
          </div>

          {form.tipo !== "producto" && (
            <div>
              <label className="text-sm font-bold text-gray-700 mb-1 block">Fecha de vencimiento</label>
              <input
                type="date"
                className="input-field"
                value={form.fecha_vencimiento}
                onChange={(e) => setForm({ ...form, fecha_vencimiento: e.target.value })}
              />
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-200">
            <button
              type="button"
              onClick={() => {
                setModalCrear(false);
                setModalEditar(false);
                setItemEditar(null);
                setForm(FORM_VACIO);
                setErrorMsg("");
              }}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={registrando || actualizando} className="btn-primary flex items-center gap-2">
              <Save className="w-4 h-4" />
              {registrando || actualizando
                ? "Guardando..."
                : modalEditar
                ? "Guardar cambios"
                : "Registrar"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function StatCard({ label, value, color, icon: Icon }) {
  const colors = {
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    green: "bg-green-50 text-green-700 border-green-200",
    purple: "bg-purple-50 text-purple-700 border-purple-200",
    red: "bg-red-50 text-red-700 border-red-200",
    gray: "bg-gray-50 text-gray-700 border-gray-200",
  };
  return (
    <div className={`rounded-xl border p-3 ${colors[color] || colors.blue}`}>
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-bold uppercase opacity-75">{label}</p>
        {Icon && <Icon className="w-4 h-4 opacity-50" />}
      </div>
      <p className="text-lg font-black truncate">{value}</p>
    </div>
  );
}