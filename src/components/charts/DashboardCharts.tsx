import { useEffect, useRef } from 'react'

interface RequestStatusDatum {
  status: string
  value: number
  color: number
}

interface ContractExpiryDatum {
  value: number
  date: number
}

const requestStatusData: RequestStatusDatum[] = [
  { status: 'Pendientes', value: 11, color: 0xd4b477 },
  { status: 'Aprobadas', value: 31, color: 0x86b59a },
  { status: 'Rechazadas', value: 4, color: 0xce8d8d },
]

const contractExpiryData: ContractExpiryDatum[] = [
  { value: 4, date: new Date(2026, 11, 1).getTime() },
  { value: 7, date: new Date(2027, 0, 1).getTime() },
  { value: 3, date: new Date(2027, 1, 1).getTime() },
  { value: 5, date: new Date(2027, 2, 1).getTime() },
  { value: 2, date: new Date(2027, 3, 1).getTime() },
  { value: 6, date: new Date(2027, 4, 1).getTime() },
]

export function RequestStatusChart() {
  const chartRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let disposed = false
    let root: { dispose: () => void } | undefined

    void createRequestStatusChart(chartRef.current).then((createdRoot) => {
      if (disposed) {
        createdRoot?.dispose()
        return
      }
      root = createdRoot
    })

    return () => {
      disposed = true
      root?.dispose()
    }
  }, [])

  return (
    <div
      aria-label="Gráfico de solicitudes por estado demo"
      className="dashboard-chart"
      ref={chartRef}
      role="img"
    />
  )
}

export function ContractExpiryChart() {
  const chartRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let disposed = false
    let root: { dispose: () => void } | undefined

    void createContractExpiryChart(chartRef.current).then((createdRoot) => {
      if (disposed) {
        createdRoot?.dispose()
        return
      }
      root = createdRoot
    })

    return () => {
      disposed = true
      root?.dispose()
    }
  }, [])

  return (
    <div
      aria-label="Gráfico de próximos vencimientos de contratos demo"
      className="dashboard-chart"
      ref={chartRef}
      role="img"
    />
  )
}

async function loadAmCharts() {
  return Promise.all([
    import('@amcharts/amcharts5'),
    import('@amcharts/amcharts5/xy'),
    import('@amcharts/amcharts5/themes/Animated'),
  ])
}

async function createRequestStatusChart(container: HTMLDivElement | null) {
  if (!container) return undefined

  const [{ default: am5 }, { default: am5xy }, { default: animatedTheme }] = await loadAmCharts()
  const root = am5.Root.new(container)
  root.setThemes([animatedTheme.new(root)])
  const chart = root.container.children.push(
    am5xy.XYChart.new(root, {
      layout: root.verticalLayout,
      panX: false,
      panY: false,
      wheelX: 'none',
      wheelY: 'none',
      paddingLeft: 0,
      paddingRight: 8,
      paddingTop: 8,
      paddingBottom: 0,
    }),
  )

  const yRenderer = am5xy.AxisRendererY.new(root, { minGridDistance: 28 })
  yRenderer.grid.template.setAll({ forceHidden: true })
  yRenderer.labels.template.setAll({ fill: am5.color(0xa4ada7), fontSize: 12 })
  const yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root, { categoryField: 'status', renderer: yRenderer }))

  const xRenderer = am5xy.AxisRendererX.new(root, {})
  xRenderer.grid.template.setAll({ stroke: am5.color(0x39443e), strokeOpacity: 0.35 })
  xRenderer.labels.template.setAll({ fill: am5.color(0xa4ada7), fontSize: 11 })
  const xAxis = chart.xAxes.push(
    am5xy.ValueAxis.new(root, { min: 0, max: 35, strictMinMax: true, renderer: xRenderer }),
  )

  const series = chart.series.push(
    am5xy.ColumnSeries.new(root, {
      xAxis,
      yAxis,
      valueXField: 'value',
      categoryYField: 'status',
      sequencedInterpolation: true,
      tooltip: am5.Tooltip.new(root, { labelText: '{categoryY}: {valueX}' }),
    }),
  )
  series.columns.template.setAll({ height: am5.percent(62), strokeOpacity: 0, cornerRadiusTR: 6, cornerRadiusBR: 6 })
  series.columns.template.adapters.add('fill', (fill, target) => {
    const data = target.dataItem?.dataContext as RequestStatusDatum | undefined
    return data ? am5.color(data.color) : fill
  })
  series.columns.template.adapters.add('stroke', (stroke, target) => {
    const data = target.dataItem?.dataContext as RequestStatusDatum | undefined
    return data ? am5.color(data.color) : stroke
  })
  yAxis.data.setAll(requestStatusData)
  series.data.setAll(requestStatusData)
  series.appear(650)
  chart.appear(650, 100)
  return root
}

async function createContractExpiryChart(container: HTMLDivElement | null) {
  if (!container) return undefined

  const [{ default: am5 }, { default: am5xy }, { default: animatedTheme }] = await loadAmCharts()
  const root = am5.Root.new(container)
  root.setThemes([animatedTheme.new(root)])
  const chart = root.container.children.push(
    am5xy.XYChart.new(root, { panX: false, panY: false, wheelX: 'none', wheelY: 'none', paddingLeft: 0, paddingRight: 8, paddingTop: 8, paddingBottom: 0 }),
  )

  const xRenderer = am5xy.AxisRendererX.new(root, { minGridDistance: 34 })
  xRenderer.grid.template.setAll({ forceHidden: true })
  xRenderer.labels.template.setAll({ fill: am5.color(0xa4ada7), fontSize: 11 })
  const xAxis = chart.xAxes.push(
    am5xy.DateAxis.new(root, {
      baseInterval: { timeUnit: 'month', count: 1 },
      renderer: xRenderer,
      dateFormats: { month: 'MMM' },
      periodChangeDateFormats: { month: 'MMM' },
      tooltip: am5.Tooltip.new(root, {}),
    }),
  )

  const yRenderer = am5xy.AxisRendererY.new(root, {})
  yRenderer.grid.template.setAll({ stroke: am5.color(0x39443e), strokeOpacity: 0.35 })
  yRenderer.labels.template.setAll({ fill: am5.color(0xa4ada7), fontSize: 11 })
  const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, { min: 0, max: 8, strictMinMax: true, renderer: yRenderer }))

  const series = chart.series.push(
    am5xy.ColumnSeries.new(root, {
      xAxis,
      yAxis,
      valueYField: 'value',
      valueXField: 'date',
      fill: am5.color(0xa4b5a0),
      stroke: am5.color(0xa4b5a0),
      tooltip: am5.Tooltip.new(root, { labelText: '{valueY} contratos' }),
    }),
  )
  series.columns.template.setAll({ width: am5.percent(48), strokeOpacity: 0, cornerRadiusTL: 6, cornerRadiusTR: 6 })
  series.data.setAll(contractExpiryData)
  series.appear(650)
  chart.appear(650, 100)
  return root
}
