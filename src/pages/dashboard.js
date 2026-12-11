import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { navigate } from 'gatsby';

import RequireAuth from '../components/RequireAuth';
import { Brand } from '../components/brand/Cube';
import { Badge, PageHeader } from '../components/ui';
import { DashboardProvider, useDashboard } from '../components/dashboard/DashboardContext';
import { DEFAULT_VIEW, MENU, pageOf } from '../components/dashboard/menu';
import { logout, selectCurrentUser } from '../redux/authSlice';
import { DASHBOARD_PATH, LOGIN_PAGE } from '../routes';

function SideNav({ onNavigate }) {
    const { view, open } = useDashboard();
    return (
        <nav id="app-nav" className="app-sidebar xg-nav" aria-label="Dashboard">
            {MENU.map(({ section, items }) => (
                <React.Fragment key={section}>
                    <div className="xg-nav__section">{section}</div>
                    {items.map((item) => (
                        <button
                            key={item.view}
                            type="button"
                            className="xg-nav__item"
                            aria-current={item.view === view ? 'page' : undefined}
                            onClick={() => {
                                open(item.view);
                                onNavigate();
                            }}
                        >
                            <i className={`fas ${item.icon}`} aria-hidden="true" />
                            <span className="xg-nav__label">{item.label}</span>
                        </button>
                    ))}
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
                <div className="app-main__inner">
                    <PageHeader eyebrow={page.section} title={page.label} lead={page.lead} />
                    <View key={view} />
                </div>
            </main>
        </div>
    );
}

const DashboardPage = ({ location }) => (
    <RequireAuth>
        <DashboardProvider location={location} defaultView={DEFAULT_VIEW} resolvePage={pageOf}>
            <Dashboard />
        </DashboardProvider>
    </RequireAuth>
);

export const Head = () => <title>Dashboard · XGPU</title>;

export default DashboardPage;
