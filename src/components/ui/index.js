import React, { useEffect, useState } from 'react';
import { apiErrorMessage } from '../../services';
import { formatPercent, statusClass } from '../../utils/format';

/** Thunk rejections carry the message already; axios errors still need extracting. */
export const errorText = (error) => (typeof error === 'string' ? error : apiErrorMessage(error));

export function Modal({ onClose, children }) {
    useEffect(() => {
        const onKey = (event) => event.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="form-overlay" onMouseDown={onClose} role="presentation">
            <div className="form-container modal" onMouseDown={(event) => event.stopPropagation()} role="dialog">
                <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
                    ×
                </button>
                {children}
            </div>
        </div>
    );
}

export function Message({ type = 'error', children }) {
    if (!children) return null;
    return <div className={`message ${type}`}>{children}</div>;
}

export function ProgressBar({ value }) {
    if (value >= 1) return <span className="completed-text">Completed</span>;
    return (
        <div className="progress-bar">
            <div className="progress-fill" style={{ width: formatPercent(value) }} />
            <span className="progress-text">{formatPercent(value)}</span>
        </div>
    );
}

export function StatusText({ status }) {
    return <span className={`status-text ${statusClass(status)}`}>{status}</span>;
}

export function DetailRows({ rows }) {
    return rows
        .filter(([, value]) => value !== undefined)
        .map(([label, value]) => (
            <div className="detail-row" key={label}>
                <span className="detail-label">{label}:</span>
                <span className="detail-value">{value ?? '-'}</span>
            </div>
        ));
}

export function CopyButton({ text, label = 'Copy' }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };
    return (
        <button type="button" className="update-button copy-button" onClick={copy}>
            <i className={`fas ${copied ? 'fa-check' : 'fa-copy'}`} /> {copied ? 'Copied' : label}
        </button>
    );
}

/** True when the user accepted the browser confirm dialog. */
export const confirmed = (question) => typeof window !== 'undefined' && window.confirm(question);
