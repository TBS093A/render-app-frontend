// The app calls the backend under the relative /api prefix. In the container nginx proxies it
// (nginx/default.conf.template); in `gatsby develop` this middleware does the same.
const { createProxyMiddleware } = require('http-proxy-middleware');

const DEV_BACKEND = process.env.XGPU_BACKEND_UPSTREAM || 'http://localhost:9090';

module.exports = {
    siteMetadata: {
        title: 'work_front',
    },
    plugins: ['gatsby-plugin-sass'],
    developMiddleware: (app) => {
        app.use(
            createProxyMiddleware({
                target: DEV_BACKEND,
                pathFilter: '/api',
                pathRewrite: { '^/api': '' },
                changeOrigin: true,
                ws: true, // live job events
            }),
        );
    },
};
