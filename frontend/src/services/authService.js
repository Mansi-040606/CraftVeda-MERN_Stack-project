import api, { multipart } from './api';

// WHERE USED: AuthContext, ForgotPassword, Profile, Header (avatar).
// HOW USED: axios wrappers for register/login/OTP/profile/password/avatar.
export const authService = {
  // QUERY: main — register a new account (AuthContext).
  register: (data) => api.post('/auth/register', data),

  // QUERY: main — email/password sign-in (AuthContext).
  login: (data) => api.post('/auth/login', data),

  // QUERY: main — Google sign-in; backend verifies ID token, shape = login.
  loginWithGoogle: (credential) => api.post('/auth/google', { credential }),

  // QUERY: main — step 1: request email OTP for forgot-password.
  forgotPassword: (data) => api.post('/auth/forgot-password', data),

  // QUERY: main — step 2: verify the OTP code.
  verifyOtp: (data) => api.post('/auth/verify-otp', data),

  // QUERY: main — step 3: set a new password after OTP check.
  resetPassword: (data) => api.post('/auth/reset-password', data),

  // QUERY: main — current user profile (AuthContext bootstrap).
  getProfile: () => api.get('/auth/me'),

  // QUERY: main — update profile fields (Profile page).
  updateProfile: (data) => api.put('/auth/profile', data),

  // QUERY: main — change password (Profile page).
  changePassword: (data) => api.put('/auth/password', data),

  // QUERY: main — multipart profile picture upload (Header / Profile).
  uploadAvatar: (file) => {
    const fd = new FormData();
    fd.append('avatar', file);
    return api.post('/auth/avatar', fd, multipart);
  },
};

export default authService;
