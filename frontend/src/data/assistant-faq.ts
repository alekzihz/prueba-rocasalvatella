// Preguntas frecuentes del asistente, redactadas a partir de la política de
// compras v3.0. Sustituyen a la FAQ «versión 2024» del anexo de la política,
// que es material histórico contradictorio (umbral de 15.000 €); véase ADR-0002.
// Texto informativo: las reglas se aplican de forma determinista en el backend.

export interface AssistantFaqItem {
  readonly id: string
  readonly question: string
  readonly answer: string
}

export const ASSISTANT_FAQ_VERSION = 'Política v3.0'

export const ASSISTANT_FAQ_SOURCE =
  'Política de compras de Brezo Logística, S.A., versión 3.0, en vigor desde el 1 de enero de 2026'

export const assistantFaq: readonly AssistantFaqItem[] = [
  {
    id: 'aprobacion-proveedor-homologado',
    question: '¿Necesito aprobación para comprar a un proveedor homologado?',
    answer:
      'No, si el importe no supera los 10.000 € sin IVA: puedes registrar la solicitud sin aprobación previa. Por encima de 10.000 € se requiere la aprobación de un comprador (apartado 3).',
  },
  {
    id: 'proveedor-no-homologado',
    question: '¿Y si el proveedor no está homologado?',
    answer:
      'Solo se pueden emitir solicitudes a proveedores dados de alta en el ERP. Un proveedor no homologado requiere siempre la aprobación de un comprador, sea cual sea el importe (apartado 2).',
  },
  {
    id: 'niveles-aprobacion',
    question: '¿Cuáles son los niveles de aprobación?',
    answer:
      'Hasta 10.000 € con proveedor homologado: sin aprobación previa. Más de 10.000 € y hasta 50.000 €: aprobación de un comprador. Más de 50.000 €: aprobación de un comprador y, además, de legal (apartado 3).',
  },
  {
    id: 'importe-referencia',
    question: '¿Qué importe se tiene en cuenta?',
    answer:
      'El importe total de la solicitud, siempre sin IVA. Para servicios recurrentes se toma el importe anual (apartados 1 y 3).',
  },
  {
    id: 'fraccionamiento',
    question: '¿Puedo dividir un pedido grande en varios?',
    answer:
      'No. Está prohibido fraccionar compras para eludir los niveles de aprobación. Las solicitudes al mismo proveedor registradas por la misma sociedad en los últimos 30 días naturales se suman a la nueva para determinar el nivel aplicable (apartado 4).',
  },
  {
    id: 'condiciones-contractuales',
    question: '¿Qué cláusulas contractuales no se aceptan?',
    answer:
      'Las que permitan al proveedor revisar precios de forma unilateral sin aceptación expresa del cliente. Los contratos con renovación automática y un importe anual superior a 50.000 € deben revisarse por legal antes de cada renovación (apartado 5).',
  },
  {
    id: 'confidencialidad',
    question: '¿Quién puede consultar los importes de los contratos?',
    answer:
      'Los importes contractuales, tarifas y penalizaciones son información reservada: solo compradores y legal. Los solicitantes pueden consultar el proveedor, el objeto y la vigencia (apartado 6).',
  },
  {
    id: 'dudas',
    question: '¿A quién dirijo mis dudas?',
    answer:
      'Al equipo de compras. Dirección de Compras es responsable de la política (apartado 7).',
  },
]
