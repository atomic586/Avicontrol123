import { useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { Plus, Truck, MapPin, CheckCircle, XCircle, Play, Flag, X } from "lucide-react";
import {
  GET_RUTAS_REPARTO,
  GET_PARADAS_RUTA,
  GET_PEDIDOS_SIN_RUTA,
} from "../graphql/repartoQueries";
import {
  CREAR_RUTA,
  INICIAR_RUTA,
  MARCAR_ENTREGA,
  COMPLETAR_RUTA,
} from "../graphql/repartoMutations";

export default function Reparto() {
  const [tab, setTab] = useState("rutas");

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Reparto a Domicilio</h1>

      <div className="flex border-b mb-4">
        <button
          className={`px-4 py-2 flex items-center gap-2 ${
            tab === "rutas"
              ? "border-b-2 border-blue-600 font-semibold text-blue-600"
              : "text-gray-500"
          }`}
          onClick={() => setTab("rutas")}
        >
          <Truck className="w-4 h-4" /> Rutas
        </button>
        <button
          className={`px-4 py-2 flex items-center gap-2 ${
            tab === "sin-ruta"
              ? "border-b-2 border-blue-600 font-semibold text-blue-600"
              : "text-gray-500"
          }`}
          onClick={() => setTab("sin-ruta")}
        >
          <MapPin className="w-4 h-4" /> Pedidos sin ruta
        </button>
      </div>

      {tab === "rutas" && <TabRutas />}
      {tab === "sin-ruta" && <TabSinRuta />}
    </div>
  );
}

