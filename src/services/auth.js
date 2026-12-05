import client, { data } from './client';

export const auth = {
    /** OAuth2 password form -> access token. */
    login: (username, password) =>
        client
            .post('/token', new URLSearchParams({ username, password }))
            .then(data)
            .then((body) => body.access_token),

    register: ({ login, email, password }) => client.post('/register', { login, email, password }).then(data),

    logout: ({ allDevices = false } = {}) =>
        client.post('/logout', null, { params: allDevices ? { all_devices: true } : undefined }).then(data),
};
