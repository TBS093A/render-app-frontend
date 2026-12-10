import React from 'react';
import { Message } from '../../../ui';

/**
 * Isolates plugin UI rendering faults so a malformed schema or plugin error never crashes the
 * rest of the XGPU dashboard (PLG06).
 */
export class PluginErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { error: null };
    }

    static getDerivedStateFromError(error) {
        return { error };
    }

    render() {
        if (this.state.error) {
            return (
                <div className="plugin-error-boundary" role="alert">
                    <Message type="error">
                        Plugin panel error: {this.state.error?.message || 'Unexpected rendering error'}.
                    </Message>
                    <button type="button" onClick={() => this.setState({ error: null })}>
                        Retry
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}
