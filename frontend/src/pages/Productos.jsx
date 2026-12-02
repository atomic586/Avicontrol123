// src/pages/Productos.jsx
import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  Package, Search, Plus, Edit2, Trash2,
  Egg, Wheat, AlertTriangle, CheckCircle2, EyeOff, Image as ImageIcon
} from "lucide-react";
import Modal from "../components/Modal";

// ============================================================
// QUERIES Y MUTATIONS
// ============================================================
const PRODUCTOS_QUERY = gql`
  query GetProductos {
    productos(soloActivos: false) {
      id
      granjaId
      nombre
      tipo
      presentacion
      calidad
      unidadMedida
      precioUnitario
      stock
      stockMinimo
      activo
      imagenUrl
    }
  }
`;

const CREAR_PRODUCTO = gql`
  mutation CrearProducto(
    $nombre: String!
    $tipo: String!
    $presentacion: String!
    $calidad: String!
    $precioUnitario: Decimal!
    $stock: Decimal!
    $stockMinimo: Decimal!
    $unidadMedida: String!
    $imagen: Upload
  ) {
    crearProducto(
      nombre: $nombre
      tipo: $tipo
      presentacion: $presentacion
      calidad: $calidad
      precioUnitario: $precioUnitario
      stock: $stock
      stockMinimo: $stockMinimo
      unidadMedida: $unidadMedida
      imagen: $imagen
    ) {
      id
      nombre
    }
  }
`;

const ACTUALIZAR_PRODUCTO = gql`
  mutation ActualizarProducto(
    $id: ID!
    $precioUnitario: Decimal
    $stock: Decimal
    $stockMinimo: Decimal
    $activo: Boolean
    $imagen: Upload
  ) {
    actualizarProducto(
      id: $id
      precioUnitario: $precioUnitario
      stock: $stock
      stockMinimo: $stockMinimo
      activo: $activo
      imagen: $imagen
    ) {
      id
      nombre
    }
  }
`;

const ELIMINAR_PRODUCTO = gql`
  mutation EliminarProducto($id: ID!) {
    eliminarProducto(id: $id)
  }
`;

// ============================================================
// CONFIGURACIÓN
// ============================================================
const TIPO_CONFIG = {
  huevo: { icon: Egg, color: "text-yellow-600", bg: "bg-yellow-500/10", label: "Huevo" },
  abono: { icon: Wheat, color: "text-green-600", bg: "bg-green-500/10", label: "Abono" },
};

const PRESENTACIONES_HUEVO = [
  { value: "maple_30", label: "Maple (30 huevos)" },
  { value: "bandeja_12", label: "Bandeja (12 huevos)" },
  { value: "caja_360", label: "Caja (360 huevos)" },
  { value: "unidad", label: "Unidad" },
];

const PRESENTACIONES_ABONO = [
  { value: "saco_50kg", label: "Saco 50 kg" },
  { value: "kg", label: "Kilogramo" },
  { value: "tonelada", label: "Tonelada" },
];

const CALIDADES_HUEVO = [
  { value: "primera", label: "Primera" },
  { value: "segunda", label: "Segunda" },
  { value: "tercera", label: "Tercera" },
];

const CALIDADES_ABONO = [
  { value: "listo", label: "Listo para vender" },
  { value: "fresco", label: "Fresco" },
  { value: "seco", label: "Seco" },
];

const getPresentaciones = (tipo) =>
  tipo === "abono" ? PRESENTACIONES_ABONO : PRESENTACIONES_HUEVO;

const getCalidades = (tipo) =>
  tipo === "abono" ? CALIDADES_ABONO : CALIDADES_HUEVO;

const FORM_VACIO = {
  nombre: "",
  tipo: "huevo",
  presentacion: "maple_30",
  calidad: "primera",
  precioUnitario: "",
  stock: "",
  stockMinimo: "",
  unidadMedida: "unidad",
  activo: true,
  imagen: null,
  imagenPreview: null,
};

