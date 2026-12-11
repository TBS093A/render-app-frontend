// The dashboard keeps its state in the URL (/dashboard/?view=jobs&id=...), so views can link to
// each other (a finished job -> its render) and a reload keeps the selection.
import React, { createContext, useContext } from 'react';
import { navigate } from 'gatsby';
import { DASHBOARD_PATH } from '../../routes';

export const dashboardUrl = (view, id) => {
    const query = new URLSearchParams({ view });
    if (id != null && id !== '') query.set('id', id);
    return `${DASHBOARD_PATH}?${query}`;
};

const DashboardContext = createContext({ view: null, page: null, selectedId: null, open: () => {} });

/** `resolvePage(view)` -> the menu entry of the view ({ label, section, lead, component }). */
export function DashboardProvider({ location, defaultView, resolvePage = () => null, children }) {
    const query = new URLSearchParams(location?.search || '');
    const page = resolvePage(query.get('view') || defaultView);
    const view = page?.view || query.get('view') || defaultView;
    const value = {
        view,
        page,
        selectedId: query.get('id'),
        /** Show `targetView` (and select `id`); same view -> replace the history entry. */
        open: (targetView, id = null) => navigate(dashboardUrl(targetView, id), { replace: targetView === view }),
    };
    return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export const useDashboard = () => useContext(DashboardContext);

/** selectedId of the current view and a setter for it. */
export function useSelection() {
    const { view, selectedId, open } = useDashboard();
    return [selectedId, (id) => open(view, id)];
}
