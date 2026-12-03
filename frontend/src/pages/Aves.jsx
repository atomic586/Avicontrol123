import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { 
  Bird, TrendingUp, DollarSign, Plus, X, Calendar, 
  Activity, Filter, Tag, AlertCircle, Skull, Search,
  CreditCard, FileText, CheckCircle2
} from "lucide-react";
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from "recharts";
import { useAuth } from "../auth/AuthContext";

// ============================================================
// QUERIES Y MUTACIONES
// ============================================================
const GET_GRANJAS = gql`
  query GranjasParaAves {
    granjas { id nombre codigo }
  }
`;

const GET_GALPONES = gql`
  query GalponesParaAves($granjaId: ID!) {
    galpones(granjaId: $granjaId) { id codigo }
  }
`;

const GET_LOTES_CON_AVES = gql`
  query GetLotesConAves($granjaId: ID, $galponId: ID, $etapa: String) {
    lotesConAves(granjaId: $granjaId, galponId: $galponId, etapa: $etapa) {
      id codigo raza etapa avesActuales fechaIngreso galpon { codigo } estado
    }
  }
`;

const GET_PESOS_LOTE = gql`
  query GetPesosLote($loteId: ID!, $dias: Int) {
    registrosPesoLote(loteId: $loteId, dias: $dias) {
      id fecha pesoPromedioG pesoPromedioKg muestras observaciones
    }
  }
`;

const REGISTRAR_PESO = gql`
  mutation RegistrarPeso($loteId: ID!, $fecha: Date!, $pesoPromedioG: Decimal!, $muestras: Int, $observaciones: String) {
    registrarPeso(loteId: $loteId, fecha: $fecha, pesoPromedioG: $pesoPromedioG, muestras: $muestras, observaciones: $observaciones) { id fecha pesoPromedioG }
  }
`;

const REGISTRAR_MUERTE = gql`
  mutation RegistrarMuerte($loteId: ID!, $cantidad: Int!, $fecha: Date!, $motivo: String) {
    registrarMovimientoAve(loteId: $loteId, tipo: "muerte", cantidad: $cantidad, fecha: $fecha, motivo: $motivo) { id cantidad fecha }
  }
`;

const GET_CLIENTES = gql`
  query GetClientes { clientes { id nombres apellidos } }
`;

const GET_VENTAS_AVES = gql`
  query GetVentasAves($loteId: ID) {
    ventasAves(loteId: $loteId) {
      id loteId cliente { id nombres apellidos } fecha tipo cantidad pesoTotalKg precioUnitario total observaciones
    }
  }
`;

const REGISTRAR_VENTA_AVE = gql`
  mutation RegistrarVentaAve($loteId: ID!, $clienteId: ID!, $fecha: Date!, $cantidad: Int!, $precioUnitario: Decimal!, $tipo: String, $pesoTotalKg: Decimal, $observaciones: String) {
    registrarVentaAve(loteId: $loteId, clienteId: $clienteId, fecha: $fecha, cantidad: $cantidad, precioUnitario: $precioUnitario, tipo: $tipo, pesoTotalKg: $pesoTotalKg, observaciones: $observaciones) { id fecha cantidad total }
  }
`;

const GET_ULTIMO_RECIBO = gql`
  query UltimoReciboAve {
    recibos(tipo: "venta") { id numero tipo }
  }
`;

