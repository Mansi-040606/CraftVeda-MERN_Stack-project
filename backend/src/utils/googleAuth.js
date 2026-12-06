import { OAuth2Client } from 'google-auth-library';
import ApiError from './ApiError.js';

// WHERE USED: routes/auth.js — POST /api/auth/google (Google sign-in / sign-up).
// HOW USED: verifies a Google ID token against GOOGLE_CLIENT_ID and returns
// its payload (sub, email, name) so the route can upsert the User document.

// HOW USED: test-only hook (mirrors CLOUDINARY_MOCK) — GOOGLE_TOKEN_MOCK=1
// decodes a base64url JSON payload instead of calling Google. Never set
// outside tests.
const isMock = () => process.env.GOOGLE_TOKEN_MOCK === '1';

let client;
// HOW USED: lazy singleton OAuth2Client for token verification.
const getClient = () => {
  if (!client) client = new OAuth2Client();
  return client;
};

// WHERE USED: routes/auth.js google login handler.
// HOW USED: verifies the ID token (or mock payload) and returns its claims;
// throws 401 ApiError for anything that does not verify against GOOGLE_CLIENT_ID.
export const verifyGoogleCredential = async (credential) => {
  if (isMock()) {
    let payload;
    try {
      payload = JSON.parse(Buffer.from(String(credential), 'base64url').toString('utf8'));
    } catch {
      throw new ApiError(401, 'Invalid Google credential');
    }
    if (!payload || typeof payload !== 'object') {
      throw new ApiError(401, 'Invalid Google credential');
    }
    if (payload.aud && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
      throw new ApiError(401, 'Invalid Google credential');
    }
    return payload;
  }

  try {
    // HOW USED: verify the ID token signature/audience with Google's servers.
    const ticket = await getClient().verifyIdToken({
      idToken: String(credential),
      audience: process.env.GOOGLE_CLIENT_ID
    });
    return ticket.getPayload();
  } catch {
    throw new ApiError(401, 'Invalid Google credential');
  }
};

export default verifyGoogleCredential;
