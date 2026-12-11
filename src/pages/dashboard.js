import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { navigate } from 'gatsby';

import RequireAuth from '../components/RequireAuth';
import { Brand } from '../components/brand/Cube';
import { Badge, PageHeader } from '../components/ui';
import { DashboardProvider, useDashboard } from '../components/dashboard/DashboardContext';
import { DEFAULT_VIEW, MENU, pageOf } from '../components/dashboard/menu';
import { PluginUiProvider, usePluginUi } from '../components/dashboard/plugins/PluginUiContext';
import { logout, selectCurrentUser } from '../redux/authSlice';
import { DASHBOARD_PATH, LOGIN_PAGE } from '../routes';

// Plugin sections go before this core section.
const PLUGINS_BEFORE = 'Organization';

function NavSection({ section, items, onOpen, view, plugin, style }) {
    const entries = (
        <>
            <div className="xg-nav__section">
                {plugin && <span className="xg-nav__plugin-dot" aria-hidden="true" />}
                {section}
            </div>
            {items.map((item) => (
                <button
                    key={item.view}
                    type="button"
                    className="xg-nav__item"
                    aria-current={item.view === view ? 'page' : undefined}
                    onClick={() => onOpen(item.view)}
                >
                    <i className={`fas ${item.icon}`} aria-hidden="true" />
                    <span className="xg-nav__label">{item.label}</span>
                </button>
            ))}
        </>
    );
    if (!plugin) return entries;
    return (
        <div className="xg-nav__group xg-nav__group--plugin" style={style} title={`${plugin.name} (plugin)`}>
            {entries}
        </div>
    );
}

function SideNav({ onNavigate }) {
    const { view, open } = useDashboard();
    const { sections: pluginSections } = usePluginUi();
    const onOpen = (target) => {
        open(target);
        onNavigate();
    };
    const pluginNav = pluginSections.map((entry) => (
        <NavSection key={`${entry.plugin.plugin_id}:${entry.section}`} {...entry} view={view} onOpen={onOpen} />
    ));
    return (
        <nav id="app-nav" className="app-sidebar xg-nav" aria-label="Dashboard">
            {MENU.map(({ section, items }) => (
                <React.Fragment key={section}>
                    {section === PLUGINS_BEFORE && pluginNav}
                    <NavSection section={section} items={items} view={view} onOpen={onOpen} />
                </React.Fragment>
            ))}
        </nav>
    );
}

function UserMenu() {
    const dispatch = useDispatch();
    const user = useSelector(selectCurrentUser);
    const handleLogout = async () => {
        await dispatch(logout());
        navigate(LOGIN_PAGE);
    };
    return (
        <>
            <div className="app-user">
                <span className="app-user__avatar" aria-hidden="true">
                    {(user?.login || '?').slice(0, 2)}
                </span>
                <span className="app-user__name">{user?.login}</span>
                {user?.role && user.role !== 'USER' && <Badge tone="info">{user.role}</Badge>}
            </div>
            <button type="button" className="xg-btn xg-btn--ghost app-logout" onClick={handleLogout}>
                <i className="fas fa-right-from-bracket" aria-hidden="true" />
                <span>Log Out</span>
            </button>
        </>
    );
}

function Dashboard() {
    const { view, page } = useDashboard();
    const [navOpen, setNavOpen] = useState(false);
    const View = page.component;

    useEffect(() => {
        document.title = `${page.label} · XGPU`;
    }, [page]);

    return (
        <div className={`app-shell${navOpen ? ' nav-open' : ''}`}>
            <a className="skip-link" href="#main">
                Skip to content
            </a>
            <header className="app-topbar">
                <button
                    type="button"
                    className="xg-btn xg-btn--ghost xg-btn--icon app-topbar__menu"
                    aria-label={navOpen ? 'Close navigation' : 'Open navigation'}
                    aria-expanded={navOpen}
                    aria-controls="app-nav"
                    onClick={() => setNavOpen(!navOpen)}
                >
                    <i className={`fas ${navOpen ? 'fa-xmark' : 'fa-bars'}`} aria-hidden="true" />
                </button>
                <Brand to={DASHBOARD_PATH} sub="Dashboard" />
                <div className="app-topbar__spacer" />
                <UserMenu />
            </header>
            <SideNav onNavigate={() => setNavOpen(false)} />
            <button type="button" className="app-backdrop" aria-label="Close navigation" tabIndex={-1} onClick={() => setNavOpen(false)} />
            <main id="main" className="app-main dashboard-content" tabIndex={-1}>
                <div className={`app-main__inner${page.plugin ? ' plugin-scope' : ''}`} style={page.accentStyle}>
                    <PageHeader
                        eyebrow={page.plugin ? `${page.plugin.name} · ${page.section}` : page.section}
                        title={page.label}
                        lead={page.lead}
                    />
                    <View key={view} />
                </div>
            </main>
        </div>
    );
}

/** Pages of plugin views (plugin:<id>:<page>) come from the plugins' ui, the rest from the menu. */
function DashboardRoot({ location }) {
    const { resolve } = usePluginUi();
    return (
        <DashboardProvider location={location} defaultView={DEFAULT_VIEW} resolvePage={(view) => resolve(view) || pageOf(view)}>
            <Dashboard />
        </DashboardProvider>
    );
}

const DashboardPage = ({ location }) => (
    <RequireAuth>
        <PluginUiProvider>
            <DashboardRoot location={location} />
        </PluginUiProvider>
    </RequireAuth>
);

export const Head = () => <title>Dashboard · XGPU</title>;

export default DashboardPage;
