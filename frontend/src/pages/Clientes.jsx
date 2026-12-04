import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  Search, Plus, Pencil, Trash2, Users, Filter, MapPin,
  Phone, Mail, UserCheck, UserX, ChevronLeft, ChevronRight,
  AlertCircle, X
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";

// ============================================================
// QUERIES
// ============================================================
const GRANJAS_QUERY = gql`
  query GranjasParaClientes {
    granjas { id nombre codigo }
  }
`;

const CLIENTES_QUERY = gql`
  query GetClientes($granjaId: ID, $busqueda: String) {
    clientes(granjaId: $granjaId, busqueda: $busqueda) {
      id
      nombres
      apellidos
      dni
      telefono
      email
      direccion
      puedeLoguearse
      activo
    }
  }
`;

const CREAR_CLIENTE = gql`
  mutation CrearCliente(
    $nombres: String!
    $apellidos: String!
    $dni: String!
    $telefono: String!
    $email: String
    $direccion: String
  ) {
    crearCliente(
      nombres: $nombres
      apellidos: $apellidos
      dni: $dni
      telefono: $telefono
      email: $email
      direccion: $direccion
    ) {
      id
      nombres
      apellidos
      dni
    }
  }
`;

const ACTUALIZAR_CLIENTE = gql`
  mutation ActualizarCliente(
    $id: ID!
    $nombres: String
    $apellidos: String
    $telefono: String
    $email: String
    $direccion: String
  ) {
    actualizarCliente(
      id: $id
      nombres: $nombres
      apellidos: $apellidos
      telefono: $telefono
      email: $email
      direccion: $direccion
    ) {
      id
      nombres
      apellidos
    }
  }
`;

const ELIMINAR_CLIENTE = gql`
  mutation EliminarCliente($id: ID!) {
    eliminarCliente(id: $id)
  }
`;

// ============================================================
// CONSTANTES
// ============================================================
const FORM_VACIO = {
  nombres: "",
  apellidos: "",
  dni: "",
  telefono: "",
  email: "",
  direccion: "",
};

const ESTADOS = [
  { value: "todos", label: "Todos" },
  { value: "activos", label: "Activos" },
  { value: "sin_cuenta", label: "Sin cuenta" },
  { value: "inactivos", label: "Inactivos" },
];

