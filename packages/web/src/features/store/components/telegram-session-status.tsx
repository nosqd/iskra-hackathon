import { Alert, Button, Spin } from "antd";
import { m } from "../../../paraglide/messages.js";
import { useStoreSession } from "../telegram-session";

export function TelegramSessionStatus() {
  const session = useStoreSession();
  if (session.kind === "loading") return <Spin description={m.telegram_signing_in()} />;
  if (session.kind !== "unavailable") return null;
  return (
    <Alert
      type="error"
      title={m.telegram_sign_in_failed()}
      description={m.telegram_reopen()}
      action={<Button onClick={session.retry}>{m.catalog_retry()}</Button>}
    />
  );
}
