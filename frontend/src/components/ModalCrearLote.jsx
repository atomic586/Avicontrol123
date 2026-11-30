import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { Plus, X } from "lucide-react";
import { CREAR_LOTE } from "../graphql/lotes";
import { GALPONES_QUERY } from "../graphql/galpones";

const ETAPAS = [
  { value: "cria", label: "Cría (0-6 semanas)" },
  { value: "recria", label: "Recría (6-18 semanas)" },
  { value: "postura", label: "Postura (18-80 semanas)" },
  { value: "descarte", label: "Descarte (>80 semanas)" },
];

const RAZAS = ["Hy-Line Brown", "Lohmann Brown", "Isa Brown", "Babcock Brown", "Otra"];

export default function ModalCrearLote({ open, onClose, granjaId, galponPreseleccionado, onSuccess }) {
  const [form, setForm] = useState({
    galponId: galponPreseleccionado || "",
    codigo: "",
    raza: "Hy-Line Brown",
    fechaIngreso: new Date().toISOString().split("T")[0],
    cantidadAves: "",
    etapa: "cria",
  });
  const [error, setError] = useState("");

  const { data: galponesData } = useQuery(GALPONES_QUERY, {
    variables: { granjaId },
    skip: !granjaId || !open,
    fetchPolicy: "network-only",
  });

  const [crearLote, { loading }] = useMutation(CREAR_LOTE);

  useEffect(() => {
    if (!open) {
      setForm({
        galponId: galponPreseleccionado || "",
        codigo: "",
        raza: "Hy-Line Brown",
        fechaIngreso: new Date().toISOString().split("T")[0],
        cantidadAves: "",
        etapa: "cria",
      });
      setError("");
    }
  }, [open, galponPreseleccionado]);

  if (!open) return null;

  const galpones = galponesData?.galpones ?? [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.galponId) { setError("Selecciona un galpón."); return; }
    if (!form.codigo.trim()) { setError("El código es obligatorio."); return; }
    if (!form.cantidadAves || parseInt(form.cantidadAves) <= 0) {
      setError("La cantidad debe ser mayor a cero."); return;
    }

    try {
      await crearLote({
        variables: {
          galponId: form.galponId,
          codigo: form.codigo.trim(),
          raza: form.raza,
          fechaIngreso: form.fechaIngreso,
          cantidadAves: parseInt(form.cantidadAves, 10),
          etapa: form.etapa,
        },
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-5 border-b border-gray-100 dark:border-gray-700">
          <h3 className="text-lg font-black text-dark dark:text-white">Nuevo Lote</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3">
          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">
              Galpón *
            </label>
            <select
              className="input-field"
              value={form.galponId}
              onChange={(e) => setForm({ ...form, galponId: e.target.value })}
              disabled={!!galponPreseleccionado}
            >
              <option value="">Selecciona un galpón</option>
              {galpones.map((g) => (
                <option key={g.id} value={g.id}>
                  Galpón {g.codigo} (Cap: {Number(g.capacidadAves).toLocaleString()})
                </option>
              ))}
            </select>
            {galpones.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">
                ⚠️ Esta granja no tiene galpones. Crea uno primero.
              </p>
            )}
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">
              Código *
            </label>
            <input
              className="input-field"
              placeholder="Ej: L-01"
              value={form.codigo}
              onChange={(e) => setForm({ ...form, codigo: e.target.value })}
              autoFocus
            />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">
              Raza *
            </label>
            <select
              className="input-field"
              value={form.raza}
              onChange={(e) => setForm({ ...form, raza: e.target.value })}
            >
              {RAZAS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">
              Fecha de ingreso *
            </label>
            <input
              type="date"
              className="input-field"
              value={form.fechaIngreso}
              onChange={(e) => setForm({ ...form, fechaIngreso: e.target.value })}
            />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">
              Cantidad de aves *
            </label>
            <input
              type="number"
              className="input-field"
              placeholder="Ej: 500"
              value={form.cantidadAves}
              onChange={(e) => setForm({ ...form, cantidadAves: e.target.value })}
              min="1"
            />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">
              Etapa *
            </label>
            <select
              className="input-field"
              value={form.etapa}
              onChange={(e) => setForm({ ...form, etapa: e.target.value })}
            >
              {ETAPAS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
            </select>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-sm p-3 rounded-lg border border-red-200 dark:border-red-800">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={loading || galpones.length === 0} className="btn-primary">
              <Plus className="w-4 h-4" />
              {loading ? "Creando..." : "Crear Lote"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}