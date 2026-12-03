import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronDown, Play, Search, Sparkles } from "lucide-react";
import { GUIDED_MODULE_COPY, HELP_TOPICS } from "../learning/helpContent";
import { useAuth } from "../auth/AuthContext";
import { useModulos } from "../hooks/useModulos";

const ACCESS = {
  granjas: { roles: ["superadmin", "admin_granja", "encargado_produccion"], modulo: "granjas" },
  galpones: { roles: ["superadmin", "admin_granja", "encargado_produccion"], modulo: "granjas" },
  lotes: { roles: ["superadmin", "admin_granja", "encargado_produccion"], modulo: "granjas" },
  produccion: { roles: ["superadmin", "admin_granja", "encargado_produccion", "encargado_sanidad"], modulo: "granjas" },
  pedidos: { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "comercializacion" },
  "faq-pedidos": { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "comercializacion" },
  clientes: { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "comercializacion" },
  productos: { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "comercializacion" },
  ventas: { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "comercializacion" },
  entregas: { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "comercializacion" },
  "portal-publico": { roles: [] },
  insumos: { roles: ["superadmin", "admin_granja", "encargado_almacen", "encargado_produccion"] },
  proveedores: { roles: ["superadmin", "admin_granja", "encargado_almacen"] },
  compras: { roles: ["superadmin", "admin_granja", "encargado_almacen"] },
  "medicamentos-alimento": { roles: ["superadmin", "admin_granja", "encargado_almacen", "encargado_produccion"] },
  sanidad: { roles: ["superadmin", "admin_granja", "encargado_sanidad", "encargado_produccion"], modulo: "sanidad" },
  aves: { roles: ["superadmin", "admin_granja", "encargado_produccion"], modulo: "aves" },
  abono: { roles: ["superadmin", "admin_granja", "encargado_ventas", "encargado_produccion"], modulo: "abono" },
  administracion: { roles: ["superadmin", "admin_granja"], modulo: "administracion" },
  "administracion-general": { roles: ["superadmin", "admin_granja"] },
  modulos: { roles: ["superadmin", "admin_granja"], modulo: "administracion" },
  configuracion: { roles: ["superadmin", "admin_granja"], modulo: "administracion" },
  reportes: { roles: ["superadmin", "admin_granja"], modulo: "reportes_avanzados" },
  notificaciones: { roles: [], modulo: "notificaciones" },
  recibos: { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "reportes_avanzados" },
  pos: { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "pos" },
  precios: { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "precios_dinamicos" },
  alimento: { roles: ["superadmin", "admin_granja", "encargado_produccion"], modulo: "fabricacion_alimento" },
  ambiente: { roles: ["superadmin", "admin_granja", "encargado_produccion", "encargado_sanidad"], modulo: "ambiente" },
  faenado: { roles: ["superadmin", "admin_granja", "encargado_produccion"], modulo: "faenado" },
  reparto: { roles: ["superadmin", "admin_granja", "encargado_ventas"], modulo: "reparto" },
  sesion: { roles: [] },
  inicio: { roles: [] },
  conexion: { roles: [] },
};

