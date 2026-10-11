import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Input, Select, Loading } from '../components/ui';
import { automatizacionApi, tipoMembresiaApi } from '../api';
import { TipoMembresia, CrearClienteConMembresiaDto, ResultadoClienteMembresiaDto } from '../types';
import { METODOS_PAGO, METODO_PAGO_DEFAULT } from '@/constants/metodosPago';
import { formatDateAR } from '@/features/socios/utils/formatters';

export const NuevoClientePage: React.FC = () => {
  const navigate = useNavigate();
  const [tiposMembresia, setTiposMembresia] = useState<TipoMembresia[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resultado, setResultado] = useState<ResultadoClienteMembresiaDto | null>(null);
  const [error, setError] = useState<string>('');
  
  const [formData, setFormData] = useState<CrearClienteConMembresiaDto>({
    nombre: '',
    apellido: '',
    dni: '',
    telefono: '',
    email: '',
    tipoMembresiaId: 0,
    metodoPagoId: METODO_PAGO_DEFAULT,
  });

  useEffect(() => {
    loadTiposMembresia();
  }, []);

  const loadTiposMembresia = async () => {
    try {
      const data = await tipoMembresiaApi.getAll();
      setTiposMembresia(data.filter(t => t.activa));
    } catch (err) {
      console.error('Error cargando tipos de membresía:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'tipoMembresiaId' || name === 'metodoPagoId' 
        ? parseInt(value) || 0 
        : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResultado(null);
    
    if (!formData.nombre || !formData.apellido || !formData.dni) {
      setError('Nombre, apellido y DNI son obligatorios');
      return;
    }
    
    if (!formData.tipoMembresiaId) {
      setError('Debe seleccionar un tipo de membresía');
      return;
    }

    try {
      setSaving(true);
      const data = await automatizacionApi.crearClienteConMembresia(formData);
      setResultado(data);
      setFormData({
        nombre: '',
        apellido: '',
        dni: '',
        telefono: '',
        email: '',
        tipoMembresiaId: 0,
        metodoPagoId: METODO_PAGO_DEFAULT,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error al crear cliente';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading message="Cargando..." />;

  const membresiaOptions = tiposMembresia.map(t => ({
    value: t.id,
    label: `${t.nombre} — $${t.precio} (${t.duracionDias} días)`
  }));

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Nuevo Cliente con Membresía</h1>
        <button
          onClick={() => navigate('/clientes')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Volver
        </button>
      </div>

      <Card>
        <form onSubmit={handleSubmit}>
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Datos del Cliente</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <Input
              label="Nombre"
              name="nombre"
              value={formData.nombre}
              onChange={handleChange}
              required
              placeholder="Juan"
              autoFocus
            />
            <Input
              label="Apellido"
              name="apellido"
              value={formData.apellido}
              onChange={handleChange}
              required
              placeholder="Pérez"
            />
            <Input
              label="DNI"
              name="dni"
              value={formData.dni}
              onChange={handleChange}
              required
              placeholder="12345678"
              maxLength={20}
            />
            <Input
              label="Teléfono"
              name="telefono"
              value={formData.telefono}
              onChange={handleChange}
              placeholder="123456789"
            />
            <Input
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="juan@email.com"
            />
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-6 mb-6">
            <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Membresía y Pago</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <Select
                label="Tipo de Membresía"
                name="tipoMembresiaId"
                value={formData.tipoMembresiaId}
                onChange={handleChange}
                options={membresiaOptions}
                required
              />
              <Select
                label="Método de Pago"
                name="metodoPagoId"
                value={formData.metodoPagoId}
                onChange={handleChange}
                options={METODOS_PAGO}
                required
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg text-sm border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
            >
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <Button type="submit" disabled={saving} className="flex-1">
              {saving ? 'Creando...' : 'Crear Cliente y Membresía'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => navigate('/clientes')} className="flex-1">
              Cancelar
            </Button>
          </div>
        </form>
      </Card>

      {resultado && (
        <Card className="mt-6 border-2" style={{ borderColor: 'var(--success)' }}>
          <div className="flex items-center gap-2 mb-4">
            <svg className="w-5 h-5" style={{ color: 'var(--success)' }} fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 12.586l-1.293-1.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <h2 className="text-lg font-semibold" style={{ color: 'var(--success)' }}>¡Cliente creado exitosamente!</h2>
          </div>
          <div className="space-y-2 text-sm" style={{ color: 'var(--text-primary)' }}>
            <p><strong>Cliente:</strong> {resultado.clienteNombre}</p>
            <p><strong>Email:</strong> {resultado.clienteEmail}</p>
            <p><strong>Membresía:</strong> {resultado.tipoMembresia}</p>
            <p><strong>Válida hasta:</strong> {formatDateAR(resultado.fechaFin)}</p>
            <p><strong>Pago:</strong> ${resultado.monto} - {resultado.metodoPago}</p>
          </div>
          <div className="mt-4">
            <Button onClick={() => navigate('/clientes')} className="w-full">
              Ver lista de clientes
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
};
