import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  Bell, Check, CheckCheck, Filter, Plus, X, Building2,
  Pencil, Trash2, Power, Play, AlertCircle,
} from "lucide-react";

// ============================================================
// QUERIES
// ============================================================
const GET_NOTIFICACIONES = gql`
  query GetNotificaciones(
    $granjaId: ID
    $todasGranjas: Boolean
    $soloNoLeidas: Boolean
    $limit: Int
  ) {
    notificaciones(
      granjaId: $granjaId
      todasGranjas: $todasGranjas
      soloNoLeidas: $soloNoLeidas
      limit: $limit
    ) {
      id
      mensaje
      leida
      creadaEn
      reglaId
      granja {
        id
        nombre
      }
    }
  }
`;

const GET_CONTEO_POR_GRANJA = gql`
  query GetConteoPorGranja($soloNoLeidas: Boolean) {
    notificacionesPorGranja(soloNoLeidas: $soloNoLeidas) {
      granjaId
      granjaNombre
      total
      noLeidas
    }
  }
`;

const GET_GRANJAS = gql`
  query GetGranjasParaFiltro {
    granjas {
      id
      nombre
      codigo
    }
  }
`;

const GET_REGLAS = gql`
  query GetReglas {
    reglasNotificacion {
      id
      tipo
      umbral
      canal
      destinatarios
      activo
    }
  }
`;

// ============================================================
// MUTATIONS
// ============================================================
const MARCAR_LEIDA = gql`
  mutation MarcarLeida($id: ID!) {
    marcarNotificacionLeida(id: $id, leida: true) {
      id
      leida
    }
  }
`;

const MARCAR_TODAS = gql`
  mutation MarcarTodas($granjaId: ID) {
    marcarTodasLeidas(granjaId: $granjaId)
  }
`;

const CREAR_REGLA = gql`
  mutation CrearRegla(
    $tipo: String!
    $umbral: Decimal!
    $canal: String
    $destinatarios: JSON
    $activo: Boolean
  ) {
    crearReglaNotificacion(
      tipo: $tipo
      umbral: $umbral
      canal: $canal
      destinatarios: $destinatarios
      activo: $activo
    ) {
      id
      tipo
      umbral
      canal
      activo
    }
  }
`;

const ACTUALIZAR_REGLA = gql`
  mutation ActualizarRegla(
    $id: ID!
    $tipo: String
    $umbral: Decimal
    $canal: String
    $destinatarios: JSON
    $activo: Boolean
  ) {
    actualizarReglaNotificacion(
      id: $id
      tipo: $tipo
      umbral: $umbral
      canal: $canal
      destinatarios: $destinatarios
      activo: $activo
    ) {
      id
      tipo
      umbral
      canal
      destinatarios
      activo
    }
  }
`;

const ELIMINAR_REGLA = gql`
  mutation EliminarRegla($id: ID!) {
    eliminarReglaNotificacion(id: $id)
  }
`;

const TOGGLE_REGLA = gql`
  mutation ToggleRegla($id: ID!) {
    toggleReglaNotificacion(id: $id) {
      id
      activo
    }
  }
`;

