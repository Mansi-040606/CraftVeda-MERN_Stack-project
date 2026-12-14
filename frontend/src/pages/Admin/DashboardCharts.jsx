import { useCallback, useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import adminApi from '../../services/adminApi';
import { toast, errMsg } from '../../components/Toast';
import { ErrorState, EmptyState } from '../../components/admin/AdminShell';
import { Mandala, Paisley } from '../../components/artisan/HeritageDecor';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend
);

const inr = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

const compactInr = (value) => {
  const amount = Number(value || 0);
  if (Math.abs(amount) >= 1000) return `₹${(amount / 1000).toLocaleString('en-IN')}k`;
  return `₹${amount}`;
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const monthLabel = (key) => {
  const [year, month] = String(key).split('-').map(Number);
  if (!year || !month) return key;
  return `${MONTH_NAMES[month - 1]} ${String(year).slice(2)}`;
};

const PALETTE = {
  terracotta: '#B4553C',
  saffron: '#E0A526',
  moss: '#3D6B3C',
  indigo: '#2E3A6E',
  indigoDark: '#232C55',
  clayRed: '#A63A32',
  gold: '#C08A2E',
  forest: '#1E4630',
  ink: '#2B1A12',
  inkSoft: '#5B4636',
  inkFaint: '#7A6553',
  cream: '#FAF6EF'
};

const STATUS_COLORS = {
  pending: PALETTE.saffron,
  confirmed: PALETTE.moss,
  processing: PALETTE.indigo,
  shipped: PALETTE.indigoDark,
  delivered: PALETTE.forest,
  cancelled: PALETTE.clayRed
};

const cardTints = [
  { bg: 'bg-moss-soft', text: 'text-moss' },
  { bg: 'bg-saffron-soft', text: 'text-saffron-dark' },
  { bg: 'bg-terracotta-soft', text: 'text-terracotta-dark' },
  { bg: 'bg-indigo-soft', text: 'text-indigo' },
  { bg: 'bg-gold-soft', text: 'text-gold-dark' }
];

const rgba = (hex, alpha) => {
  const value = parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
};

const AXIS_TICKS = { color: PALETTE.inkFaint, font: { size: 11 } };
const GRID = { color: 'rgba(43, 26, 18, 0.08)' };

const TOOLTIP = {
  backgroundColor: PALETTE.cream,
  titleColor: PALETTE.ink,
  bodyColor: PALETTE.inkSoft,
  borderColor: PALETTE.gold,
  borderWidth: 1,
  padding: 10,
  cornerRadius: 8,
  displayColors: true,
  boxWidth: 10,
  boxHeight: 10,
  boxPadding: 4,
  titleFont: { family: "'Playfair Display', Georgia, serif", size: 13, weight: 600 },
  bodyFont: { family: 'Inter, system-ui, sans-serif', size: 12 }
};

const baseOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { labels: { color: PALETTE.inkSoft, boxWidth: 12, font: { size: 11 } } }
  }
};

const areaGradient = (hex) => (ctx) => {
  const area = ctx.chart.chartArea;
  if (!area) return rgba(hex, 0.18);
  const gradient = ctx.chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
  gradient.addColorStop(0, rgba(hex, 0.34));
  gradient.addColorStop(1, rgba(hex, 0.02));
  return gradient;
};

const barGradient = (hex) => (ctx) => {
  const area = ctx.chart.chartArea;
  if (!area) return hex;
  const gradient = ctx.chart.ctx.createLinearGradient(area.left, 0, area.right, 0);
  gradient.addColorStop(0, rgba(hex, 0.72));
  gradient.addColorStop(1, hex);
  return gradient;
};

// WHERE USED: the two horizontal bar charts (top categories, top artisans).
// HOW USED: draws each bar's value at its end — outside when there is room,
// inside (cream) when the bar runs to the chart edge.
const barValueLabels = {
  id: 'barValueLabels',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    ctx.save();
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    chart.data.datasets.forEach((dataset, datasetIndex) => {
      if (!dataset.formatter) return;
      const meta = chart.getDatasetMeta(datasetIndex);
      if (meta.hidden) return;
      meta.data.forEach((bar, index) => {
        const value = dataset.data[index];
        if (value == null) return;
        const text = dataset.formatter(value);
        const width = ctx.measureText(text).width;
        const fitsOutside = bar.x + 8 + width < chartArea.right;
        ctx.textAlign = fitsOutside ? 'left' : 'right';
        ctx.fillStyle = fitsOutside ? PALETTE.inkSoft : PALETTE.cream;
        ctx.fillText(text, fitsOutside ? bar.x + 8 : bar.x - 8, bar.y);
      });
    });
    ctx.restore();
  }
};

