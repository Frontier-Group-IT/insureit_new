export function policyN8nHealthUrl(webhookUrl: unknown): string | null;
export function isPolicyN8nHealthy(
  webhookUrl: unknown,
  requester?: (url: string, init: RequestInit) => Promise<Response>,
): Promise<boolean>;
