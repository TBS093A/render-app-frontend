import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * State of one call that is not a paged resource (a summary, a sub-list of a details card):
 * { data, loading, error, reload, setData }. Runs on mount and whenever `deps` change; an answer
 * that arrives after a newer call started is dropped.
 */
export function useAsync(call, deps = []) {
    const [state, setState] = useState({ data: null, loading: true, error: null });
    const latest = useRef(0);

    const reload = useCallback(async () => {
        const id = ++latest.current;
        setState((current) => ({ ...current, loading: true, error: null }));
        try {
            const data = await call();
            if (id === latest.current) setState({ data, loading: false, error: null });
            return data;
        } catch (error) {
            if (id === latest.current) setState((current) => ({ ...current, loading: false, error }));
            return null;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);

    useEffect(() => {
        reload();
        return () => {
            latest.current += 1; // unmounted or deps changed: ignore what is still in flight
        };
    }, [reload]);

    const setData = useCallback((update) => {
        setState((current) => ({ ...current, data: typeof update === 'function' ? update(current.data) : update }));
    }, []);

    return { ...state, reload, setData };
}

export default useAsync;
