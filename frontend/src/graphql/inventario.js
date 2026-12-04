import { gql } from "@apollo/client";

export const INVENTARIO_QUERY = gql`
  query GetInventario(
    $granjaId: ID
    $tipo: String
    $busqueda: String
    $soloBajoStock: Boolean
    $soloPorVencer: Boolean
    $todasGranjas: Boolean
    $limite: Int
  ) {
    inventario(
      granjaId: $granjaId
      tipo: $tipo
      busqueda: $busqueda
      soloBajoStock: $soloBajoStock
      soloPorVencer: $soloPorVencer
      todasGranjas: $todasGranjas
      limite: $limite
    ) {
      id
      tipo
      nombre
      presentacion
      stock
      stockMinimo
      precioUnitario
      valorTotal
      stockBajo
      fechaVencimiento
      granjaId
      granjaNombre
      esInsumo
      insumoId
      productoId
    }
  }
`;

export const RESUMEN_INVENTARIO_QUERY = gql`
  query GetResumenInventario($granjaId: ID, $todasGranjas: Boolean) {
    resumenInventario(granjaId: $granjaId, todasGranjas: $todasGranjas) {
      totalAlimentos
      totalMedicamentos
      totalVacunas
      totalVitaminas
      totalOtros
      totalProductos
      totalInsumos
      insumosBajoStock
      productosBajoStock
      valorTotalInsumos
      valorTotalProductos
      insumosPorVencer
    }
  }
`;

export const GET_GRANJAS_PARA_INVENTARIO = gql`
  query GetGranjasParaInventario {
    granjas {
      id
      nombre
      codigo
    }
  }
`;

export const REGISTRAR_ITEM_INVENTARIO = gql`
  mutation RegistrarItemInventario(
    $nombre: String!
    $tipo: String!
    $presentacion: String
    $stock: Decimal
    $stockMinimo: Decimal
    $precioUnitario: Decimal
    $fechaVencimiento: Date
    $granjaId: ID
  ) {
    registrarItemInventario(
      nombre: $nombre
      tipo: $tipo
      presentacion: $presentacion
      stock: $stock
      stockMinimo: $stockMinimo
      precioUnitario: $precioUnitario
      fechaVencimiento: $fechaVencimiento
      granjaId: $granjaId
    ) {
      id
      nombre
      tipo
      stock
    }
  }
`;

export const ACTUALIZAR_ITEM_INVENTARIO = gql`
  mutation ActualizarItemInventario(
    $id: String!
    $nombre: String
    $presentacion: String
    $stock: Decimal
    $stockMinimo: Decimal
    $precioUnitario: Decimal
    $fechaVencimiento: Date
  ) {
    actualizarItemInventario(
      id: $id
      nombre: $nombre
      presentacion: $presentacion
      stock: $stock
      stockMinimo: $stockMinimo
      precioUnitario: $precioUnitario
      fechaVencimiento: $fechaVencimiento
    ) {
      id
      nombre
      stock
    }
  }
`;

export const ELIMINAR_ITEM_INVENTARIO = gql`
  mutation EliminarItemInventario($id: String!) {
    eliminarItemInventario(id: $id)
  }
`;