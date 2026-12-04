// src/api/apollo.js
import { ApolloClient, InMemoryCache, from } from "@apollo/client";
import { setContext } from "@apollo/client/link/context";
import { onError } from "@apollo/client/link/error";
import UploadHttpLink from "apollo-upload-client/UploadHttpLink.mjs"; // ✅ Ruta nueva

export const API_URL =
  (import.meta.env.VITE_API_URL && import.meta.env.VITE_API_URL.trim()) ||
  `${window.location.protocol}//${window.location.hostname}:8000/graphql/`;

// ✅ Usa la clase UploadHttpLink (en lugar de la función createUploadLink)
const uploadLink = new UploadHttpLink({ uri: API_URL });

const authLink = setContext((operation, { headers }) => {
  const token = localStorage.getItem("avicontrol_token");
  const clienteToken = localStorage.getItem("avicontrol_cliente_token");

  const newHeaders = {
    ...headers,
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(clienteToken ? { "x-cliente-token": `Bearer ${clienteToken}` } : {}),
  };

  return { headers: newHeaders };
});

const errorLink = onError(({ graphQLErrors, networkError, operation }) => {
  // ... tu lógica de error (sin cambios)
});

export const client = new ApolloClient({
  link: from([errorLink, authLink, uploadLink]),
  cache: new InMemoryCache(),
});