const CREAR_RECIBO = gql`
  mutation CrearRecibo(
    $tipo: String!, $numero: String!, $fecha: Date!,
    $clienteOProveedor: String!, $total: Decimal!, $formaPago: String!,
    $detalle: JSON, $nit: String, $observaciones: String
  ) {
    crearRecibo(
      tipo: $tipo, numero: $numero, fecha: $fecha,
      clienteOProveedor: $clienteOProveedor, total: $total,
      formaPago: $formaPago, detalle: $detalle, nit: $nit,
      observaciones: $observaciones
    ) { id numero total }
  }
`;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Aves() {
  const { tieneRol, usuario } = useAuth();
  const esSuperadmin = tieneRol(["superadmin"]);
  const [activeTab, setActiveTab] = useState("inventario");

  const [filtroGranja, setFiltroGranja] = useState("");
  const [filtroGalpon, setFiltroGalpon] = useState("");

  useEffect(() => {
    if (!esSuperadmin && usuario?.granjaId) setFiltroGranja(usuario.granjaId);
  }, [esSuperadmin, usuario]);

  const { data: dataGranjas } = useQuery(GET_GRANJAS, { skip: !esSuperadmin });
  const granjas = dataGranjas?.granjas ?? [];

  const { data: dataGalpones, loading: loadingGalpones } = useQuery(GET_GALPONES, {
    variables: { granjaId: filtroGranja },
    skip: !filtroGranja,
    fetchPolicy: "network-only",
  });
  const galpones = dataGalpones?.galpones ?? [];

  const tabs = [
    { id: "inventario", label: "Inventario de Lotes", icon: Bird },
    { id: "crecimiento", label: "Crecimiento y Peso", icon: TrendingUp },
    { id: "ventas", label: "Ventas de Aves", icon: DollarSign },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-black text-[var(--text-primary)] flex items-center gap-2">
          <Bird className="w-7 h-7 text-[var(--accent)]" /> Módulo de Aves
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Control de lotes, crecimiento, mortalidad y ventas.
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
            <select className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" value={filtroGranja} onChange={(e) => { setFiltroGranja(e.target.value); setFiltroGalpon(""); }}>
              <option value="">Todas las granjas</option>
              {granjas.map((g) => <option key={g.id} value={g.id}>{g.codigo} - {g.nombre}</option>)}
            </select>
          )}
          <select className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" value={filtroGalpon} onChange={(e) => setFiltroGalpon(e.target.value)} disabled={!filtroGranja || loadingGalpones}>
            <option value="">Todos los galpones</option>
            {galpones.map((g) => <option key={g.id} value={g.id}>{g.codigo}</option>)}
          </select>
        </div>
      </div>

      <div className="border-b border-[var(--border-color)]">
        <nav className="flex space-x-1 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-2 px-5 py-3 font-bold text-sm border-b-2 transition-all whitespace-nowrap ${isActive ? "border-[var(--accent)] text-[var(--accent)]" : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-gray-300"}`}>
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6">
        {activeTab === "inventario" && <TabInventario filtroGranja={filtroGranja} filtroGalpon={filtroGalpon} esSuperadmin={esSuperadmin} />}
        {activeTab === "crecimiento" && <TabCrecimiento filtroGranja={filtroGranja} filtroGalpon={filtroGalpon} />}
        {activeTab === "ventas" && <TabVentas filtroGranja={filtroGranja} filtroGalpon={filtroGalpon} />}
      </div>
    </div>
  );
}

// ============================================================
// TAB 1: INVENTARIO
// ============================================================
function TabInventario({ filtroGranja, filtroGalpon, esSuperadmin }) {
  const [filtroEtapa, setFiltroEtapa] = useState("");
  const [isMuerteModalOpen, setIsMuerteModalOpen] = useState(false);
  const [loteSeleccionado, setLoteSeleccionado] = useState(null);

  const { data, loading, error, refetch } = useQuery(GET_LOTES_CON_AVES, {
    variables: { granjaId: filtroGranja || null, galponId: filtroGalpon || null, etapa: filtroEtapa || null },
    fetchPolicy: "network-only",
  });

  if (loading) return <div className="p-12 text-center text-[var(--text-secondary)]">Cargando inventario...</div>;
  if (error) return <div className="p-12 text-center text-red-500">Error al cargar lotes: {error.message}</div>;

  const lotes = (data?.lotesConAves || []).filter((l) => l != null);

  const getEtapaColor = (etapa) => {
    const map = { cria: "bg-blue-50 text-blue-700 border-blue-200", recria: "bg-amber-50 text-amber-700 border-amber-200", postura: "bg-green-50 text-green-700 border-green-200", descarte: "bg-red-50 text-red-700 border-red-200" };
    return map[etapa] || "bg-gray-50 text-gray-700 border-gray-200";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex items-center gap-3">
          <Search className="w-4 h-4 text-[var(--text-secondary)]" />
          <label className="text-sm font-bold text-[var(--text-secondary)] whitespace-nowrap">Filtrar por Etapa:</label>
          <select className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" value={filtroEtapa} onChange={(e) => setFiltroEtapa(e.target.value)}>
            <option value="">Todas las etapas</option>
            <option value="cria">Cría</option>
            <option value="recria">Recría</option>
            <option value="postura">Postura</option>
            <option value="descarte">Descarte</option>
          </select>
        </div>
        <div className="text-sm text-[var(--text-secondary)] font-bold">Total: <span className="text-[var(--text-primary)]">{lotes.length} lotes</span></div>
      </div>

      {lotes.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Bird className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay lotes activos</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Prueba cambiando los filtros o crea un lote en Producción.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {lotes.map((lote) => (
            <div key={lote.id} className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] p-5 shadow-sm hover:shadow-lg transition-all duration-200 group">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">Lote {lote.codigo}</h3>
                  <p className="text-xs text-[var(--text-secondary)] font-bold uppercase tracking-wider mt-0.5">{lote.raza}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${getEtapaColor(lote.etapa)}`}>{lote.etapa}</span>
              </div>
              <div className="space-y-2.5 mt-4 pt-4 border-t border-[var(--border-color)]">
                <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-[var(--text-secondary)]"><Bird className="w-4 h-4" /> Aves actuales:</span><span className="font-black text-[var(--text-primary)] text-base">{lote.avesActuales.toLocaleString()}</span></div>
                <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-[var(--text-secondary)]"><Tag className="w-4 h-4" /> Galpón:</span><span className="font-bold text-[var(--text-primary)]">{lote.galpon?.codigo || "N/A"}</span></div>
                <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-[var(--text-secondary)]"><Calendar className="w-4 h-4" /> Ingreso:</span><span className="font-bold text-[var(--text-primary)]">{lote.fechaIngreso}</span></div>
              </div>
              <button onClick={() => { setLoteSeleccionado(lote); setIsMuerteModalOpen(true); }} className="mt-4 w-full flex items-center justify-center gap-2 py-2 text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors border border-red-100">
                <Skull className="w-4 h-4" /> Registrar Mortalidad
              </button>
            </div>
          ))}
        </div>
      )}

      {isMuerteModalOpen && loteSeleccionado && (
        <ModalRegistrarMuerte lote={loteSeleccionado} onClose={() => { setIsMuerteModalOpen(false); setLoteSeleccionado(null); }} onSuccess={() => { setIsMuerteModalOpen(false); setLoteSeleccionado(null); refetch(); }} />
      )}
    </div>
  );
}

