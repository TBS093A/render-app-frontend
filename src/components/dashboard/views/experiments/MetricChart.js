// A metric series of one run as a small line chart (SVG, no chart library) plus its last values.
import React from 'react';

const WIDTH = 560;
const HEIGHT = 180;
const PAD = 28;

const fmt = (value) => (Math.abs(value) >= 1000 || (value !== 0 && Math.abs(value) < 0.001) ? value.toExponential(2) : Number(value.toFixed(4)));

export function MetricChart({ series }) {
    const points = series.points || [];
    if (!points.length) return <p className="xg-help">No points recorded for “{series.name}”.</p>;

    const steps = points.map((point) => point.step);
    const values = points.map((point) => point.value);
    const [minX, maxX] = [Math.min(...steps), Math.max(...steps)];
    const [minY, maxY] = [Math.min(...values), Math.max(...values)];
    const x = (step) => PAD + ((step - minX) / (maxX - minX || 1)) * (WIDTH - 2 * PAD);
    const y = (value) => HEIGHT - PAD - ((value - minY) / (maxY - minY || 1)) * (HEIGHT - 2 * PAD);
    const path = points.map((point, index) => `${index ? 'L' : 'M'}${x(point.step).toFixed(1)},${y(point.value).toFixed(1)}`).join(' ');
    const last = points[points.length - 1];

    return (
        <figure className="metric-chart">
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${series.name}: ${points.length} points, last ${fmt(last.value)} at step ${last.step}`}>
                <line className="metric-chart__axis" x1={PAD} y1={HEIGHT - PAD} x2={WIDTH - PAD} y2={HEIGHT - PAD} />
                <text className="metric-chart__tick" x={PAD} y={HEIGHT - 8}>
                    {minX}
                </text>
                <text className="metric-chart__tick" x={WIDTH - PAD} y={HEIGHT - 8} textAnchor="end">
                    {maxX}
                </text>
                <text className="metric-chart__tick" x={4} y={PAD}>
                    {fmt(maxY)}
                </text>
                <text className="metric-chart__tick" x={4} y={HEIGHT - PAD - 4}>
                    {fmt(minY)}
                </text>
                <path className="metric-chart__line" d={path} />
                <circle className="metric-chart__dot" cx={x(last.step)} cy={y(last.value)} r={3.5} />
            </svg>
            <figcaption className="xg-help">
                {series.name}: last {fmt(last.value)} at step {last.step} · {series.returned_points} of {series.total_points} points
                {series.downsampled && ' (downsampled)'}
            </figcaption>
        </figure>
    );
}

export default MetricChart;
