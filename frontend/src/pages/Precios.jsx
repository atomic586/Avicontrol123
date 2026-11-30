import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { DollarSign, Plus, X, TrendingUp, Scale, Calculator, Trash2 } from "lucide-react";
import dayjs from "dayjs";

// ============================================================
// QUERIES
// ============================================================
const GET_PRODUCTOS = gql`
  query GetProductosPrecios {
    productos {
      id
      nombre
      tipo
      presentacion
      calidad
      unidadMedida
      precioUnitario
      stock
    }
  }
`;

const GET_LOTES = gql`
  query GetLotesPrecios {
    lotesConAves {
      id
      codigo
      raza
      etapa
      avesActuales
    }
  }
`;

const GET_TARIFAS = gql`
  query GetTarifas($productoId: ID!) {
    tarifasProducto(productoId: $productoId) {
      id
      tipo
      nombreTemporada
      precio
      fechaInicio
      fechaFin
      activo
    }
  }
`;

const CREAR_TARIFA = gql`
  mutation CrearTarifa(
    $productoId: ID!
    $precio: Decimal!
    $fechaInicio: Date!
    $fechaFin: Date
    $tipo: String
    $nombreTemporada: String
  ) {
    crearTarifaProducto(
      productoId: $productoId
      precio: $precio
      fechaInicio: $fechaInicio
      fechaFin: $fechaFin
      tipo: $tipo
      nombreTemporada: $nombreTemporada
    ) {
      id
      precio
    }
  }
`;

const ELIMINAR_TARIFA = gql`
  mutation EliminarTarifa($id: ID!) {
    eliminarTarifaProducto(id: $id)
  }
`;

const GET_COSTOS_LOTE = gql`
  query GetCostosLotePrecios($loteId: ID!) {
    costosLote(loteId: $loteId) {
      id
      loteId
      alimentoTotal
      medicinasTotal
      vacunasTotal
      manoObraTotal
      huevosProducidos
      costoPorHuevo
      costoTotal
    }
  }
`;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Precios() {
  const [activeTab, setActiveTab] = useState("tarifas");

  const tabs = [
    { id: "tarifas", label: "Tarifas por Producto", icon: DollarSign },
    { id: "costos", label: "Costos por Lote", icon: Scale },
    { id: "sugerido", label: "Precio Sugerido", icon: Calculator },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[var(--text-primary)] flex items-center gap-2">
          <TrendingUp className="w-7 h-7 text-[var(--accent)]" />
          Precios Dinámicos y Costos
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Gestiona tarifas por temporada, calcula costos por lote y sugiere precios.
        </p>
      </div>

      <div className="border-b border-[var(--border-color)]">
        <nav className="flex space-x-1 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 font-bold text-sm border-b-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="w-4 h-4" /> {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6">
        {activeTab === "tarifas" && <TabTarifas />}
        {activeTab === "costos" && <TabCostos />}
        {activeTab === "sugerido" && <TabPrecioSugerido />}
      </div>
    </div>
  );
}

