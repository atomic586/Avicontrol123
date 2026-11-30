import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { 
  Bird, TrendingUp, Egg, DollarSign, Scale, 
  Plus, X, Calendar, Activity 
} from "lucide-react";
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from "recharts";

// ============================================================
// QUERIES Y MUTACIONES
// ============================================================
const GET_LOTES_CON_AVES = gql`
  query GetLotesConAves {
    lotesConAves {
      id
      codigo
      raza
      etapa
      avesActuales
      fechaIngreso
      galpon {
        codigo
      }
    }
  }
`;

const GET_PESOS_LOTE = gql`
  query GetPesosLote($loteId: ID!, $dias: Int) {
    registrosPesoLote(loteId: $loteId, dias: $dias) {
      id
      fecha
      pesoPromedioG
      pesoPromedioKg
      muestras
      observaciones
    }
  }
`;

const REGISTRAR_PESO = gql`
  mutation RegistrarPeso(
    $loteId: ID!, 
    $fecha: Date!, 
    $pesoPromedioG: Decimal!, 
    $muestras: Int, 
    $observaciones: String
  ) {
    registrarPeso(
      loteId: $loteId, 
      fecha: $fecha, 
      pesoPromedioG: $pesoPromedioG, 
      muestras: $muestras, 
      observaciones: $observaciones
    ) {
      id
      fecha
      pesoPromedioG
    }
  }
`;

const GET_INCUBACIONES = gql`
  query GetIncubaciones($loteId: ID) {
    incubaciones(loteId: $loteId) {
      id
      loteMadreId
      fechaPuesta
      fechaEclosion
      huevosIncubados
      pollitosNacidos
      porcentajeNatalidad
      observaciones
    }
  }
`;

const CREAR_INCUBACION = gql`
  mutation CrearIncubacion(
    $loteMadreId: ID!
    $fechaPuesta: Date!
    $huevosIncubados: Int!
    $fechaEclosion: Date
    $pollitosNacidos: Int
    $observaciones: String
  ) {
    crearIncubacion(
      loteMadreId: $loteMadreId
      fechaPuesta: $fechaPuesta
      huevosIncubados: $huevosIncubados
      fechaEclosion: $fechaEclosion
      pollitosNacidos: $pollitosNacidos
      observaciones: $observaciones
    ) {
      id
      fechaPuesta
      huevosIncubados
      pollitosNacidos
      porcentajeNatalidad
    }
  }
`;

const GET_CLIENTES = gql`
  query GetClientes {
    clientes {
      id
      nombres
      apellidos
    }
  }
`;

const GET_VENTAS_AVES = gql`
  query GetVentasAves($loteId: ID) {
    ventasAves(loteId: $loteId) {
      id
      loteId
      cliente { id nombres apellidos }
      fecha
      tipo
      cantidad
      pesoTotalKg
      precioUnitario
      total
      observaciones
    }
  }
`;

const REGISTRAR_VENTA_AVE = gql`
  mutation RegistrarVentaAve(
    $loteId: ID!
    $clienteId: ID!
    $fecha: Date!
    $cantidad: Int!
    $precioUnitario: Decimal!
    $tipo: String
    $pesoTotalKg: Decimal
    $observaciones: String
  ) {
    registrarVentaAve(
      loteId: $loteId
      clienteId: $clienteId
      fecha: $fecha
      cantidad: $cantidad
      precioUnitario: $precioUnitario
      tipo: $tipo
      pesoTotalKg: $pesoTotalKg
      observaciones: $observaciones
    ) {
      id
      fecha
      cantidad
      total
    }
  }
`;

