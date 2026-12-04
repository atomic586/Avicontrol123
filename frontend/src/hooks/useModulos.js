import { useEffect, useState } from "react";
// ✅ En Apollo Client 4.x, los hooks se importan de /react
import { useQuery } from "@apollo/client/react";
// ✅ gql sigue estando en el paquete principal
import { gql } from "@apollo/client";

const GET_MODULOS = gql`
  query GetModulos {
    modulosActivos
  }
`;

export function useModulos() {
  const { data, loading, error, refetch } = useQuery(GET_MODULOS, {
    fetchPolicy: "network-only",
    errorPolicy: "all",
  });

  const [modulos, setModulos] = useState([]);

  useEffect(() => {
    if (data?.modulosActivos) {
      setModulos(data.modulosActivos);
    }
  }, [data]);

  const tieneModulo = (codigo) => modulos.includes(codigo);

  return { modulos, tieneModulo, loading, error, refetch };
}