// ============================================================
// MODAL REGISTRAR MUERTE
// ============================================================
function ModalRegistrarMuerte({ lote, onClose, onSuccess }) {
  const [cantidad, setCantidad] = useState("");
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [motivo, setMotivo] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [registrarMuerte, { loading }] = useMutation(REGISTRAR_MUERTE, { onCompleted: onSuccess, onError: (err) => setErrorMsg(err.message) });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!cantidad || parseInt(cantidad) <= 0) return setErrorMsg("Ingresa una cantidad mayor a 0.");
    if (parseInt(cantidad) > lote.avesActuales) return setErrorMsg(`No puedes registrar más de ${lote.avesActuales} aves muertas.`);
    registrarMuerte({ variables: { loteId: lote.id, cantidad: parseInt(cantidad), fecha, motivo: motivo || "Muerte natural" } });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)] bg-[var(--bg-main)]">
          <h3 className="text-lg font-black text-[var(--text-primary)] flex items-center gap-2"><Skull className="w-5 h-5 text-red-500" /> Registrar Mortalidad</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors"><X className="w-5 h-5 text-[var(--text-secondary)]" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200 flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {errorMsg}</div>}
          <div className="bg-red-50/50 p-4 rounded-xl border border-red-100">
            <p className="text-xs font-bold text-red-700 uppercase">Lote seleccionado</p>
            <p className="text-lg font-black text-red-800">{lote.codigo}</p>
            <p className="text-xs text-red-600 mt-1">Aves disponibles: <strong>{lote.avesActuales}</strong></p>
          </div>
          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Cantidad de aves muertas</label><input type="number" value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="Ej: 5" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required /></div>
          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Fecha</label><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required /></div>
          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Motivo (opcional)</label><input type="text" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej: Enfermedad, calor..." className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" /></div>
          <div className="pt-2 flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-opacity disabled:opacity-50">{loading ? "Guardando..." : "Registrar Muerte"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// TAB 2: CRECIMIENTO
// ============================================================
function TabCrecimiento({ filtroGranja, filtroGalpon }) {
  const [selectedLoteId, setSelectedLoteId] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: dataLotes, loading: loadingLotes } = useQuery(GET_LOTES_CON_AVES, {
    variables: { granjaId: filtroGranja || null, galponId: filtroGalpon || null },
    fetchPolicy: "network-only",
  });
  const lotes = dataLotes?.lotesConAves || [];

  const { data: dataPesos, loading: loadingPesos, refetch } = useQuery(GET_PESOS_LOTE, {
    variables: { loteId: selectedLoteId, dias: 90 },
    skip: !selectedLoteId,
  });

  const registros = dataPesos?.registrosPesoLote || [];
  const chartData = [...registros].reverse().map((r) => ({ fecha: r.fecha, peso: parseFloat(r.pesoPromedioG), kg: parseFloat(r.pesoPromedioKg) }));
  const ultimoPeso = registros[0];

  if (loadingLotes) return <div className="p-12 text-center text-[var(--text-secondary)]">Cargando lotes...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Activity className="w-5 h-5 text-[var(--accent)]" />
          <label className="text-sm font-bold text-[var(--text-secondary)] whitespace-nowrap">Seleccionar Lote:</label>
          <select className="w-full sm:w-64 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" value={selectedLoteId} onChange={(e) => setSelectedLoteId(e.target.value)}>
            <option value="">-- Elige un lote --</option>
            {lotes.map((lote) => <option key={lote.id} value={lote.id}>{lote.codigo} ({lote.raza})</option>)}
          </select>
        </div>
        <button onClick={() => setIsModalOpen(true)} disabled={!selectedLoteId} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-5 py-2.5 rounded-xl font-bold hover:opacity-90 transition-all shadow-md shadow-[var(--accent)]/20 disabled:opacity-50 disabled:cursor-not-allowed">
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
        <div className="p-12 text-center text-[var(--text-secondary)]">Cargando historial...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-[var(--bg-card)] p-6 rounded-2xl border border-[var(--border-color)]">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-black text-[var(--text-primary)] text-lg">Curva de Crecimiento</h3>
              {ultimoPeso && (<div className="text-right"><p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Último peso</p><p className="text-xl font-black text-[var(--accent)]">{ultimoPeso.pesoPromedioG} g</p></div>)}
            </div>
            {chartData.length > 0 ? (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                    <XAxis dataKey="fecha" tick={{ fontSize: 12, fill: "var(--text-secondary)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: "var(--text-secondary)" }} domain={['auto', 'auto']} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-card)', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} formatter={(value) => [`${value} g`, 'Peso']} />
                    <Line type="monotone" dataKey="peso" stroke="var(--accent)" strokeWidth={3} dot={{ r: 4, fill: "var(--accent)" }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (<div className="h-80 flex items-center justify-center text-sm text-[var(--text-secondary)]">No hay registros de peso para este lote.</div>)}
          </div>
          <div className="bg-[var(--bg-card)] p-6 rounded-2xl border border-[var(--border-color)] overflow-y-auto max-h-[450px]">
            <h3 className="font-black text-[var(--text-primary)] text-lg mb-4">Historial</h3>
            <div className="space-y-3">
              {registros.map((reg) => (
                <div key={reg.id} className="flex justify-between items-center border-b border-[var(--border-color)] pb-3 last:border-0 last:pb-0">
                  <div><p className="font-bold text-sm text-[var(--text-primary)]">{reg.fecha}</p><p className="text-xs text-[var(--text-secondary)]">{reg.muestras} muestras</p></div>
                  <div className="text-right"><p className="font-black text-[var(--accent)]">{reg.pesoPromedioG} g</p><p className="text-xs text-[var(--text-secondary)]">({reg.pesoPromedioKg} kg)</p></div>
                </div>
              ))}
              {registros.length === 0 && <p className="text-sm text-[var(--text-secondary)] text-center py-4">Sin registros</p>}
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (<ModalRegistrarPeso loteId={selectedLoteId} onClose={() => setIsModalOpen(false)} onSuccess={() => { setIsModalOpen(false); refetch(); }} />)}
    </div>
  );
}

// ============================================================
// MODAL REGISTRAR PESO
// ============================================================
function ModalRegistrarPeso({ loteId, onClose, onSuccess }) {
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [peso, setPeso] = useState("");
  const [muestras, setMuestras] = useState("");
  const [obs, setObs] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [registrarPeso, { loading }] = useMutation(REGISTRAR_PESO, { onCompleted: () => onSuccess(), onError: (err) => setErrorMsg(err.message) });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!peso || parseFloat(peso) <= 0) return setErrorMsg("Ingresa un peso válido (mayor a 0).");
    registrarPeso({ variables: { loteId, fecha, pesoPromedioG: parseFloat(peso), muestras: muestras ? parseInt(muestras, 10) : 0, observaciones: obs } });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)] bg-[var(--bg-main)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Registrar Peso</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors"><X className="w-5 h-5 text-[var(--text-secondary)]" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200 flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {errorMsg}</div>}
          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Fecha</label><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required /></div>
          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Peso Promedio (g)</label><input type="number" step="0.01" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="Ej: 1500" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required /></div>
          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Muestras (Aves pesadas)</label><input type="number" value={muestras} onChange={(e) => setMuestras(e.target.value)} placeholder="Ej: 20" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" /></div>
          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Observaciones</label><textarea value={obs} onChange={(e) => setObs(e.target.value)} rows="2" placeholder="Opcional..." className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none resize-none" /></div>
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
// TAB 3: VENTAS
// ============================================================
function TabVentas({ filtroGranja, filtroGalpon }) {
  const [selectedLoteId, setSelectedLoteId] = useState("");
  const [filtroMotivo, setFiltroMotivo] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: dataLotes } = useQuery(GET_LOTES_CON_AVES, {
    variables: { granjaId: filtroGranja || null, galponId: filtroGalpon || null },
    fetchPolicy: "network-only",
  });
  const lotes = dataLotes?.lotesConAves || [];

  const { data: dataVentas, loading, refetch } = useQuery(GET_VENTAS_AVES, { variables: { loteId: selectedLoteId || null } });
  const ventas = dataVentas?.ventasAves || [];
  
  const ventasFiltradas = filtroMotivo 
    ? ventas.filter(v => (v.observaciones || "").toLowerCase().includes(filtroMotivo.toLowerCase()))
    : ventas;

  const totalIngresos = ventasFiltradas.reduce((acc, v) => acc + parseFloat(v.total), 0);
  const totalAves = ventasFiltradas.reduce((acc, v) => acc + v.cantidad, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2">
            <Bird className="w-5 h-5 text-[var(--text-secondary)]" />
            <select className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" value={selectedLoteId} onChange={(e) => setSelectedLoteId(e.target.value)}>
              <option value="">Todos los lotes</option>
              {lotes.map((lote) => <option key={lote.id} value={lote.id}>{lote.codigo}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-[var(--text-secondary)]" />
            <select className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" value={filtroMotivo} onChange={(e) => setFiltroMotivo(e.target.value)}>
              <option value="">Todos los motivos</option>
              <option value="descarte">Descarte (Carne)</option>
              <option value="pollona">Pollona (Postura)</option>
            </select>
          </div>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-5 py-2.5 rounded-xl font-bold hover:opacity-90 transition-all shadow-md shadow-[var(--accent)]/20">
          <Plus className="w-4 h-4" /> Nueva Venta
        </button>
      </div>

      {ventasFiltradas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]"><p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Total Ventas</p><p className="text-2xl font-black text-[var(--text-primary)] mt-1">{ventasFiltradas.length}</p></div>
          <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]"><p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Aves Vendidas</p><p className="text-2xl font-black text-[var(--text-primary)] mt-1">{totalAves.toLocaleString()}</p></div>
          <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]"><p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Ingresos Totales</p><p className="text-2xl font-black text-[var(--accent)] mt-1">Bs. {totalIngresos.toLocaleString()}</p></div>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-[var(--text-secondary)]">Cargando ventas...</div>
      ) : ventasFiltradas.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <DollarSign className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay ventas registradas</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Registra tu primera venta de aves para verla aquí.</p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-main)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-5 py-4 text-left font-bold text-[var(--text-secondary)] uppercase text-xs tracking-wider">Fecha</th>
                  <th className="px-5 py-4 text-left font-bold text-[var(--text-secondary)] uppercase text-xs tracking-wider">Cliente</th>
                  <th className="px-5 py-4 text-left font-bold text-[var(--text-secondary)] uppercase text-xs tracking-wider">Tipo</th>
                  <th className="px-5 py-4 text-left font-bold text-[var(--text-secondary)] uppercase text-xs tracking-wider">Cantidad</th>
                  <th className="px-5 py-4 text-left font-bold text-[var(--text-secondary)] uppercase text-xs tracking-wider">Peso Total</th>
                  <th className="px-5 py-4 text-right font-bold text-[var(--text-secondary)] uppercase text-xs tracking-wider">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {ventasFiltradas.map((v) => (
                  <tr key={v.id} className="hover:bg-[var(--bg-secondary)]/50 transition-colors">
                    <td className="px-5 py-4 font-medium text-[var(--text-primary)]">{v.fecha}</td>
                    <td className="px-5 py-4 text-[var(--text-primary)]">{v.cliente?.nombres} {v.cliente?.apellidos}</td>
                    <td className="px-5 py-4"><span className="px-2.5 py-1 rounded-md text-xs font-bold bg-[var(--bg-main)] text-[var(--text-secondary)] capitalize">{v.tipo}</span></td>
                    <td className="px-5 py-4 text-[var(--text-primary)] font-bold">{v.cantidad}</td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">{v.pesoTotalKg ? `${v.pesoTotalKg} kg` : "—"}</td>
                    <td className="px-5 py-4 text-right font-black text-[var(--accent)]">Bs. {v.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (<ModalRegistrarVentaAve lotes={lotes} loteDefault={selectedLoteId} onClose={() => setIsModalOpen(false)} onSuccess={() => { setIsModalOpen(false); refetch(); }} />)}
    </div>
  );
}

// ============================================================
// MODAL REGISTRAR VENTA DE AVE (CON RECIBO AUTOMÁTICO)
// ============================================================
function ModalRegistrarVentaAve({ lotes, loteDefault, onClose, onSuccess }) {
  const [loteId, setLoteId] = useState(loteDefault || "");
  const [clienteId, setClienteId] = useState("");
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [tipo, setTipo] = useState("viva");
  const [motivoVenta, setMotivoVenta] = useState("descarte");
  const [cantidad, setCantidad] = useState("");
  const [precioUnitario, setPrecioUnitario] = useState("");
  const [pesoTotalKg, setPesoTotalKg] = useState("");
  const [formaPago, setFormaPago] = useState("efectivo");
  const [generarRecibo, setGenerarRecibo] = useState(true);
  const [obs, setObs] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [reciboGenerado, setReciboGenerado] = useState(null);

  const { data: dataClientes } = useQuery(GET_CLIENTES);
  const clientes = dataClientes?.clientes || [];

  const { data: dataRecibos, refetch: refetchRecibos } = useQuery(GET_ULTIMO_RECIBO, { fetchPolicy: "network-only" });

  // Generar número de recibo automático
  const generarNumeroRecibo = () => {
    const recibos = dataRecibos?.recibos || [];
    const numeros = recibos.map(r => {
      const match = r.numero.match(/REC-AV-(\d+)/);
      return match ? parseInt(match[1], 10) : 0;
    }).filter(n => n > 0);
    const ultimoNumero = numeros.length > 0 ? Math.max(...numeros) : 0;
    return `REC-AV-${String(ultimoNumero + 1).padStart(4, "0")}`;
  };

  const [numeroRecibo, setNumeroRecibo] = useState(generarNumeroRecibo());

  const [registrarVenta, { loading: guardandoVenta }] = useMutation(REGISTRAR_VENTA_AVE);
  const [crearRecibo, { loading: guardandoRecibo }] = useMutation(CREAR_RECIBO);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!loteId) return setErrorMsg("Selecciona un lote.");
    if (!clienteId) return setErrorMsg("Selecciona un cliente.");
    if (!cantidad || parseInt(cantidad) <= 0) return setErrorMsg("Cantidad inválida.");
    if (!precioUnitario || parseFloat(precioUnitario) < 0) return setErrorMsg("Precio inválido.");

    const total = parseInt(cantidad) * parseFloat(precioUnitario);
    const cliente = clientes.find(c => c.id === clienteId);
    const lote = lotes.find(l => l.id === loteId);
    const motivoLabel = motivoVenta === "descarte" ? "Descarte" : "Pollona";

    try {
      await registrarVenta({
        variables: {
          loteId, clienteId, fecha, tipo,
          cantidad: parseInt(cantidad),
          precioUnitario: parseFloat(precioUnitario),
          pesoTotalKg: pesoTotalKg ? parseFloat(pesoTotalKg) : null,
          observaciones: `[${motivoVenta.toUpperCase()}] ${obs || ""}`.trim(),
        },
      });

      if (generarRecibo) {
        const detalle = [{
          producto: `Ave ${motivoLabel} - Lote ${lote?.codigo || ""}`,
          cantidad: parseInt(cantidad),
          precio: parseFloat(precioUnitario),
          subtotal: total,
        }];

        await crearRecibo({
          variables: {
            tipo: "venta",
            numero: numeroRecibo,
            fecha,
            clienteOProveedor: `${cliente?.nombres || ""} ${cliente?.apellidos || ""}`.trim(),
            nit: "",
            detalle: detalle,
            total: total,
            formaPago: formaPago,
            observaciones: `Venta de aves (${motivoLabel}) - Lote ${lote?.codigo || ""}. ${obs || ""}`.trim(),
          },
        });
      }

      setReciboGenerado({
        numero: numeroRecibo,
        total,
        cliente: `${cliente?.nombres || ""} ${cliente?.apellidos || ""}`.trim(),
        fecha,
        formaPago,
        detalle: [{
          producto: `Ave ${motivoLabel} - Lote ${lote?.codigo || ""}`,
          cantidad: parseInt(cantidad),
          precio: parseFloat(precioUnitario),
          subtotal: total,
        }],
      });

      refetchRecibos();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const total = (parseInt(cantidad) || 0) * (parseFloat(precioUnitario) || 0);
  const loading = guardandoVenta || guardandoRecibo;

  if (reciboGenerado) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
          <div className="bg-green-50 p-6 text-center border-b border-green-200">
            <CheckCircle2 className="w-16 h-16 text-green-600 mx-auto mb-3" />
            <h3 className="text-xl font-black text-green-800">¡Venta Registrada!</h3>
            <p className="text-sm text-green-700 mt-1">El recibo se generó correctamente.</p>
          </div>

          <div className="p-6 space-y-4">
            <div className="bg-[var(--bg-main)] p-4 rounded-xl border border-[var(--border-color)]">
              <div className="flex justify-between items-center mb-3 pb-3 border-b border-[var(--border-color)]">
                <span className="text-xs font-bold text-[var(--text-secondary)] uppercase">Recibo N°</span>
                <span className="font-black text-[var(--accent)]">{reciboGenerado.numero}</span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Cliente:</span><span className="font-bold text-[var(--text-primary)]">{reciboGenerado.cliente}</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Fecha:</span><span className="font-bold text-[var(--text-primary)]">{reciboGenerado.fecha}</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Forma de pago:</span><span className="font-bold text-[var(--text-primary)] capitalize">{reciboGenerado.formaPago}</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Total:</span><span className="font-black text-[var(--accent)] text-lg">Bs. {reciboGenerado.total.toFixed(2)}</span></div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  const printWindow = window.open("", "_blank");
                  printWindow.document.write(`
                    <html>
                      <head>
                        <title>Recibo ${reciboGenerado.numero}</title>
                        <style>
                          body { font-family: Arial, sans-serif; padding: 40px; max-width: 600px; margin: 0 auto; }
                          h1 { color: #333; border-bottom: 2px solid #333; padding-bottom: 10px; }
                          .header { display: flex; justify-content: space-between; margin-bottom: 20px; }
                          .info { margin: 10px 0; }
                          .label { color: #666; font-size: 12px; text-transform: uppercase; }
                          .value { font-weight: bold; font-size: 14px; }
                          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                          th { background: #f5f5f5; }
                          .total { font-size: 18px; font-weight: bold; text-align: right; margin-top: 20px; }
                        </style>
                      </head>
                      <body>
                        <h1>Recibo de Venta</h1>
                        <div class="header">
                          <div><div class="label">Recibo N°</div><div class="value">${reciboGenerado.numero}</div></div>
                          <div><div class="label">Fecha</div><div class="value">${reciboGenerado.fecha}</div></div>
                        </div>
                        <div class="info"><div class="label">Cliente</div><div class="value">${reciboGenerado.cliente}</div></div>
                        <div class="info"><div class="label">Forma de Pago</div><div class="value">${reciboGenerado.formaPago}</div></div>
                        <table>
                          <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Subtotal</th></tr></thead>
                          <tbody>
                            ${reciboGenerado.detalle.map(d => `
                              <tr>
                                <td>${d.producto}</td>
                                <td>${d.cantidad}</td>
                                <td>Bs. ${d.precio.toFixed(2)}</td>
                                <td>Bs. ${d.subtotal.toFixed(2)}</td>
                              </tr>
                            `).join("")}
                          </tbody>
                        </table>
                        <div class="total">Total: Bs. ${reciboGenerado.total.toFixed(2)}</div>
                      </body>
                    </html>
                  `);
                  printWindow.document.close();
                  printWindow.print();
                }}
                className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
              >
                <FileText className="w-4 h-4" /> Imprimir Recibo
              </button>
              <button onClick={() => { onSuccess(); onClose(); }} className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity">Cerrar</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)] max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)] bg-[var(--bg-main)] sticky top-0 z-10">
          <h3 className="text-lg font-black text-[var(--text-primary)] flex items-center gap-2"><DollarSign className="w-5 h-5 text-[var(--accent)]" /> Nueva Venta de Aves</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors"><X className="w-5 h-5 text-[var(--text-secondary)]" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200 flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {errorMsg}</div>}

          <div className="bg-[var(--accent)]/10 p-3 rounded-xl border border-[var(--accent)]/20 flex items-center justify-between">
            <div className="flex items-center gap-2"><FileText className="w-4 h-4 text-[var(--accent)]" /><span className="text-xs font-bold text-[var(--accent)] uppercase">N° Recibo</span></div>
            <span className="font-black text-[var(--accent)]">{numeroRecibo}</span>
          </div>

          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Lote *</label><select value={loteId} onChange={(e) => setLoteId(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required><option value="">-- Selecciona un lote --</option>{lotes.map((l) => <option key={l.id} value={l.id}>{l.codigo} ({l.avesActuales} aves)</option>)}</select></div>

          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Motivo de Venta *</label><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setMotivoVenta("descarte")} className={`py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${motivoVenta === "descarte" ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]" : "border-[var(--border-color)] text-[var(--text-secondary)]"}`}>Descarte</button><button type="button" onClick={() => setMotivoVenta("pollona")} className={`py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${motivoVenta === "pollona" ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]" : "border-[var(--border-color)] text-[var(--text-secondary)]"}`}>Pollona</button></div></div>

          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Cliente *</label><select value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required><option value="">-- Selecciona un cliente --</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nombres} {c.apellidos}</option>)}</select></div>

          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Fecha *</label><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required /></div>
            <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Tipo</label><select value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"><option value="viva">Viva</option><option value="faenada">Faenada</option></select></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Cantidad *</label><input type="number" value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="Ej: 50" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required /></div>
            <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Precio Unit. (Bs) *</label><input type="number" step="0.01" value={precioUnitario} onChange={(e) => setPrecioUnitario(e.target.value)} placeholder="Ej: 25.00" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" required /></div>
          </div>

          <div className="bg-[var(--accent)]/10 p-4 rounded-xl border border-[var(--accent)]/20">
            <p className="text-xs font-bold text-[var(--accent)] uppercase">Total de la venta</p>
            <p className="text-3xl font-black text-[var(--accent)] mt-1">Bs. {total.toFixed(2)}</p>
          </div>

          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Peso Total (kg) — opcional</label><input type="number" step="0.01" value={pesoTotalKg} onChange={(e) => setPesoTotalKg(e.target.value)} placeholder="Ej: 125.5" className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none" /></div>

          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Forma de Pago *</label><div className="grid grid-cols-3 gap-2">{[{ value: "efectivo", label: "Efectivo" },{ value: "transferencia", label: "Transferencia" },{ value: "credito", label: "Crédito" }].map((fp) => (<button key={fp.value} type="button" onClick={() => setFormaPago(fp.value)} className={`py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${formaPago === fp.value ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]" : "border-[var(--border-color)] text-[var(--text-secondary)]"}`}>{fp.label}</button>))}</div></div>

          <div className="flex items-center gap-2 p-3 bg-[var(--bg-main)] rounded-xl border border-[var(--border-color)]">
            <input type="checkbox" id="generarRecibo" checked={generarRecibo} onChange={(e) => setGenerarRecibo(e.target.checked)} className="w-4 h-4 rounded" />
            <label htmlFor="generarRecibo" className="text-sm font-bold text-[var(--text-primary)] cursor-pointer flex items-center gap-2"><FileText className="w-4 h-4 text-[var(--accent)]" /> Generar recibo automáticamente</label>
          </div>

          <div><label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Observaciones</label><textarea value={obs} onChange={(e) => setObs(e.target.value)} rows="2" placeholder="Opcional..." className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none resize-none" /></div>

          <div className="pt-2 flex gap-3 sticky bottom-0 bg-[var(--bg-card)] pb-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2">{loading ? "Guardando..." : <><CheckCircle2 className="w-4 h-4" /> Guardar y Generar Recibo</>}</button>
          </div>
        </form>
      </div>
    </div>
  );
}