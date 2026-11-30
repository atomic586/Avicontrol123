import { useState, useEffect } from "react";
import { useMutation } from "@apollo/client/react";
import { Plus, X } from "lucide-react";
import { CREAR_GALPON } from "../graphql/galpones";

export default function ModalCrearGalpon({ open, onClose, granjaId, onSuccess }) {
  const [codigo, setCodigo] = useState("");
  const [capacidad, setCapacidad] = useState("");
  const [error, setError] = useState("");

  const [crearGalpon, { loading }] = useMutation(CREAR_GALPON);

  useEffect(() => {
    if (!open) {
      setCodigo("");
      setCapacidad("");
      setError("");
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!codigo.trim()) { setError("El código es obligatorio."); return; }
    if (!capacidad || parseInt(capacidad) <= 0) {
      setError("La capacidad debe ser mayor a cero."); return;
    }

    try {
      await crearGalpon({
        variables: {
          granjaId,
          codigo: codigo.trim(),
          capacidadAves: parseInt(capacidad, 10),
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
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center p-5 border-b border-gray-100 dark:border-gray-700">
          <h3 className="text-lg font-black text-dark dark:text-white">Nuevo Galpón</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">
              Código *
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="Ej: G-01"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">
              Capacidad de aves *
            </label>
            <input
              type="number"
              className="input-field"
              placeholder="Ej: 5000"
              value={capacidad}
              onChange={(e) => setCapacidad(e.target.value)}
              min="1"
            />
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
            <button type="submit" disabled={loading} className="btn-primary">
              <Plus className="w-4 h-4" />
              {loading ? "Creando..." : "Crear Galpón"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}