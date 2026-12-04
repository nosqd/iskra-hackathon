import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Segmented, theme } from "antd";
import { useContext } from "react";
import { healthOptions } from "../lib/api";
import { ThemeModeContext, useUiState } from "../lib/ui-state";
import { m } from "../paraglide/messages.js";

export function AppFooter() {
  const { token } = theme.useToken();
  const themeMode = useContext(ThemeModeContext);
  const setThemeMode = useUiState((state) => state.setThemeMode);

  return (
    <footer
      className="app-footer"
      style={{
        borderTop: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorBgContainer,
        colorScheme: themeMode,
      }}
    >
      <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4">
          <HealthLink />
          <a
            href="/photo-credits.html"
            style={{ color: token.colorTextSecondary, fontSize: token.fontSizeSM }}
          >
            {m.catalog_photo_credits()}
          </a>
        </div>
        <Segmented
          aria-label={m.theme_label()}
          value={themeMode}
          onChange={setThemeMode}
          options={[
            { value: "light", label: m.theme_light() },
            { value: "dark", label: m.theme_dark() },
          ]}
        />
      </div>
    </footer>
  );
}

function HealthLink() {
  const { token } = theme.useToken();
  const health = useQuery(healthOptions);
  const services = health.data?.services ?? [];
  const indicator = getHealthStatus();

  function getHealthStatus() {
    if (health.isError || services.some(({ status }) => status === "unavailable"))
      return { label: m.footer_health_errors(), color: token.colorError };
    if (services.some(({ status }) => status === "degraded"))
      return { label: m.footer_health_degraded(), color: token.colorWarning };
    if (services.length) return { label: m.footer_health_ok(), color: token.colorSuccess };

    return {
      label: health.isPending ? m.footer_health_checking() : m.footer_health_unknown(),
      color: token.colorTextQuaternary,
    };
  }

  return (
    <Link
      to="/status"
      className="inline-flex min-h-10 items-center gap-2"
      style={{ color: token.colorTextSecondary, fontSize: token.fontSizeSM }}
    >
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full"
        style={{ background: indicator.color }}
      />
      {m.footer_status({ state: indicator.label })}
    </Link>
  );
}
