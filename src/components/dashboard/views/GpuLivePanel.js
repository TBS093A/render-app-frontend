import React from 'react';
import { formatPercent, shortId } from '../../../utils/format';
import { StatusText } from '../../ui';

const toNum = (value) => {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
};

/** Merge static inventory (`server.gpu`) with live heartbeat samples (`server.last_metrics.gpus`). */
export function mergeServerGpus(server) {
    const invList = Array.isArray(server?.gpu) ? server.gpu : server?.gpu ? [server.gpu] : [];
    const liveList = Array.isArray(server?.last_metrics?.gpus) ? server.last_metrics.gpus : [];
    const byKey = new Map();
    const ordered = [];

    const keyOf = (item, fallbackIdx) => item?.uuid || `idx:${item?.index ?? fallbackIdx}`;

    invList.forEach((raw, pos) => {
        if (!raw || typeof raw !== 'object') return;
        const idx = toNum(raw.index) ?? pos;
        const entry = {
            index: idx,
            uuid: raw.uuid || null,
            name: raw.name || raw.model || 'GPU',
            utilization: toNum(raw.utilization ?? raw.gpu_util_pct),
            memoryUsedMb: toNum(raw.memory_used ?? raw.memory_used_mb),
            memoryTotalMb: toNum(raw.memory_total ?? raw.memory_total_mb ?? raw.memory),
            temperatureC: toNum(raw.temperature_c),
            powerWatts: toNum(raw.power_watts),
        };
        const key = keyOf(entry, pos);
        byKey.set(key, entry);
        ordered.push(entry);
    });

    liveList.forEach((raw, pos) => {
        if (!raw || typeof raw !== 'object') return;
        const idx = toNum(raw.index) ?? pos;
        const uuid = raw.uuid || null;
        const match =
            (uuid && byKey.get(uuid)) ||
            byKey.get(`idx:${idx}`) ||
            ordered.find((g) => g.index === idx);

        const util = toNum(raw.utilization ?? raw.gpu_util_pct);
        const memUsed = toNum(raw.memory_used ?? raw.memory_used_mb);
        const memTotal = toNum(raw.memory_total ?? raw.memory_total_mb ?? raw.memory);
        const temp = toNum(raw.temperature_c);
        const power = toNum(raw.power_watts);

        if (match) {
            if (raw.name) match.name = raw.name;
            if (uuid && !match.uuid) match.uuid = uuid;
            if (util !== null) match.utilization = util;
            if (memUsed !== null) match.memoryUsedMb = memUsed;
            if (memTotal !== null) match.memoryTotalMb = memTotal;
            if (temp !== null) match.temperatureC = temp;
            if (power !== null) match.powerWatts = power;
        } else {
            const entry = {
                index: idx,
                uuid,
                name: raw.name || 'GPU',
                utilization: util,
                memoryUsedMb: memUsed,
                memoryTotalMb: memTotal,
                temperatureC: temp,
                powerWatts: power,
            };
            byKey.set(keyOf(entry, pos), entry);
            ordered.push(entry);
        }
    });

    return ordered;
}

/** Compact one-line summary of live GPU/host metrics for the GPU Nodes table. */
export function summarizeServerMetrics(server) {
    const gpus = mergeServerGpus(server);
    const metrics = server?.last_metrics;
    const parts = [];
    if (gpus.length > 0) {
        const utils = gpus.map((g) => g.utilization).filter((v) => v !== null);
        const temps = gpus.map((g) => g.temperatureC).filter((v) => v !== null);
        const usedSum = gpus.reduce((acc, g) => acc + (g.memoryUsedMb ?? 0), 0);
        const totalSum = gpus.reduce((acc, g) => acc + (g.memoryTotalMb ?? 0), 0);
        if (utils.length > 0) parts.push(`GPU ${Math.round(Math.max(...utils))}%`);
        if (totalSum > 0 && gpus.some((g) => g.memoryUsedMb !== null)) {
            parts.push(`VRAM ${(usedSum / 1024).toFixed(1)}/${(totalSum / 1024).toFixed(1)} GB`);
        }
        if (temps.length > 0) parts.push(`${Math.round(Math.max(...temps))}°C`);
    }
    const cpu = toNum(metrics?.cpu_percent);
    if (cpu !== null && parts.length < 3) parts.push(`CPU ${Math.round(cpu)}%`);
    return parts.length ? parts.join(' · ') : '-';
}

