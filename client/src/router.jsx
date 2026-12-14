import { createBrowserRouter } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';

export const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <HomePage />,
    },
  ],
  { basename: import.meta.env.BASE_URL }
);
