import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { useSearchParams } from "react-router-dom";
import { Package, Search, Plus, AlertTriangle, Boxes, X } from "lucide-react";
import Modal from "../components/Modal";
import { useAuth } from "../auth/AuthContext";

// 1. QUERY PARA TRAER LOS INSUMOS
const INSUMOS_QUERY = gql`
  query GetInsumos {
    insumos {
      id
      nombre
      tipo
      presentacion
      stock
      stockMinimo
      precioUnitario
      fechaVencimiento
    }
  }
`;

const CREAR_INSUMO = gql`
  mutation CrearInsumo($nombre: String!, $tipo: String!, $presentacion: String!, $stock: Decimal!, $stockMinimo: Decimal!, $precioUnitario: Decimal!, $fechaVencimiento: Date) {
    crearInsumo(nombre: $nombre, tipo: $tipo, presentacion: $presentacion, stock: $stock, stockMinimo: $stockMinimo, precioUnitario: $precioUnitario, fechaVencimiento: $fechaVencimiento) {
      id nombre tipo stock
    }
  }
`;

const FORM_VACIO = { nombre: "", tipo: "alimento", presentacion: "", stock: "0", stockMinimo: "0", precioUnitario: "0", fechaVencimiento: "" };

export default function Insumos() {
  const { tieneRol } = useAuth();
  const puedeCrear = tieneRol(["superadmin", "admin_granja", "encargado_almacen"]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [errorFormulario, setErrorFormulario] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  
  // Estados locales
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState(searchParams.get("tipo") || "");
  
  // Sincronizar el filtro con la URL
  useEffect(() => {
    const tipoURL = searchParams.get("tipo");
    if (tipoURL) {
      setFiltroTipo(tipoURL);
    } else {
      setFiltroTipo("");
    }
  }, [searchParams]);

  // Query
  const { data, loading, error, refetch } = useQuery(INSUMOS_QUERY, { fetchPolicy: "network-only" });
  const [crearInsumo, { loading: guardando }] = useMutation(CREAR_INSUMO);
  const insumos = data?.insumos || [];
  const guardarInsumo = async (e) => {
    e.preventDefault();
    setErrorFormulario("");
    try {
      await crearInsumo({ variables: {
        nombre: form.nombre.trim(), tipo: form.tipo, presentacion: form.presentacion.trim(),
        stock: Number(form.stock), stockMinimo: Number(form.stockMinimo),
        precioUnitario: Number(form.precioUnitario), fechaVencimiento: form.fechaVencimiento || null,
      } });
      setModalOpen(false);
      setForm(FORM_VACIO);
      await refetch();
    } catch (err) {
      setErrorFormulario(err.message);
    }
  };

  // Lógica de filtrado combinada (búsqueda + tipo)
  const insumosFiltrados = insumos.filter((i) => {
    const coincideTexto = i.nombre.toLowerCase().includes(busqueda.toLowerCase());
    const coincideTipo = filtroTipo ? i.tipo === filtroTipo : true;
    return coincideTexto && coincideTipo;
  });

  // Cambiar el filtro de tipo (actualiza la URL para mantener consistencia)
  const handleTipoChange = (nuevoTipo) => {
    setFiltroTipo(nuevoTipo);
    if (nuevoTipo) {
      setSearchParams({ tipo: nuevoTipo });
    } else {
      setSearchParams({});
    }
  };

  // Formatear fecha
  const formatFecha = (fecha) => {
    if (!fecha) return "—";
    return new Date(fecha).toLocaleDateString("es-BO");
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm sm:p-6">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-[var(--text-primary)] tracking-tight flex items-center gap-3">
            <Package className="w-8 h-8 text-[var(--accent)]" /> Insumos
          </h1>
          <p className="text-[var(--text-secondary)] text-base mt-1 font-medium">
            Gestiona el inventario de alimentos, medicamentos e insumos generales.
          </p>
        </div>
        {puedeCrear && <button onClick={() => { setErrorFormulario(""); setModalOpen(true); }} className="btn-primary shrink-0"><Plus className="h-5 w-5" /> Nuevo insumo</button>}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500 text-red-500 p-4 rounded-xl">
          <p className="font-bold">Error al cargar insumos:</p>
          <p className="text-sm">{error.message}</p>
        </div>
      )}

      {/* BARRA DE FILTROS */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row gap-4 items-end">
        
        {/* Búsqueda por texto */}
        <div className="flex-1 w-full">
          <label className="text-xs font-bold text-[var(--text-secondary)] mb-1 block uppercase tracking-wider">Buscar Insumo</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-secondary)]" />
            <input
              type="text"
              placeholder="Nombre del insumo..."
              className="w-full bg-[var(--bg-main)] border border-[var(--border-color)] text-[var(--text-primary)] rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>

        {/* Filtro por Tipo */}
        <div className="w-full lg:w-56">
          <label className="text-xs font-bold text-[var(--text-secondary)] mb-1 block uppercase tracking-wider">Tipo</label>
          <select
            className="w-full bg-[var(--bg-main)] border border-[var(--border-color)] text-[var(--text-primary)] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
            value={filtroTipo}
            onChange={(e) => handleTipoChange(e.target.value)}
          >
            <option value="">Todos los tipos</option>
            <option value="alimento">Alimentos</option>
            <option value="medicamento">Medicamentos</option>
            <option value="general">Insumos Generales</option>
          </select>
        </div>
      </div>

      {/* TABLA DE INSUMOS */}
      {loading ? (
        <div className="text-center py-12 text-[var(--text-secondary)]">Cargando insumos...</div>
      ) : (
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-base">
              <thead className="bg-[var(--bg-main)] text-[var(--text-secondary)] text-sm uppercase tracking-wider">
                <tr>
                  <th className="text-left p-4 font-bold">Insumo</th>
                  <th className="text-left p-4 font-bold">Tipo</th>
                  <th className="text-left p-4 font-bold">Stock</th>
                  <th className="text-left p-4 font-bold">Precio Unit.</th>
                  <th className="text-left p-4 font-bold">Vencimiento</th>
                </tr>
              </thead>
              <tbody>
                {insumosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-[var(--text-secondary)]">
                      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-main)]"><Boxes className="h-6 w-6" /></div>
                      <p className="font-bold text-[var(--text-primary)]">{insumos.length === 0 ? "Aún no hay insumos registrados" : "No encontramos resultados"}</p>
                      <p className="mt-1 text-sm">{insumos.length === 0 ? "Agrega alimentos, medicamentos o materiales para empezar a controlar el inventario." : "Prueba cambiando el texto o el tipo seleccionado."}</p>
                      {puedeCrear && insumos.length === 0 && <button onClick={() => setModalOpen(true)} className="btn-primary mt-4"><Plus className="h-4 w-4" /> Agregar primer insumo</button>}
                    </td>
                  </tr>
                ) : (
                  insumosFiltrados.map((i) => (
                    <tr key={i.id} className="border-t border-[var(--border-color)] hover:bg-[var(--bg-main)] transition-colors">
                      <td className="p-4 font-bold text-[var(--text-primary)]">
                        {i.nombre}
                        <span className="block text-xs text-[var(--text-secondary)] font-normal">{i.presentacion}</span>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-md text-xs font-bold capitalize ${
                          i.tipo === "alimento" ? "bg-amber-500/10 text-amber-600" :
                          i.tipo === "medicamento" ? "bg-blue-500/10 text-blue-600" :
                          "bg-green-500/10 text-green-600"
                        }`}>
                          {i.tipo}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className={`font-bold ${i.stock <= i.stockMinimo ? "text-red-500" : "text-[var(--text-primary)]"}`}>
                          {i.stock} {i.stock <= i.stockMinimo && <AlertTriangle className="w-4 h-4 inline ml-1" />}
                        </span>
                      </td>
                      <td className="p-4 text-[var(--text-primary)]">Bs. {Number(i.precioUnitario).toFixed(2)}</td>
                      <td className="p-4 text-[var(--text-secondary)]">{formatFecha(i.fechaVencimiento)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nuevo insumo">
        <form onSubmit={guardarInsumo} className="space-y-4">
          <div><label className="mb-1 block text-sm font-bold">Nombre *</label><input className="input-field" required maxLength={120} autoFocus placeholder="Ej. Alimento de postura" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label className="mb-1 block text-sm font-bold">Tipo *</label><select className="input-field" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}><option value="alimento">Alimento</option><option value="medicamento">Medicamento</option><option value="vacuna">Vacuna</option><option value="vitamina">Vitamina</option><option value="otro">Otro</option></select></div>
            <div><label className="mb-1 block text-sm font-bold">Presentación</label><input className="input-field" placeholder="Ej. Saco de 40 kg" value={form.presentacion} onChange={(e) => setForm({ ...form, presentacion: e.target.value })} /></div>
            <div><label className="mb-1 block text-sm font-bold">Stock inicial *</label><input type="number" min="0" step="0.01" className="input-field" required value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
            <div><label className="mb-1 block text-sm font-bold">Alerta de stock mínimo *</label><input type="number" min="0" step="0.01" className="input-field" required value={form.stockMinimo} onChange={(e) => setForm({ ...form, stockMinimo: e.target.value })} /></div>
            <div><label className="mb-1 block text-sm font-bold">Precio unitario (Bs.) *</label><input type="number" min="0" step="0.01" className="input-field" required value={form.precioUnitario} onChange={(e) => setForm({ ...form, precioUnitario: e.target.value })} /></div>
            <div><label className="mb-1 block text-sm font-bold">Fecha de vencimiento</label><input type="date" className="input-field" value={form.fechaVencimiento} onChange={(e) => setForm({ ...form, fechaVencimiento: e.target.value })} /></div>
          </div>
          {errorFormulario && <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-600">{errorFormulario}</div>}
          <div className="flex justify-end gap-3 border-t border-[var(--border-color)] pt-4"><button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}><X className="h-4 w-4" /> Cancelar</button><button type="submit" disabled={guardando} className="btn-primary"><Plus className="h-4 w-4" />{guardando ? "Guardando..." : "Guardar insumo"}</button></div>
        </form>
      </Modal>
    </div>
  );
}
