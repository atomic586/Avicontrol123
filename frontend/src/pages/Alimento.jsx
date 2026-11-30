import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { Plus, Package, FlaskConical, Factory, AlertTriangle, X } from "lucide-react";

// ============================================================
// QUERIES
// ============================================================
const GET_MATERIAS_PRIMAS = gql`
  query MateriasPrimas {
    materiasPrimas {
      id nombre descripcion unidadMedida
      stockKg stockMinimoKg costoPorKg activo
    }
  }
`;

const GET_FORMULAS = gql`
  query FormulasAlimento {
    formulasAlimento {
      id nombre etapaLote costoPorKg sumaPorcentajes activo
      ingredientes {
        id porcentaje
        materiaPrima { id nombre costoPorKg }
      }
    }
  }
`;

const GET_PRODUCCIONES = gql`
  query ProduccionesAlimento {
    produccionesAlimento {
      id fecha cantidadKg costoTotal costoPorKg responsable
      formula { id nombre }
      insumoGenerado { id nombre stock }
    }
  }
`;

const GET_INSUMOS_ALIMENTO = gql`
  query InsumosAlimento {
    insumos(tipo: "alimento") { id nombre stock }
  }
`;

// ============================================================
// MUTATIONS
// ============================================================
const CREAR_MATERIA_PRIMA = gql`
  mutation CrearMateriaPrima(
    $nombre: String!, $costoPorKg: Decimal!, $stockKg: Decimal,
    $stockMinimoKg: Decimal, $descripcion: String
  ) {
    crearMateriaPrima(
      nombre: $nombre, costoPorKg: $costoPorKg, stockKg: $stockKg,
      stockMinimoKg: $stockMinimoKg, descripcion: $descripcion
    ) { id nombre }
  }
`;

const REABASTECER_MATERIA_PRIMA = gql`
  mutation ReabastecerMateriaPrima($id: ID!, $cantidadKg: Decimal!) {
    reabastecerMateriaPrima(id: $id, cantidadKg: $cantidadKg) {
      id stockKg
    }
  }
`;

const CREAR_FORMULA = gql`
  mutation CrearFormulaAlimento(
    $nombre: String!, $etapaLote: String,
    $ingredientes: [IngredienteFormulaInput!]!
  ) {
    crearFormulaAlimento(
      nombre: $nombre, etapaLote: $etapaLote, ingredientes: $ingredientes
    ) { id nombre }
  }
`;

const FABRICAR_ALIMENTO = gql`
  mutation FabricarAlimento(
    $formulaId: ID!, $fecha: Date!, $cantidadKg: Decimal!,
    $insumoGeneradoId: ID, $responsable: String
  ) {
    fabricarAlimento(
      formulaId: $formulaId, fecha: $fecha, cantidadKg: $cantidadKg,
      insumoGeneradoId: $insumoGeneradoId, responsable: $responsable
    ) { id fecha cantidadKg costoTotal }
  }
`;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Alimento() {
  const [tab, setTab] = useState("materias");

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Fabricación de Alimento</h1>

      <div className="flex border-b mb-4">
        <button
          className={`px-4 py-2 flex items-center gap-2 ${
            tab === "materias" ? "border-b-2 border-blue-600 font-semibold text-blue-600" : "text-gray-500"
          }`}
          onClick={() => setTab("materias")}
        >
          <Package className="w-4 h-4" /> Materias Primas
        </button>
        <button
          className={`px-4 py-2 flex items-center gap-2 ${
            tab === "formulas" ? "border-b-2 border-blue-600 font-semibold text-blue-600" : "text-gray-500"
          }`}
          onClick={() => setTab("formulas")}
        >
          <FlaskConical className="w-4 h-4" /> Fórmulas
        </button>
        <button
          className={`px-4 py-2 flex items-center gap-2 ${
            tab === "produccion" ? "border-b-2 border-blue-600 font-semibold text-blue-600" : "text-gray-500"
          }`}
          onClick={() => setTab("produccion")}
        >
          <Factory className="w-4 h-4" /> Producción
        </button>
      </div>

      {tab === "materias" && <TabMateriasPrimas />}
      {tab === "formulas" && <TabFormulas />}
      {tab === "produccion" && <TabProduccion />}
    </div>
  );
}

