// The only place that knows where the user token lives (a first-party cookie).
import Cookies from 'js-cookie';

const TOKEN_COOKIE = 'xgpu_token';
const TOKEN_DAYS = 1;

const isBrowser = typeof document !== 'undefined';

export const session = {
    getToken() {
        return isBrowser ? Cookies.get(TOKEN_COOKIE) || null : null;
    },

    setToken(token) {
        Cookies.set(TOKEN_COOKIE, token, {
            expires: TOKEN_DAYS,
            sameSite: 'strict',
            secure: window.location.protocol === 'https:',
            path: '/',
        });
    },

    clear() {
        if (isBrowser) Cookies.remove(TOKEN_COOKIE, { path: '/' });
    },

    isAuthenticated() {
        return Boolean(this.getToken());
    },
};
