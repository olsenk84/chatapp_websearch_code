/**
 * Task 5: YouTubePlot — LineChart of a metric vs video release dates.
 * Takes chart data (from plot_metric_vs_time) and metric name.
 * Features: Download as PNG, Toggle Fullscreen/Expand.
 */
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

export default function YouTubePlot({ data = [], metric = 'value', title }) {
  const chartRef = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);

  if (!data?.length) {
    return (
      <div className="youtube-plot-wrap">
        <p className="youtube-plot-label">No data to display</p>
      </div>
    );
  }

  const label = title || `${metric} over time`;
  const height = 280;

  const handleDownloadPng = () => {
    const container = chartRef.current?.querySelector('.recharts-wrapper');
    if (!container) return;
    const svg = container.querySelector('svg');
    if (!svg) return;
    try {
      const box = svg.getBBox();
      const clone = svg.cloneNode(true);
      clone.setAttribute('width', box.width);
      clone.setAttribute('height', box.height);
      clone.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
      const svgString = new XMLSerializer().serializeToString(clone);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = box.width;
        canvas.height = box.height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `youtube-plot-${metric}-vs-time.png`;
        a.click();
        URL.revokeObjectURL(url);
      };
      img.src = url;
    } catch (e) {
      console.warn('Download as PNG failed:', e);
    }
  };

  const chartContent = (
    <>
      <div className="youtube-plot-header">
        <p className="youtube-plot-label">{label}</p>
        <div className="youtube-plot-actions">
          <button type="button" className="youtube-plot-btn" onClick={handleDownloadPng}>
            Download as PNG
          </button>
          <button
            type="button"
            className="youtube-plot-btn"
            onClick={() => setFullscreen((f) => !f)}
          >
            {fullscreen ? 'Exit Fullscreen' : 'Toggle Fullscreen/Expand'}
          </button>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={fullscreen ? 420 : height}>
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
            tickFormatter={(v) =>
              v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : v
            }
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
    </>
  );

  if (fullscreen) {
    return (
      <div
        className="youtube-plot-fullscreen"
        role="dialog"
        aria-label="Chart fullscreen"
      >
        <div className="youtube-plot-fullscreen-backdrop" onClick={() => setFullscreen(false)} />
        <div className="youtube-plot-fullscreen-content" ref={chartRef}>
          {chartContent}
        </div>
      </div>
    );
  }

  return (
    <div className="youtube-plot-wrap" ref={chartRef}>
      {chartContent}
    </div>
  );
}
