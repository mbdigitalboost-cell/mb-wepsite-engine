/** [karpanel] Giriş/şifre form state'i ("use server" dosyası sabit export edemez). */
export interface KarpanelAuthFormState {
  error: string | null;
}
export const initialKarpanelAuthFormState: KarpanelAuthFormState = { error: null };
