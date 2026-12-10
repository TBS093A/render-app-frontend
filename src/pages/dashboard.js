import React from 'react';
import { useDispatch } from 'react-redux';
import { navigate } from 'gatsby';

import '../styles/general.scss';

import NavBarComponent from '../components/navbar.js';
import FootComponent from '../components/foot.js';
import RequireAuth from '../components/RequireAuth';
import { DashboardProvider, useDashboard } from '../components/dashboard/DashboardContext';
import ServersDashboard from '../components/dashboard/views/ServersView';
import ThreeDModelsDashboard from '../components/dashboard/views/Models3dView';
import RendersDashboard from '../components/dashboard/views/RendersView';
import JobsDashboard from '../components/dashboard/views/jobs/JobsView';
import SweepsDashboard from '../components/dashboard/views/sweeps/SweepsView';
import AIModelsDashboard from '../components/dashboard/views/AiModelsView';
import DatasetsDashboard from '../components/dashboard/views/DatasetsView';
import GroupsDashboard from '../components/dashboard/views/GroupsView';
import CreditsDashboard from '../components/dashboard/views/CreditsView';
import PluginsDashboard from '../components/dashboard/views/plugins/PluginsView';
import UserSettingsDashboard from '../components/dashboard/views/UserSettingsView';
import { logout } from '../redux/authSlice';
import { LOGIN_PAGE } from '../routes';

const ICON_SIZE = 'fa-2x';
const DEFAULT_VIEW = '3d-models';

// The menu and the views in one table: view key (URL ?view=), icon, label, component.
const MENU = [
    {
        section: 'Servers',
        items: [
            { view: 'servers', icon: 'fa-server', label: 'GPU Nodes', component: ServersDashboard },
            { view: 'plugins', icon: 'fa-plug', label: 'Plugins & Ops', component: PluginsDashboard },
        ],
    },
    {
        section: '3D Stuff',
        items: [
            { view: '3d-models', icon: 'fa-cube', label: '3D Models', component: ThreeDModelsDashboard },
            { view: 'jobs', icon: 'fa-tasks', label: 'Jobs', component: JobsDashboard },
            { view: 'sweeps', icon: 'fa-sliders-h', label: 'Sweeps', component: SweepsDashboard },
            { view: 'renders', icon: 'fa-paint-brush', label: '3D Rendering', component: RendersDashboard },
        ],
    },
    {
        section: 'AI Stuff',
        items: [
            { view: 'ai-models', icon: 'fa-robot', label: 'AI Models', component: AIModelsDashboard },
            { view: 'datasets', icon: 'fa-database', label: 'Datasets', component: DatasetsDashboard },
        ],
    },
    {
        section: 'User',
        items: [
            { view: 'groups', icon: 'fa-users', label: 'Groups', component: GroupsDashboard },
            { view: 'credits', icon: 'fa-coins', label: 'Credits', component: CreditsDashboard },
            { view: 'settings', icon: 'fa-user-cog', label: 'Settings', component: UserSettingsDashboard },
        ],
    },
];

const VIEWS = Object.fromEntries(MENU.flatMap(({ items }) => items).map((item) => [item.view, item.component]));

function Dashboard() {
    const dispatch = useDispatch();
    const { view, open } = useDashboard();
    const View = VIEWS[view] || VIEWS[DEFAULT_VIEW];

    const handleLogout = async () => {
        await dispatch(logout());
        navigate(LOGIN_PAGE);
    };

    return (
        <div className="dashboard-container" style={{ display: 'flex' }}>
            <main className="dashboard-content">
                <View key={view} />
            </main>
            <main className="large-menu-content">
                {MENU.map(({ section, items }) => (
                    <React.Fragment key={section}>
                        <p>{section}</p>
                        <ol>
                            {items.map((item) => (
                                <li key={item.view} className={item.view === view ? 'active' : ''} onClick={() => open(item.view)}>
                                    <i className={`fas ${ICON_SIZE} ${item.icon}`}></i>
                                    <p>{item.label}</p>
                                </li>
                            ))}
                            {section === 'User' && (
                                <li onClick={handleLogout}>
                                    <i className={`fas ${ICON_SIZE} fa-sign-out-alt`}></i>
                                    <p>Log Out</p>
                                </li>
                            )}
                        </ol>
                    </React.Fragment>
                ))}
            </main>
        </div>
    );
}

const DashboardPage = ({ location }) => (
    <>
        <NavBarComponent />
        <RequireAuth>
            <DashboardProvider location={location} defaultView={DEFAULT_VIEW}>
                <Dashboard />
            </DashboardProvider>
        </RequireAuth>
        <FootComponent />
    </>
);

export default DashboardPage;
