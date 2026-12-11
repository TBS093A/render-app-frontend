// Widgets without data: layout and text.
import React from 'react';
import { Message } from '../../../ui';
import { Markdown } from './markdown';

const CALLOUT_TYPES = { info: 'info', success: 'success', warning: 'warning', danger: 'error', error: 'error' };

export function Stack({ children }) {
    return <div className="plugin-stack">{children}</div>;
}

export function Grid({ props, children }) {
    const columns = Math.min(Math.max(Number(props.columns) || 2, 1), 4);
    return (
        <div className="plugin-grid" style={{ '--plugin-grid-columns': columns }}>
            {children}
        </div>
    );
}

export function Text({ props }) {
    return <p className={`plugin-text${props.muted ? ' xg-help' : ''}`}>{props.text}</p>;
}

export function MarkdownBlock({ props }) {
    return <Markdown text={props.text} />;
}

export function Callout({ props }) {
    return (
        <Message type={CALLOUT_TYPES[props.tone] || 'info'}>
            {props.title && <strong>{props.title} </strong>}
            {props.text}
        </Message>
    );
}
