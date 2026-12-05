import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { theme } from "antd";
import { healthOptions } from "../lib/api";
import { m } from "../paraglide/messages.js";

export function HealthStatusLink() {
  const { token } = theme.useToken();
  const health = useQuery(healthOptions);
  const services = health.data?.services ?? [];
  const indicator = getHealthStatus();

  function getHealthStatus() {
    if (health.isError || services.some(({ status }) => status === "unavailable"))
      return { label: m.header_health_errors(), color: token.colorError };
    if (services.some(({ status }) => status === "degraded"))
      return { label: m.header_health_degraded(), color: token.colorWarning };
    if (services.length) return { label: m.header_health_ok(), color: token.colorSuccess };

    return {
      label: health.isPending ? m.header_health_checking() : m.header_health_unknown(),
      color: token.colorTextQuaternary,
    };
  }

  return (
    <Link
      to="/status"
      className="app-health-link"
      aria-label={m.header_status({ state: indicator.label })}
      title={m.header_status({ state: indicator.label })}
    >
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full"
        style={{ background: indicator.color }}
      />
      <span className="hidden md:inline">{indicator.label}</span>
    </Link>
  );
}
