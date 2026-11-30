import { useEffect, useState } from 'react';
import { gql } from '@apollo/client';
import { useQuery } from '@apollo/client/react';

const GET_MODULOS = gql`
  query GetModulos {
    modulosActivos
  }
`;

export function useModulos() {
  const { data, loading, error, refetch } = useQuery(GET_MODULOS, {
    fetchPolicy: 'network-only',   // 👈 CAMBIO CLAVE
    errorPolicy: 'all',
  });

  const [modulos, setModulos] = useState([]);

  useEffect(() => {
    if (data?.modulosActivos) {
      console.log("📦 [useModulos] módulos recibidos:", data.modulosActivos);
      setModulos(data.modulosActivos);
    } else if (error) {
      console.warn("📦 [useModulos] error:", error.message);
    }
  }, [data, error]);

  const tieneModulo = (codigo) => {
    const resultado = modulos.includes(codigo);
    console.log(`📦 [useModulos] tieneModulo("${codigo}")?`, resultado, "| array:", modulos);
    return resultado;
  };

  return { modulos, tieneModulo, loading, error, refetch };
}