function Meter({ label, valueLabel, pct }) {
    const width = pct === null ? 0 : Math.max(0, Math.min(100, pct));
    return (
        <div className="gpu-live-meter">
            <div className="gpu-live-meter__head">
                <span>{label}</span>
                <strong>{valueLabel}</strong>
            </div>
            <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${width}%` }} />
            </div>
        </div>
    );
}

function WorkloadPill({ workload, onOpenJob }) {
    return (
        <button
            type="button"
            className="workload-pill"
            onClick={() => onOpenJob && onOpenJob(workload.job_id)}
            title={`Open job ${workload.job_id} (attempt #${workload.attempt_id})`}
        >
            <span className="workload-pill__dot" />
            <span className="workload-pill__type">{workload.workload_type}</span>
            <code className="workload-pill__id">{shortId(workload.job_id)}</code>
            <span className="workload-pill__pct">{formatPercent(workload.progress)}</span>
        </button>
    );
}

/** Per-GPU live metric cards + node active workload list for GPU Node details. */
export function GpuLivePanel({ server, onOpenJob }) {
    const gpus = mergeServerGpus(server);
    const activeWorkloads = Array.isArray(server?.active_workloads) ? server.active_workloads : [];
    const cpuPct = toNum(server?.last_metrics?.cpu_percent);
    const ramPct = toNum(server?.last_metrics?.ram_percent);

    return (
        <div className="gpu-live-panel">
            {(cpuPct !== null || ramPct !== null) && (
                <div className="gpu-live-host-bar">
                    {cpuPct !== null && (
                        <Meter label="Host CPU" valueLabel={`${cpuPct.toFixed(1)}%`} pct={cpuPct} />
                    )}
                    {ramPct !== null && (
                        <Meter label="Host RAM" valueLabel={`${ramPct.toFixed(1)}%`} pct={ramPct} />
                    )}
                </div>
            )}

            {gpus.length > 0 && (
                <>
                    <h4>Per-GPU Live Metrics ({gpus.length})</h4>
                    <div className="gpu-live-grid">
                        {gpus.map((gpu) => {
                            const vramPct =
                                gpu.memoryUsedMb !== null && gpu.memoryTotalMb
                                    ? (gpu.memoryUsedMb / gpu.memoryTotalMb) * 100
                                    : null;
                            const vramLabel =
                                gpu.memoryUsedMb !== null && gpu.memoryTotalMb
                                    ? `${gpu.memoryUsedMb} / ${gpu.memoryTotalMb} MiB`
                                    : gpu.memoryTotalMb
                                      ? `${gpu.memoryTotalMb} MiB total`
                                      : '-';
                            const gpuWorkloads = activeWorkloads.filter(
                                (w) => gpu.uuid && (w.allocated_gpu_uuids || []).includes(gpu.uuid),
                            );
                            return (
                                <div className="gpu-live-card" key={gpu.uuid || `gpu-${gpu.index}`}>
                                    <div className="gpu-live-card__head">
                                        <div>
                                            <strong className="gpu-live-card__title">
                                                GPU #{gpu.index} · {gpu.name}
                                            </strong>
                                            {gpu.uuid && <code className="gpu-live-card__uuid">{gpu.uuid}</code>}
                                        </div>
                                        <span className={`gpu-live-badge ${gpuWorkloads.length ? 'is-busy' : 'is-idle'}`}>
                                            {gpuWorkloads.length ? `${gpuWorkloads.length} active` : 'Idle'}
                                        </span>
                                    </div>

                                    <Meter
                                        label="Compute Util"
                                        valueLabel={gpu.utilization !== null ? `${Math.round(gpu.utilization)}%` : '-'}
                                        pct={gpu.utilization}
                                    />
                                    <Meter label="VRAM" valueLabel={vramLabel} pct={vramPct} />

                                    <div className="gpu-live-stats">
                                        <span>
                                            Temp: <strong>{gpu.temperatureC !== null ? `${Math.round(gpu.temperatureC)}°C` : '-'}</strong>
                                        </span>
                                        <span>
                                            Power: <strong>{gpu.powerWatts !== null ? `${gpu.powerWatts.toFixed(1)} W` : '-'}</strong>
                                        </span>
                                    </div>

                                    <div className="gpu-live-workloads">
                                        <span className="gpu-live-workloads__label">Running on this GPU:</span>
                                        {gpuWorkloads.length > 0 ? (
                                            <div className="workload-pill-list">
                                                {gpuWorkloads.map((w) => (
                                                    <WorkloadPill key={w.attempt_id} workload={w} onOpenJob={onOpenJob} />
                                                ))}
                                            </div>
                                        ) : (
                                            <span className="gpu-live-workloads__empty">No active workload</span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            <h4>Active Workloads on Node ({activeWorkloads.length})</h4>
            {activeWorkloads.length === 0 ? (
                <p className="gpu-live-empty">Node is currently idle — no active tasks assigned.</p>
            ) : (
                <div className="active-workload-list">
                    {activeWorkloads.map((w) => (
                        <div className="active-workload-item" key={w.attempt_id}>
                            <div className="active-workload-item__head">
                                <button
                                    type="button"
                                    className="link-button"
                                    onClick={() => onOpenJob && onOpenJob(w.job_id)}
                                >
                                    <strong>{w.workload_type}</strong> · Job <code>{shortId(w.job_id)}</code> (task #{w.task_index})
                                </button>
                                <StatusText status={w.status} />
                            </div>
                            <div className="active-workload-item__meta">
                                <span>Attempt #{w.attempt_id}</span>
                                <span>Progress: {formatPercent(w.progress)}</span>
                                {w.allocated_gpu_uuids?.length > 0 && (
                                    <span>
                                        GPU: {w.allocated_gpu_uuids.map((u) => shortId(u)).join(', ')}
                                    </span>
                                )}
                                {w.allocated_cpu_cores > 0 && <span>CPU: {w.allocated_cpu_cores} cores</span>}
                                {w.allocated_ram_mb > 0 && <span>RAM: {w.allocated_ram_mb} MiB</span>}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
