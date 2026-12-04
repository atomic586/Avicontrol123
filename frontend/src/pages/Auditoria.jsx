import { useState } from "react";
import { useApolloClient, useQuery } from "@apollo/client/react";
import {
  ShieldCheck,
  Download,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import dayjs from "dayjs";
import { AUDITORIA_QUERY } from "../graphql/auditoria";
import { USUARIOS_QUERY } from "../graphql/usuarios";
import { useAuth } from "../auth/AuthContext";
import { useGranja } from "../context/GranjaContext";

const hoy = dayjs();

const FILTROS_INICIALES = {
  usuarioId: "",
  modelo: "",
  accion: "",
  busqueda: "",
  desde: hoy.subtract(30, "day").format("YYYY-MM-DD"),
  hasta: hoy.format("YYYY-MM-DD"),
};

const ACCIONES = [
  { value: "", label: "Todas" },
  { value: "login", label: "Login" },
  { value: "logout", label: "Logout" },
  { value: "crear", label: "Crear" },
  { value: "editar", label: "Editar" },
  { value: "eliminar", label: "Eliminar" },
  { value: "anular", label: "Anular" },
];

const COLORES_ACCION = {
  crear: "bg-emerald-100 text-emerald-700",
  editar: "bg-blue-100 text-blue-700",
  eliminar: "bg-red-100 text-red-700",
  anular: "bg-orange-100 text-orange-700",
  login: "bg-slate-100 text-slate-700",
  logout: "bg-slate-100 text-slate-700",
};

export default function Auditoria() {
  const { usuario } = useAuth();
  const apollo = useApolloClient();
  const { granjaActiva } = useGranja();
  const roles = usuario?.roles?.map((r) => r.codigo) || [];
  const permitido = roles.includes("superadmin") || roles.includes("admin_granja");

  const [form, setForm] = useState(FILTROS_INICIALES);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [limite] = useState(50);
  const [offset, setOffset] = useState(0);
  const [exportando, setExportando] = useState(false);
  const [errorExportacion, setErrorExportacion] = useState("");

  const { data, loading, error } = useQuery(AUDITORIA_QUERY, {
    skip: !permitido,
    fetchPolicy: "network-only",
    variables: {
      granjaId: granjaActiva?.id || null,
      usuarioId: filtros.usuarioId || null,
      modelo: filtros.modelo || null,
      accion: filtros.accion || null,
      busqueda: filtros.busqueda || null,
      desde: filtros.desde || null,
      hasta: filtros.hasta || null,
      limite,
      offset,
    },
  });
  const { data: usuariosData } = useQuery(USUARIOS_QUERY, {
    skip: !permitido,
    fetchPolicy: "cache-first",
  });

  if (!permitido) {
    return (
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-8 text-center">
        <ShieldCheck className="w-10 h-10 mx-auto text-[var(--text-secondary)] mb-3" />
        <p className="font-bold text-[var(--text-primary)]">No tienes permiso para ver la auditoría.</p>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Solo superadministradores y administradores de granja pueden acceder.
        </p>
      </div>
    );
  }

  const resultado = data?.auditoria;
  const items = resultado?.items || [];
  const total = resultado?.total || 0;
  const pagina = Math.floor(offset / limite) + 1;
  const paginas = Math.max(1, Math.ceil(total / limite));

  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const aplicar = () => {
    setOffset(0);
    setFiltros({ ...form });
  };

  const limpiar = () => {
    setForm(FILTROS_INICIALES);
    setFiltros(FILTROS_INICIALES);
    setOffset(0);
  };

  const exportarCSV = async () => {
    if (!total) return;
    setExportando(true);
    setErrorExportacion("");
    try {
      const todos = [];
      for (let paginaOffset = 0; paginaOffset < total; paginaOffset += limite) {
        const respuesta = await apollo.query({
          query: AUDITORIA_QUERY,
          variables: {
            granjaId: granjaActiva?.id || null,
            usuarioId: filtros.usuarioId || null,
            modelo: filtros.modelo || null,
            accion: filtros.accion || null,
            busqueda: filtros.busqueda || null,
            desde: filtros.desde || null,
            hasta: filtros.hasta || null,
            limite,
            offset: paginaOffset,
          },
          fetchPolicy: "network-only",
        });
        todos.push(...(respuesta.data?.auditoria?.items || []));
      }
      const filas = todos.map((a) => ({
      Fecha: dayjs(a.creadoEn).format("YYYY-MM-DD HH:mm:ss"),
      Usuario: a.usuarioTexto,
      Accion: a.accion,
      Modelo: a.modelo,
      Objeto: a.objetoId,
      Granja: a.granja?.nombre || "",
      Detalle: JSON.stringify(a.detalle ?? {}),
      }));
      if (!filas.length) return;
      const encabezados = Object.keys(filas[0]);
      const escapar = (valor) => `"${String(valor ?? "").replace(/"/g, '""')}"`;
      const csv = [
        encabezados.join(","),
        ...filas.map((fila) => encabezados.map((h) => escapar(fila[h])).join(",")),
      ].join("\n");
      const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `auditoria-${dayjs().format("YYYYMMDD-HHmm")}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setErrorExportacion("No se pudo exportar la auditoría. Intenta nuevamente.");
    } finally {
      setExportando(false);
    }
  };

  const campoClase =
    "bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-[var(--text-primary)] tracking-tight flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-[var(--accent)]" /> Auditoría
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 font-medium">
            Registro de acciones críticas
            {granjaActiva ? ` · ${granjaActiva.nombre}` : " · todas las granjas"}
          </p>
        </div>
        <button
          onClick={exportarCSV}
          disabled={!total || exportando}
          className="flex items-center gap-2 bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] px-4 py-2.5 rounded-xl font-bold hover:bg-[var(--bg-secondary)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" /> {exportando ? "Exportando..." : "Exportar CSV"}
        </button>
      </div>

      {errorExportacion && <div className="bg-red-50 text-red-700 p-3 rounded-xl text-sm">{errorExportacion}</div>}

      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3 items-end">
          <div>
            <label className="text-xs font-bold text-[var(--text-secondary)] block mb-1">Usuario</label>
            <select name="usuarioId" value={form.usuarioId} onChange={cambiar} className={`${campoClase} w-full`}>
              <option value="">Todos</option>
              {(usuariosData?.usuarios || []).map((u) => (
                <option key={u.id} value={u.id}>{u.username}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--text-secondary)] block mb-1">Desde</label>
            <input type="date" name="desde" value={form.desde} onChange={cambiar} className={`${campoClase} w-full`} />
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--text-secondary)] block mb-1">Hasta</label>
            <input type="date" name="hasta" value={form.hasta} onChange={cambiar} className={`${campoClase} w-full`} />
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--text-secondary)] block mb-1">Modelo</label>
            <input
              name="modelo"
              value={form.modelo}
              onChange={cambiar}
              placeholder="Ej. Venta, Compra"
              className={`${campoClase} w-full`}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--text-secondary)] block mb-1">Acción</label>
            <select name="accion" value={form.accion} onChange={cambiar} className={`${campoClase} w-full`}>
              {ACCIONES.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--text-secondary)] block mb-1">Buscar</label>
            <input
              name="busqueda"
              value={form.busqueda}
              onChange={cambiar}
              placeholder="Usuario, modelo u objeto"
              className={`${campoClase} w-full`}
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={aplicar}
              className="flex-1 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2 rounded-xl text-sm font-bold hover:opacity-90 transition-opacity"
            >
              Aplicar
            </button>
            <button
              onClick={limpiar}
              title="Limpiar filtros"
              className="bg-[var(--bg-main)] border border-[var(--border-color)] px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-700 p-4 rounded-xl text-sm">{error.message}</div>}

      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[var(--bg-main)] text-[var(--text-secondary)]">
              <tr>
                <th className="text-left p-3 font-bold whitespace-nowrap">Fecha</th>
                <th className="text-left p-3 font-bold">Usuario</th>
                <th className="text-left p-3 font-bold">Acción</th>
                <th className="text-left p-3 font-bold">Modelo</th>
                <th className="text-left p-3 font-bold">Objeto</th>
                <th className="text-left p-3 font-bold">Granja</th>
                <th className="text-left p-3 font-bold">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[var(--text-secondary)]">Cargando auditoría...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[var(--text-secondary)]">
                    No hay registros para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                items.map((a) => (
                  <tr key={a.id} className="border-t border-[var(--border-color)] hover:bg-[var(--bg-main)]">
                    <td className="p-3 whitespace-nowrap">{dayjs(a.creadoEn).format("DD/MM/YYYY HH:mm")}</td>
                    <td className="p-3 font-medium">{a.usuarioTexto || "sistema"}</td>
                    <td className="p-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold capitalize ${COLORES_ACCION[a.accion] || "bg-slate-100 text-slate-700"}`}>
                        {a.accion}
                      </span>
                    </td>
                    <td className="p-3">{a.modelo}</td>
                    <td className="p-3 text-[var(--text-secondary)]">{a.objetoId ? `#${a.objetoId}` : "—"}</td>
                    <td className="p-3">{a.granja?.nombre || "—"}</td>
                    <td className="p-3 max-w-[280px]">
                      <span
                        className="block truncate font-mono text-xs text-[var(--text-secondary)]"
                        title={JSON.stringify(a.detalle ?? {})}
                      >
                        {JSON.stringify(a.detalle ?? {})}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between p-4 border-t border-[var(--border-color)]">
          <span className="text-sm text-[var(--text-secondary)] font-medium">
            {total} registro{total === 1 ? "" : "s"}
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setOffset(Math.max(0, offset - limite))}
              disabled={offset === 0}
              className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-main)] disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Página anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-[var(--text-secondary)]">
              Página {pagina} de {paginas}
            </span>
            <button
              onClick={() => setOffset(offset + limite)}
              disabled={offset + limite >= total}
              className="p-2 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-main)] disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Página siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
