import { gql } from "@apollo/client";

// ============================================================
// QUERIES
// ============================================================
export const COMPRAS_QUERY = gql`
  query GetCompras(
    $granjaId: ID
    $proveedorId: ID
    $estado: String
    $fechaDesde: Date
    $fechaHasta: Date
    $busqueda: String
    $todasGranjas: Boolean
    $limite: Int
  ) {
    compras(
      granjaId: $granjaId
      proveedorId: $proveedorId
      estado: $estado
      fechaDesde: $fechaDesde
      fechaHasta: $fechaHasta
      busqueda: $busqueda
      todasGranjas: $todasGranjas
      limite: $limite
    ) {
      id
      granjaId
      fecha
      numeroFactura
      estado
      total
      proveedor {
        id
        nombre
      }
      detalles {
        id
        insumo { id nombre tipo }
        producto { id nombre tipo }
        cantidad
        precioUnitario
        subtotal
      }
    }
  }
`;

export const GET_PROVEEDORES_PARA_COMPRA = gql`
  query GetProveedoresParaCompra {
    proveedores(soloActivos: true, limite: 500) {
      id
      nombre
    }
  }
`;

export const GET_INSUMOS_PARA_COMPRA = gql`
  query GetInsumosParaCompra {
    insumos {
      id
      nombre
      tipo
      presentacion
      precioUnitario
    }
  }
`;

export const GET_PRODUCTOS_PARA_COMPRA = gql`
  query GetProductosParaCompra {
    productos {
      id
      nombre
      tipo
      presentacion
      calidad
      precioUnitario
    }
  }
`;

export const GET_GRANJAS_PARA_COMPRA = gql`
  query GetGranjasParaCompra {
    granjas {
      id
      nombre
      codigo
    }
  }
`;

// ============================================================
// MUTATIONS
// ============================================================
export const CREAR_COMPRA = gql`
  mutation CrearCompra(
    $proveedorId: ID!
    $fecha: Date!
    $numeroFactura: String
    $estado: String
    $detalles: [DetalleCompraInput!]!
    $granjaId: ID
  ) {
    crearCompra(
      proveedorId: $proveedorId
      fecha: $fecha
      numeroFactura: $numeroFactura
      estado: $estado
      detalles: $detalles
      granjaId: $granjaId
    ) {
      id
      fecha
      numeroFactura
      estado
      total
    }
  }
`;

export const ANULAR_COMPRA = gql`
  mutation AnularCompra($id: ID!) {
    anularCompra(id: $id) {
      id
      estado
    }
  }
`;

export const ELIMINAR_COMPRA = gql`
  mutation EliminarCompra($id: ID!) {
    eliminarCompra(id: $id)
  }
`;