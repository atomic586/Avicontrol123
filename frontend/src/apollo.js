// src/api/apollo.js
import { ApolloClient, InMemoryCache, from } from "@apollo/client";
import { setContext } from "@apollo/client/link/context";
import { onError } from "@apollo/client/link/error";
import UploadHttpLink from "apollo-upload-client/UploadHttpLink.mjs";

export const API_URL =
  (import.meta.env.VITE_API_URL && import.meta.env.VITE_API_URL.trim()) ||
  `${window.location.protocol}//${window.location.hostname}:8000/graphql/`;

// ✅ 1) Link de upload
const uploadLink = new UploadHttpLink({ uri: API_URL });

// ✅ 2) Link que adjunta token (con debug)
const authLink = setContext((operation, { headers }) => {
  const token = localStorage.getItem("avicontrol_token");
  const clienteToken = localStorage.getItem("avicontrol_cliente_token");

  // 🔍 Debug: ver qué token se envía en cada operación
  if (import.meta.env.DEV) {
    console.log(
      `[Apollo] ${operation.operationName} →`,
      token ? `token ${token.slice(0, 20)}...` : "❌ SIN TOKEN"
    );
  }

  const newHeaders = {
    ...headers,
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(clienteToken ? { "x-cliente-token": `Bearer ${clienteToken}` } : {}),
  };

  return { headers: newHeaders };
});

// ✅ 3) Link de errores con logging
const errorLink = onError(({ graphQLErrors, networkError, operation }) => {
  if (graphQLErrors) {
    graphQLErrors.forEach(({ message, locations, path }) => {
      console.error(
        `[GraphQL error] ${operation.operationName}:`,
        message,
        "path:",
        path
      );
    });
  }
  if (networkError) {
    console.error(`[Network error] ${operation.operationName}:`, networkError);
  }
});

// ✅ 4) Cliente
export const client = new ApolloClient({
  link: from([errorLink, authLink, uploadLink]),
  cache: new InMemoryCache(),
  defaultOptions: {
    watchQuery: { fetchPolicy: "network-only", errorPolicy: "all" },
    query: { fetchPolicy: "network-only", errorPolicy: "all" },
  },
});