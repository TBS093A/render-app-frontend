import React from 'react';
import { Link } from 'gatsby';
import { Brand } from './brand/Cube';
import { LOGIN_PAGE, REGISTER_PAGE } from '../routes';

/** Top bar of the public pages: the brand and the way in. */
const NavBarComponent = () => (
    <header className="navbar">
        <Brand sub="GPU compute, shared" />
        <nav className="navbar__links" aria-label="Account">
            <Link to={LOGIN_PAGE} className="xg-btn xg-btn--ghost">
                Sign in
            </Link>
            <Link to={REGISTER_PAGE} className="xg-btn">
                Get started
            </Link>
        </nav>
    </header>
);

export default NavBarComponent;
