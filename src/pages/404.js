import React from 'react';
import { Link } from 'gatsby';
import { PublicLayout } from '../components/PublicLayout';
import { Cube } from '../components/brand/Cube';

const NotFoundPage = () => (
    <PublicLayout>
        <div className="landing">
            <section className="landing__hero">
                <div>
                    <p className="landing__eyebrow">Error 404</p>
                    <h1>Page not found</h1>
                    <p className="landing__lead">The page you are looking for does not exist or has moved.</p>
                    <Link to="/" className="xg-btn">
                        Back to the home page
                    </Link>
                </div>
                <div className="landing__visual">
                    <Cube size={180} padded />
                </div>
            </section>
        </div>
    </PublicLayout>
);

export const Head = () => <title>Not found · XGPU</title>;

export default NotFoundPage;
