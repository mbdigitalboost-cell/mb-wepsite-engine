/** [karpanel] Panel formları ortak state'i. */
export interface PanelFormState {
  error: string | null;
  success: string | null;
}
export const initialPanelFormState: PanelFormState = { error: null, success: null };
