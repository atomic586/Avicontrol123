import { useQuery } from "@apollo/client/react";
import { gql } from "@apollo/client";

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
  const { data, loading, error, refetch } = useQuery(GET_NOTIFICACIONES, {
    variables: { soloNoLeidas, limit },
    fetchPolicy: "cache-and-network",
    pollInterval: 60000, // refresca cada minuto
  });

  const notificaciones = data?.notificaciones || [];
  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  return { notificaciones, noLeidas, loading, error, refetch };
}