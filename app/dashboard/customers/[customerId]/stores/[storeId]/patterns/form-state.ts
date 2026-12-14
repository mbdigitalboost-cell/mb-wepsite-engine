export interface PatternFormState {
  error: string | null;
  /** Başarıdan sonra formu sıfırlamak için artan sayaç. */
  savedAt?: number;
}

export const initialPatternFormState: PatternFormState = { error: null };
