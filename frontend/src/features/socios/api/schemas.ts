import { z } from 'zod';
import { EstadosMembresia } from '../types/enums';

/**
 * Fecha de CALENDARIO en formato YYYY-MM-DD.
 *
 * El backend usa DateOnly (Postgres `date`), que serializa sin hora ni zona.
 * Antes esta validación exigía `z.string().datetime({ offset: true })`, lo que
 * forzaba al backend a mandar un instante con offset y meter la hora UTC en
 * columnas que son fechas de calendario.
 */
const FechaCalendario = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha esperado: YYYY-MM-DD');

const FechaCalendarioFlexible = z.union([
  FechaCalendario,
  z.string().regex(/^\d{4}-\d{2}-\d{2}T/, 'Formato datetime esperado'),
  z.string(),
]);

/**
 * Schema para ClienteListItem (item de la tabla)
 */
export const ClienteListItemSchema = z.object({
  id: z.number().int().positive(),
  nombreCompleto: z.string().min(1),
  dni: z.string().max(20),
  planNombre: z.string(),
  fechaVencimiento: FechaCalendario,
  estado: z.nativeEnum(EstadosMembresia),
  venceProximo3Dias: z.boolean(),
  esNuevo: z.boolean(),
});

/**
 * Schema para contadores de tabs
 */
export const ContadoresSchema = z.object({
  todos: z.number().int().nonnegative(),
  activos: z.number().int().nonnegative(),
  vencidos: z.number().int().nonnegative(),
  sinMembresia: z.number().int().nonnegative(),
});

/**
 * Schema para respuesta paginada de clientes
 */
export const ClientesListResponseSchema = z.object({
  items: z.array(ClienteListItemSchema),
  totalRegistros: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  contadores: ContadoresSchema,
});

/**
 * Schema para MembresiaDetail
 */
export const MembresiaDetailSchema = z.object({
  id: z.number().int().positive(),
  tipoMembresiaId: z.number().int().positive(),
  tipoMembresiaNombre: z.string(),
  fechaInicio: FechaCalendario,
  fechaFin: FechaCalendario,
  activa: z.boolean(),
  duracionDias: z.number().int().nonnegative(),
  precio: z.number().nonnegative(),
});

/**
 * Schema para PagoDetail
 */
export const PagoDetailSchema = z.object({
  id: z.number().int().positive(),
  fechaPago: FechaCalendarioFlexible,
  monto: z.number().nonnegative(),
  metodoPago: z.string().optional(),
  estado: z.enum(['Completado', 'Fallido', 'Pendiente', 'Condonado']),
  descripcion: z.string().nullable().optional(),
  motivoFallo: z.string().nullable().optional(),
});

/**
 * Schema para ClienteDetail (perfil completo)
 */
export const ClienteDetailSchema = z.object({
  id: z.number().int().positive(),
  nombre: z.string().min(1),
  apellido: z.string().min(1),
  dni: z.string().max(20),
  telefono: z.string().max(20).optional(),
  email: z.string().email().optional().nullable(),
  fechaRegistro: FechaCalendarioFlexible,
  activo: z.boolean(),
  membresiaActual: MembresiaDetailSchema.optional(),
  historialMembresias: z.array(MembresiaDetailSchema),
  pagos: z.array(PagoDetailSchema),
});

/**
 * Schema para CreateClienteDto (formulario alta)
 */
export const CreateClienteDtoSchema = z.object({
  nombre: z.string().min(1, 'Nombre es obligatorio').max(100),
  apellido: z.string().min(1, 'Apellido es obligatorio').max(100),
  dni: z.string().min(1, 'DNI es obligatorio').max(20),
  telefono: z.string().max(20).optional(),
  email: z.string().email('Email inválido').max(150).optional().or(z.literal('')),
}).refine(
  (data) => !data.email || data.email === '' || data.email.includes('@'),
  { message: 'Email inválido', path: ['email'] }
);

/**
 * Schema para UpdateClienteDto
 */
export const UpdateClienteDtoSchema = z.object({
  nombre: z.string().min(1).max(100).optional(),
  apellido: z.string().min(1).max(100).optional(),
  dni: z.string().max(20).optional(),
  telefono: z.string().max(20).optional(),
  email: z.string().email().max(150).optional().or(z.literal('')).optional(),
});

/**
 * Schema para resultado de importación
 */
export const ImportResultDtoSchema = z.object({
  importados: z.number().int().nonnegative(),
  errores: z.array(z.object({
    fila: z.number().int().positive(),
    campo: z.string(),
    mensaje: z.string(),
    valor: z.string(),
  })),
});

/**
 * Type inference helpers - export inferred types
 */
export type ClienteListItemInferred = z.infer<typeof ClienteListItemSchema>;
export type ClientesListResponseInferred = z.infer<typeof ClientesListResponseSchema>;
export type ClienteDetailInferred = z.infer<typeof ClienteDetailSchema>;
export type MembresiaDetailInferred = z.infer<typeof MembresiaDetailSchema>;
export type PagoDetailInferred = z.infer<typeof PagoDetailSchema>;
export type CreateClienteDtoInferred = z.infer<typeof CreateClienteDtoSchema>;
export type UpdateClienteDtoInferred = z.infer<typeof UpdateClienteDtoSchema>;
export type ImportResultDtoInferred = z.infer<typeof ImportResultDtoSchema>;

/**
 * Validation helpers usando safeParse (no lanzan, retornan result)
 */
export function validateClientesListResponse(data: unknown) {
  return ClientesListResponseSchema.safeParse(data);
}

export function validateClienteDetail(data: unknown) {
  return ClienteDetailSchema.safeParse(data);
}

export function validateCreateCliente(data: unknown) {
  return CreateClienteDtoSchema.safeParse(data);
}

export function validateUpdateCliente(data: unknown) {
  return UpdateClienteDtoSchema.safeParse(data);
}

export function validateImportResult(data: unknown) {
  return ImportResultDtoSchema.safeParse(data);
}

/**
 * Backward compatibility - keep old names for SocioProfilePage
 * These are aliases using export { ... as ... } to avoid redeclaration
 */
export { 
  ClienteListItemSchema as SocioListItemSchema,
  ClientesListResponseSchema as SociosListResponseSchema,
  ClienteDetailSchema as SocioDetailSchema,
  CreateClienteDtoSchema as CreateSocioDtoSchema,
  UpdateClienteDtoSchema as UpdateSocioDtoSchema,
  ContadoresSchema as SociosContadoresSchema,
  MembresiaDetailSchema as SocioMembresiaDetailSchema,
  PagoDetailSchema as SocioPagoDetailSchema,
};

export { 
  validateClientesListResponse as validateSociosListResponse,
  validateClienteDetail as validateSocioDetail,
  validateCreateCliente as validateCreateSocio,
  validateUpdateCliente as validateUpdateSocio,
};

export type SocioListItemInferred = ClienteListItemInferred;
export type SociosListResponseInferred = ClientesListResponseInferred;
export type SocioDetailInferred = ClienteDetailInferred;
export type CreateSocioDtoInferred = CreateClienteDtoInferred;
export type UpdateSocioDtoInferred = UpdateClienteDtoInferred;