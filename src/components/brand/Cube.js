// The rotating XGPU cube - the signature of the brand, any size (design/_primitives.scss .xg-cube).
import React from 'react';
import { Link } from 'gatsby';

const FACES = ['front', 'back', 'right', 'left', 'top', 'bottom'];

/** `padded`: reserve the room the spinning corners sweep (big cubes next to text). */
export function Cube({ size = 30, padded = false }) {
    return (
        <span className={`xg-cube-scene${padded ? ' xg-cube-scene--padded' : ''}`} style={{ '--xg-cube-size': `${size}px` }} aria-hidden="true">
            <span className="xg-cube">
                {FACES.map((face) => (
                    <span key={face} className={`xg-cube__face xg-cube__face--${face}`} />
                ))}
            </span>
        </span>
    );
}

/** Cube + XGPU wordmark, a link home. */
export function Brand({ to = '/', size = 28, sub }) {
    return (
        <Link to={to} className="xg-brand" aria-label="XGPU home">
            <Cube size={size} />
            <span>
                <span className="xg-brand__name">XGPU</span>
                {sub && <span className="xg-brand__sub">{sub}</span>}
            </span>
        </Link>
    );
}

export default Cube;
