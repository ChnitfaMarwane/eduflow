export interface SystemPingResponse {
  status: string;
  service: string;
  version: string;
  apiVersion: string;
  serverTimeUtc: string;
  activeProfiles: string[];
}

export interface ActuatorHealthResponse {
  status: string;
}

export interface SystemTelemetry {
  ping: SystemPingResponse | null;
  actuatorStatus: string | null;
  reachable: boolean;
}

export async function fetchSystemTelemetry(): Promise<SystemTelemetry> {
  try {
    const [pingRes, healthRes] = await Promise.all([
      fetch('/api/v1/system/ping', { headers: { Accept: 'application/json' } }),
      fetch('/actuator/health', { headers: { Accept: 'application/json' } }),
    ]);

    const ping: SystemPingResponse | null = pingRes.ok
      ? ((await pingRes.json()) as SystemPingResponse)
      : null;

    const health: ActuatorHealthResponse | null = healthRes.ok
      ? ((await healthRes.json()) as ActuatorHealthResponse)
      : null;

    return {
      ping,
      actuatorStatus: health?.status ?? null,
      reachable: Boolean(ping && health?.status === 'UP'),
    };
  } catch {
    return {
      ping: null,
      actuatorStatus: null,
      reachable: false,
    };
  }
}
