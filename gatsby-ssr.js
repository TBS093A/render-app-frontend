import React from 'react';

export { wrapRootElement } from './src/wrapRootElement';

export const onRenderBody = ({ setHeadComponents, setHtmlAttributes }) => {
    setHtmlAttributes({ lang: 'en' });
    setHeadComponents([
        <link key="favicon" rel="icon" type="image/png" href="/favicon.png" />,
        <meta key="theme-color" name="theme-color" content="#242b2f" />,
    ]);
};