// ============================================================
// TAB 1: TARIFAS POR PRODUCTO
// ============================================================
function TabTarifas() {
  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const { data: dataProductos, loading: loadingProductos } = useQuery(GET_PRODUCTOS);

  const { data: dataTarifas, loading: loadingTarifas, refetch } = useQuery(GET_TARIFAS, {
    variables: { productoId: productoSeleccionado?.id },
    skip: !productoSeleccionado,
  });

  const [eliminarTarifa] = useMutation(ELIMINAR_TARIFA, {
    onCompleted: () => refetch(),
  });

  if (loadingProductos) return <div className="p-8 text-center text-[var(--text-secondary)]">Cargando productos...</div>;

  const productos = dataProductos?.productos || [];
  const tarifas = dataTarifas?.tarifasProducto || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Lista de productos */}
      <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] p-4">
        <h3 className="font-bold text-[var(--text-primary)] mb-3">Productos</h3>
        {productos.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">No hay productos registrados.</p>
        ) : (
          <div className="space-y-2">
            {productos.map((p) => (
              <button
                key={p.id}
                onClick={() => setProductoSeleccionado(p)}
                className={`w-full text-left p-3 rounded-xl transition-colors ${
                  productoSeleccionado?.id === p.id
                    ? "bg-[var(--accent)] text-[var(--accent-text)]"
                    : "hover:bg-[var(--bg-secondary)]"
                }`}
              >
                <p className="font-bold text-sm">{p.nombre}</p>
                <p className="text-xs opacity-80">
                  {p.calidad} · Bs. {parseFloat(p.precioUnitario).toFixed(2)}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tarifas del producto */}
      <div className="lg:col-span-2 bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] p-4">
        {!productoSeleccionado ? (
          <div className="p-12 text-center">
            <DollarSign className="w-12 h-12 mx-auto text-gray-400 mb-3" />
            <p className="text-[var(--text-primary)] font-bold">Selecciona un producto</p>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Elige un producto para gestionar sus tarifas dinámicas.
            </p>
          </div>
        ) : (
          <>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-[var(--text-primary)]">
                Tarifas de {productoSeleccionado.nombre}
              </h3>
              <button
                onClick={() => setModalOpen(true)}
                className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-3 py-2 rounded-xl text-sm font-bold hover:opacity-90"
              >
                <Plus className="w-4 h-4" /> Nueva Tarifa
              </button>
            </div>

            {loadingTarifas ? (
              <p className="text-sm text-[var(--text-secondary)] text-center py-8">Cargando tarifas...</p>
            ) : tarifas.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] text-center py-8">
                No hay tarifas configuradas. Se usará el precio base: Bs. {parseFloat(productoSeleccionado.precioUnitario).toFixed(2)}
              </p>
            ) : (
              <div className="space-y-2">
                {tarifas.map((t) => (
                  <div key={t.id} className="flex justify-between items-center p-3 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]">
                    <div>
                      <p className="font-bold text-sm capitalize">{t.tipo} {t.nombreTemporada && `· ${t.nombreTemporada}`}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {dayjs(t.fechaInicio).format("DD/MM/YYYY")} —{" "}
                        {t.fechaFin ? dayjs(t.fechaFin).format("DD/MM/YYYY") : "Sin fin"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-black text-[var(--accent)]">Bs. {parseFloat(t.precio).toFixed(2)}</span>
                      <button
                        onClick={() => {
                          if (confirm("¿Eliminar esta tarifa?")) {
                            eliminarTarifa({ variables: { id: t.id } });
                          }
                        }}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {modalOpen && productoSeleccionado && (
        <ModalCrearTarifa
          producto={productoSeleccionado}
          onClose={() => setModalOpen(false)}
          onSuccess={() => {
            setModalOpen(false);
            refetch();
          }}
        />
      )}
    </div>
  );
}

// ============================================================
// MODAL CREAR TARIFA
// ============================================================
function ModalCrearTarifa({ producto, onClose, onSuccess }) {
  const [precio, setPrecio] = useState("");
  const [fechaInicio, setFechaInicio] = useState(new Date().toISOString().split("T")[0]);
  const [fechaFin, setFechaFin] = useState("");
  const [tipo, setTipo] = useState("temporada");
  const [nombreTemporada, setNombreTemporada] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [crearTarifa, { loading }] = useMutation(CREAR_TARIFA, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!precio || parseFloat(precio) < 0) return setErrorMsg("Ingresa un precio válido.");
    crearTarifa({
      variables: {
        productoId: producto.id,
        precio: parseFloat(precio),
        fechaInicio,
        fechaFin: fechaFin || null,
        tipo,
        nombreTemporada,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Nueva Tarifa</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Producto</label>
            <p className="text-sm font-bold text-[var(--text-primary)]">
              {producto.nombre} (base: Bs. {parseFloat(producto.precioUnitario).toFixed(2)})
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Tipo</label>
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
            >
              <option value="temporada">Temporada</option>
              <option value="promocion">Promoción</option>
              <option value="base">Base</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">
              Nombre temporada (opcional)
            </label>
            <input
              type="text"
              value={nombreTemporada}
              onChange={(e) => setNombreTemporada(e.target.value)}
              placeholder="Ej: Navidad 2026"
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Precio (Bs.)</label>
            <input
              type="number"
              step="0.01"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              placeholder="0.00"
              required
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Desde</label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                required
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Hasta</label>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
              />
            </div>
          </div>

          <div className="pt-2 flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 bg-[var(--bg-secondary)] font-bold rounded-xl">
              Cancelar
            </button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl disabled:opacity-50">
              {loading ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// TAB 2: COSTOS POR LOTE
// ============================================================
function TabCostos() {
  const [loteSeleccionado, setLoteSeleccionado] = useState(null);

  const { data: dataLotes } = useQuery(GET_LOTES);
  const { data: dataCostos, loading, refetch } = useQuery(GET_COSTOS_LOTE, {
    variables: { loteId: loteSeleccionado?.id },
    skip: !loteSeleccionado,
  });

  const lotes = dataLotes?.lotesConAves || [];
  const costo = dataCostos?.costosLote?.[0];

  return (
    <div className="space-y-6">
      <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <label className="text-sm font-bold text-[var(--text-secondary)] mr-3">Seleccionar Lote:</label>
        <select
          value={loteSeleccionado?.id || ""}
          onChange={(e) => {
            const lote = lotes.find((l) => l.id === e.target.value);
            setLoteSeleccionado(lote || null);
          }}
          className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm font-medium"
        >
          <option value="">-- Elige un lote --</option>
          {lotes.map((l) => (
            <option key={l.id} value={l.id}>{l.codigo} ({l.raza})</option>
          ))}
        </select>
      </div>

      {!loteSeleccionado ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Scale className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="font-bold text-[var(--text-primary)]">Selecciona un lote</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Verás su desglose de costos y el costo por huevo.</p>
        </div>
      ) : loading ? (
        <div className="p-8 text-center">Cargando costos...</div>
      ) : !costo ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <p className="font-bold text-[var(--text-primary)]">Sin costos registrados para este lote</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KPI label="Costo Alimento" value={`Bs. ${parseFloat(costo.alimentoTotal).toFixed(2)}`} />
            <KPI label="Medicinas" value={`Bs. ${parseFloat(costo.medicinasTotal).toFixed(2)}`} />
            <KPI label="Vacunas" value={`Bs. ${parseFloat(costo.vacunasTotal).toFixed(2)}`} />
            <KPI label="Mano de Obra" value={`Bs. ${parseFloat(costo.manoObraTotal).toFixed(2)}`} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <KPI label="Costo Total" value={`Bs. ${parseFloat(costo.costoTotal).toFixed(2)}`} accent />
            <KPI label="Huevos Producidos" value={costo.huevosProducidos} />
            <KPI label="Costo por Huevo" value={`Bs. ${parseFloat(costo.costoPorHuevo).toFixed(4)}`} accent />
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// TAB 3: PRECIO SUGERIDO
// ============================================================
function TabPrecioSugerido() {
  const [loteSeleccionado, setLoteSeleccionado] = useState(null);
  const [margen, setMargen] = useState(30); // 30% por defecto

  const { data: dataLotes } = useQuery(GET_LOTES);
  const { data: dataCostos } = useQuery(GET_COSTOS_LOTE, {
    variables: { loteId: loteSeleccionado?.id },
    skip: !loteSeleccionado,
  });

  const lotes = dataLotes?.lotesConAves || [];
  const costo = dataCostos?.costosLote?.[0];

  const costoHuevo = costo ? parseFloat(costo.costoPorHuevo) : 0;
  const precioSugerido = costoHuevo * (1 + margen / 100);

  return (
    <div className="space-y-6">
      <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)] space-y-4">
        <div>
          <label className="text-sm font-bold text-[var(--text-secondary)] mr-3">Lote:</label>
          <select
            value={loteSeleccionado?.id || ""}
            onChange={(e) => {
              const lote = lotes.find((l) => l.id === e.target.value);
              setLoteSeleccionado(lote || null);
            }}
            className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm font-medium"
          >
            <option value="">-- Elige un lote --</option>
            {lotes.map((l) => (
              <option key={l.id} value={l.id}>{l.codigo}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-sm font-bold text-[var(--text-secondary)]">Margen (%):</label>
          <input
            type="number"
            value={margen}
            onChange={(e) => setMargen(parseFloat(e.target.value) || 0)}
            className="w-24 px-3 py-2 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium"
          />
        </div>
      </div>

      {!loteSeleccionado ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Calculator className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="font-bold text-[var(--text-primary)]">Selecciona un lote</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Calcularemos el precio sugerido del huevo según el costo y el margen.
          </p>
        </div>
      ) : !costo ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <p className="font-bold text-[var(--text-primary)]">Sin costos registrados</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Necesitas registrar costos del lote (en la pestaña Costos) primero.
          </p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] p-6 rounded-2xl border border-[var(--border-color)]">
          <h3 className="font-bold text-lg text-[var(--text-primary)] mb-4">Resultado</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[var(--bg-main)] rounded-xl">
              <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Costo por Huevo</p>
              <p className="text-2xl font-black text-[var(--text-primary)] mt-1">
                Bs. {costoHuevo.toFixed(4)}
              </p>
            </div>
            <div className="p-4 bg-[var(--bg-main)] rounded-xl">
              <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Margen</p>
              <p className="text-2xl font-black text-[var(--text-primary)] mt-1">{margen}%</p>
            </div>
            <div className="p-4 bg-[var(--accent)]/10 rounded-xl border-2 border-[var(--accent)]">
              <p className="text-xs font-bold text-[var(--accent)] uppercase">Precio Sugerido</p>
              <p className="text-2xl font-black text-[var(--accent)] mt-1">
                Bs. {precioSugerido.toFixed(4)}
              </p>
            </div>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-4">
            Este precio está calculado sobre el costo por huevo del lote, con un margen del {margen}%.
            Ajusta el margen arriba para ver cómo cambia.
          </p>
        </div>
      )}
    </div>
  );
}

// ============================================================
// AUXILIARES
// ============================================================
function KPI({ label, value, accent }) {
  return (
    <div className={`bg-[var(--bg-card)] p-4 rounded-2xl border ${accent ? "border-[var(--accent)]" : "border-[var(--border-color)]"}`}>
      <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">{label}</p>
      <p className={`text-2xl font-black mt-1 ${accent ? "text-[var(--accent)]" : "text-[var(--text-primary)]"}`}>{value}</p>
    </div>
  );
}