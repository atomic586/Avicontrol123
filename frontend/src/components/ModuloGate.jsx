// src/components/ModuloGate.jsx
import { Navigate, useLocation } from "react-router-dom";
import { useModulos } from "../hooks/useModulos";
import { useAuth } from "../auth/AuthContext";

export function ModuloGate({ codigo, children }) {
  const { tieneModulo, modulos, loading: loadingModulos } = useModulos();
  const { usuario, cargando: loadingAuth } = useAuth();
  const location = useLocation();

  // Si aún está cargando los módulos o la auth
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

  // Si no hay usuario, al login de admin
  if (!usuario) {
    return <Navigate to="/admin-login" state={{ from: location }} replace />;
  }

  // El superadmin siempre tiene acceso a todo
  if (usuario.esSuperadmin) {
    return children;
  }

  // Solo bloquear si ya hay módulos cargados y el módulo no está
  if (modulos.length > 0 && !tieneModulo(codigo)) {
    return <Navigate to="/dashboard" replace />;
  }

  // Si modulos.length === 0, dejamos pasar (aún no cargó)
  return children;
}