const gridColor = 'rgba(255, 255, 255, 0.06)'
const tickColor = '#9ca3af'
const fontFamily = "'JetBrains Mono', monospace"

export function useChartTheme() {
  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 800, easing: 'easeOutQuart' as const },
    indexAxis: 'y' as const,
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: { color: tickColor, font: { family: fontFamily, size: 10 } },
        min: 0,
        max: 1,
      },
      y: {
        grid: { display: false },
        ticks: { color: '#9ca3af', font: { family: fontFamily, size: 11 } },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1e2128',
        titleColor: '#e8eaed',
        bodyColor: '#9ca3af',
        borderColor: '#353a45',
        borderWidth: 1,
        cornerRadius: 8,
        padding: 10,
        titleFont: { family: fontFamily, size: 12 },
        bodyFont: { family: fontFamily, size: 11 },
      },
    },
  }

  const radarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 800, easing: 'easeOutQuart' as const },
    scales: {
      r: {
        grid: { color: gridColor },
        angleLines: { color: gridColor },
        pointLabels: {
          color: '#9ca3af',
          font: { family: fontFamily, size: 11 },
        },
        ticks: {
          color: tickColor,
          backdropColor: 'transparent',
          font: { family: fontFamily, size: 9 },
        },
        min: 0,
        max: 1,
      },
    },
    plugins: {
      legend: {
        labels: {
          color: tickColor,
          font: { family: fontFamily, size: 11 },
          padding: 16,
          usePointStyle: true,
          pointStyle: 'circle' as const,
        },
      },
      tooltip: {
        backgroundColor: '#1e2128',
        titleColor: '#e8eaed',
        bodyColor: '#9ca3af',
        borderColor: '#353a45',
        borderWidth: 1,
        cornerRadius: 8,
        padding: 10,
        titleFont: { family: fontFamily, size: 12 },
        bodyFont: { family: fontFamily, size: 11 },
      },
    },
  }

  const chartColors = [
    '#2dd4bf',
    '#34d399',
    '#818cf8',
    '#22d3ee',
    '#a78bfa',
    '#f87171',
    '#86efac',
    '#f472b6',
  ]

  return { barOptions, radarOptions, chartColors }
}
