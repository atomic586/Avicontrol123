import { gql } from "@apollo/client";

export const GET_RUTAS_REPARTO = gql`
  query RutasReparto {
    rutasReparto {
      id
      fecha
      nombre
      vehiculo
      estado
      totalParadas
      entregasCompletadas
      montoTotalCobrado
      repartidor {
        id
        username
        nombres
        apellidos
      }
    }
  }
`;

export const GET_PARADAS_RUTA = gql`
  query ParadasRuta($rutaId: ID!) {
    paradasRuta(rutaId: $rutaId) {
      id
      orden
      estado
      horaEstimada
      horaEntregaReal
      montoCobrado
      observaciones
      firmaUrl
      pedido {
        id
        fechaPedido
        total
        estado
        cliente {
          id
          nombres
          apellidos
          telefono
          direccion
        }
      }
    }
  }
`;

export const GET_PEDIDOS_SIN_RUTA = gql`
  query PedidosSinRuta {
    pedidosSinRuta {
      id
      fechaPedido
      total
      estado
      cliente {
        id
        nombres
        apellidos
        telefono
        direccion
      }
    }
  }
`;