const POR_PAGINA = 10;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Clientes() {
  const { tieneRol } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);
  const puedeEditar = tieneRol(["superadmin", "admin_granja", "encargado_ventas"]);

  const [filtroGranja, setFiltroGranja] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_VACIO);
  const [error, setError] = useState("");
  const [errorDni, setErrorDni] = useState("");
  const [errorTelefono, setErrorTelefono] = useState("");
  const [errorEmail, setErrorEmail] = useState("");

  // Cargar granjas (solo Superadmin)
  const { data: dataGranjas } = useQuery(GRANJAS_QUERY, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];

  // Cargar clientes
  const { data, loading, error: qError, refetch } = useQuery(CLIENTES_QUERY, {
    variables: {
      granjaId: filtroGranja || null,
      busqueda: busqueda.trim() || null,
    },
    fetchPolicy: "network-only",
  });

  const [crearCliente, { loading: creando }] = useMutation(CREAR_CLIENTE);
  const [actualizarCliente, { loading: actualizando }] = useMutation(ACTUALIZAR_CLIENTE);
  const [eliminarCliente] = useMutation(ELIMINAR_CLIENTE);

  const clientes = data?.clientes ?? [];

  // Filtrar por estado
  const clientesFiltrados = useMemo(() => {
    return clientes.filter((c) => {
      if (filtroEstado === "activos") return c.activo && c.puedeLoguearse;
      if (filtroEstado === "sin_cuenta") return c.activo && !c.puedeLoguearse;
      if (filtroEstado === "inactivos") return !c.activo;
      return true;
    });
  }, [clientes, filtroEstado]);

  // Paginación
  const totalPaginas = Math.ceil(clientesFiltrados.length / POR_PAGINA);
  const inicio = (pagina - 1) * POR_PAGINA;
  const paginados = clientesFiltrados.slice(inicio, inicio + POR_PAGINA);

  // Abrir modales
  const abrirCrear = () => {
    setEditando(null);
    setForm(FORM_VACIO);
    setError("");
    setErrorDni("");
    setErrorTelefono("");
    setErrorEmail("");
    setModalOpen(true);
  };

  const abrirEditar = (c) => {
    setEditando(c);
    setForm({
      nombres: c.nombres,
      apellidos: c.apellidos,
      dni: c.dni,
      telefono: c.telefono,
      email: c.email || "",
      direccion: c.direccion || "",
    });
    setError("");
    setErrorDni("");
    setErrorTelefono("");
    setErrorEmail("");
    setModalOpen(true);
  };

  const cerrar = () => setModalOpen(false);

  // Validaciones
  const onChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });

    if (name === "dni") {
      if (value && !/^\d{6,15}$/.test(value)) {
        setErrorDni("El DNI debe tener entre 6 y 15 dígitos.");
      } else {
        setErrorDni("");
      }
    }
    if (name === "telefono") {
      if (value && !/^[\d+\-() ]{6,20}$/.test(value)) {
        setErrorTelefono("Teléfono inválido (6-20 caracteres).");
      } else {
        setErrorTelefono("");
      }
    }
    if (name === "email") {
      if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        setErrorEmail("Email inválido.");
      } else {
        setErrorEmail("");
      }
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.nombres.trim()) return setError("Los nombres son obligatorios.");
    if (!form.apellidos.trim()) return setError("Los apellidos son obligatorios.");
    if (!form.dni.trim()) return setError("El DNI es obligatorio.");
    if (errorDni) return setError(errorDni);
    if (!form.telefono.trim()) return setError("El teléfono es obligatorio.");
    if (errorTelefono) return setError(errorTelefono);
    if (errorEmail) return setError(errorEmail);

    try {
      if (editando) {
        await actualizarCliente({
          variables: {
            id: editando.id,
            nombres: form.nombres.trim(),
            apellidos: form.apellidos.trim(),
            telefono: form.telefono.trim(),
            email: form.email.trim() || null,
            direccion: form.direccion.trim(),
          },
        });
      } else {
        await crearCliente({
          variables: {
            nombres: form.nombres.trim(),
            apellidos: form.apellidos.trim(),
            dni: form.dni.trim(),
            telefono: form.telefono.trim(),
            email: form.email.trim() || null,
            direccion: form.direccion.trim(),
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
    if (!window.confirm("¿Eliminar este cliente? Esta acción no se puede deshacer.")) return;
    try {
      await eliminarCliente({ variables: { id } });
      refetch();
    } catch (err) {
      alert(err.message);
    }
  };

  // Resetear página al cambiar filtros
  const cambiarFiltro = (setter, valor) => {
    setter(valor);
    setPagina(1);
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div>
        <h1 className="text-2xl md:text-3xl font-black text-[var(--text-primary)] flex items-center gap-2">
          <Users className="w-7 h-7 text-[var(--accent)]" /> Clientes
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Gestiona los compradores de tu granja.
        </p>
      </div>

      {/* FILTROS GLOBALES */}
      <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex flex-wrap items-center gap-4">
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
            value={filtroEstado}
            onChange={(e) => cambiarFiltro(setFiltroEstado, e.target.value)}
          >
            {ESTADOS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
          </select>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="w-full bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl pl-9 pr-3 py-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              placeholder="Buscar por nombre, DNI o teléfono..."
              value={busqueda}
              onChange={(e) => cambiarFiltro(setBusqueda, e.target.value)}
            />
          </div>
          {puedeEditar && (
            <button
              onClick={abrirCrear}
              className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2 rounded-xl font-bold text-sm hover:opacity-90 transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Nuevo Cliente
            </button>
          )}
        </div>
      </div>

      {/* ERROR */}
      {qError && (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl border border-red-200">
          <p className="font-bold mb-1">Error al cargar clientes:</p>
          <p className="text-sm font-mono bg-white p-2 rounded border border-red-200">{qError.message}</p>
        </div>
      )}

      {/* TABLA CON SCROLL INTERNO */}
      {loading ? (
        <div className="p-12 text-center text-[var(--text-secondary)]">Cargando clientes...</div>
      ) : clientesFiltrados.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Users className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay clientes</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {busqueda ? "No se encontraron clientes con esa búsqueda." : "Crea tu primer cliente para verlo aquí."}
          </p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-main)] border-b border-[var(--border-color)] sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">DNI</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Nombre</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Teléfono</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Email</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Dirección</th>
                  <th className="px-4 py-3 text-center font-bold text-[var(--text-secondary)] uppercase text-xs">Login</th>
                  {puedeEditar && <th className="px-4 py-3 text-center font-bold text-[var(--text-secondary)] uppercase text-xs">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {paginados.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--bg-secondary)]/50 transition-colors">
                    <td className="px-4 py-3 font-bold text-[var(--text-primary)]">{c.dni}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[var(--text-primary)]">{c.nombres} {c.apellidos}</p>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <span className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5" /> {c.telefono}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {c.email ? (
                        <span className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5" /> {c.email}
                        </span>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {c.direccion ? (
                        <span className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" /> {c.direccion}
                        </span>
                      ) : <span className="text-orange-500 text-xs">Sin dirección</span>}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {c.puedeLoguearse ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-green-100 text-green-700">
                          <UserCheck className="w-3 h-3" /> Activo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-gray-100 text-gray-600">
                          <UserX className="w-3 h-3" /> Sin cuenta
                        </span>
                      )}
                    </td>
                    {puedeEditar && (
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <button
                          onClick={() => abrirEditar(c)}
                          className="text-[var(--accent)] hover:bg-[var(--accent)]/10 p-2 rounded-lg transition-colors mr-1"
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onEliminar(c.id)}
                          className="text-red-500 hover:bg-red-50 p-2 rounded-lg transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* PAGINACIÓN */}
          {totalPaginas > 1 && (
            <div className="flex justify-between items-center px-4 py-3 border-t border-[var(--border-color)]">
              <p className="text-xs text-[var(--text-secondary)]">
                Página {pagina} de {totalPaginas} · {clientesFiltrados.length} clientes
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

      {/* MODAL CREAR/EDITAR */}
      {modalOpen && (
        <Modal onClose={cerrar} title={editando ? "Editar Cliente" : "Nuevo Cliente"}>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Nombres *">
                <input
                  name="nombres"
                  className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                  value={form.nombres}
                  onChange={onChange}
                  required
                />
              </Field>
              <Field label="Apellidos *">
                <input
                  name="apellidos"
                  className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                  value={form.apellidos}
                  onChange={onChange}
                  required
                />
              </Field>
              <Field label="DNI *" error={errorDni}>
                <input
                  name="dni"
                  className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm disabled:opacity-60"
                  value={form.dni}
                  onChange={onChange}
                  required
                  disabled={!!editando}
                  placeholder="Solo dígitos (6-15)"
                />
              </Field>
              <Field label="Teléfono *" error={errorTelefono}>
                <input
                  name="telefono"
                  className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                  value={form.telefono}
                  onChange={onChange}
                  required
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Email" error={errorEmail}>
                  <input
                    name="email"
                    type="email"
                    className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                    value={form.email}
                    onChange={onChange}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Dirección">
                  <input
                    name="direccion"
                    className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm"
                    value={form.direccion}
                    onChange={onChange}
                    placeholder="Ej: Av. Principal #123"
                  />
                </Field>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" /> {error}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={cerrar}
                className="px-4 py-2 bg-[var(--bg-secondary)] text-[var(--text-primary)] rounded-xl font-bold text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creando || actualizando}
                className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-text)] rounded-xl font-bold text-sm disabled:opacity-50"
              >
                {creando || actualizando ? "Guardando..." : editando ? "Guardar Cambios" : "Crear Cliente"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================
function Modal({ children, onClose, title }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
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

function Field({ label, children, error }) {
  return (
    <div>
      <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">{label}</label>
      {children}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}