// ============================================================
// TAB 1: MATERIAS PRIMAS
// ============================================================
function TabMateriasPrimas() {
  const { data, loading, error, refetch } = useQuery(GET_MATERIAS_PRIMAS, {
    fetchPolicy: "cache-and-network",
  });
  const [showModal, setShowModal] = useState(false);
  const [reabastecer, setReabastecer] = useState(null);

  if (loading && !data) return <p>Cargando...</p>;
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 p-4 rounded text-red-700">
        <AlertTriangle className="w-5 h-5 inline mr-2" />
        Error: {error.message}
      </div>
    );
  }

  const materias = data?.materiasPrimas || [];

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-lg font-semibold">Materias Primas</h2>
        <button
          onClick={() => setShowModal(true)}
          className="bg-blue-600 text-white px-3 py-2 rounded flex items-center gap-1 hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Nueva materia prima
        </button>
      </div>

      {materias.length === 0 ? (
        <div className="bg-gray-50 p-6 text-center text-gray-500 rounded">
          Aún no hay materias primas registradas. Crea la primera (maíz, soya, calcio, etc.)
        </div>
      ) : (
        <div className="overflow-x-auto bg-white rounded shadow">
          <table className="w-full text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-2 text-left">Nombre</th>
                <th className="p-2 text-right">Stock (kg)</th>
                <th className="p-2 text-right">Stock mín.</th>
                <th className="p-2 text-right">Costo/kg</th>
                <th className="p-2 text-center">Estado</th>
                <th className="p-2 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {materias.map((mp) => {
                const bajo = parseFloat(mp.stockKg) <= parseFloat(mp.stockMinimoKg);
                return (
                  <tr key={mp.id} className="border-t hover:bg-gray-50">
                    <td className="p-2">{mp.nombre}</td>
                    <td className="p-2 text-right">{mp.stockKg}</td>
                    <td className="p-2 text-right">{mp.stockMinimoKg}</td>
                    <td className="p-2 text-right">${mp.costoPorKg}</td>
                    <td className="p-2 text-center">
                      {bajo ? (
                        <span className="text-red-600 text-xs font-bold">STOCK BAJO</span>
                      ) : (
                        <span className="text-green-600 text-xs">OK</span>
                      )}
                    </td>
                    <td className="p-2 text-center">
                      <button
                        onClick={() => setReabastecer(mp)}
                        className="text-blue-600 hover:underline text-xs"
                      >
                        + Stock
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <ModalCrearMateriaPrima
          onClose={() => setShowModal(false)}
          onCreated={() => { refetch(); setShowModal(false); }}
        />
      )}
      {reabastecer && (
        <ModalReabastecer
          mp={reabastecer}
          onClose={() => setReabastecer(null)}
          onDone={() => { refetch(); setReabastecer(null); }}
        />
      )}
    </div>
  );
}