const GET_COSTOS_LOTE = gql`
  query GetCostosLote($loteId: ID!) {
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

const RECALCULAR_COSTO = gql`
  mutation RecalcularCosto(
    $loteId: ID!
    $alimentoTotal: Decimal
    $medicinasTotal: Decimal
    $vacunasTotal: Decimal
    $manoObraTotal: Decimal
  ) {
    recalcularCostoLote(
      loteId: $loteId
      alimentoTotal: $alimentoTotal
      medicinasTotal: $medicinasTotal
      vacunasTotal: $vacunasTotal
      manoObraTotal: $manoObraTotal
    ) {
      id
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

const GET_RESUMEN_TRAZABILIDAD = gql`
  query GetResumenTrazabilidad($loteId: ID!) {
    resumenTrazabilidadLote(loteId: $loteId) {
      loteId
      loteCodigo
      avesActuales
      pesoPromedioG
      totalConsumoKg
      conversionAlimenticia
      costoTotalLote
      costoPorAve
      ventasAvesTotal
      ingresosAves
      margenLote
    }
  }
`;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Aves() {
  const [activeTab, setActiveTab] = useState("inventario");

  const tabs = [
    { id: "inventario", label: "Inventario", icon: Bird },
    { id: "crecimiento", label: "Crecimiento (Peso)", icon: TrendingUp },
    { id: "incubacion", label: "Incubación", icon: Egg },
    { id: "ventas", label: "Ventas de Aves", icon: DollarSign },
    { id: "costos", label: "Costos", icon: Scale },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[var(--text-primary)]">
          Módulo de Aves y Trazabilidad
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Gestiona el ciclo de vida, pesos, incubaciones y ventas de tus aves.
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
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-gray-300"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6">
        {activeTab === "inventario" && <TabInventario />}
        {activeTab === "crecimiento" && <TabCrecimiento />}
        {activeTab === "incubacion" && <TabIncubacion />}
        {activeTab === "ventas" && <TabVentas />}
        {activeTab === "costos" && <TabCostos />}
      </div>
    </div>
  );
}

// ============================================================
// TAB 1: INVENTARIO
// ============================================================
function TabInventario() {
  const { data, loading, error } = useQuery(GET_LOTES_CON_AVES);

  if (loading) return <div className="p-8 text-center text-[var(--text-secondary)]">Cargando inventario...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Error al cargar lotes: {error.message}</div>;

  const lotes = (data?.lotesConAves || []).filter((l) => l != null);

  if (lotes.length === 0) {
    return (
      <div className="bg-[var(--bg-card)] p-8 rounded-2xl border border-[var(--border-color)] text-center">
        <Bird className="w-12 h-12 mx-auto text-gray-400 mb-3" />
        <p className="text-[var(--text-primary)] font-bold">No hay lotes activos</p>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Crea un lote en el módulo de Producción para verlo aquí.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {lotes.map((lote) => (
        <div key={lote.id} className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-3">
            <div>
              <h3 className="text-lg font-black text-[var(--text-primary)]">Lote {lote.codigo}</h3>
              <p className="text-xs text-[var(--text-secondary)] font-medium uppercase tracking-wide">{lote.raza}</p>
            </div>
            <span className="bg-[var(--accent)]/10 text-[var(--accent)] px-2.5 py-1 rounded-full text-xs font-bold capitalize">
              {lote.etapa}
            </span>
          </div>
          <div className="space-y-2 mt-4">
            <div className="flex items-center gap-2 text-sm">
              <Bird className="w-4 h-4 text-[var(--text-secondary)]" />
              <span className="text-[var(--text-secondary)]">Aves actuales:</span>
              <span className="font-bold text-[var(--text-primary)]">{lote.avesActuales}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="w-4 h-4 flex items-center justify-center text-[var(--text-secondary)] font-bold text-xs">🏠</span>
              <span className="text-[var(--text-secondary)]">Galpón:</span>
              <span className="font-bold text-[var(--text-primary)]">{lote.galpon?.codigo || "N/A"}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="w-4 h-4 flex items-center justify-center text-[var(--text-secondary)] text-xs">📅</span>
              <span className="text-[var(--text-secondary)]">Ingreso:</span>
              <span className="font-bold text-[var(--text-primary)]">{lote.fechaIngreso}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================================
// TAB 2: CRECIMIENTO (PESO)
// ============================================================
function TabCrecimiento() {
  const [selectedLoteId, setSelectedLoteId] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: dataLotes, loading: loadingLotes } = useQuery(GET_LOTES_CON_AVES);
  const lotes = dataLotes?.lotesConAves || [];

  const { data: dataPesos, loading: loadingPesos, refetch } = useQuery(GET_PESOS_LOTE, {
    variables: { loteId: selectedLoteId, dias: 90 },
    skip: !selectedLoteId,
  });

  const registros = dataPesos?.registrosPesoLote || [];
  const chartData = [...registros].reverse().map((r) => ({
    fecha: r.fecha,
    peso: parseFloat(r.pesoPromedioG),
    kg: parseFloat(r.pesoPromedioKg),
  }));

  if (loadingLotes) return <div className="p-8 text-center text-[var(--text-secondary)]">Cargando lotes...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-sm font-bold text-[var(--text-secondary)] whitespace-nowrap">Seleccionar Lote:</label>
          <select
            className="w-full sm:w-64 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            value={selectedLoteId}
            onChange={(e) => setSelectedLoteId(e.target.value)}
          >
            <option value="">-- Elige un lote --</option>
            {lotes.map((lote) => (
              <option key={lote.id} value={lote.id}>{lote.codigo} ({lote.raza})</option>
            ))}
          </select>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          disabled={!selectedLoteId}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" /> Registrar Peso
        </button>
      </div>

      {!selectedLoteId ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Activity className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">Selecciona un lote</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Elige un lote arriba para ver su historial de crecimiento.</p>
        </div>
      ) : loadingPesos ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando historial...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]">
            <h3 className="font-bold text-[var(--text-primary)] mb-4">Curva de Crecimiento</h3>
            {chartData.length > 0 ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} domain={['auto', 'auto']} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} formatter={(value, name) => [name === 'peso' ? `${value} g` : `${value} kg`, name === 'peso' ? 'Peso' : 'Kg']} />
                    <Line type="monotone" dataKey="peso" stroke="var(--accent)" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-72 flex items-center justify-center text-sm text-[var(--text-secondary)]">No hay registros de peso para este lote.</div>
            )}
          </div>
          <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)] overflow-y-auto max-h-[400px]">
            <h3 className="font-bold text-[var(--text-primary)] mb-4">Historial</h3>
            <div className="space-y-3">
              {registros.map((reg) => (
                <div key={reg.id} className="flex justify-between items-center border-b border-[var(--border-color)] pb-3 last:border-0">
                  <div>
                    <p className="font-bold text-sm text-[var(--text-primary)]">{reg.fecha}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{reg.muestras} muestras</p>
                  </div>
                  <div className="text-right">
                    <p className="font-black text-[var(--accent)]">{reg.pesoPromedioG} g</p>
                    <p className="text-xs text-[var(--text-secondary)]">({reg.pesoPromedioKg} kg)</p>
                  </div>
                </div>
              ))}
              {registros.length === 0 && <p className="text-sm text-[var(--text-secondary)] text-center py-4">Sin registros</p>}
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <ModalRegistrarPeso loteId={selectedLoteId} onClose={() => setIsModalOpen(false)} onSuccess={() => { setIsModalOpen(false); refetch(); }} />
      )}
    </div>
  );
}

