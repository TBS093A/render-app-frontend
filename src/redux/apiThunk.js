import { createAsyncThunk } from '@reduxjs/toolkit';
import { apiErrorMessage } from '../services';

/** createAsyncThunk whose rejection payload is always a readable API error message. */
export const apiThunk = (type, call) =>
    createAsyncThunk(type, async (arg, thunkApi) => {
        try {
            return await call(arg, thunkApi);
        } catch (error) {
            return thunkApi.rejectWithValue(apiErrorMessage(error));
        }
    });
