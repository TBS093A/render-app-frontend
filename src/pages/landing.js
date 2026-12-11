import React from 'react';
import { Link } from 'gatsby';
import UserRegisterForm from '../components/forms/user_auth/userRegister';
import { PublicLayout } from '../components/PublicLayout';
import { Cube } from '../components/brand/Cube';
import { LOGIN_PAGE } from '../routes';

const PROMISES = [
    { icon: 'fa-handshake', title: 'Guaranteed', text: 'We only win if you win. You do not carry all the risk - we share it.' },
    { icon: 'fa-bullseye', title: 'Results', text: 'Our first priority is your result: checked on a second node before you pay for it.' },
    { icon: 'fa-map-marker-alt', title: 'Local', text: 'Nodes close to you and your data, with sites and pools you choose.' },
    { icon: 'fa-cubes', title: 'Specialized', text: 'Blender, diffusers, vLLM and batch inference ready to run - no environment to build.' },
];

const LandingPage = () => (
    <PublicLayout>
        <div className="landing">
            <section className="landing__hero">
                <div>
                    <p className="landing__eyebrow">Affordable. Efficient. Accessible.</p>
                    <h1>
                        GPU power,
                        <br />
                        <em>guaranteed.</em>
                    </h1>
                    <p className="landing__lead">
                        Minimize your expenses without compromising on quality. XGPU is built for people who need top-tier
                        rendering and AI compute <strong>without the top-tier investment.</strong>
                    </p>
                    <div className="xg-btn-row">
                        <a href="#signup" className="xg-btn">
                            Get a demo
                        </a>
                        <Link to={LOGIN_PAGE} className="xg-btn xg-btn--secondary">
                            Sign in
                        </Link>
                    </div>
                </div>
                <div className="landing__visual">
                    <Cube size={240} padded />
                </div>
            </section>

            <section className="landing__section">
                <h2>GPU is important…</h2>
                <p>
                    …but GPU servers are expensive, configuring and running them takes too long, and all of it needs a lot of
                    extra knowledge. We offer a ready solution: boost the GPU power for your 3D and AI work without overpaying
                    for servers and without overtime on environments.
                </p>
            </section>

            <section className="landing__section">
                <h2>“OK… so what makes you different?”</h2>
                <div className="landing__features">
                    {PROMISES.map(({ icon, title, text }) => (
                        <article key={title} className="xg-card xg-card--accent">
                            <i className={`fas ${icon}`} aria-hidden="true" />
                            <h3>{title}</h3>
                            <p>{text}</p>
                        </article>
                    ))}
                </div>
            </section>

            <section className="landing__section landing__signup" id="signup">
                <div>
                    <h2>Start in a minute</h2>
                    <p>Create an account, register a node or use the shared pool, and submit your first job.</p>
                </div>
                <div className="auth-layout__card">
                    <UserRegisterForm />
                </div>
            </section>
        </div>
    </PublicLayout>
);

export const Head = () => <title>XGPU · GPU compute, shared</title>;

export default LandingPage;
