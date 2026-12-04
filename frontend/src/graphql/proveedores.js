import { gql } from "@apollo/client";

// ============================================================
// QUERIES
// ============================================================
export const PROVEEDORES_QUERY = gql`
  query GetProveedores(
    $granjaId: ID
    $busqueda: String
    $soloActivos: Boolean
    $incluirInactivos: Boolean
    $todasGranjas: Boolean
    $limite: Int
  ) {
    proveedores(
      granjaId: $granjaId
      busqueda: $busqueda
      soloActivos: $soloActivos
      incluirInactivos: $incluirInactivos
      todasGranjas: $todasGranjas
      limite: $limite
    ) {
      id
      nombre
      contacto
      telefono
      email
      direccion
      activo
      creadoEn
      granja {
        id
        nombre
        codigo
      }
      totalCompras
      cantidadCompras
      ultimaCompraFecha
      saldoPendiente
    }
  }
`;

export const GET_GRANJAS = gql`
  query GetGranjasParaProveedores {
    granjas {
      id
      nombre
      codigo
    }
  }
`;

// ✅ NUEVA QUERY: detalle completo del proveedor
export const PROVEEDOR_DETALLE_QUERY = gql`
  query GetProveedorDetalle($id: ID!) {
    proveedorDetalle(id: $id) {
      proveedor {
        id
        nombre
        contacto
        telefono
        email
        direccion
        activo
        granja {
          id
          nombre
          codigo
        }
      }
      totalCompras
      cantidadCompras
      saldoPendiente
      ultimaCompraFecha
      primeraCompraFecha
      compras {
        id
        fecha
        numeroFactura
        estado
        total
        items
      }
      articulos {
        insumoId
        productoId
        nombre
        tipo
        cantidadTotal
        totalGastado
        precioPromedio
        ultimaCompraFecha
        cantidadCompras
      }
    }
  }
`;

// ============================================================
// MUTATIONS
// ============================================================
export const CREAR_PROVEEDOR = gql`
  mutation CrearProveedor(
    $nombre: String!
    $contacto: String
    $telefono: String
    $email: String
    $direccion: String
    $granjaId: ID
  ) {
    crearProveedor(
      nombre: $nombre
      contacto: $contacto
      telefono: $telefono
      email: $email
      direccion: $direccion
      granjaId: $granjaId
    ) {
      id
      nombre
      activo
    }
  }
`;

export const ACTUALIZAR_PROVEEDOR = gql`
  mutation ActualizarProveedor(
    $id: ID!
    $nombre: String
    $contacto: String
    $telefono: String
    $email: String
    $direccion: String
    $activo: Boolean
  ) {
    actualizarProveedor(
      id: $id
      nombre: $nombre
      contacto: $contacto
      telefono: $telefono
      email: $email
      direccion: $direccion
      activo: $activo
    ) {
      id
      nombre
      activo
    }
  }
`;

export const TOGGLE_PROVEEDOR = gql`
  mutation ToggleProveedor($id: ID!) {
    toggleProveedor(id: $id) {
      id
      activo
    }
  }
`;

export const ELIMINAR_PROVEEDOR = gql`
  mutation EliminarProveedor($id: ID!) {
    eliminarProveedor(id: $id)
  }
`;

// ============================================================
// QUERIES AUXILIARES PARA EL FORMULARIO
// ============================================================
export const GET_INSUMOS_PARA_PROVEEDOR = gql`
  query GetInsumosParaProveedor {
    insumos {
      id
      nombre
      tipo
      presentacion
    }
  }
`;

export const GET_PRODUCTOS_PARA_PROVEEDOR = gql`
  query GetProductosParaProveedor {
    productos {
      id
      nombre
      tipo
      presentacion
      calidad
    }
  }
`;