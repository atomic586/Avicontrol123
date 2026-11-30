import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { Thermometer, Plus, X, Droplets, Calendar, AlertCircle } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

// ============================================================
// QUERIES Y MUTACIONES
// ============================================================
const GET_GALPONES = gql`
  query GetGalpones {
    galpones {
      id
      codigo
      capacidadAves
    }
  }
`;

const GET_REGISTROS_AMBIENTE = gql`
  query GetRegistrosAmbiente($galponId: ID, $dias: Int) {
    registrosAmbiente(galponId: $galponId, dias: $dias) {
      id
      galponId
      fecha
      temperaturaC
      humedadPct
      consumoAguaL
      observaciones
    }
  }
`;

const REGISTRAR_AMBIENTE = gql`
  mutation RegistrarAmbiente(
    $galponId: ID!
    $fecha: Date!
    $temperaturaC: Decimal!
    $humedadPct: Decimal!
    $consumoAguaL: Decimal
    $observaciones: String
  ) {
    registrarAmbiente(
      galponId: $galponId
      fecha: $fecha
      temperaturaC: $temperaturaC
      humedadPct: $humedadPct
      consumoAguaL: $consumoAguaL
      observaciones: $observaciones
    ) {
      id
      fecha
      temperaturaC
      humedadPct
    }
  }
`;

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function Ambiente() {
  const [selectedGalponId, setSelectedGalponId] = useState("");
  const [dias, setDias] = useState(30);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data: dataGalpones } = useQuery(GET_GALPONES);
  const galpones = dataGalpones?.galpones || [];

  const { data, loading, refetch } = useQuery(GET_REGISTROS_AMBIENTE, {
    variables: { galponId: selectedGalponId || null, dias },
    fetchPolicy: "cache-and-network",
  });

  const registros = data?.registrosAmbiente || [];

  // Preparar datos para el gráfico (de más antiguo a más reciente)
  const chartData = [...registros]
    .reverse()
    .map((r) => ({
      fecha: r.fecha,
      temperatura: parseFloat(r.temperaturaC),
      humedad: parseFloat(r.humedadPct),
      agua: r.consumoAguaL ? parseFloat(r.consumoAguaL) : null,
    }));

  // Promedios
  const promedioTemp = registros.length
    ? registros.reduce((acc, r) => acc + parseFloat(r.temperaturaC), 0) / registros.length
    : 0;
  const promedioHum = registros.length
    ? registros.reduce((acc, r) => acc + parseFloat(r.humedadPct), 0) / registros.length
    : 0;

  // Rango ideal (referencial para aves adultas)
  const TEMP_IDEAL_MIN = 18;
  const TEMP_IDEAL_MAX = 28;

  // Alertas si hay lecturas fuera del rango
  const lecturasFueraRango = registros.filter(
    (r) => parseFloat(r.temperaturaC) < TEMP_IDEAL_MIN || parseFloat(r.temperaturaC) > TEMP_IDEAL_MAX
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-[var(--text-primary)]">
            Bioseguridad y Ambiente
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Temperatura, humedad y consumo de agua por galpón.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-[var(--accent)] text-[var(--accent-text)] px-4 py-2.5 rounded-xl font-bold hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" /> Registrar Ambiente
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-4 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
        <div className="flex items-center gap-3 flex-1">
          <label className="text-sm font-bold text-[var(--text-secondary)] whitespace-nowrap">Galpón:</label>
          <select
            className="flex-1 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            value={selectedGalponId}
            onChange={(e) => setSelectedGalponId(e.target.value)}
          >
            <option value="">Todos los galpones</option>
            {galpones.map((g) => (
              <option key={g.id} value={g.id}>{g.codigo}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm font-bold text-[var(--text-secondary)] whitespace-nowrap">Días:</label>
          <select
            className="bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            value={dias}
            onChange={(e) => setDias(parseInt(e.target.value))}
          >
            <option value={7}>Últimos 7 días</option>
            <option value={15}>Últimos 15 días</option>
            <option value={30}>Últimos 30 días</option>
            <option value={90}>Últimos 90 días</option>
          </select>
        </div>
      </div>

      {/* KPIs */}
      {registros.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
            <div className="flex items-center gap-2 mb-2">
              <Thermometer className="w-4 h-4 text-red-500" />
              <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Temp. Promedio</p>
            </div>
            <p className="text-2xl font-black text-[var(--text-primary)]">{promedioTemp.toFixed(1)} °C</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">Ideal: {TEMP_IDEAL_MIN}–{TEMP_IDEAL_MAX} °C</p>
          </div>
          <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
            <div className="flex items-center gap-2 mb-2">
              <Droplets className="w-4 h-4 text-blue-500" />
              <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Humedad Promedio</p>
            </div>
            <p className="text-2xl font-black text-[var(--text-primary)]">{promedioHum.toFixed(1)} %</p>
          </div>
          <div className="bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-color)]">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-4 h-4 text-orange-500" />
              <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Fuera de Rango</p>
            </div>
            <p className="text-2xl font-black text-orange-500">{lecturasFueraRango.length}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">Lecturas con temp. extrema</p>
          </div>
        </div>
      )}

      {/* Gráfico */}
      {registros.length > 0 && (
        <div className="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-color)]">
          <h3 className="font-bold text-[var(--text-primary)] mb-4">Temperatura y Humedad</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="fecha" tick={{ fontSize: 12 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 12 }} domain={[0, "auto"]} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} domain={[0, 100]} />
                <Tooltip contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px rgba(0,0,0,0.1)" }} />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="temperatura"
                  stroke="#ef4444"
                  strokeWidth={2}
                  name="Temperatura (°C)"
                  dot={{ r: 3 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="humedad"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  name="Humedad (%)"
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Tabla */}
      {loading && registros.length === 0 ? (
        <div className="p-8 text-center text-[var(--text-secondary)]">Cargando registros...</div>
      ) : registros.length === 0 ? (
        <div className="bg-[var(--bg-card)] p-12 rounded-2xl border border-[var(--border-color)] text-center">
          <Thermometer className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-[var(--text-primary)] font-bold">No hay registros de ambiente</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Registra el primero para ver el historial y gráficos.
          </p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-color)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Fecha</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Temperatura</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Humedad</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Consumo Agua</th>
                  <th className="px-4 py-3 text-left font-bold text-[var(--text-secondary)] uppercase text-xs">Observaciones</th>
                </tr>
              </thead>
              <tbody>
                {registros.map((r) => {
                  const temp = parseFloat(r.temperaturaC);
                  const tempFueraRango = temp < TEMP_IDEAL_MIN || temp > TEMP_IDEAL_MAX;
                  return (
                    <tr key={r.id} className="border-b border-[var(--border-color)] last:border-0 hover:bg-[var(--bg-secondary)] transition-colors">
                      <td className="px-4 py-3 font-medium">{r.fecha}</td>
                      <td className={`px-4 py-3 font-bold ${tempFueraRango ? "text-orange-500" : ""}`}>
                        {r.temperaturaC} °C
                      </td>
                      <td className="px-4 py-3">{r.humedadPct} %</td>
                      <td className="px-4 py-3">{r.consumoAguaL ? `${r.consumoAguaL} L` : "—"}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] max-w-xs truncate">
                        {r.observaciones || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <ModalRegistrarAmbiente
          galpones={galpones}
          galponDefault={selectedGalponId}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            setIsModalOpen(false);
            refetch();
          }}
        />
      )}
    </div>
  );
}

// ============================================================
// MODAL REGISTRAR AMBIENTE
// ============================================================
function ModalRegistrarAmbiente({ galpones, galponDefault, onClose, onSuccess }) {
  const [galponId, setGalponId] = useState(galponDefault || "");
  const [fecha, setFecha] = useState(new Date().toISOString().split("T")[0]);
  const [temperatura, setTemperatura] = useState("");
  const [humedad, setHumedad] = useState("");
  const [consumoAgua, setConsumoAgua] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [registrar, { loading }] = useMutation(REGISTRAR_AMBIENTE, {
    onCompleted: onSuccess,
    onError: (err) => setErrorMsg(err.message),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!galponId) return setErrorMsg("Selecciona un galpón.");
    if (!temperatura || isNaN(parseFloat(temperatura))) return setErrorMsg("Temperatura inválida.");
    if (!humedad || isNaN(parseFloat(humedad))) return setErrorMsg("Humedad inválida.");

    registrar({
      variables: {
        galponId,
        fecha,
        temperaturaC: parseFloat(temperatura),
        humedadPct: parseFloat(humedad),
        consumoAguaL: consumoAgua ? parseFloat(consumoAgua) : null,
        observaciones,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[var(--bg-card)] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-color)]">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-color)]">
          <h3 className="text-lg font-black text-[var(--text-primary)]">Registrar Ambiente</h3>
          <button onClick={onClose} className="p-2 hover:bg-[var(--bg-secondary)] rounded-lg transition-colors">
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
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Galpón</label>
            <select
              value={galponId}
              onChange={(e) => setGalponId(e.target.value)}
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              required
            >
              <option value="">-- Selecciona un galpón --</option>
              {galpones.map((g) => (
                <option key={g.id} value={g.id}>{g.codigo}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Fecha</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Temperatura (°C)</label>
              <input
                type="number"
                step="0.01"
                value={temperatura}
                onChange={(e) => setTemperatura(e.target.value)}
                placeholder="Ej: 24.5"
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Humedad (%)</label>
              <input
                type="number"
                step="0.01"
                value={humedad}
                onChange={(e) => setHumedad(e.target.value)}
                placeholder="Ej: 60"
                className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Consumo de Agua (L) — opcional</label>
            <input
              type="number"
              step="0.01"
              value={consumoAgua}
              onChange={(e) => setConsumoAgua(e.target.value)}
              placeholder="Ej: 250"
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase mb-1.5">Observaciones</label>
            <textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              rows="2"
              placeholder="Opcional..."
              className="w-full px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl text-sm font-medium focus:ring-2 focus:ring-[var(--accent)] outline-none resize-none"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold rounded-xl hover:opacity-80 transition-opacity"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 bg-[var(--accent)] text-[var(--accent-text)] font-bold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}