const EVALUAR_REGLAS = gql`
  mutation EvaluarReglas {
    evaluarReglasNotificacion
  }
`;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Notificaciones() {
  const [filtro, setFiltro] = useState("todas"); // "todas" | "no-leidas"
  const [granjaFiltro, setGranjaFiltro] = useState(""); // "" = todas las granjas
  const [mostrarReglas, setMostrarReglas] = useState(false);
  const [evaluando, setEvaluando] = useState(false);

  // 1) Lista de granjas (para el selector)
  const { data: granjasData } = useQuery(GET_GRANJAS, {
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });
  const granjas = granjasData?.granjas || [];

  // 2) Notificaciones
  const { data, loading, error, refetch } = useQuery(GET_NOTIFICACIONES, {
    variables: {
      granjaId: granjaFiltro || null,
      todasGranjas: !granjaFiltro,
      soloNoLeidas: filtro === "no-leidas",
      limit: 100,
    },
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });

  // 3) Conteo por granja
  const { data: conteoData, refetch: refetchConteo } = useQuery(GET_CONTEO_POR_GRANJA, {
    variables: { soloNoLeidas: true },
    fetchPolicy: "cache-and-network",
    errorPolicy: "all",
  });

  const conteos = conteoData?.notificacionesPorGranja || [];

  // Mutations
  const [marcarLeida] = useMutation(MARCAR_LEIDA, {
    onCompleted: () => {
      refetch();
      refetchConteo();
    },
  });

  const [marcarTodas, { loading: loadingMarcarTodas }] = useMutation(MARCAR_TODAS, {
    onCompleted: () => {
      refetch();
      refetchConteo();
    },
  });

  const [evaluarReglas] = useMutation(EVALUAR_REGLAS, {
    onCompleted: (result) => {
      setEvaluando(false);
      const creadas = result?.evaluarReglasNotificacion ?? 0;
      alert(
        creadas > 0
          ? `✅ Se crearon ${creadas} notificación(es) nueva(s).`
          : "ℹ️ No hay nuevas notificaciones para crear."
      );
      refetch();
      refetchConteo();
    },
    onError: (err) => {
      setEvaluando(false);
      alert(`❌ Error al evaluar: ${err.message}`);
    },
  });

  const handleEvaluar = () => {
    if (!confirm("¿Evaluar todas las reglas ahora? Se crearán notificaciones si hay condiciones cumplidas.")) return;
    setEvaluando(true);
    evaluarReglas();
  };

  const notificaciones = data?.notificaciones || [];
  const noLeidasCount = notificaciones.filter((n) => !n.leida).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-[var(--text-primary)]">
            Centro de Notificaciones
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Alertas automáticas del sistema según tus reglas configuradas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleEvaluar}
            disabled={evaluando}
            className="flex items-center gap-2 bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] px-4 py-2.5 rounded-xl font-bold hover:bg-[var(--bg-secondary)] transition-colors disabled:opacity-50"
          >
            <Play className="w-4 h-4" /> {evaluando ? "Evaluando..." : "Evaluar ahora"}
          </button>
          <button
            onClick={() => setMostrarReglas(true)}
            className="flex items-center gap-2 bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] px-4 py-2.5 rounded-xl font-bold hover:bg-[var(--bg-secondary)] transition-colors"
          >
            <Filter className="w-4 h-4" /> Reglas
          </button>
          <button
            onClick={() => marcarTodas({ variables: { granjaId: granjaFiltro || null } })}
            disabled={noLeidasCount === 0 || loadingMarcarTodas}
            className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCheck className="w-4 h-4" /> Marcar todas
          </button>
        </div>
      </div>

      {/* Filtro por granja (solo si hay más de una) */}
      {granjas.length > 1 && (
        <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl px-4 py-3">
          <Building2 className="w-4 h-4 text-[var(--text-secondary)]" />
          <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">
            Granja
          </label>
          <select
            value={granjaFiltro}
            onChange={(e) => setGranjaFiltro(e.target.value)}
            className="flex-1 px-3 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-lg text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
          >
            <option value="">Todas las granjas</option>
            {granjas.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nombre} ({g.codigo})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Badges de conteo por granja */}
      {conteos.length > 0 && !granjaFiltro && (
        <div className="flex flex-wrap gap-2">
          {conteos.map((c) => (
            <button
              key={c.granjaId}
              onClick={() => setGranjaFiltro(c.granjaId)}
              className="flex items-center gap-2 px-3 py-1.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-full text-xs font-bold hover:bg-[var(--bg-secondary)] transition-colors"
            >
              <span className="text-[var(--text-primary)]">{c.granjaNombre}</span>
              {c.noLeidas > 0 && (
                <span className="bg-red-500 text-white rounded-full px-2 py-0.5 text-[10px]">
                  {c.noLeidas}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Filtros leídas/no leídas */}
      <div className="flex gap-2 border-b border-[var(--border-color)] pb-2">
        <button
          onClick={() => setFiltro("todas")}
          className={`px-4 py-2 rounded-t-lg font-bold text-sm transition-colors ${
            filtro === "todas"
              ? "bg-[var(--accent)] text-[var(--accent-text)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
          }`}
        >
          Todas ({notificaciones.length})
        </button>
        <button
          onClick={() => setFiltro("no-leidas")}
          className={`px-4 py-2 rounded-t-lg font-bold text-sm transition-colors ${
            filtro === "no-leidas"
              ? "bg-[var(--accent)] text-[var(--accent-text)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
          }`}
        >
          No leídas ({noLeidasCount})
        </button>
      </div>

      {/* Listado */}
      {loading && notificaciones.length === 0 ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">
          Cargando notificaciones...
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl text-sm font-medium">
          Error: {error.message}
        </div>
      ) : notificaciones.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Bell className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">
            {filtro === "no-leidas"
              ? "No tienes notificaciones sin leer"
              : "No hay notificaciones"}
          </p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Las alertas aparecerán aquí cuando las reglas se disparen.
          </p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] divide-y divide-[var(--border-color)]">
          {notificaciones.map((notif) => (
            <div
              key={notif.id}
              className={`flex items-start gap-4 p-4 hover:bg-[var(--bg-secondary)] transition-colors ${
                !notif.leida ? "bg-[var(--accent)]/5" : ""
              }`}
            >
              <div
                className={`mt-1 flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                  notif.leida ? "bg-[var(--bg-secondary)]" : "bg-[var(--accent)]/20"
                }`}
              >
                <Bell
                  className={`w-5 h-5 ${
                    notif.leida ? "text-[var(--text-secondary)]" : "text-[var(--accent)]"
                  }`}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p
                  className={`text-sm ${
                    notif.leida
                      ? "text-[var(--text-secondary)]"
                      : "text-[var(--text-primary)] font-bold"
                  }`}
                >
                  {notif.mensaje}
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {notif.granja?.nombre && (
                    <span className="font-bold">{notif.granja.nombre} · </span>
                  )}
                  {new Date(notif.creadaEn).toLocaleString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
              {!notif.leida && (
                <button
                  onClick={() => marcarLeida({ variables: { id: notif.id } })}
                  className="flex-shrink-0 p-2 text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-secondary)] rounded-lg transition-colors"
                  title="Marcar como leída"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {mostrarReglas && (
        <ModalReglas onClose={() => setMostrarReglas(false)} />
      )}
    </div>
  );
}

// ============================================================
// MODAL DE REGLAS (CON CRUD COMPLETO)
// ============================================================
function ModalReglas({ onClose }) {
  const { data, loading, error, refetch } = useQuery(GET_REGLAS, {
    fetchPolicy: "network-only",
    errorPolicy: "all",
  });
  const [modo, setModo] = useState("lista"); // "lista" | "nueva" | "editar"
  const [reglaEditar, setReglaEditar] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const [eliminarRegla, { loading: loadingEliminar }] = useMutation(ELIMINAR_REGLA, {
    onCompleted: () => {
      refetch();
      setErrorMsg("");
    },
    onError: (err) => setErrorMsg(err.message),
  });

  const [toggleRegla, { loading: loadingToggle }] = useMutation(TOGGLE_REGLA, {
    onCompleted: () => {
      refetch();
      setErrorMsg("");
    },
    onError: (err) => setErrorMsg(err.message),
  });

  const reglas = data?.reglasNotificacion || [];

  const handleEliminar = (id) => {
    if (!window.confirm("¿Eliminar esta regla? Esta acción no se puede deshacer.")) return;
    eliminarRegla({ variables: { id } });
  };

  const handleEditar = (regla) => {
    setReglaEditar(regla);
    setModo("editar");
  };

  const handleSuccess = () => {
    setModo("lista");
    setReglaEditar(null);
    refetch();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-[var(--bg-card)] w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)] flex flex-col">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">
            {modo === "lista" && "Reglas de Notificación"}
            {modo === "nueva" && "Nueva Regla"}
            {modo === "editar" && "Editar Regla"}
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {errorMsg && (
            <div className="flex items-center gap-2 bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200 mb-4">
              <AlertCircle className="w-4 h-4" />
              {errorMsg}
            </div>
          )}

          {error && modo === "lista" && (
            <div className="flex items-center gap-2 bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200 mb-4">
              <AlertCircle className="w-4 h-4" />
              {error.message}
            </div>
          )}

          {modo === "lista" && (
            <>
              <button
                onClick={() => setModo("nueva")}
                className="w-full mb-4 flex items-center justify-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity"
              >
                <Plus className="w-4 h-4" /> Nueva Regla
              </button>

              {loading ? (
                <div className="p-8 text-center text-[var(--text-secondary)]">
                  Cargando reglas...
                </div>
              ) : reglas.length === 0 ? (
                <div className="p-8 text-center text-[var(--text-secondary)]">
                  No hay reglas configuradas aún.
                </div>
              ) : (
                <div className="space-y-3">
                  {reglas.map((regla) => (
                    <div
                      key={regla.id}
                      className="p-4 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]"
                    >
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-[var(--text-primary)] capitalize">
                            {regla.tipo.replace(/_/g, " ")}
                          </p>
                          <p className="text-sm text-[var(--text-secondary)] mt-1">
                            Umbral: <strong>{regla.umbral}</strong> · Canal:{" "}
                            <strong>{regla.canal}</strong>
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] mt-1">
                            Destinatarios: {regla.destinatarios?.length || 0}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              regla.activo
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {regla.activo ? "Activa" : "Inactiva"}
                          </span>
                          <div className="flex gap-1">
                            <button
                              onClick={() => toggleRegla({ variables: { id: regla.id } })}
                              disabled={loadingToggle}
                              className={`p-1.5 rounded-lg transition-colors ${
                                regla.activo
                                  ? "text-green-600 hover:bg-green-50"
                                  : "text-gray-400 hover:bg-gray-50"
                              } disabled:opacity-50`}
                              title={regla.activo ? "Desactivar" : "Activar"}
                            >
                              <Power className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleEditar(regla)}
                              className="p-1.5 text-[var(--text-secondary)] hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Editar"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleEliminar(regla.id)}
                              disabled={loadingEliminar}
                              className="p-1.5 text-[var(--text-secondary)] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                              title="Eliminar"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {(modo === "nueva" || modo === "editar") && (
            <FormRegla
              reglaInicial={modo === "editar" ? reglaEditar : null}
              onCancel={() => {
                setModo("lista");
                setReglaEditar(null);
              }}
              onSuccess={handleSuccess}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// FORM REGLA (NUEVA / EDITAR)
// ============================================================
function FormRegla({ reglaInicial, onCancel, onSuccess }) {
  const esEdicion = !!reglaInicial;

  const [tipo, setTipo] = useState(reglaInicial?.tipo || "mortalidad_alta");
  const [umbral, setUmbral] = useState(reglaInicial?.umbral?.toString() || "");
  const [canal, setCanal] = useState(reglaInicial?.canal || "email");
  const [destinatarios, setDestinatarios] = useState(
    reglaInicial?.destinatarios?.join(", ") || ""
  );
  const [activo, setActivo] = useState(reglaInicial?.activo ?? true);
  const [errorMsg, setErrorMsg] = useState("");

  const [crearRegla, { loading: loadingCrear }] = useMutation(CREAR_REGLA, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const [actualizarRegla, { loading: loadingActualizar }] = useMutation(
    ACTUALIZAR_REGLA,
    {
      onCompleted: onSuccess,
      onError: (err) => setErrorMsg(err.message),
    }
  );

  const loading = loadingCrear || loadingActualizar;

  const TIPOS = [
    { value: "mortalidad_alta", label: "Mortalidad alta" },
    { value: "postura_baja", label: "Postura baja" },
    { value: "stock_bajo", label: "Stock bajo" },
    { value: "insumo_por_vencer", label: "Insumo por vencer" },
    { value: "vacuna_proxima", label: "Vacuna próxima" },
    { value: "tratamiento_activo", label: "Tratamiento activo" },
    { value: "limpieza_pendiente", label: "Limpieza pendiente" },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!umbral || parseFloat(umbral) < 0) {
      return setErrorMsg("Ingresa un umbral válido (mayor o igual a 0).");
    }

    const listaDestinatarios = destinatarios
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (esEdicion) {
      actualizarRegla({
        variables: {
          id: reglaInicial.id,
          tipo,
          umbral: parseFloat(umbral),
          canal,
          destinatarios: listaDestinatarios,
          activo,
        },
      });
    } else {
      crearRegla({
        variables: {
          tipo,
          umbral: parseFloat(umbral),
          canal,
          destinatarios: listaDestinatarios,
          activo: true,
        },
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMsg && (
        <div className="flex items-center gap-2 bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">
          <AlertCircle className="w-4 h-4" />
          {errorMsg}
        </div>
      )}

      <div>
        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
          Tipo de Alerta
        </label>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
        >
          {TIPOS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
          Umbral (%)
        </label>
        <input
          type="number"
          step="0.01"
          value={umbral}
          onChange={(e) => setUmbral(e.target.value)}
          placeholder="Ej: 0.5"
          className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
          required
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
          Canal
        </label>
        <select
          value={canal}
          onChange={(e) => setCanal(e.target.value)}
          className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
        >
          <option value="email">Email</option>
          <option value="whatsapp">WhatsApp</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
          Destinatarios (separados por coma)
        </label>
        <input
          type="text"
          value={destinatarios}
          onChange={(e) => setDestinatarios(e.target.value)}
          placeholder="vet@ejemplo.com, admin@ejemplo.com"
          className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
        />
      </div>

      {esEdicion && (
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="activo"
            checked={activo}
            onChange={(e) => setActivo(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-[var(--accent)] focus:ring-[var(--accent)]"
          />
          <label
            htmlFor="activo"
            className="text-sm font-medium text-[var(--text-primary)]"
          >
            Regla activa
          </label>
        </div>
      )}

      <div className="pt-2 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {loading ? "Guardando..." : esEdicion ? "Guardar Cambios" : "Crear Regla"}
        </button>
      </div>
    </form>
  );
}