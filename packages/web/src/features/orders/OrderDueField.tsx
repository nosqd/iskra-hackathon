import { CalendarOutlined } from "@ant-design/icons";
import { Form, Input } from "antd";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { m } from "../../paraglide/messages.js";

dayjs.extend(customParseFormat);

const format = "DD.MM.YYYY HH:mm";

export function parseOrderDue(value?: string) {
  return value?.trim() ? dayjs(value.trim(), format, true) : null;
}

export function formatOrderDue(value?: string | null) {
  return value ? dayjs(value).format(format) : "";
}

export function OrderDueField({
  name,
  label,
}: {
  name: "desiredDueAt" | "confirmedDueAt";
  label: string;
}) {
  return (
    <Form.Item
      name={name}
      label={label}
      rules={[
        {
          validator: (_rule, value?: string) =>
            parseOrderDue(value)?.isValid() === false
              ? Promise.reject(new Error(m.order_date_invalid()))
              : Promise.resolve(),
        },
      ]}
    >
      <Input
        prefix={<CalendarOutlined aria-hidden="true" />}
        placeholder={m.order_date_format()}
        maxLength={16}
      />
    </Form.Item>
  );
}
