/** [karpanel] Red Kalkanı form state'leri. */
export interface RiskQueryState {
  error: string | null;
  /** Sorgulanan numara (maskeli gösterim için ham değil, kullanıcı girdisi). */
  phone: string | null;
  /** Kaç FARKLI mağazanın havuzunda işaretli (kendi mağazan dahil). */
  count: number | null;
}
export const initialRiskQueryState: RiskQueryState = { error: null, phone: null, count: null };
