import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { navigate } from 'gatsby';
import { setUnauthorizedHandler } from '../services/client';
import authReducer, { deleteMe, login, logout, sessionExpired } from './authSlice';
import { LOGIN_PAGE } from '../routes';
import { resources } from './resources';

const appReducer = combineReducers({
    auth: authReducer,
    ...Object.fromEntries(Object.values(resources).map((resource) => [resource.name, resource.reducer])),
});

// Data of one user never outlives their session.
const SESSION_BOUNDARIES = [login.pending.type, logout.fulfilled.type, logout.rejected.type, deleteMe.fulfilled.type, sessionExpired.type];

const rootReducer = (state, action) =>
    appReducer(SESSION_BOUNDARIES.includes(action.type) ? undefined : state, action);

export const store = configureStore({ reducer: rootReducer });

setUnauthorizedHandler(() => {
    store.dispatch(sessionExpired());
    if (!window.location.pathname.startsWith('/auth/')) navigate(LOGIN_PAGE);
});