export default function CentroAyuda() {
  const { usuario } = useAuth();
  const { tieneModulo, loading: loadingModulos } = useModulos();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [openTopic, setOpenTopic] = useState("inicio");
  const roles = usuario?.roles?.map((role) => role.codigo) || [];
  const superadmin = roles.includes("superadmin");
  const categories = ["Todos", ...new Set(HELP_TOPICS.map((topic) => topic.category))];
  const isModuleGuide = (topic) => !["Guía básica", "Solución de problemas"].includes(topic.category)
    && !["inventario-general", "administracion-general", "modulos"].includes(topic.id);
  const topics = useMemo(() => HELP_TOPICS.filter((topic) => {
    const text = `${topic.title} ${topic.category} ${topic.summary} ${topic.keywords}`.toLocaleLowerCase();
    return text.includes(query.trim().toLocaleLowerCase()) && (category === "Todos" || topic.category === category);
  }), [category, query]);

  useEffect(() => {
    if (!openTopic) return;
    document.querySelector(`[data-topic-id="${openTopic}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [openTopic]);

  const canOpen = (id) => {
    if (loadingModulos) return false;
    const access = ACCESS[id];
    if (!access) return false;
    if (superadmin) return true;
    if (access.roles.length && !access.roles.some((role) => roles.includes(role))) return false;
    return !access.modulo || tieneModulo(access.modulo);
  };

  const startTour = () => window.dispatchEvent(new Event("avicontrol:start-learning-tour"));
  const startModuleGuide = (topic, allowed) => {
    if (!allowed || !topic.route) {
      setOpenTopic(topic.id);
      return;
    }
    const copy = GUIDED_MODULE_COPY[topic.id];
    const steps = copy ? [
      {
        target: "heading",
        title: topic.title,
        body: copy.purpose,
      },
      {
        target: copy.actionTarget || "action",
        match: copy.tabNavText,
        title: copy.actionTitle,
        body: copy.action,
        allowClick: copy.actionAllowClick,
      },
      {
        target: copy.listTarget || "list",
        title: copy.listTitle,
        body: copy.list,
      },
    ] : [
      { target: "heading", title: topic.title, body: topic.summary },
      { target: "action", title: "Acción principal", body: topic.details[1] || topic.details[0] },
      { target: "list", title: "Consulta y seguimiento", body: topic.details[2] || topic.details[1] || topic.summary },
    ];
    window.dispatchEvent(new CustomEvent("avicontrol:start-module-guide", { detail: { route: topic.route, steps } }));
  };

  return (
    <div className="space-y-7" data-avicontrol-tour="tour-page-content">
      <header className="rounded-3xl bg-[var(--bg-card)] border border-[var(--border-color)] p-6 md:p-8 shadow-sm">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[var(--bg-secondary)] px-3 py-1 text-xs font-black uppercase tracking-wide text-[var(--text-secondary)]">
              <Sparkles className="h-4 w-4" /> Guías prácticas de Avicontrol
            </div>
            <h1 className="text-3xl font-black text-[var(--text-primary)]">Aprende a usar Avicontrol</h1>
            <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">Busca un módulo, abre su guía paso a paso o vuelve a realizar el recorrido de bienvenida.</p>
          </div>
          <button onClick={startTour} className="btn-primary shrink-0" type="button"><Play className="h-4 w-4" /> Iniciar o retomar recorrido</button>
        </div>
        <label className="mt-6 flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-4 py-3 focus-within:ring-2 focus-within:ring-[var(--accent)]">
          <Search className="h-5 w-5 text-[var(--text-secondary)]" aria-hidden="true" />
          <span className="sr-only">Buscar en el centro de ayuda</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca temas, módulos o errores comunes…" className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]" />
        </label>
      </header>

      <section aria-label="Filtrar guías" className="flex gap-2 overflow-x-auto pb-1">
        {categories.map((item) => <button key={item} onClick={() => setCategory(item)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition-colors ${category === item ? "bg-[var(--accent)] text-[var(--accent-text)]" : "border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`} type="button">{item}</button>)}
      </section>

      <section className="grid gap-4 lg:grid-cols-2" aria-live="polite">
        {topics.map((topic) => {
          const expanded = openTopic === topic.id;
          const allowed = topic.route && canOpen(topic.id);
          return (
            <article key={topic.id} data-topic-id={topic.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-sm">
              <button type="button" onClick={() => setOpenTopic(expanded ? "" : topic.id)} aria-expanded={expanded} className="flex w-full items-start gap-4 p-5 text-left">
                <span className="mt-0.5 rounded-xl bg-[var(--bg-secondary)] p-2.5 text-[var(--text-secondary)]"><BookOpen className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="text-xs font-black uppercase tracking-wide text-[var(--text-secondary)]">{topic.category}</span>
                  <span className="mt-1 block text-lg font-black text-[var(--text-primary)]">{topic.title}</span>
                  <span className="mt-1 block text-sm leading-5 text-[var(--text-secondary)]">{topic.summary}</span>
                </span>
                <ChevronDown className={`mt-2 h-5 w-5 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
              </button>
              {isModuleGuide(topic) && <div className="px-5 pb-4">
                <button type="button" onClick={() => startModuleGuide(topic, allowed)} className="btn-primary w-full sm:w-auto">
                  <BookOpen className="h-4 w-4" /> Aprende a usar
                </button>
              </div>}
              {expanded && <div className="border-t border-[var(--border-color)] px-5 pb-5 pt-4">
                <ol className="space-y-3">
                  {topic.details.map((detail, index) => <li key={detail} className="flex gap-3 text-sm leading-6 text-[var(--text-secondary)]"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-secondary)] text-xs font-black text-[var(--text-primary)]">{index + 1}</span>{detail}</li>)}
                </ol>
                {topic.route && !allowed && <p className="mt-4 text-xs text-[var(--text-secondary)]">Puedes aprender el flujo aquí. El acceso a esta sección depende de tu rol y los módulos habilitados.</p>}
              </div>}
            </article>
          );
        })}
        {topics.length === 0 && <div className="lg:col-span-2 rounded-2xl border border-dashed border-[var(--border-color)] p-10 text-center text-sm text-[var(--text-secondary)]">No encontré guías con esa búsqueda. Prueba con otra palabra.</div>}
      </section>
      <p className="text-xs leading-5 text-[var(--text-secondary)]">Las opciones y los permisos pueden variar según la configuración de tu organización. Si una función que necesitas no aparece, consulta a tu administrador.</p>
    </div>
  );
}
