import React from 'react';

export { wrapRootElement } from './src/wrapRootElement';

export const onRenderBody = ({ setHeadComponents }) => {
    setHeadComponents([<link key="favicon" rel="icon" type="image/png" href="/favicon.png" />]);
};
