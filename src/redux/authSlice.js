import { createSlice } from '@reduxjs/toolkit';
import { auth, session, users } from '../services';
import { apiThunk } from './apiThunk';

export const login = apiThunk('auth/login', async ({ username, password }) => {
    session.clear();
    session.setToken(await auth.login(username, password));
    return users.me();
});

export const register = apiThunk('auth/register', async ({ login: userLogin, email, password }, { dispatch }) => {
    await auth.register({ login: userLogin, email, password });
    return dispatch(login({ username: userLogin, password })).unwrap();
});

export const loadCurrentUser = apiThunk('auth/loadCurrentUser', () => users.me());

export const logout = apiThunk('auth/logout', async ({ allDevices = false } = {}) => {
    try {
        await auth.logout({ allDevices });
    } finally {
        session.clear();
    }
});

export const updateMe = apiThunk('auth/updateMe', async (changes) => {
    await users.updateMe(changes);
    return users.me();
});

export const deleteMe = apiThunk('auth/deleteMe', async (password) => {
    await users.deleteMe(password);
    session.clear();
});

const signedOut = (state) => {
    state.user = null;
};

const authSlice = createSlice({
    name: 'auth',
    initialState: { user: null },
    reducers: {
        /** The API answered 401 to an authenticated request (token expired or revoked). */
        sessionExpired: signedOut,
    },
    extraReducers: (builder) => {
        builder
            .addCase(login.fulfilled, (state, { payload }) => {
                state.user = payload;
            })
            .addCase(loadCurrentUser.fulfilled, (state, { payload }) => {
                state.user = payload;
            })
            .addCase(updateMe.fulfilled, (state, { payload }) => {
                state.user = payload;
            })
            .addCase(logout.fulfilled, signedOut)
            .addCase(logout.rejected, signedOut)
            .addCase(deleteMe.fulfilled, signedOut);
    },
});

export const { sessionExpired } = authSlice.actions;
export const selectCurrentUser = (state) => state.auth.user;
export default authSlice.reducer;
