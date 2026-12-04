import { gql } from "@apollo/client";

export const AUDITORIA_QUERY = gql`
  query Auditoria(
    $granjaId: ID
    $usuarioId: ID
    $modelo: String
    $accion: String
    $busqueda: String
    $desde: Date
    $hasta: Date
    $limite: Int
    $offset: Int
  ) {
    auditoria(
      granjaId: $granjaId
      usuarioId: $usuarioId
      modelo: $modelo
      accion: $accion
      busqueda: $busqueda
      desde: $desde
      hasta: $hasta
      limite: $limite
      offset: $offset
    ) {
      total
      items {
        id
        accion
        modelo
        objetoId
        usuarioTexto
        creadoEn
        detalle
        granja {
          id
          nombre
        }
        usuario {
          id
          username
        }
      }
    }
  }
`;

export const LOGOUT_MUTATION = gql`
  mutation Logout {
    logout
  }
`;
