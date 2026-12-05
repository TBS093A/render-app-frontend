import client, { data } from './client';

export const users = {
    me: () => client.get('/users/me').then(data),

    /** { email?, old_password?, new_password? } - the backend asks for old_password for both changes. */
    updateMe: (changes) => client.put('/users/me', changes).then(data),

    deleteMe: (password) => client.delete('/users/me', { data: { password } }).then(data),
};
