import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ClientesPage, SocioProfilePage } from './features/socios/pages';
import { NuevoClientePage } from './pages/NuevoClientePage';
import { TiposMembresiaPage } from './pages/TiposMembresiaPage';
import { MembresiasPage } from './pages/MembresiasPage';
import { PagosPage } from './pages/PagosPage';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/clientes" replace />} />
      
      {/* Layout con sidebar para páginas principales */}
      <Route element={<Layout />}>
        <Route path="clientes" element={<ClientesPage />} />
        <Route path="clientes/nuevo" element={<NuevoClientePage />} />
        <Route path="clientes/:id" element={<SocioProfilePage />} />
        
        <Route path="membresias" element={<MembresiasPage />} />
        <Route path="tipos-membresia" element={<TiposMembresiaPage />} />
        <Route path="pagos" element={<PagosPage />} />
      </Route>
      
      {/* Fallback */}
      <Route path="*" element={<Navigate to="/clientes" replace />} />
    </Routes>
  );
}

export default App;