function TabRutas() {
  const { data, loading, error, refetch } = useQuery(GET_RUTAS_REPARTO, {
    fetchPolicy: "cache-and-network",
  });
  const [showModal, setShowModal] = useState(false);
  const [rutaAbierta, setRutaAbierta] = useState(null);

  if (loading && !data) return <p>Cargando...</p>;
  if (error) return <p className="text-red-600">Error: {error.message}</p>;

  const rutas = data?.rutasReparto || [];

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-lg font-semibold">Rutas</h2>
        <button
          onClick={() => setShowModal(true)}
          className="bg-blue-600 text-white px-3 py-2 rounded flex items-center gap-1 hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Nueva ruta
        </button>
      </div>

      {rutas.length === 0 ? (
        <div className="bg-gray-50 p-6 text-center text-gray-500 rounded">
          No hay rutas creadas. Crea la primera.
        </div>
      ) : (
        <div className="space-y-3">
          {rutas.map((r) => (
            <div key={r.id} className="bg-white rounded shadow p-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold">{r.nombre}</h3>
                  <p className="text-sm text-gray-500">
                    {r.fecha} · Repartidor:{" "}
                    {r.repartidor?.nombres || "Sin asignar"}
                  </p>
                  <p className="text-sm text-gray-500">
                    {r.entregasCompletadas}/{r.totalParadas} entregas · Total
                    cobrado: ${r.montoTotalCobrado}
                  </p>
                </div>
                <span
                  className={`px-2 py-1 rounded text-xs font-bold ${
                    r.estado === "completada"
                      ? "bg-green-100 text-green-700"
                      : r.estado === "en_curso"
                      ? "bg-yellow-100 text-yellow-700"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {r.estado}
                </span>
              </div>
              <button
                onClick={() => setRutaAbierta(r)}
                className="mt-3 text-blue-600 text-sm hover:underline"
              >
                Ver paradas →
              </button>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <ModalCrearRuta
          onClose={() => setShowModal(false)}
          onCreated={() => {
            refetch();
            setShowModal(false);
          }}
        />
      )}

      {rutaAbierta && (
        <ModalRuta
          ruta={rutaAbierta}
          onClose={() => setRutaAbierta(null)}
          onChanged={refetch}
        />
      )}
    </div>
  );
}

function TabSinRuta() {
  const { data, loading, error } = useQuery(GET_PEDIDOS_SIN_RUTA, {
    fetchPolicy: "cache-and-network",
  });

  if (loading) return <p>Cargando...</p>;
  if (error) return <p className="text-red-600">Error: {error.message}</p>;

  const pedidos = data?.pedidosSinRuta || [];

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Pedidos sin ruta</h2>
      {pedidos.length === 0 ? (
        <div className="bg-gray-50 p-6 text-center text-gray-500 rounded">
          No hay pedidos pendientes de asignar a una ruta.
        </div>
      ) : (
        <div className="overflow-x-auto bg-white rounded shadow">
          <table className="w-full text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-2 text-left">Pedido</th>
                <th className="p-2 text-left">Cliente</th>
                <th className="p-2 text-left">Teléfono</th>
                <th className="p-2 text-left">Dirección</th>
                <th className="p-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {pedidos.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="p-2">#{p.id}</td>
                  <td className="p-2">
                    {p.cliente?.nombres} {p.cliente?.apellidos}
                  </td>
                  <td className="p-2">{p.cliente?.telefono}</td>
                  <td className="p-2">{p.cliente?.direccion || "-"}</td>
                  <td className="p-2 text-right">${p.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-4 border-b">
          <h3 className="font-semibold">{title}</h3>
          <button onClick={onClose}>
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

function ModalCrearRuta({ onClose, onCreated }) {
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [nombre, setNombre] = useState("");
  const [vehiculo, setVehiculo] = useState("");
  const [error, setError] = useState("");

  const [crear, { loading }] = useMutation(CREAR_RUTA, {
    onCompleted: onCreated,
    onError: (e) => setError(e.message),
  });

  return (
    <Modal onClose={onClose} title="Nueva ruta de reparto">
      <div className="space-y-3">
        <Field label="Fecha *">
          <input
            type="date"
            className="w-full border rounded p-2"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
        </Field>
        <Field label="Nombre *">
          <input
            className="w-full border rounded p-2"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: Ruta Norte"
          />
        </Field>
        <Field label="Vehículo">
          <input
            className="w-full border rounded p-2"
            value={vehiculo}
            onChange={(e) => setVehiculo(e.target.value)}
            placeholder="Ej: Camión 1234ABC"
          />
        </Field>
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button
          onClick={() => crear({ variables: { fecha, nombre, vehiculo } })}
          disabled={loading || !nombre}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Creando..." : "Crear ruta"}
        </button>
      </div>
    </Modal>
  );
}

function ModalRuta({ ruta, onClose, onChanged }) {
  const { data, loading, refetch } = useQuery(GET_PARADAS_RUTA, {
    variables: { rutaId: ruta.id },
    fetchPolicy: "cache-and-network",
  });

  const [iniciar] = useMutation(INICIAR_RUTA, {
    onCompleted: () => {
      refetch();
      onChanged();
    },
  });
  const [completar] = useMutation(COMPLETAR_RUTA, {
    onCompleted: () => {
      refetch();
      onChanged();
    },
  });
  const [marcar] = useMutation(MARCAR_ENTREGA, {
    onCompleted: () => {
      refetch();
      onChanged();
    },
  });

  const paradas = data?.paradasRuta || [];

  return (
    <Modal onClose={onClose} title={`Ruta: ${ruta.nombre}`}>
      <div className="space-y-3">
        <div className="flex gap-2">
          {ruta.estado === "planificada" && (
            <button
              onClick={() => iniciar({ variables: { rutaId: ruta.id } })}
              className="flex-1 bg-blue-600 text-white py-2 rounded flex items-center justify-center gap-2 hover:bg-blue-700"
            >
              <Play className="w-4 h-4" /> Iniciar ruta
            </button>
          )}
          {ruta.estado === "en_curso" && (
            <button
              onClick={() => completar({ variables: { rutaId: ruta.id } })}
              className="flex-1 bg-green-600 text-white py-2 rounded flex items-center justify-center gap-2 hover:bg-green-700"
            >
              <Flag className="w-4 h-4" /> Completar ruta
            </button>
          )}
        </div>

        {loading ? (
          <p>Cargando paradas...</p>
        ) : paradas.length === 0 ? (
          <p className="text-gray-500 text-center">
            Esta ruta no tiene paradas.
          </p>
        ) : (
          paradas.map((p) => (
            <div key={p.id} className="border rounded p-3">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p className="font-semibold">
                    #{p.orden} · Pedido #{p.pedido.id}
                  </p>
                  <p className="text-sm text-gray-600">
                    {p.pedido.cliente?.nombres} {p.pedido.cliente?.apellidos}
                  </p>
                  <p className="text-xs text-gray-500">
                    {p.pedido.cliente?.direccion || "Sin dirección"}
                  </p>
                  <p className="text-xs text-gray-500">
                    Tel: {p.pedido.cliente?.telefono}
                  </p>
                </div>
                <span className="text-sm font-bold">${p.pedido.total}</span>
              </div>

              {ruta.estado === "en_curso" && p.estado === "en_ruta" && (
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() =>
                      marcar({
                        variables: {
                          paradaId: p.id,
                          entregado: true,
                          montoCobrado: p.pedido.total,
                        },
                      })
                    }
                    className="flex-1 bg-green-600 text-white py-1.5 rounded text-sm flex items-center justify-center gap-1 hover:bg-green-700"
                  >
                    <CheckCircle className="w-4 h-4" /> Entregado
                  </button>
                  <button
                    onClick={() =>
                      marcar({
                        variables: { paradaId: p.id, entregado: false },
                      })
                    }
                    className="flex-1 bg-red-600 text-white py-1.5 rounded text-sm flex items-center justify-center gap-1 hover:bg-red-700"
                  >
                    <XCircle className="w-4 h-4" /> Fallido
                  </button>
                </div>
              )}

              {p.estado === "entregado" && (
                <p className="text-green-600 text-sm mt-1">
                  ✅ Entregado · Cobrado: ${p.montoCobrado}
                </p>
              )}
              {p.estado === "fallido" && (
                <p className="text-red-600 text-sm mt-1">❌ Entrega fallida</p>
              )}
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-sm font-medium text-gray-700 block mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}