const ChartCard = ({ eyebrow, title, tint, children, footer }) => (
  <div className={`heritage-panel group relative overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-6 ${tint.bg}`}>
    <Mandala
      className={`pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 opacity-25 ${tint.text}`}
    />
    <div className="relative">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-dark">
        <Paisley className="h-4 w-3.5 text-gold" />
        {eyebrow}
      </p>
      <h2 className="mt-1 font-display text-xl font-semibold text-ink">{title}</h2>
      <div className="relative mt-4 h-64" role="img" aria-label={title}>
        {children}
      </div>
      {footer}
    </div>
  </div>
);

const ChartSkeleton = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-6" aria-hidden="true">
    {[0, 1].map((i) => (
      <div key={i} className="bg-white rounded-sm border border-ink/10 p-6">
        <div className="h-4 w-40 bg-parchment rounded animate-pulse mb-4" />
        <div className="h-56 bg-cream rounded-sm animate-pulse" />
      </div>
    ))}
  </div>
);

// WHERE USED: /admin and /admin/dashboard — analytics charts inside Admin (index.jsx).
// HOW USED: ChartJS Line/Bar/Doughnut fed by adminApi.statsTimeSeries; 3/6/12-month toggle.
function DashboardCharts() {
  const [months, setMonths] = useState(6);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // QUERY: main — timeline, ordersByStatus, topCategories and topArtisans for the chart cards.
      const res = await adminApi.statsTimeSeries(months);
      setData(res.data);
    } catch (err) {
      const message = errMsg(err, 'Failed to load chart data');
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => {
    load();
  }, [load]);

  const timeline = data?.timeline || [];
  const ordersByStatus = data?.ordersByStatus || [];
  const topCategories = data?.topCategories || [];
  const topArtisans = data?.topArtisans || [];
  const labels = timeline.map((row) => monthLabel(row.key));
  const hasData =
    ordersByStatus.length > 0 || timeline.some((row) => row.orders > 0 || row.newUsers > 0);
  const statusTotal = ordersByStatus.reduce((sum, row) => sum + row.count, 0);

  const revenueOrdersData = {
    labels,
    datasets: [
      {
        label: 'Revenue',
        data: timeline.map((row) => row.revenue),
        borderColor: PALETTE.terracotta,
        backgroundColor: areaGradient(PALETTE.terracotta),
        fill: true,
        tension: 0.4,
        borderWidth: 2.5,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: PALETTE.terracotta,
        pointBorderColor: PALETTE.cream,
        pointBorderWidth: 2,
        yAxisID: 'y'
      },
      {
        label: 'Orders',
        data: timeline.map((row) => row.orders),
        borderColor: PALETTE.moss,
        backgroundColor: PALETTE.moss,
        fill: false,
        tension: 0.4,
        borderWidth: 2.5,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: PALETTE.moss,
        pointBorderColor: PALETTE.cream,
        pointBorderWidth: 2,
        yAxisID: 'y1'
      }
    ]
  };

  const revenueOrdersOptions = {
    ...baseOptions,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      ...baseOptions.plugins,
      tooltip: {
        ...TOOLTIP,
        callbacks: {
          label: (ctx) =>
            ctx.dataset.label === 'Revenue'
              ? ` Revenue: ${inr(ctx.parsed.y)}`
              : ` Orders: ${ctx.parsed.y}`
        }
      }
    },
    scales: {
      x: { ticks: AXIS_TICKS, grid: { display: false } },
      y: {
        position: 'left',
        ticks: { ...AXIS_TICKS, callback: (value) => inr(value) },
        grid: GRID
      },
      y1: {
        position: 'right',
        ticks: { ...AXIS_TICKS, precision: 0 },
        grid: { drawOnChartArea: false }
      }
    }
  };

  const newUsersData = {
    labels,
    datasets: [
      {
        label: 'New users',
        data: timeline.map((row) => row.newUsers),
        backgroundColor: PALETTE.saffron,
        hoverBackgroundColor: PALETTE.gold,
        borderRadius: 6,
        maxBarThickness: 44
      }
    ]
  };

  const newUsersOptions = {
    ...baseOptions,
    plugins: {
      legend: { display: false },
      tooltip: { ...TOOLTIP, callbacks: { label: (ctx) => ` New users: ${ctx.parsed.y}` } }
    },
    scales: {
      x: { ticks: AXIS_TICKS, grid: { display: false } },
      y: { ticks: { ...AXIS_TICKS, precision: 0 }, grid: GRID }
    }
  };

  const statusData = {
    labels: ordersByStatus.map((row) => row.status),
    datasets: [
      {
        data: ordersByStatus.map((row) => row.count),
        backgroundColor: ordersByStatus.map((row) => STATUS_COLORS[row.status] || '#a8a29e'),
        borderColor: PALETTE.cream,
        borderWidth: 2,
        spacing: 2,
        hoverOffset: 6
      }
    ]
  };

  const statusOptions = {
    ...baseOptions,
    cutout: '70%',
    plugins: {
      legend: { display: false },
      tooltip: { ...TOOLTIP, callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.parsed} orders` } }
    }
  };

  const horizontalBar = (rows, valueKey, formatter) => ({
    data: {
      labels: rows.map((row) => row.label),
      datasets: [
        {
          label: 'Revenue',
          data: rows.map((row) => row[valueKey]),
          backgroundColor: barGradient(PALETTE.terracotta),
          hoverBackgroundColor: PALETTE.clayRed,
          borderRadius: 6,
          maxBarThickness: 26,
          formatter
        }
      ]
    },
    options: {
      ...baseOptions,
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: { ...TOOLTIP, callbacks: { label: (ctx) => ` ${formatter(ctx.parsed.x)}` } }
      },
      scales: {
        x: {
          ticks: {
            ...AXIS_TICKS,
            callback: (value) => compactInr(value),
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 6
          },
          grid: GRID
        },
        y: { ticks: AXIS_TICKS, grid: { display: false } }
      }
    }
  });

  const categories = horizontalBar(
    topCategories.map((row) => ({
      label: row.category.charAt(0).toUpperCase() + row.category.slice(1),
      revenue: row.revenue
    })),
    'revenue',
    inr
  );

  const artisans = horizontalBar(
    topArtisans.map((row) => ({ label: row.name, revenue: row.revenue })),
    'revenue',
    inr
  );

  const statusLegend = (
    <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2">
      {ordersByStatus.map((row) => (
        <span key={row.status} className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
          <span
            className="h-2.5 w-2.5 rounded-sm"
            style={{ background: STATUS_COLORS[row.status] || '#a8a29e' }}
            aria-hidden="true"
          />
          <span className="capitalize">{row.status}</span>
          <span className="font-semibold text-ink">{row.count}</span>
        </span>
      ))}
    </div>
  );

  return (
    <section className="mb-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h2 className="font-bold text-ink">Analytics</h2>
        <div className="flex gap-2">
          {[3, 6, 12].map((option) => (
            <button
              key={option}
              onClick={() => setMonths(option)}
              aria-pressed={months === option}
              className={`px-3 py-1 rounded-sm text-sm font-medium transition ${
                months === option
                  ? 'bg-terracotta text-white'
                  : 'bg-white text-ink-soft hover:bg-linen'
              }`}
            >
              {option} months
            </button>
          ))}
        </div>
      </div>

      {loading && <ChartSkeleton />}

      {!loading && error && (
        <div className="bg-white rounded-sm border border-ink/10 p-6">
          <ErrorState message={error} />
          <div className="text-center mt-4">
            <button
              onClick={load}
              className="px-4 py-2 bg-terracotta text-white rounded-sm text-sm"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {!loading && !error && !hasData && <EmptyState message="No data yet" />}

      {!loading && !error && hasData && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <ChartCard
              eyebrow="Revenue pulse"
              title="Monthly revenue & orders"
              tint={cardTints[0]}
            >
              <Line data={revenueOrdersData} options={revenueOrdersOptions} />
            </ChartCard>

            <ChartCard eyebrow="Growth" title="Monthly new users" tint={cardTints[1]}>
              <Bar data={newUsersData} options={newUsersOptions} />
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <ChartCard
              eyebrow="Order flow"
              title="Orders by status"
              tint={cardTints[2]}
              footer={statusLegend}
            >
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                <div className="text-center">
                  <p className="font-display text-3xl font-semibold leading-none text-ink">
                    {statusTotal}
                  </p>
                  <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                    orders
                  </p>
                </div>
              </div>
              <Doughnut data={statusData} options={statusOptions} />
            </ChartCard>

            <ChartCard eyebrow="Categories" title="Top categories" tint={cardTints[3]}>
              <Bar data={categories.data} options={categories.options} plugins={[barValueLabels]} />
            </ChartCard>

            <ChartCard eyebrow="Makers" title="Top artisans" tint={cardTints[4]}>
              <Bar data={artisans.data} options={artisans.options} plugins={[barValueLabels]} />
            </ChartCard>
          </div>
        </>
      )}
    </section>
  );
}

export default DashboardCharts;
