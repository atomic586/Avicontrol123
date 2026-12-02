// src/hooks/useNotificaciones.js
import { useQuery } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { useAuth } from "../auth/AuthContext";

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

export function useNotificaciones({ soloNoLeidas = false, limit = 20 } = {}) {
  const { usuario } = useAuth();

  const { data, loading, error, refetch } = useQuery(GET_NOTIFICACIONES, {
    variables: { soloNoLeidas, limit },
    fetchPolicy: "cache-and-network",
    // ✅ Solo pollear si hay usuario logueado
    pollInterval: usuario ? 60000 : 0,
    // ✅ No ejecutar si no hay sesión
    skip: !usuario,
    errorPolicy: "all",
  });

  const notificaciones = data?.notificaciones || [];
  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  return { notificaciones, noLeidas, loading, error, refetch };
}