import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import type { DayChartPoint, ThemeMode } from '../types/tracker';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

interface WeeklyChartsProps {
  series: DayChartPoint[];
  theme: ThemeMode;
  chartDays: 7 | 30;
  onChangeChartDays: (days: 7 | 30) => void;
}

export function WeeklyCharts({
  series,
  theme,
  chartDays,
  onChangeChartDays,
}: WeeklyChartsProps) {
  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.07)';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  const labels = series.map((p) => (chartDays === 30 ? p.date.slice(5) : p.label));

  const activityData = {
    labels,
    datasets: [
      {
        label: 'Tasks completed',
        data: series.map((p) => p.tasksCompleted),
        backgroundColor: '#4f46e5',
        borderRadius: 6,
        barThickness: chartDays === 30 ? 7 : 18,
      },
      {
        label: 'Hours worked',
        data: series.map((p) => p.hoursWorked),
        backgroundColor: '#10b981',
        borderRadius: 6,
        barThickness: chartDays === 30 ? 7 : 18,
      },
    ],
  };

  const goalTrendData = {
    labels,
    datasets: [
      {
        label: 'Goal progress (%)',
        data: series.map((p) => p.goalAvgProgress),
        borderColor: '#7c3aed',
        backgroundColor: isDark ? 'rgba(124, 58, 237, 0.18)' : 'rgba(124, 58, 237, 0.10)',
        fill: true,
        tension: 0.35,
        pointRadius: chartDays === 30 ? 1.5 : 3,
        pointBackgroundColor: '#7c3aed',
      },
    ],
  };

  const baseOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 150,
    },
    plugins: {
      legend: {
        display: true,
        position: 'top' as const,
        align: 'end' as const,
        labels: {
          color: tickColor,
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true,
          font: { size: 12 },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: tickColor,
          font: { size: 11 },
          maxTicksLimit: chartDays === 30 ? 10 : 7,
        },
      },
      y: {
        beginAtZero: true,
        grid: { color: gridColor },
        ticks: { color: tickColor, font: { size: 11 } },
      },
    },
  };

  return (
    <section aria-label="Productivity analytics" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Productivity Trends
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing last {chartDays} days of completed tasks, focus hours, and goal progress
          </p>
        </div>
        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {([7, 30] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => onChangeChartDays(days)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                chartDays === days
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {days === 7 ? '7 Days' : '30 Days'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {chartDays === 7 ? 'Weekly' : 'Monthly'} Tasks &amp; Focus Hours
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Completed tasks vs. logged hours over the last {chartDays} days
              </p>
            </div>
          </div>
          <div className="h-56" data-testid="weekly-activity-chart">
            <Bar data={activityData} options={baseOptions} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Goal Progress Trajectory
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Average completion percentage across active goals
              </p>
            </div>
          </div>
          <div className="h-56" data-testid="goal-trend-chart">
            <Line
              data={goalTrendData}
              options={{
                ...baseOptions,
                scales: {
                  ...baseOptions.scales,
                  y: {
                    ...baseOptions.scales.y,
                    max: 100,
                  },
                },
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
