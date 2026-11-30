import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { Bell, Check, CheckCheck, Filter, Plus, X } from "lucide-react";

const GET_NOTIFICACIONES = gql`
  query GetNotificaciones($soloNoLeidas: Boolean, $limit: Int) {
    notificaciones(soloNoLeidas: $soloNoLeidas, limit: $limit) {
      id
      mensaje
      leida
      creadaEn
      reglaId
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

const MARCAR_LEIDA = gql`
  mutation MarcarLeida($id: ID!) {
    marcarNotificacionLeida(id: $id) {
      id
      leida
    }
  }
`;

const MARCAR_TODAS = gql`
  mutation MarcarTodas {
    marcarTodasNotificacionesLeidas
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

export default function Notificaciones() {
  const [filtro, setFiltro] = useState("todas"); // "todas" | "no-leidas"
  const [mostrarReglas, setMostrarReglas] = useState(false);

  const { data, loading, refetch } = useQuery(GET_NOTIFICACIONES, {
    variables: {
      soloNoLeidas: filtro === "no-leidas",
      limit: 100,
    },
    fetchPolicy: "cache-and-network",
  });

  const [marcarLeida] = useMutation(MARCAR_LEIDA, {
    onCompleted: () => refetch(),
  });

  const [marcarTodas, { loading: loadingMarcarTodas }] = useMutation(MARCAR_TODAS, {
    onCompleted: () => refetch(),
  });

  const notificaciones = data?.notificaciones || [];
  const noLeidasCount = notificaciones.filter((n) => !n.leida).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-[var(--text-primary)]">
            Centro de Notificaciones
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Alertas automáticas del sistema según tus reglas configuradas.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setMostrarReglas(true)}
            className="flex items-center gap-2 bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] px-4 py-2.5 rounded-xl font-bold hover:bg-[var(--bg-secondary)] transition-colors"
          >
            <Filter className="w-4 h-4" /> Reglas
          </button>
          <button
            onClick={() => marcarTodas()}
            disabled={noLeidasCount === 0 || loadingMarcarTodas}
            className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCheck className="w-4 h-4" /> Marcar todas
          </button>
        </div>
      </div>

      {/* Filtros */}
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
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando notificaciones...</div>
      ) : notificaciones.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Bell className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">
            {filtro === "no-leidas" ? "No tienes notificaciones sin leer" : "No hay notificaciones"}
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
              <div className={`mt-1 flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                notif.leida ? "bg-[var(--bg-secondary)]" : "bg-[var(--accent)]/20"
              }`}>
                <Bell className={`w-5 h-5 ${notif.leida ? "text-[var(--text-secondary)]" : "text-[var(--accent)]"}`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${notif.leida ? "text-[var(--text-secondary)]" : "text-[var(--text-primary)] font-bold"}`}>
                  {notif.mensaje}
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {new Date(notif.creadaEn).toLocaleString("es-ES", {
                    day: "2-digit", month: "short", year: "numeric",
                    hour: "2-digit", minute: "2-digit",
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
// MODAL DE REGLAS
// ============================================================
function ModalReglas({ onClose }) {
  const { data, loading, refetch } = useQuery(GET_REGLAS);
  const [showNueva, setShowNueva] = useState(false);

  const reglas = data?.reglasNotificacion || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-[var(--bg-card)] w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)] flex flex-col">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Reglas de Notificación</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!showNueva ? (
            <>
              <button
                onClick={() => setShowNueva(true)}
                className="w-full mb-4 flex items-center justify-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity"
              >
                <Plus className="w-4 h-4" /> Nueva Regla
              </button>

              {loading ? (
                <div className="p-8 text-center text-[var(--text-secondary)]">Cargando reglas...</div>
              ) : reglas.length === 0 ? (
                <div className="p-8 text-center text-[var(--text-secondary)]">
                  No hay reglas configuradas aún.
                </div>
              ) : (
                <div className="space-y-3">
                  {reglas.map((regla) => (
                    <div key={regla.id} className="p-4 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-[var(--text-primary)] capitalize">
                            {regla.tipo.replace(/_/g, " ")}
                          </p>
                          <p className="text-sm text-[var(--text-secondary)] mt-1">
                            Umbral: <strong>{regla.umbral}</strong> · Canal: <strong>{regla.canal}</strong>
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] mt-1">
                            Destinatarios: {regla.destinatarios?.length || 0}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          regla.activo
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-600"
                        }`}>
                          {regla.activo ? "Activa" : "Inactiva"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <FormNuevaRegla
              onCancel={() => setShowNueva(false)}
              onSuccess={() => {
                setShowNueva(false);
                refetch();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// FORM NUEVA REGLA
// ============================================================
function FormNuevaRegla({ onCancel, onSuccess }) {
  const [tipo, setTipo] = useState("mortalidad_alta");
  const [umbral, setUmbral] = useState("");
  const [canal, setCanal] = useState("email");
  const [destinatarios, setDestinatarios] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [crearRegla, { loading }] = useMutation(CREAR_REGLA, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const TIPOS = [
    { value: "mortalidad_alta", label: "Mortalidad alta" },
    { value: "postura_baja", label: "Postura baja" },
    { value: "stock_bajo", label: "Stock bajo" },
    { value: "vacuna_proxima", label: "Vacuna próxima" },
    { value: "tratamiento_activo", label: "Tratamiento activo" },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!umbral || parseFloat(umbral) < 0) return setErrorMsg("Ingresa un umbral válido.");
    const listaDestinatarios = destinatarios
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    crearRegla({
      variables: {
        tipo,
        umbral: parseFloat(umbral),
        canal,
        destinatarios: listaDestinatarios,
        activo: true,
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMsg && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">{errorMsg}</div>}

      <div>
        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Tipo de Alerta</label>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none">
          {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Umbral (%)</label>
        <input type="number" step="0.01" value={umbral} onChange={(e) => setUmbral(e.target.value)} placeholder="Ej: 0.5" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required />
      </div>

      <div>
        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Canal</label>
        <select value={canal} onChange={(e) => setCanal(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none">
          <option value="email">Email</option>
          <option value="whatsapp">WhatsApp</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Destinatarios (separados por coma)</label>
        <input type="text" value={destinatarios} onChange={(e) => setDestinatarios(e.target.value)} placeholder="vet@ejemplo.com, admin@ejemplo.com" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" />
      </div>

      <div className="pt-2 flex gap-3">
        <button type="button" onClick={onCancel} className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity">Cancelar</button>
        <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50">
          {loading ? "Guardando..." : "Crear Regla"}
        </button>
      </div>
    </form>
  );
}