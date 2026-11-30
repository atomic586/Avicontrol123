import { gql } from "@apollo/client";

export const CREAR_RUTA = gql`
  mutation CrearRuta(
    $fecha: Date!
    $nombre: String!
    $repartidorId: ID
    $vehiculo: String
  ) {
    crearRutaReparto(
      fecha: $fecha
      nombre: $nombre
      repartidorId: $repartidorId
      vehiculo: $vehiculo
    ) {
      id
      nombre
      fecha
      estado
    }
  }
`;

export const AGREGAR_PARADA = gql`
  mutation AgregarParada($rutaId: ID!, $pedidoId: ID!, $orden: Int) {
    agregarParadaRuta(rutaId: $rutaId, pedidoId: $pedidoId, orden: $orden) {
      id
      orden
      estado
    }
  }
`;

export const INICIAR_RUTA = gql`
  mutation IniciarRuta($rutaId: ID!) {
    iniciarRuta(rutaId: $rutaId) {
      id
      estado
    }
  }
`;

export const MARCAR_ENTREGA = gql`
  mutation MarcarEntrega(
    $paradaId: ID!
    $entregado: Boolean!
    $montoCobrado: Decimal
    $observaciones: String
  ) {
    marcarEntrega(
      paradaId: $paradaId
      entregado: $entregado
      montoCobrado: $montoCobrado
      observaciones: $observaciones
    ) {
      id
      estado
      montoCobrado
    }
  }
`;

export const COMPLETAR_RUTA = gql`
  mutation CompletarRuta($rutaId: ID!) {
    completarRuta(rutaId: $rutaId) {
      id
      estado
    }
  }
`;