// ============================================================
// COMPONENTE
// ============================================================
export default function Productos() {
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(FORM_VACIO);

  const { data, loading, refetch } = useQuery(PRODUCTOS_QUERY, {
    fetchPolicy: "network-only",
  });
  const [crearProducto, { loading: creando }] = useMutation(CREAR_PRODUCTO);
  const [actualizarProducto, { loading: actualizando }] = useMutation(ACTUALIZAR_PRODUCTO);
  const [eliminarProducto] = useMutation(ELIMINAR_PRODUCTO);

  const productos = data?.productos || [];

  const productosFiltrados = productos.filter((p) => {
    const coincideTexto = (p.nombre || "").toLowerCase().includes(busqueda.toLowerCase());
    const coincideTipo = filtroTipo ? p.tipo === filtroTipo : true;
    const coincideEstado =
      filtroEstado === "activo"
        ? p.activo
        : filtroEstado === "inactivo"
        ? !p.activo
        : true;
    return coincideTexto && coincideTipo && coincideEstado;
  });

  const totalHuevos = productos.filter((p) => p.tipo === "huevo").length;
  const totalAbono = productos.filter((p) => p.tipo === "abono").length;

  // ---- Handlers ----
  const abrirCrear = () => {
    setEditando(null);
    setForm(FORM_VACIO);
    setError("");
    setModalOpen(true);
  };

  const abrirEditar = (prod) => {
    setEditando(prod);
    setForm({
      nombre: prod.nombre,
      tipo: prod.tipo,
      presentacion: prod.presentacion,
      calidad: prod.calidad,
      precioUnitario: prod.precioUnitario,
      stock: prod.stock,
      stockMinimo: prod.stockMinimo,
      unidadMedida: prod.unidadMedida,
      activo: prod.activo,
      imagen: null,
      imagenPreview: prod.imagenUrl || null,
    });
    setError("");
    setModalOpen(true);
  };

  const cambiarTipo = (nuevoTipo) => {
    setForm((prev) => ({
      ...prev,
      tipo: nuevoTipo,
      presentacion: getPresentaciones(nuevoTipo)[0].value,
      calidad: getCalidades(nuevoTipo)[0].value,
      unidadMedida: nuevoTipo === "abono" ? "kg" : "unidad",
    }));
  };

  const handleImagenChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setForm({
        ...form,
        imagen: file,
        imagenPreview: URL.createObjectURL(file),
      });
    }
  };

  const limpiarImagen = () => {
    setForm({ ...form, imagen: null, imagenPreview: null });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (editando) {
        await actualizarProducto({
          variables: {
            id: editando.id,
            precioUnitario: parseFloat(form.precioUnitario),
            stock: parseFloat(form.stock),
            stockMinimo: parseFloat(form.stockMinimo) || 0,
            activo: form.activo,
            imagen: form.imagen,
          },
        });
      } else {
        await crearProducto({
          variables: {
            nombre: form.nombre.trim(),
            tipo: form.tipo,
            presentacion: form.presentacion,
            calidad: form.calidad,
            precioUnitario: parseFloat(form.precioUnitario),
            stock: parseFloat(form.stock),
            stockMinimo: parseFloat(form.stockMinimo) || 0,
            unidadMedida: form.unidadMedida,
            imagen: form.imagen,
          },
        });
      }
      setModalOpen(false);
      refetch();
    } catch (err) {
      setError(err.message);
    }
  };

  const onEliminar = async (id) => {
    if (!window.confirm("¿Eliminar este producto permanentemente? Esta acción no se puede deshacer."))
      return;
    try {
      await eliminarProducto({ variables: { id } });
      refetch();
    } catch (err) {
      alert(err.message);
    }
  };

  // ---- Render ----
  return (
    <div className="space-y-6 pb-10">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-dark tracking-tight flex items-center gap-3">
            <Package className="w-8 h-8 text-brand-500" /> Productos
          </h1>
          <p className="text-gray-500 text-base mt-1 font-medium">
            Catálogo de productos de tu granja
          </p>
        </div>
        <button onClick={abrirCrear} className="btn-primary">
          <Plus className="w-5 h-5" /> Nuevo Producto
        </button>
      </div>

      {/* TARJETAS RESUMEN */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { tipo: "huevo", count: totalHuevos },
          { tipo: "abono", count: totalAbono },
        ].map((card) => {
          const cfg = TIPO_CONFIG[card.tipo];
          const Icon = cfg.icon;
          return (
            <div
              key={card.tipo}
              className="bg-[var(--bg-card)] rounded-2xl p-6 border border-[var(--border-color)] shadow-sm"
            >
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-xl ${cfg.bg} ${cfg.color}`}>
                  <Icon className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                    {cfg.label}s
                  </p>
                  <h3 className="text-3xl font-black text-[var(--text-primary)]">
                    {card.count}
                  </h3>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* FILTROS */}
      <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-secondary)]" />
            <input
              type="text"
              placeholder="Buscar producto por nombre..."
              className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <select
            className="bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
          >
            <option value="">Todos los tipos</option>
            <option value="huevo">Huevos</option>
            <option value="abono">Abono</option>
          </select>
          <select
            className="bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
          >
            <option value="">Todos los estados</option>
            <option value="activo">En tienda</option>
            <option value="inactivo">Oculto</option>
          </select>
        </div>
      </div>

      {/* TABLA */}
      {loading ? (
        <div className="text-center py-12 text-[var(--text-secondary)]">Cargando catálogo...</div>
      ) : (
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-base">
              <thead className="bg-[var(--bg-main)] text-[var(--text-secondary)] text-sm uppercase tracking-wider">
                <tr>
                  <th className="text-left p-4 font-bold">Producto</th>
                  <th className="text-left p-4 font-bold">Tipo</th>
                  <th className="text-left p-4 font-bold">Precio</th>
                  <th className="text-left p-4 font-bold">Stock</th>
                  <th className="text-left p-4 font-bold">Estado</th>
                  <th className="text-right p-4 font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {productosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[var(--text-secondary)]">
                      No se encontraron productos. ¡Crea el primero!
                    </td>
                  </tr>
                ) : (
                  productosFiltrados.map((p) => {
                    const cfg = TIPO_CONFIG[p.tipo] || TIPO_CONFIG.huevo;
                    const Icono = cfg.icon;
                    const stockBajo = parseFloat(p.stock) <= parseFloat(p.stockMinimo || 0);

                    return (
                      <tr
                        key={p.id}
                        className="border-t border-[var(--border-color)] hover:bg-[var(--bg-main)] transition-colors group"
                      >
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-lg bg-[var(--bg-main)] border border-[var(--border-color)] overflow-hidden flex-shrink-0">
                              {p.imagenUrl ? (
                                <img
                                  src={p.imagenUrl}
                                  alt={p.nombre}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[var(--text-secondary)]">
                                  <Icono className="w-6 h-6" />
                                </div>
                              )}
                            </div>
                            <div>
                              <p className="font-bold text-[var(--text-primary)]">{p.nombre}</p>
                              <p className="text-xs text-[var(--text-secondary)] font-normal">
                                {p.presentacion?.replace("_", " ")} · {p.calidad}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${cfg.bg} ${cfg.color}`}
                          >
                            <Icono className="w-3.5 h-3.5" />
                            {cfg.label}
                          </span>
                        </td>
                        <td className="p-4 font-bold text-[var(--text-primary)]">
                          Bs. {Number(p.precioUnitario).toFixed(2)}
                        </td>
                        <td className="p-4">
                          <span
                            className={`font-bold flex items-center gap-1 ${
                              stockBajo ? "text-red-500" : "text-green-600"
                            }`}
                          >
                            {Number(p.stock).toFixed(2)} {p.unidadMedida}
                            {stockBajo && <AlertTriangle className="w-4 h-4" />}
                          </span>
                        </td>
                        <td className="p-4">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${
                              p.activo
                                ? "bg-green-500/10 text-green-600"
                                : "bg-gray-500/10 text-gray-500"
                            }`}
                          >
                            {p.activo ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                            {p.activo ? "En tienda" : "Oculto"}
                          </span>
                        </td>
                        <td className="p-4 text-right whitespace-nowrap opacity-50 group-hover:opacity-100 transition-opacity">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => abrirEditar(p)}
                              className="p-2 text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--accent)]/10 rounded-lg transition-colors"
                              title="Editar"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => onEliminar(p.id)}
                              className="p-2 text-[var(--text-secondary)] hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                              title="Eliminar"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editando ? "Editar Producto" : "Nuevo Producto"}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {/* Imagen */}
          <div>
            <label className="text-sm font-bold text-[var(--text-secondary)] mb-2 block">
              Imagen del producto
            </label>
            {form.imagenPreview ? (
              <div className="relative w-full h-40 rounded-2xl overflow-hidden border border-[var(--border-color)]">
                <img
                  src={form.imagenPreview}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={limpiarImagen}
                  className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-lg px-3 py-1 text-xs font-bold"
                >
                  Quitar
                </button>
              </div>
            ) : (
              <label
                htmlFor="imagen-producto"
                className="flex flex-col items-center justify-center w-full h-40 border-2 border-[var(--border-color)] border-dashed rounded-2xl cursor-pointer bg-[var(--bg-main)] hover:bg-[var(--bg-secondary)] transition-colors"
              >
                <ImageIcon className="w-8 h-8 mb-2 text-[var(--text-secondary)]" />
                <p className="text-sm text-[var(--text-secondary)] font-bold">
                  Subir imagen del producto
                </p>
                <p className="text-xs text-[var(--text-secondary)]">PNG, JPG o WEBP (máx. 5 MB)</p>
              </label>
            )}
            <input
              id="imagen-producto"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleImagenChange}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-sm font-bold text-[var(--text-secondary)] mb-1 block">
                Nombre *
              </label>
              <input
                required
                type="text"
                className="input-field"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-bold text-[var(--text-secondary)] mb-1 block">
                Tipo *
              </label>
              <select
                className="input-field"
                value={form.tipo}
                onChange={(e) => cambiarTipo(e.target.value)}
                disabled={!!editando}
              >
                <option value="huevo">Huevo</option>
                <option value="abono">Abono</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-bold text-[var(--text-secondary)] mb-1 block">
                Calidad *
              </label>
              <select
                className="input-field"
                value={form.calidad}
                onChange={(e) => setForm({ ...form, calidad: e.target.value })}
              >
                {getCalidades(form.tipo).map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-2">
              <label className="text-sm font-bold text-[var(--text-secondary)] mb-1 block">
                Presentación *
              </label>
              <select
                className="input-field"
                value={form.presentacion}
                onChange={(e) => setForm({ ...form, presentacion: e.target.value })}
                disabled={!!editando}
              >
                {getPresentaciones(form.tipo).map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-bold text-[var(--text-secondary)] mb-1 block">
                Precio (Bs.) *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                className="input-field"
                value={form.precioUnitario}
                onChange={(e) => setForm({ ...form, precioUnitario: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-bold text-[var(--text-secondary)] mb-1 block">
                Unidad de medida *
              </label>
              <input
                required
                type="text"
                className="input-field"
                value={form.unidadMedida}
                onChange={(e) => setForm({ ...form, unidadMedida: e.target.value })}
                placeholder="unidad, kg, caja"
              />
            </div>

            <div>
              <label className="text-sm font-bold text-[var(--text-secondary)] mb-1 block">
                Stock actual *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                className="input-field"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-bold text-[var(--text-secondary)] mb-1 block">
                Stock mínimo
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="input-field"
                value={form.stockMinimo}
                onChange={(e) => setForm({ ...form, stockMinimo: e.target.value })}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 bg-[var(--bg-main)] p-3 rounded-xl border border-[var(--border-color)]">
            <input
              type="checkbox"
              id="activo"
              checked={form.activo}
              onChange={(e) => setForm({ ...form, activo: e.target.checked })}
              className="w-5 h-5 text-[var(--accent)] rounded focus:ring-[var(--accent)] cursor-pointer"
            />
            <label
              htmlFor="activo"
              className="text-sm font-bold text-[var(--text-primary)] cursor-pointer select-none"
            >
              Mostrar en la tienda pública
            </label>
          </div>

          {error && (
            <div className="bg-red-500/10 text-red-600 p-3 rounded-xl text-sm">{error}</div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-color)]">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={creando || actualizando} className="btn-primary">
              {creando || actualizando
                ? "Guardando..."
                : editando
                ? "Guardar Cambios"
                : "Crear Producto"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}