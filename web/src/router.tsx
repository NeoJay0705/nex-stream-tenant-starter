import { createBrowserRouter } from 'react-router';
import { RequireAuth, RequireCreator, RequireOperator } from './auth/guards';
import { Layout } from './components/Layout';
import { Admin } from './pages/Admin';
import { ChannelRoute } from './pages/Channel';
import { Creator } from './pages/Creator';
import { ForgotPassword } from './pages/ForgotPassword';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { NotFound } from './pages/NotFound';
import { ReplayRoute } from './pages/Replay';
import { ResetPassword } from './pages/ResetPassword';
import { Search } from './pages/Search';
import { Settings } from './pages/Settings';
import { Signup } from './pages/Signup';
import { VerifyEmail } from './pages/VerifyEmail';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      // Static routes outrank the dynamic one; `/:atHandle` itself rejects handles without `@`.
      { path: ':atHandle', element: <ChannelRoute /> },
      { path: ':atHandle/replays/:id', element: <ReplayRoute /> },
      { path: 'search', element: <Search /> },
      { path: 'signup', element: <Signup /> },
      { path: 'login', element: <Login /> },
      { path: 'verify-email', element: <VerifyEmail /> },
      { path: 'forgot-password', element: <ForgotPassword /> },
      { path: 'reset-password', element: <ResetPassword /> },
      { path: 'settings', element: <RequireAuth>{(me) => <Settings me={me} />}</RequireAuth> },
      {
        path: 'creator/*',
        element: <RequireCreator>{(me) => <Creator me={me} />}</RequireCreator>,
      },
      {
        path: 'admin/*',
        element: (
          <RequireOperator>
            <Admin />
          </RequireOperator>
        ),
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
