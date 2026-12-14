import { configureStore } from '@reduxjs/toolkit';

export const store = configureStore({
  reducer: {
    _app: (state = { initialized: true }) => state,
  },
});
