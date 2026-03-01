import { useState, useRef } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

const LINE_COLOR = '#818cf8';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: 'rgba(15, 15, 35, 0.92)',
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: 10,
        padding: '0.65rem 0.9rem',
        fontSize: '0.82rem',
        fontFamily: 'Inter, sans-serif',
        color: '#e2e8f0',
        boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
      }}
    >
      <p style={{ margin: '0 0 0.4rem', fontWeight: 700, color: '#fff' }}>{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ margin: '0.15rem 0', color: p.stroke }}>
          {p.name}: <strong>{Number(p.value).toLocaleString()}</strong>
        </p>
      ))}
    </div>
  );
}

export default function MetricVsTimeChart({ data = [], metric = 'value', title }) {
  const chartRef = useRef(null);
  const [expanded, setExpanded] = useState(false);

  if (!data?.length) {
    return (
      <div className="metric-vs-time-chart-wrap">
        <p className="metric-vs-time-chart-label">No data to display</p>
      </div>
    );
  }

  const handleDownload = () => {
    if (!chartRef.current) return;
    const container = chartRef.current.querySelector('.recharts-wrapper');
    if (!container) return;
    try {
      const svg = container.querySelector('svg');
      if (!svg) return;
      const box = svg.getBBox();
      const clone = svg.cloneNode(true);
      clone.setAttribute('width', box.width);
      clone.setAttribute('height', box.height);
      clone.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
      const svgData = new XMLSerializer().serializeToString(clone);
      const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chart-${metric}-vs-time.svg`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.warn('Chart download failed:', e);
    }
  };

  const label = title || `${metric} over time`;
  const height = expanded ? 420 : 280;

  return (
    <div
      className={`metric-vs-time-chart-wrap ${expanded ? 'metric-vs-time-chart-expanded' : ''}`}
      ref={chartRef}
    >
      <div className="metric-vs-time-chart-header">
        <p className="metric-vs-time-chart-label">{label}</p>
        <div className="metric-vs-time-chart-actions">
          <button type="button" className="metric-vs-time-chart-btn" onClick={handleDownload}>
            Download
          </button>
          <button
            type="button"
            className="metric-vs-time-chart-btn"
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? 'Collapse' : 'Expand'}
          </button>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart
          data={data}
          margin={{ top: 8, right: 16, left: 0, bottom: 24 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(255,255,255,0.07)"
            vertical={false}
          />
          <XAxis
            dataKey="name"
            tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11, fontFamily: 'Inter,sans-serif' }}
            axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
            tickLine={false}
            angle={data.length > 6 ? -25 : 0}
            textAnchor={data.length > 6 ? 'end' : 'middle'}
            interval={0}
          />
          <YAxis
            tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11, fontFamily: 'Inter,sans-serif' }}
            axisLine={false}
            tickLine={false}
            width={55}
            tickFormatter={(v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : v)}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          <Line
            type="monotone"
            dataKey="value"
            name={metric}
            stroke={LINE_COLOR}
            strokeWidth={2}
            dot={{ fill: LINE_COLOR, r: 3 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
