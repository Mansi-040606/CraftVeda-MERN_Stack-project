import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import './index.css';
import App from './App.jsx';

// WHERE USED: app entry — Vite index.html loads this module first.
// HOW USED: mounts App on #root wrapped in StrictMode, router, Google OAuth,
// auth and cart providers so every page has routing + session state available.
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

// HOW USED: Google OAuth client id from .env; empty string keeps the
// "Continue with Google" button hidden while the provider stays mounted.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <GoogleOAuthProvider clientId={googleClientId}>
        <AuthProvider>
          {/* HOW USED: CartProvider sits inside AuthProvider to read the logged-in user. */}
          <CartProvider>
            <App />
          </CartProvider>
        </AuthProvider>
      </GoogleOAuthProvider>
    </BrowserRouter>
  </StrictMode>
);
