// Frame of the public pages (landing, sign in, sign up, 404): navigation bar, content, footer.
import React from 'react';
import NavBarComponent from './navbar';
import FootComponent from './foot';
import { Cube } from './brand/Cube';

export function PublicLayout({ children }) {
    return (
        <div className="public-page">
            <a className="skip-link" href="#content">
                Skip to content
            </a>
            <NavBarComponent />
            <main id="content" className="public-main">
                {children}
            </main>
            <FootComponent />
        </div>
    );
}

/** Sign in / sign up: the form card next to the big cube. */
export function AuthLayout({ children }) {
    return (
        <PublicLayout>
            <div className="auth-layout">
                <div className="auth-layout__card">{children}</div>
                <div className="auth-layout__visual">
                    <Cube size={260} padded />
                    <p className="auth-layout__claim">
                        Rendering, training and inference on <strong>GPU nodes you own or share</strong> - one queue, one bill.
                    </p>
                </div>
            </div>
        </PublicLayout>
    );
}

export default PublicLayout;
