// UI building blocks on top of the XGPU design system (styles/design): every view uses these
// instead of its own markup for modals, messages, states, badges, meters and headers.
import React, { useEffect, useRef, useState } from 'react';
import { apiErrorMessage } from '../../services';
import { formatPercent, statusClass } from '../../utils/format';

/** Thunk rejections carry the message already; axios errors still need extracting. */
export const errorText = (error) => (typeof error === 'string' ? error : apiErrorMessage(error));

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Dialog: Escape and the backdrop close it, focus moves in and back to where it was. */
export function Modal({ onClose, children, label = 'Dialog' }) {
    const dialog = useRef(null);

    useEffect(() => {
        const previous = document.activeElement;
        const first = dialog.current?.querySelector(`.form ${FOCUSABLE}`) || dialog.current;
        first?.focus({ preventScroll: true });
        return () => previous?.focus?.({ preventScroll: true });
    }, []);

    useEffect(() => {
        const onKey = (event) => {
            if (event.key === 'Escape') onClose();
            if (event.key !== 'Tab' || !dialog.current) return;
            // keep Tab inside the dialog
            const items = Array.from(dialog.current.querySelectorAll(FOCUSABLE)).filter((item) => !item.disabled);
            if (!items.length) return;
            const [first, last] = [items[0], items[items.length - 1]];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="form-overlay" onMouseDown={onClose} role="presentation">
            <div
                ref={dialog}
                className="form-container modal"
                onMouseDown={(event) => event.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                tabIndex={-1}
            >
                <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
                    ×
                </button>
                {children}
            </div>
        </div>
    );
}

const MESSAGE_ICONS = { error: 'fa-exclamation-circle', success: 'fa-check-circle', warning: 'fa-exclamation-triangle', info: 'fa-info-circle' };

/** Notice: type error | success | warning | info, an optional action button ({ label, onClick }). */
export function Message({ type = 'error', children, action }) {
    if (!children) return null;
    return (
        <div className={`message ${type}`} role={type === 'error' ? 'alert' : 'status'}>
            <i className={`fas ${MESSAGE_ICONS[type] || MESSAGE_ICONS.info}`} aria-hidden="true" />
            <div className="message__body">{children}</div>
            {action && (
                <button type="button" className="message__action" onClick={action.onClick}>
                    {action.label}
                </button>
            )}
        </div>
    );
}

/** Nothing to show: an icon, the text (`.no-data`) and an optional call to action. */
export function EmptyState({ icon = 'fa-inbox', title, text, action }) {
    return (
        <div className="xg-empty">
            <div className="xg-empty__icon" aria-hidden="true">
                <i className={`fas ${icon}`} />
            </div>
            <p className="xg-empty__title no-data">{title}</p>
            {text && <p className="xg-empty__text">{text}</p>}
            {action && (
                <button type="button" className="xg-btn xg-btn--secondary xg-btn--sm" onClick={action.onClick}>
                    {action.icon && <i className={`fas ${action.icon}`} aria-hidden="true" />}
                    {action.label}
                </button>
            )}
        </div>
    );
}

/** Placeholder lines while something loads. */
export function Skeleton({ lines = 3, width = '100%' }) {
    return (
        <div aria-hidden="true" style={{ display: 'grid', gap: 10 }}>
            {Array.from({ length: lines }, (_, index) => (
                <span key={index} className="xg-skeleton" style={{ width: index === lines - 1 ? '60%' : width }} />
            ))}
        </div>
    );
}

export function Spinner({ label = 'Loading' }) {
    return <span className="xg-spinner" role="status" aria-label={label} />;
}

/** The three states of something loaded once: loading, failed (with retry), ready. */
export function AsyncContent({ state, onRetry, lines = 3, children }) {
    if (state.error) {
        return (
            <Message action={onRetry && { label: 'Retry', onClick: onRetry }}>{errorText(state.error)}</Message>
        );
    }
    if (state.loading && !state.data) return <Skeleton lines={lines} />;
    return children(state.data);
}

export function PageHeader({ eyebrow, title, lead, actions, headingLevel = 1 }) {
    const Heading = `h${headingLevel}`;
    return (
        <header className="xg-page-header">
            <div>
                {eyebrow && <div className="xg-page-header__eyebrow">{eyebrow}</div>}
                <Heading className="xg-page-header__title">{title}</Heading>
                {lead && <p className="xg-page-header__lead">{lead}</p>}
            </div>
            {actions && <div className="xg-btn-row">{actions}</div>}
        </header>
    );
}

/** Tabs inside a details card: [{ id, label, count? }]. */
export function Tabs({ tabs, active, onChange, label = 'Sections' }) {
    return (
        <div className="xg-tabs" role="tablist" aria-label={label}>
            {tabs.map((tab) => (
                <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    className="xg-tabs__tab"
                    aria-selected={tab.id === active}
                    onClick={() => onChange(tab.id)}
                >
                    {tab.label}
                    {tab.count != null && <span className="xg-nav__count">{tab.count}</span>}
                </button>
            ))}
        </div>
    );
}

export function StatCard({ label, value, hint, testId }) {
    return (
        <div className="xg-stat">
            <div className="xg-stat__label">{label}</div>
            <div className="xg-stat__value" data-testid={testId}>
                {value}
            </div>
            {hint && <div className="xg-stat__hint">{hint}</div>}
        </div>
    );
}

/** Usage of a limit: green, amber from 75 %, red from 95 %. */
export function Meter({ value, max, label }) {
    const fraction = max > 0 ? Math.min(1, value / max) : 0;
    const tone = fraction >= 0.95 ? ' xg-meter--danger' : fraction >= 0.75 ? ' xg-meter--warning' : '';
    return (
        <div
            className={`xg-meter${tone}`}
            role="meter"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={max}
            aria-valuenow={value}
        >
            <div className="xg-meter__fill" style={{ width: formatPercent(fraction) }} />
        </div>
    );
}

export function Badge({ tone = 'neutral', children }) {
    return <span className={`xg-badge xg-badge--${tone}`}>{children}</span>;
}

export function ProgressBar({ value }) {
    if (value >= 1) return <span className="completed-text">Completed</span>;
    return (
        <div className="progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((value || 0) * 100)}>
            <div className="progress-fill" style={{ width: formatPercent(value) }} />
            <span className="progress-text">{formatPercent(value)}</span>
        </div>
    );
}

export function StatusText({ status }) {
    return <span className={`status-text ${statusClass(status)}`}>{status}</span>;
}

export function DetailRows({ rows }) {
    return (
        <div className="detail-rows">
            {rows
                .filter(([, value]) => value !== undefined)
                .map(([label, value]) => (
                    <div className="detail-row" key={label}>
                        <span className="detail-label">{label}:</span>
                        <span className="detail-value">{value ?? '-'}</span>
                    </div>
                ))}
        </div>
    );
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
            <i className={`fas ${copied ? 'fa-check' : 'fa-copy'}`} aria-hidden="true" /> {copied ? 'Copied' : label}
        </button>
    );
}

/** A secret shown once (agent token, access token): a warning, the value and a copy button. */
export function SecretReveal({ title, value, children }) {
    return (
        <div className="form token-reveal">
            <h2>{title}</h2>
            <Message type="warning">
                This token is shown only once. Copy it now: it cannot be displayed again.
            </Message>
            <pre className="code-block">{value}</pre>
            <CopyButton text={value} label="Copy token" />
            {children}
        </div>
    );
}

/** True when the user accepted the browser confirm dialog. */
export const confirmed = (question) => typeof window !== 'undefined' && window.confirm(question);