// ============================================================
// MODAL PARA REGISTRAR PESO
// ============================================================
function ModalRegistrarPeso({ loteId, onClose, onSuccess }) {
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [peso, setPeso] = useState("");
  const [muestras, setMuestras] = useState("");
  const [obs, setObs] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [registrarPeso, { loading }] = useMutation(REGISTRAR_PESO, {
    onCompleted: () => onSuccess(),
    onError: (err) => setErrorMsg(err.message),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!peso || parseFloat(peso) <= 0) return setErrorMsg("Ingresa un peso válido (mayor a 0).");
    registrarPeso({
      variables: {
        loteId, fecha, pesoPromedioG: parseFloat(peso),
        muestras: muestras ? parseInt(muestras, 10) : 0,
        observaciones: obs,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Registrar Peso</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">{errorMsg}</div>}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Fecha</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]" />
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-full pl-10 pr-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Peso Promedio (g)</label>
            <input type="number" step="0.01" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="Ej: 1500" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Muestras (Aves pesadas)</label>
            <input type="number" value={muestras} onChange={(e) => setMuestras(e.target.value)} placeholder="Ej: 20" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Observaciones</label>
            <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows="2" placeholder="Opcional..." className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none resize-none" />
          </div>
          <div className="pt-2 flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50">{loading ? "Guardando..." : "Guardar"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// TAB 3: INCUBACIÓN
// ============================================================
function TabIncubacion() {
  const [selectedLoteId, setSelectedLoteId] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: dataLotes } = useQuery(GET_LOTES_CON_AVES);
  const lotes = dataLotes?.lotesConAves || [];

  const { data: dataIncubaciones, loading, refetch } = useQuery(GET_INCUBACIONES, {
    variables: { loteId: selectedLoteId || null },
  });
  const incubaciones = dataIncubaciones?.incubaciones || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-sm font-bold text-[var(--text-secondary)] whitespace-nowrap">Filtrar por Lote:</label>
          <select
            className="w-full sm:w-64 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            value={selectedLoteId}
            onChange={(e) => setSelectedLoteId(e.target.value)}
          >
            <option value="">Todos los lotes</option>
            {lotes.map((lote) => <option key={lote.id} value={lote.id}>{lote.codigo}</option>)}
          </select>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" /> Nueva Incubación
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando incubaciones...</div>
      ) : incubaciones.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-8 rounded-2xl border border-[var(--border-color)] text-center">
          <Egg className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay incubaciones registradas</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Registra tu primera incubación para verla aquí.</p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha Puesta</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Huevos</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Eclosión</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Pollitos</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Natalidad</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Observaciones</th>
                </tr>
              </thead>
              <tbody>
                {incubaciones.map((inc) => (
                  <tr key={inc.id} className="border-b border-[var(--border-color)] last:border-0 hover:bg-[var(--bg-secondary)] transition-colors">
                    <td className="px-4 py-3 font-medium">{inc.fechaPuesta}</td>
                    <td className="px-4 py-3">{inc.huevosIncubados}</td>
                    <td className="px-4 py-3">{inc.fechaEclosion || "—"}</td>
                    <td className="px-4 py-3">{inc.pollitosNacidos ?? "—"}</td>
                    <td className="px-4 py-3">{inc.porcentajeNatalidad ? <span className="font-bold text-[var(--accent)]">{inc.porcentajeNatalidad}%</span> : "—"}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] max-w-xs truncate">{inc.observaciones || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <ModalCrearIncubacion lotes={lotes} loteDefault={selectedLoteId} onClose={() => setIsModalOpen(false)} onSuccess={() => { setIsModalOpen(false); refetch(); }} />
      )}
    </div>
  );
}

// ============================================================
// MODAL CREAR INCUBACIÓN
// ============================================================
function ModalCrearIncubacion({ lotes, loteDefault, onClose, onSuccess }) {
  const [loteMadreId, setLoteMadreId] = useState(loteDefault || "");
  const [fechaPuesta, setFechaPuesta] = useState(new Date().toISOString().split('T')[0]);
  const [huevosIncubados, setHuevosIncubados] = useState("");
  const [fechaEclosion, setFechaEclosion] = useState("");
  const [pollitosNacidos, setPollitosNacidos] = useState("");
  const [obs, setObs] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [crearIncubacion, { loading }] = useMutation(CREAR_INCUBACION, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!loteMadreId) return setErrorMsg("Selecciona un lote madre.");
    if (!huevosIncubados || parseInt(huevosIncubados) <= 0) return setErrorMsg("Cantidad de huevos inválida.");
    crearIncubacion({
      variables: {
        loteMadreId, fechaPuesta, huevosIncubados: parseInt(huevosIncubados),
        fechaEclosion: fechaEclosion || null,
        pollitosNacidos: pollitosNacidos ? parseInt(pollitosNacidos) : null,
        observaciones: obs,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Nueva Incubación</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">{errorMsg}</div>}

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Lote Madre</label>
            <select value={loteMadreId} onChange={(e) => setLoteMadreId(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required>
              <option value="">-- Selecciona un lote --</option>
              {lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Fecha de Puesta</label>
            <input type="date" value={fechaPuesta} onChange={(e) => setFechaPuesta(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Huevos Incubados</label>
            <input type="number" value={huevosIncubados} onChange={(e) => setHuevosIncubados(e.target.value)} placeholder="Ej: 300" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Eclosión (opc.)</label>
              <input type="date" value={fechaEclosion} onChange={(e) => setFechaEclosion(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Pollitos (opc.)</label>
              <input type="number" value={pollitosNacidos} onChange={(e) => setPollitosNacidos(e.target.value)} placeholder="Ej: 250" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Observaciones</label>
            <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows="2" placeholder="Opcional..." className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none resize-none" />
          </div>

          <div className="pt-2 flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50">{loading ? "Guardando..." : "Guardar"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// TAB 4: VENTAS DE AVES
// ============================================================
function TabVentas() {
  const [selectedLoteId, setSelectedLoteId] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: dataLotes } = useQuery(GET_LOTES_CON_AVES);
  const lotes = dataLotes?.lotesConAves || [];

  const { data: dataVentas, loading, refetch } = useQuery(GET_VENTAS_AVES, {
    variables: { loteId: selectedLoteId || null },
  });
  const ventas = dataVentas?.ventasAves || [];

  const totalIngresos = ventas.reduce((acc, v) => acc + parseFloat(v.total), 0);
  const totalAves = ventas.reduce((acc, v) => acc + v.cantidad, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-sm font-bold text-[var(--text-secondary)] whitespace-nowrap">Filtrar por Lote:</label>
          <select className="w-full sm:w-64 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" value={selectedLoteId} onChange={(e) => setSelectedLoteId(e.target.value)}>
            <option value="">Todos los lotes</option>
            {lotes.map((lote) => <option key={lote.id} value={lote.id}>{lote.codigo}</option>)}
          </select>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" /> Nueva Venta
        </button>
      </div>

      {/* Resumen */}
      {ventas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
            <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Total Ventas</p>
            <p className="text-2xl font-black text-[var(--text-primary)] mt-1">{ventas.length}</p>
          </div>
          <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
            <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Aves Vendidas</p>
            <p className="text-2xl font-black text-[var(--text-primary)] mt-1">{totalAves}</p>
          </div>
          <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
            <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Ingresos Totales</p>
            <p className="text-2xl font-black text-[var(--accent)] mt-1">Bs. {totalIngresos.toFixed(2)}</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando ventas...</div>
      ) : ventas.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-8 rounded-2xl border border-[var(--border-color)] text-center">
          <DollarSign className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay ventas registradas</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Registra tu primera venta de aves para verla aquí.</p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Cliente</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Tipo</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Cantidad</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Peso Total</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Precio Unit.</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Total</th>
                </tr>
              </thead>
              <tbody>
                {ventas.map((v) => (
                  <tr key={v.id} className="border-b border-[var(--border-color)] last:border-0 hover:bg-[var(--bg-secondary)] transition-colors">
                    <td className="px-4 py-3 font-medium">{v.fecha}</td>
                    <td className="px-4 py-3">{v.cliente?.nombres} {v.cliente?.apellidos}</td>
                    <td className="px-4 py-3 capitalize">{v.tipo}</td>
                    <td className="px-4 py-3">{v.cantidad}</td>
                    <td className="px-4 py-3">{v.pesoTotalKg ? `${v.pesoTotalKg} kg` : "—"}</td>
                    <td className="px-4 py-3">Bs. {v.precioUnitario}</td>
                    <td className="px-4 py-3 font-bold text-[var(--accent)]">Bs. {v.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <ModalRegistrarVentaAve lotes={lotes} loteDefault={selectedLoteId} onClose={() => setIsModalOpen(false)} onSuccess={() => { setIsModalOpen(false); refetch(); }} />
      )}
    </div>
  );
}

// ============================================================
// MODAL REGISTRAR VENTA DE AVE
// ============================================================
function ModalRegistrarVentaAve({ lotes, loteDefault, onClose, onSuccess }) {
  const [loteId, setLoteId] = useState(loteDefault || "");
  const [clienteId, setClienteId] = useState("");
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [tipo, setTipo] = useState("viva");
  const [cantidad, setCantidad] = useState("");
  const [precioUnitario, setPrecioUnitario] = useState("");
  const [pesoTotalKg, setPesoTotalKg] = useState("");
  const [obs, setObs] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const { data: dataClientes } = useQuery(GET_CLIENTES);
  const clientes = dataClientes?.clientes || [];

  const [registrarVenta, { loading }] = useMutation(REGISTRAR_VENTA_AVE, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!loteId) return setErrorMsg("Selecciona un lote.");
    if (!clienteId) return setErrorMsg("Selecciona un cliente.");
    if (!cantidad || parseInt(cantidad) <= 0) return setErrorMsg("Cantidad inválida.");
    if (!precioUnitario || parseFloat(precioUnitario) < 0) return setErrorMsg("Precio inválido.");
    registrarVenta({
      variables: {
        loteId, clienteId, fecha, tipo,
        cantidad: parseInt(cantidad),
        precioUnitario: parseFloat(precioUnitario),
        pesoTotalKg: pesoTotalKg ? parseFloat(pesoTotalKg) : null,
        observaciones: obs,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Nueva Venta de Aves</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">{errorMsg}</div>}

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Lote</label>
            <select value={loteId} onChange={(e) => setLoteId(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required>
              <option value="">-- Selecciona un lote --</option>
              {lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Cliente</label>
            <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required>
              <option value="">-- Selecciona un cliente --</option>
              {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombres} {c.apellidos}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Fecha</label>
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Tipo</label>
              <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none">
                <option value="viva">Viva</option>
                <option value="faenada">Faenada</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Cantidad</label>
              <input type="number" value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="Ej: 50" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Precio Unit. (Bs)</label>
              <input type="number" step="0.01" value={precioUnitario} onChange={(e) => setPrecioUnitario(e.target.value)} placeholder="Ej: 25.00" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Peso Total (kg) — opcional</label>
            <input type="number" step="0.01" value={pesoTotalKg} onChange={(e) => setPesoTotalKg(e.target.value)} placeholder="Ej: 125.5" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Observaciones</label>
            <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows="2" placeholder="Opcional..." className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none resize-none" />
          </div>

          <div className="pt-2 flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50">{loading ? "Guardando..." : "Guardar"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// TAB 5: COSTOS
// ============================================================
function TabCostos() {
  const [selectedLoteId, setSelectedLoteId] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: dataLotes } = useQuery(GET_LOTES_CON_AVES);
  const lotes = dataLotes?.lotesConAves || [];

  const { data: dataCostos, loading, refetch } = useQuery(GET_COSTOS_LOTE, {
    variables: { loteId: selectedLoteId },
    skip: !selectedLoteId,
  });
  const costo = dataCostos?.costosLote?.[0];

  const { data: dataResumen } = useQuery(GET_RESUMEN_TRAZABILIDAD, {
    variables: { loteId: selectedLoteId },
    skip: !selectedLoteId,
  });
  const resumen = dataResumen?.resumenTrazabilidadLote;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-sm font-bold text-[var(--text-secondary)] whitespace-nowrap">Seleccionar Lote:</label>
          <select className="w-full sm:w-64 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" value={selectedLoteId} onChange={(e) => setSelectedLoteId(e.target.value)}>
            <option value="">-- Elige un lote --</option>
            {lotes.map((lote) => <option key={lote.id} value={lote.id}>{lote.codigo}</option>)}
          </select>
        </div>
        <button onClick={() => setIsModalOpen(true)} disabled={!selectedLoteId} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed">
          <Plus className="w-4 h-4" /> Actualizar Costos
        </button>
      </div>

      {!selectedLoteId ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Scale className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">Selecciona un lote</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Elige un lote para ver sus costos y trazabilidad.</p>
        </div>
      ) : loading ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando costos...</div>
      ) : (
        <div className="space-y-6">
          {/* Resumen de trazabilidad */}
          {resumen && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
                <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Aves Actuales</p>
                <p className="text-2xl font-black text-[var(--text-primary)] mt-1">{resumen.avesActuales}</p>
              </div>
              <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
                <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Peso Promedio</p>
                <p className="text-2xl font-black text-[var(--text-primary)] mt-1">{parseFloat(resumen.pesoPromedioG).toFixed(0)} g</p>
              </div>
              <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
                <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Conversión</p>
                <p className="text-2xl font-black text-[var(--text-primary)] mt-1">{parseFloat(resumen.conversionAlimenticia).toFixed(2)}</p>
              </div>
              <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
                <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Margen</p>
                <p className={`text-2xl font-black mt-1 ${parseFloat(resumen.margenLote) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  Bs. {parseFloat(resumen.margenLote).toFixed(2)}
                </p>
              </div>
            </div>
          )}

          {/* Desglose de costos */}
          {costo ? (
            <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] p-5">
              <h3 className="font-bold text-[var(--text-primary)] mb-4">Desglose de Costos</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex justify-between p-3 bg-[var(--bg-main)] rounded-xl">
                  <span className="text-sm font-bold text-[var(--text-secondary)]">Alimento</span>
                  <span className="font-black">Bs. {costo.alimentoTotal}</span>
                </div>
                <div className="flex justify-between p-3 bg-[var(--bg-main)] rounded-xl">
                  <span className="text-sm font-bold text-[var(--text-secondary)]">Medicinas</span>
                  <span className="font-black">Bs. {costo.medicinasTotal}</span>
                </div>
                <div className="flex justify-between p-3 bg-[var(--bg-main)] rounded-xl">
                  <span className="text-sm font-bold text-[var(--text-secondary)]">Vacunas</span>
                  <span className="font-black">Bs. {costo.vacunasTotal}</span>
                </div>
                <div className="flex justify-between p-3 bg-[var(--bg-main)] rounded-xl">
                  <span className="text-sm font-bold text-[var(--text-secondary)]">Mano de Obra</span>
                  <span className="font-black">Bs. {costo.manoObraTotal}</span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-[var(--border-color)] grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Costo Total</p>
                  <p className="text-xl font-black text-[var(--text-primary)] mt-1">Bs. {costo.costoTotal}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Huevos Producidos</p>
                  <p className="text-xl font-black text-[var(--text-primary)] mt-1">{costo.huevosProducidos}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Costo por Huevo</p>
                  <p className="text-xl font-black text-[var(--accent)] mt-1">Bs. {parseFloat(costo.costoPorHuevo).toFixed(4)}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[var(--bg-card)] p-8 rounded-2xl border border-[var(--border-color)] text-center">
              <p className="text-[var(--text-primary)] font-bold">Sin costos registrados</p>
              <p className="text-sm text-[var(--text-secondary)] mt-1">Haz clic en "Actualizar Costos" para registrar los primeros valores.</p>
            </div>
          )}

          {/* Resumen de trazabilidad adicional */}
          {resumen && (
            <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] p-5">
              <h3 className="font-bold text-[var(--text-primary)] mb-4">Resumen de Trazabilidad</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Costo por Ave</p>
                  <p className="text-lg font-black mt-1">Bs. {parseFloat(resumen.costoPorAve).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Aves Vendidas</p>
                  <p className="text-lg font-black mt-1">{resumen.ventasAvesTotal}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Ingresos Aves</p>
                  <p className="text-lg font-black mt-1">Bs. {parseFloat(resumen.ingresosAves).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Consumo Total</p>
                  <p className="text-lg font-black mt-1">{parseFloat(resumen.totalConsumoKg).toFixed(2)} kg</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {isModalOpen && (
        <ModalActualizarCosto loteId={selectedLoteId} costoActual={costo} onClose={() => setIsModalOpen(false)} onSuccess={() => { setIsModalOpen(false); refetch(); }} />
      )}
    </div>
  );
}

// ============================================================
// MODAL ACTUALIZAR COSTO
// ============================================================
function ModalActualizarCosto({ loteId, costoActual, onClose, onSuccess }) {
  const [alimentoTotal, setAlimentoTotal] = useState(costoActual?.alimentoTotal || "");
  const [medicinasTotal, setMedicinasTotal] = useState(costoActual?.medicinasTotal || "");
  const [vacunasTotal, setVacunasTotal] = useState(costoActual?.vacunasTotal || "");
  const [manoObraTotal, setManoObraTotal] = useState(costoActual?.manoObraTotal || "");
  const [errorMsg, setErrorMsg] = useState("");

  const [recalcular, { loading }] = useMutation(RECALCULAR_COSTO, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    recalcular({
      variables: {
        loteId,
        alimentoTotal: parseFloat(alimentoTotal || 0),
        medicinasTotal: parseFloat(medicinasTotal || 0),
        vacunasTotal: parseFloat(vacunasTotal || 0),
        manoObraTotal: parseFloat(manoObraTotal || 0),
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Actualizar Costos</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">{errorMsg}</div>}

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Alimento Total (Bs)</label>
            <input type="number" step="0.01" value={alimentoTotal} onChange={(e) => setAlimentoTotal(e.target.value)} placeholder="Ej: 15000" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Medicinas Total (Bs)</label>
            <input type="number" step="0.01" value={medicinasTotal} onChange={(e) => setMedicinasTotal(e.target.value)} placeholder="Ej: 800" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Vacunas Total (Bs)</label>
            <input type="number" step="0.01" value={vacunasTotal} onChange={(e) => setVacunasTotal(e.target.value)} placeholder="Ej: 500" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Mano de Obra Total (Bs)</label>
            <input type="number" step="0.01" value={manoObraTotal} onChange={(e) => setManoObraTotal(e.target.value)} placeholder="Ej: 3000" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" />
          </div>

          <div className="pt-2 flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50">{loading ? "Guardando..." : "Guardar"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}