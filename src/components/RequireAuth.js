import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { navigate } from 'gatsby';
import { session } from '../services';
import { loadCurrentUser, selectCurrentUser } from '../redux/authSlice';
import { LOGIN_PAGE } from '../routes';

/** Renders children for a signed-in user; otherwise goes to the login page. */
export function RequireAuth({ children }) {
    const dispatch = useDispatch();
    const user = useSelector(selectCurrentUser);

    useEffect(() => {
        if (!session.isAuthenticated()) navigate(LOGIN_PAGE, { replace: true });
        else if (!user) dispatch(loadCurrentUser());
    }, [dispatch, user]);

    // Nothing is rendered during the static build (no cookie there) or before /users/me answers.
    return user ? children : null;
}

export default RequireAuth;
