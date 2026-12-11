import { useCallback, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';

/**
 * State and bound actions of one resource slice (see redux/resources.js). Loads the current
 * page on mount, optionally polls it, and loads the detail of `selectedId`.
 */
export function useResource(resource, { selectedId = null, pollMs = 0, initialQuery } = {}) {
    const dispatch = useDispatch();
    const state = useSelector(resource.select);
    const { actions } = resource;

    const fetchPage = useCallback((changes) => dispatch(actions.fetchPage(changes)), [dispatch, actions]);
    const fetchDetail = useCallback((id) => dispatch(actions.fetchDetail(id)), [dispatch, actions]);

    useEffect(() => {
        fetchPage(initialQuery);
        if (!pollMs) return undefined;
        const timer = setInterval(() => fetchPage(), pollMs);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fetchPage, pollMs]);

    // Resources without a detail endpoint (ledger, audit) show the selected row as listed.
    const hasDetail = Boolean(resource.api?.get);
    useEffect(() => {
        if (hasDetail && selectedId != null && selectedId !== '') fetchDetail(selectedId);
        else dispatch(actions.detailCleared());
    }, [hasDetail, selectedId, fetchDetail, dispatch, actions]);

    return useMemo(
        () => ({
            ...state,
            fetchPage,
            fetchDetail,
            refresh: () => fetchPage(),
            update: (id, changes) => dispatch(actions.update({ id, changes })).unwrap(),
            remove: (id) => dispatch(actions.remove(id)).unwrap(),
            upserted: (item) => dispatch(actions.upserted(item)),
        }),
        [state, fetchPage, fetchDetail, dispatch, actions],
    );
}
