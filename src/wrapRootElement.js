// Shared by gatsby-browser.js and gatsby-ssr.js: the Redux store around every page.
import React from 'react';
import { Provider } from 'react-redux';
import { store } from './redux/store';

export const wrapRootElement = ({ element }) => <Provider store={store}>{element}</Provider>;
