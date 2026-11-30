import { ApolloClient, InMemoryCache, createHttpLink, from } from "@apollo/client";
import { setContext } from "@apollo/client/link/context";
import { onError } from "@apollo/client/link/error";

export const API_URL =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:8000/graphql/`;

const httpLink = createHttpLink({ uri: API_URL });

const authLink = setContext((operation, { headers }) => {
  const token = localStorage.getItem("avicontrol_token");
  const clienteToken = localStorage.getItem("avicontrol_cliente_token");

  // 🐛 Diagnóstico: ver en consola si el token existe al momento de la petición
  console.log("🔑 [authLink] operation:", operation.operationName);
  console.log("🔑 [authLink] token:", token ? "✅ presente" : "❌ null");
  console.log("🔑 [authLink] clienteToken:", clienteToken ? "✅ presente" : "❌ null");

  const newHeaders = {
    ...headers,
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(clienteToken ? { "x-cliente-token": `Bearer ${clienteToken}` } : {}),
  };

  console.log("🔑 [authLink] headers finales:", newHeaders);

  return { headers: newHeaders };
});

const errorLink = onError(({ graphQLErrors, networkError, operation }) => {
  const esAuthError = graphQLErrors?.some((err) =>
    ["No autenticado.", "Usuario no válido o desactivado.", "Sesión de cliente no válida o expirada."]
      .includes(err.message)
  );

  const es401 = networkError?.statusCode === 401;

  if (esAuthError || es401) {
    console.warn("🔒 Sesión expirada o token inválido. Cerrando sesión...");

    localStorage.removeItem("avicontrol_token");
    localStorage.removeItem("avicontrol_refresh");
    localStorage.removeItem("avicontrol_user");
    localStorage.removeItem("avicontrol_cliente_token");
    localStorage.removeItem("avicontrol_cliente_refresh");
    localStorage.removeItem("avicontrol_cliente_user");

    const esCliente = operation.operationName === "GetMisPedidos" ||
                      operation.context?.esCliente === true ||
                      !localStorage.getItem("avicontrol_token");

    setTimeout(() => {
      window.location.href = esCliente ? "/login" : "/admin-login";
    }, 100);
  }
});

export const client = new ApolloClient({
  link: from([errorLink, authLink, httpLink]),
  cache: new InMemoryCache(),
});