// src/components/Sidebar.jsx
import { NavLink } from 'react-router-dom';
import { useModulos } from '../hooks/useModulos';
import { useAuth } from '../auth/AuthContext';
import {
  Home, Warehouse, Layers, Egg, Package, ShoppingCart,
  Shield, Bird, Leaf, FileText, Bell, Thermometer, Users,
  Factory, Store, Truck, Beef
} from 'lucide-react';

const MENU_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', icon: Home, modulo: null },
  { path: '/galpones', label: 'Galpones', icon: Warehouse, modulo: 'granjas' },
  { path: '/lotes', label: 'Lotes', icon: Layers, modulo: 'granjas' },
  { path: '/produccion', label: 'Producción', icon: Egg, modulo: 'granjas' },
  { path: '/sanidad', label: 'Sanidad', icon: Shield, modulo: 'sanidad' },
  { path: '/aves', label: 'Aves', icon: Bird, modulo: 'aves' },
  { path: '/faenado', label: 'Faenado', icon: Beef, modulo: 'faenado' },   // ← movido al lado de Aves
  { path: '/abono', label: 'Abono', icon: Leaf, modulo: 'abono' },
  { path: '/alimento', label: 'Fabricación de Alimento', icon: Factory, modulo: 'fabricacion_alimento' },
  { path: '/productos', label: 'Productos', icon: Package, modulo: 'comercializacion' },
  { path: '/pedidos', label: 'Pedidos', icon: ShoppingCart, modulo: 'comercializacion' },
  { path: '/recibos', label: 'Recibos', icon: FileText, modulo: 'reportes_avanzados' },
  { path: '/pos', label: 'Tienda (POS)', icon: Store, modulo: 'pos' },
  { path: '/reparto', label: 'Reparto', icon: Truck, modulo: 'reparto' },
  { path: '/notificaciones', label: 'Notificaciones', icon: Bell, modulo: 'notificaciones' },
  { path: '/ambiente', label: 'Ambiente', icon: Thermometer, modulo: 'ambiente' },
  { path: '/usuarios', label: 'Usuarios', icon: Users, modulo: 'administracion' },
];

export function Sidebar() {
  const { tieneModulo, loading: loadingModulos } = useModulos();
  const { usuario, cargando: loadingAuth, esSuperadmin } = useAuth();

  if (loadingAuth) return null;
  if (!usuario) return null;

  const itemsVisibles = MENU_ITEMS.filter((item) => {
    if (!item.modulo) return true;
    if (esSuperadmin) return true;
    if (loadingModulos) return false;
    return tieneModulo(item.modulo);
  });

  return (
    <aside className="w-64 bg-gray-900 text-white min-h-screen flex flex-col">
      <div className="p-4 text-xl font-bold border-b border-gray-800">
        AVICONTROL
      </div>
      <nav className="flex-1 overflow-y-auto py-4">
        {itemsVisibles.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 text-sm transition-colors ${
                  isActive ? 'bg-primary text-white' : 'text-gray-300 hover:bg-gray-800'
                }`
              }
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}