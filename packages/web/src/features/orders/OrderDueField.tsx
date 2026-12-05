import { DatePicker, Form } from "antd";
import type { Dayjs } from "dayjs";
import { useRef, type ComponentRef } from "react";
import { m } from "../../paraglide/messages.js";

const format = "DD.MM.YYYY HH:mm";

export function OrderDueField({
  name,
  label,
}: {
  name: "desiredDueAt" | "confirmedDueAt";
  label: string;
}) {
  const picker = useRef<ComponentRef<typeof DatePicker>>(null);
  return (
    <Form.Item
      name={name}
      label={label}
      rules={[
        {
          validator: (_rule, value: Dayjs | null | undefined) => {
            const typed = picker.current?.nativeElement.querySelector("input")?.value.trim();
            return !typed || typed === value?.format(format)
              ? Promise.resolve()
              : Promise.reject(new Error(m.order_date_invalid()));
          },
        },
      ]}
    >
      <DatePicker
        ref={picker}
        showTime
        needConfirm={false}
        preserveInvalidOnBlur
        format={format}
        className="w-full"
      />
    </Form.Item>
  );
}
