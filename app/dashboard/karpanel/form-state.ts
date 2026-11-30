/** [panel] KârPanel modülü form state'leri (bkz. app/dashboard/users/form-state.ts deseni). */

export interface CreateTenantFormState {
  error: string | null;
  /** Tek seferlik geçici şifre gösterimi (TempPasswordReveal deseni) + yeni tenant linki. */
  success: { email: string; tempPassword: string; tenantId: string; tenantName: string } | null;
}
export const initialCreateTenantFormState: CreateTenantFormState = { error: null, success: null };

export interface SimpleFormState {
  error: string | null;
  success: string | null;
}
export const initialSimpleFormState: SimpleFormState = { error: null, success: null };

export interface TenantUserFormState {
  error: string | null;
  success: { email: string; tempPassword: string } | null;
}
export const initialTenantUserFormState: TenantUserFormState = { error: null, success: null };
