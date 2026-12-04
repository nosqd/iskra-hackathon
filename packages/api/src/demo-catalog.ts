import type { ProductInput } from "@iskra/shared";

const kitContents = "В комплекте: детали для сборки, крепления и инструкция.";

type DemoProduct = ProductInput & { active: true; image: string };

export const demoProducts: DemoProduct[] = [
  {
    sku: "DEMO-KIT-ROBOT",
    name: "Набор для сборки робота",
    description: `Сборная модель робота для изучения его устройства и принципов движения.\n${kitContents}`,
    type: "PRODUCT",
    priceMinor: 250000,
    active: true,
    image: "robot.webp",
  },
  {
    sku: "DEMO-KIT-HOUSE",
    name: "Набор для сборки дома с освещением",
    description: `Модель дома с освещением для знакомства с электрическими цепями.\n${kitContents}`,
    type: "PRODUCT",
    priceMinor: 180000,
    active: true,
    image: "house.webp",
  },
  {
    sku: "DEMO-KIT-BRIDGE",
    name: "Набор для сборки моста",
    description: `Сборная модель моста для изучения опор, соединений и устойчивости конструкции.\n${kitContents}`,
    type: "PRODUCT",
    priceMinor: 150000,
    active: true,
    image: "bridge.webp",
  },
  {
    sku: "DEMO-KIT-LIFT",
    name: "Набор для сборки подъёмника",
    description: `Сборная модель подъёмника для изучения работы подъёмного механизма.\n${kitContents}`,
    type: "PRODUCT",
    priceMinor: 210000,
    active: true,
    image: "lift.webp",
  },
  {
    sku: "DEMO-KIT-GREENHOUSE",
    name: "Набор для сборки мини-теплицы",
    description: `Модель мини-теплицы для изучения её конструкции и условий выращивания растений.\n${kitContents}`,
    type: "PRODUCT",
    priceMinor: 200000,
    active: true,
    image: "greenhouse.webp",
  },
  {
    sku: "DEMO-SVC-WORKSHOP",
    name: "Занятия в мастерской",
    description:
      "Практические занятия по сборке инженерных моделей в мастерской.\nЦена за одного участника на одном занятии.",
    type: "SERVICE",
    priceMinor: 80000,
    active: true,
    image: "workshop.webp",
  },
  {
    sku: "DEMO-SVC-OUTREACH",
    name: "Выездной мастер-класс",
    description:
      "Мастер-класс по сборке инженерных моделей на площадке заказчика.\nЦена за один мастер-класс для группы.",
    type: "SERVICE",
    priceMinor: 450000,
    active: true,
    image: "outreach.webp",
  },
  {
    sku: "DEMO-SVC-RENTAL",
    name: "Аренда многоразовых комплектов оборудования",
    description:
      "Многоразовые комплекты оборудования для занятий и мастер-классов.\nЦена за один комплект в сутки.",
    type: "SERVICE",
    priceMinor: 120000,
    active: true,
    image: "rental.webp",
  },
];

export const reserveDemo = {
  sku: "DEMO-KIT-ROBOT",
  orderNumber: "DEMO-RESERVE-001",
  onHand: 100,
  reserved: 60,
  requested: 50,
  otherProductOnHand: 25,
};
