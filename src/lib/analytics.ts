export type AnalyticsProperties = Record<string, string | number | boolean>;

type UmamiWindow = Window & {
  umami?: {
    track: (event: string, properties?: AnalyticsProperties) => void;
  };
};

/**
 * Fire-and-forget analytics. No-ops when analytics is disabled or blocked.
 * Never pass file names, document contents, or personal details here.
 */
export function track(event: string, properties?: AnalyticsProperties): void {
  if (typeof window === 'undefined') return;
  try {
    (window as UmamiWindow).umami?.track(event, properties);
  } catch {
    // Analytics must never break the product.
  }
}
