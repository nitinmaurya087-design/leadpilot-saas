const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0']);

export function extractHostFromUri(rawUri?: string | null): string | null {
  if (!rawUri) return null;
  const trimmed = rawUri.trim();
  if (!trimmed) return null;

  // Handle host:port strings directly (e.g., Constants.expoConfig.hostUri = "10.16.192.161:8081")
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    const host = parsed.hostname;
    if (host && !LOOPBACK_HOSTS.has(host)) {
      return host;
    }
  } catch {
    const match = trimmed.match(/^(?:[a-zA-Z0-9+.-]+:\/\/)?([^/:?#]+)/);
    const host = match?.[1];
    if (host && !LOOPBACK_HOSTS.has(host)) {
      return host;
    }
  }
  return null;
}

export function isLoopbackApiUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return LOOPBACK_HOSTS.has(parsed.hostname);
  } catch {
    return /localhost|127\.0\.0\.1/i.test(url);
  }
}

export const DEFAULT_PRODUCTION_API_URL = 'https://leadpilot-backend-o1j0.onrender.com/api/v1';

export function pickMobileApiBaseUrl(options: {
  overrideUrl?: string | null;
  configuredEnvUrl?: string | null;
  expoHostCandidates: Array<string | null | undefined>;
  platformOs: string;
  isDev?: boolean;
}): string {
  const override = options.overrideUrl?.trim().replace(/\/$/, '');
  if (override) return override;

  const isDev = options.isDev ?? true;
  const envUrl = options.configuredEnvUrl?.trim().replace(/\/$/, '');

  if (!isDev) {
    if (envUrl && !isLoopbackApiUrl(envUrl)) {
      return envUrl;
    }
    return DEFAULT_PRODUCTION_API_URL;
  }

  const lanHost = options.expoHostCandidates
    .map((candidate) => extractHostFromUri(candidate))
    .find((host): host is string => Boolean(host));

  if (envUrl && (!isLoopbackApiUrl(envUrl) || !lanHost)) {
    return envUrl;
  }

  if (lanHost) {
    return `http://${lanHost}:8080/api/v1`;
  }

  return options.platformOs === 'android' ? 'http://10.0.2.2:8080/api/v1' : 'http://localhost:8080/api/v1';
}
