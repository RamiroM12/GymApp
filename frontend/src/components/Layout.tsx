import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';

type Page = 'clientes' | 'membresias' | 'tipos-membresia' | 'pagos' | 'nuevo-cliente';

function getCurrentPage(pathname: string): Page {
  if (pathname.startsWith('/clientes')) return 'clientes';
  if (pathname.startsWith('/membresias')) return 'membresias';
  if (pathname.startsWith('/tipos-membresia')) return 'tipos-membresia';
  if (pathname.startsWith('/pagos')) return 'pagos';
  return 'clientes'; // default
}

export const Layout = () => {
  const location = useLocation();
  const currentPage = getCurrentPage(location.pathname);

  return (
    <div 
      className="min-h-screen flex transition-colors duration-300"
      style={{ backgroundColor: 'var(--bg-primary)' }}
    >
      <Sidebar currentPage={currentPage} />
      <main 
        className="flex-1 p-4 lg:p-6 overflow-auto transition-all duration-300"
        style={{ color: 'var(--text-primary)' }}
      >
        <div className="max-w-6xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};