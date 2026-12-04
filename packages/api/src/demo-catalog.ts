import type { ProductInput } from "@iskra/shared";

const demoPrice = "Цена учебная, не фактический прайс компании.";

type DemoProduct = ProductInput & { active: true; image: string };

export const demoProducts: DemoProduct[] = [
  {
    sku: "DEMO-KIT-ROBOT",
    name: "Набор для сборки робота",
    description: `Учебная сборка модели робота для знакомства с конструкцией и движением. ${demoPrice}`,
    type: "PRODUCT",
    priceMinor: 250000,
    active: true,
    image: "robot.svg",
  },
  {
    sku: "DEMO-KIT-HOUSE",
    name: "Набор для сборки дома с освещением",
    description: `Учебная модель дома с освещением для знакомства с конструкцией и электрической цепью. ${demoPrice}`,
    type: "PRODUCT",
    priceMinor: 180000,
    active: true,
    image: "house.svg",
  },
  {
    sku: "DEMO-KIT-BRIDGE",
    name: "Набор для сборки моста",
    description: `Учебная сборка модели моста для изучения опор, соединений и устойчивости конструкции. ${demoPrice}`,
    type: "PRODUCT",
    priceMinor: 150000,
    active: true,
    image: "bridge.svg",
  },
  {
    sku: "DEMO-KIT-LIFT",
    name: "Набор для сборки подъёмника",
    description: `Учебная модель подъёмного механизма для знакомства с подъёмом грузов и передачей усилия. ${demoPrice}`,
    type: "PRODUCT",
    priceMinor: 210000,
    active: true,
    image: "lift.svg",
  },
  {
    sku: "DEMO-KIT-GREENHOUSE",
    name: "Набор для сборки мини-теплицы",
    description: `Учебная сборка модели мини-теплицы для знакомства с конструкцией и условиями выращивания растений. ${demoPrice}`,
    type: "PRODUCT",
    priceMinor: 200000,
    active: true,
    image: "greenhouse.svg",
  },
  {
    sku: "DEMO-SVC-WORKSHOP",
    name: "Занятия в мастерской",
    description: `Практическое инженерное занятие для работы с учебными конструкциями в мастерской. ${demoPrice}`,
    type: "SERVICE",
    priceMinor: 80000,
    active: true,
    image: "workshop.svg",
  },
  {
    sku: "DEMO-SVC-OUTREACH",
    name: "Выездной мастер-класс",
    description: `Инженерное занятие с практической сборкой учебных моделей на площадке заказчика. ${demoPrice}`,
    type: "SERVICE",
    priceMinor: 450000,
    active: true,
    image: "outreach.svg",
  },
  {
    sku: "DEMO-SVC-RENTAL",
    name: "Аренда многоразовых комплектов оборудования",
    description: `Временное использование многоразовых учебных комплектов оборудования для инженерных занятий. ${demoPrice}`,
    type: "SERVICE",
    priceMinor: 120000,
    active: true,
    image: "rental.svg",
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
