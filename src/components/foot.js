import React from 'react';
import { Link } from 'gatsby';
import { Brand } from './brand/Cube';
import { DASHBOARD_PATH, LOGIN_PAGE, REGISTER_PAGE } from '../routes';

const COLUMNS = [
    {
        title: 'Platform',
        links: [
            { label: 'Dashboard', to: DASHBOARD_PATH },
            { label: 'Sign in', to: LOGIN_PAGE },
            { label: 'Sign up', to: REGISTER_PAGE },
        ],
    },
    {
        title: 'Workloads',
        links: [
            { label: '3D rendering', to: `${DASHBOARD_PATH}?view=renders` },
            { label: 'AI inference', to: `${DASHBOARD_PATH}?view=serving` },
            { label: 'Synthetic data', to: `${DASHBOARD_PATH}?view=datasets` },
        ],
    },
    {
        title: 'Company',
        links: [
            { label: 'About us', to: '/' },
            { label: 'Contact', to: '/' },
        ],
    },
];

/** Footer of the public pages. */
const FootComponent = () => (
    <footer className="site-footer">
        <div className="site-footer__grid">
            <div>
                <Brand size={24} />
                <p className="site-footer__tagline">GPU nodes of many owners as one pool: render, train and serve without running servers.</p>
            </div>
            {COLUMNS.map(({ title, links }) => (
                <nav key={title} aria-label={title}>
                    <h4>{title}</h4>
                    <ul>
                        {links.map((link) => (
                            <li key={link.label}>
                                <Link to={link.to}>{link.label}</Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            ))}
        </div>
        <div className="site-footer__bottom">&copy; {new Date().getFullYear()} FehuDev. All rights reserved.</div>
    </footer>
);

export default FootComponent;