// ============================================================
// TAB 2: FÓRMULAS
// ============================================================
function TabFormulas() {
  const { data, loading, error, refetch } = useQuery(GET_FORMULAS, {
    fetchPolicy: "cache-and-network",
  });
  const [showModal, setShowModal] = useState(false);

  if (loading && !data) return <p>Cargando...</p>;
  if (error) return <p className="text-red-600">Error: {error.message}</p>;

  const formulas = data?.formulasAlimento || [];

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-lg font-semibold">Fórmulas de Alimento</h2>
        <button
          onClick={() => setShowModal(true)}
          className="bg-blue-600 text-white px-3 py-2 rounded flex items-center gap-1 hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Nueva fórmula
        </button>
      </div>

      {formulas.length === 0 ? (
        <div className="bg-gray-50 p-6 text-center text-gray-500 rounded">
          Aún no hay fórmulas. Crea una (Iniciador, Engorde, Postura...)
        </div>
      ) : (
        <div className="space-y-3">
          {formulas.map((f) => (
            <div key={f.id} className="bg-white rounded shadow p-4">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="font-semibold text-lg">{f.nombre}</h3>
                  <p className="text-sm text-gray-500">Etapa: {f.etapaLote}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">Costo por kg</p>
                  <p className="text-xl font-bold text-green-700">${f.costoPorKg}</p>
                  <p className="text-xs text-gray-400">Suma: {f.sumaPorcentajes}%</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {f.ingredientes.map((i) => (
                  <span
                    key={i.id}
                    className="bg-blue-50 text-blue-700 px-2 py-1 rounded text-xs"
                  >
                    {i.materiaPrima.nombre}: {i.porcentaje}%
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <ModalCrearFormula
          onClose={() => setShowModal(false)}
          onCreated={() => { refetch(); setShowModal(false); }}
        />
      )}
    </div>
  );
}

// ============================================================
// TAB 3: PRODUCCIÓN
// ============================================================
function TabProduccion() {
  const { data, loading, error, refetch } = useQuery(GET_PRODUCCIONES, {
    fetchPolicy: "cache-and-network",
  });
  const [showModal, setShowModal] = useState(false);

  if (loading && !data) return <p>Cargando...</p>;
  if (error) return <p className="text-red-600">Error: {error.message}</p>;

  const producciones = data?.produccionesAlimento || [];

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-lg font-semibold">Historial de Producción</h2>
        <button
          onClick={() => setShowModal(true)}
          className="bg-blue-600 text-white px-3 py-2 rounded flex items-center gap-1 hover:bg-blue-700"
        >
          <Factory className="w-4 h-4" /> Fabricar alimento
        </button>
      </div>

      {producciones.length === 0 ? (
        <div className="bg-gray-50 p-6 text-center text-gray-500 rounded">
          Sin producciones registradas.
        </div>
      ) : (
        <div className="overflow-x-auto bg-white rounded shadow">
          <table className="w-full text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-2 text-left">Fecha</th>
                <th className="p-2 text-left">Fórmula</th>
                <th className="p-2 text-right">Cantidad (kg)</th>
                <th className="p-2 text-right">Costo total</th>
                <th className="p-2 text-right">Costo/kg</th>
                <th className="p-2 text-left">Insumo generado</th>
              </tr>
            </thead>
            <tbody>
              {producciones.map((p) => (
                <tr key={p.id} className="border-t hover:bg-gray-50">
                  <td className="p-2">{p.fecha}</td>
                  <td className="p-2">{p.formula?.nombre || "-"}</td>
                  <td className="p-2 text-right">{p.cantidadKg}</td>
                  <td className="p-2 text-right">${p.costoTotal}</td>
                  <td className="p-2 text-right">${p.costoPorKg}</td>
                  <td className="p-2">{p.insumoGenerado?.nombre || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <ModalFabricar
          onClose={() => setShowModal(false)}
          onCreated={() => { refetch(); setShowModal(false); }}
        />
      )}
    </div>
  );
}

// ============================================================
// MODALES
// ============================================================

function Modal({ children, onClose, title }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center p-4 border-b">
          <h3 className="font-semibold">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

function ModalCrearMateriaPrima({ onClose, onCreated }) {
  const [form, setForm] = useState({
    nombre: "", costoPorKg: "", stockKg: "", stockMinimoKg: "", descripcion: "",
  });
  const [error, setError] = useState("");
  const [crear, { loading }] = useMutation(CREAR_MATERIA_PRIMA, {
    onCompleted: onCreated,
    onError: (e) => setError(e.message),
  });

  const handleSubmit = () => {
    if (!form.nombre || !form.costoPorKg) {
      setError("Nombre y costo por kg son obligatorios.");
      return;
    }
    setError("");
    crear({
      variables: {
        nombre: form.nombre,
        costoPorKg: form.costoPorKg,
        stockKg: form.stockKg || "0",
        stockMinimoKg: form.stockMinimoKg || "0",
        descripcion: form.descripcion,
      },
    });
  };

  return (
    <Modal onClose={onClose} title="Nueva materia prima">
      <div className="space-y-3">
        <Field label="Nombre *">
          <input
            className="w-full border rounded p-2"
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            placeholder="Ej: Maíz molido"
          />
        </Field>
        <Field label="Costo por kg *">
          <input
            type="number"
            step="0.01"
            className="w-full border rounded p-2"
            value={form.costoPorKg}
            onChange={(e) => setForm({ ...form, costoPorKg: e.target.value })}
          />
        </Field>
        <Field label="Stock inicial (kg)">
          <input
            type="number"
            step="0.01"
            className="w-full border rounded p-2"
            value={form.stockKg}
            onChange={(e) => setForm({ ...form, stockKg: e.target.value })}
          />
        </Field>
        <Field label="Stock mínimo (kg)">
          <input
            type="number"
            step="0.01"
            className="w-full border rounded p-2"
            value={form.stockMinimoKg}
            onChange={(e) => setForm({ ...form, stockMinimoKg: e.target.value })}
          />
        </Field>
        <Field label="Descripción">
          <input
            className="w-full border rounded p-2"
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
          />
        </Field>

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Guardando..." : "Crear"}
        </button>
      </div>
    </Modal>
  );
}

function ModalReabastecer({ mp, onClose, onDone }) {
  const [cantidad, setCantidad] = useState("");
  const [error, setError] = useState("");
  const [reabastecer, { loading }] = useMutation(REABASTECER_MATERIA_PRIMA, {
    onCompleted: onDone,
    onError: (e) => setError(e.message),
  });

  return (
    <Modal onClose={onClose} title={`Reabastecer: ${mp.nombre}`}>
      <div className="space-y-3">
        <p className="text-sm text-gray-500">Stock actual: {mp.stockKg} kg</p>
        <Field label="Cantidad a agregar (kg)">
          <input
            type="number"
            step="0.01"
            className="w-full border rounded p-2"
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            autoFocus
          />
        </Field>
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button
          onClick={() => reabastecer({ variables: { id: mp.id, cantidadKg: cantidad } })}
          disabled={loading || !cantidad}
          className="w-full bg-green-600 text-white py-2 rounded hover:bg-green-700 disabled:opacity-50"
        >
          {loading ? "Agregando..." : "Confirmar"}
        </button>
      </div>
    </Modal>
  );
}

function ModalCrearFormula({ onClose, onCreated }) {
  const { data } = useQuery(GET_MATERIAS_PRIMAS);
  const [nombre, setNombre] = useState("");
  const [etapa, setEtapa] = useState("general");
  const [ingredientes, setIngredientes] = useState([{ materia_prima_id: "", porcentaje: "" }]);
  const [error, setError] = useState("");

  const materias = data?.materiasPrimas || [];

  const [crear, { loading }] = useMutation(CREAR_FORMULA, {
    onCompleted: onCreated,
    onError: (e) => setError(e.message),
  });

  const suma = ingredientes.reduce((acc, i) => acc + parseFloat(i.porcentaje || 0), 0);

  const handleSubmit = () => {
    if (!nombre) { setError("El nombre es obligatorio."); return; }
    if (ingredientes.some((i) => !i.materia_prima_id || !i.porcentaje)) {
      setError("Completa todos los ingredientes."); return;
    }
    if (Math.abs(suma - 100) > 0.01) {
      setError(`Los porcentajes deben sumar 100%. Actualmente suman ${suma.toFixed(2)}%.`); return;
    }
    setError("");
    crear({
      variables: {
        nombre,
        etapaLote: etapa,
        ingredientes: ingredientes.map((i) => ({
          materiaPrimaId: i.materia_prima_id,
          porcentaje: i.porcentaje,
        })),
      },
    });
  };

  return (
    <Modal onClose={onClose} title="Nueva fórmula de alimento">
      <div className="space-y-3">
        <Field label="Nombre *">
          <input
            className="w-full border rounded p-2"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: Iniciador 21%"
          />
        </Field>
        <Field label="Etapa del lote">
          <select
            className="w-full border rounded p-2"
            value={etapa}
            onChange={(e) => setEtapa(e.target.value)}
          >
            <option value="general">General</option>
            <option value="cria">Cría</option>
            <option value="recria">Recría</option>
            <option value="postura">Postura</option>
            <option value="descarte">Descarte</option>
          </select>
        </Field>

        <div>
          <p className="text-sm font-semibold mb-2">Ingredientes (deben sumar 100%)</p>
          {ingredientes.map((ing, idx) => (
            <div key={idx} className="flex gap-2 mb-2">
              <select
                className="flex-1 border rounded p-2 text-sm"
                value={ing.materia_prima_id}
                onChange={(e) => {
                  const copia = [...ingredientes];
                  copia[idx].materia_prima_id = e.target.value;
                  setIngredientes(copia);
                }}
              >
                <option value="">Seleccionar...</option>
                {materias.map((m) => (
                  <option key={m.id} value={m.id}>{m.nombre}</option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="%"
                className="w-24 border rounded p-2 text-sm"
                value={ing.porcentaje}
                onChange={(e) => {
                  const copia = [...ingredientes];
                  copia[idx].porcentaje = e.target.value;
                  setIngredientes(copia);
                }}
              />
              <button
                onClick={() => setIngredientes(ingredientes.filter((_, i) => i !== idx))}
                className="text-red-500 px-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
          <button
            onClick={() => setIngredientes([...ingredientes, { materia_prima_id: "", porcentaje: "" }])}
            className="text-blue-600 text-sm"
          >
            + Añadir ingrediente
          </button>
          <p className={`text-sm mt-2 ${Math.abs(suma - 100) < 0.01 ? "text-green-600" : "text-red-600"}`}>
            Suma actual: {suma.toFixed(2)}%
          </p>
        </div>

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Guardando..." : "Crear fórmula"}
        </button>
      </div>
    </Modal>
  );
}

function ModalFabricar({ onClose, onCreated }) {
  const { data: dataFormulas } = useQuery(GET_FORMULAS);
  const { data: dataInsumos } = useQuery(GET_INSUMOS_ALIMENTO);
  const [formulaId, setFormulaId] = useState("");
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [cantidad, setCantidad] = useState("");
  const [insumoId, setInsumoId] = useState("");
  const [responsable, setResponsable] = useState("");
  const [error, setError] = useState("");

  const [fabricar, { loading }] = useMutation(FABRICAR_ALIMENTO, {
    onCompleted: onCreated,
    onError: (e) => setError(e.message),
  });

  const formulas = dataFormulas?.formulasAlimento || [];
  const insumos = dataInsumos?.insumos || [];

  return (
    <Modal onClose={onClose} title="Fabricar alimento">
      <div className="space-y-3">
        <Field label="Fórmula *">
          <select
            className="w-full border rounded p-2"
            value={formulaId}
            onChange={(e) => setFormulaId(e.target.value)}
          >
            <option value="">Seleccionar...</option>
            {formulas.map((f) => (
              <option key={f.id} value={f.id}>{f.nombre} ({f.etapaLote})</option>
            ))}
          </select>
        </Field>
        <Field label="Fecha">
          <input
            type="date"
            className="w-full border rounded p-2"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
        </Field>
        <Field label="Cantidad a producir (kg) *">
          <input
            type="number"
            step="0.01"
            className="w-full border rounded p-2"
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
          />
        </Field>
        <Field label="Insumo a actualizar en stock (opcional)">
          <select
            className="w-full border rounded p-2"
            value={insumoId}
            onChange={(e) => setInsumoId(e.target.value)}
          >
            <option value="">No actualizar stock</option>
            {insumos.map((i) => (
              <option key={i.id} value={i.id}>{i.nombre} (stock: {i.stock})</option>
            ))}
          </select>
        </Field>
        <Field label="Responsable">
          <input
            className="w-full border rounded p-2"
            value={responsable}
            onChange={(e) => setResponsable(e.target.value)}
          />
        </Field>

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button
          onClick={() =>
            fabricar({
              variables: {
                formulaId,
                fecha,
                cantidadKg: cantidad,
                insumoGeneradoId: insumoId || null,
                responsable,
              },
            })
          }
          disabled={loading || !formulaId || !cantidad}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Fabricando..." : "Fabricar"}
        </button>
      </div>
    </Modal>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-sm font-medium text-gray-700 block mb-1">{label}</label>
      {children}
    </div>
  );
}