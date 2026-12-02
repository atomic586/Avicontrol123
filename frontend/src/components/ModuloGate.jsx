// src/components/ModuloGate.jsx
import { Navigate, useLocation } from "react-router-dom";
import { useModulos } from "../hooks/useModulos";
import { useAuth } from "../auth/AuthContext";

export function ModuloGate({ codigo, children }) {
  const { tieneModulo, loading: loadingModulos, error } = useModulos();
  const { usuario, cargando: loadingAuth, esSuperadmin } = useAuth();
  const location = useLocation();

  if (loadingAuth || loadingModulos) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-[var(--text-secondary)]">Verificando permisos...</p>
        </div>
      </div>
    );
  }

  if (!usuario) {
    return <Navigate to="/admin-login" state={{ from: location }} replace />;
  }

  if (esSuperadmin) {
    return children;
  }

  if (error) {
    console.warn("ModuloGate: error cargando módulos, dejando pasar");
    return children;
  }

  if (!tieneModulo(codigo)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}