// Express authentication middleware verifying Supabase JWTs and server-side roles from profiles.

import type { NextFunction, Request, Response } from 'express';
import type { Profile, UserRole } from '../../src/types/database';
import { getSupabaseAdmin, getSupabaseUserClient } from '../lib/supabase/server';

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    email: string;
    accessToken: string;
    profile: Profile;
  };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

async function resolveUser(token: string) {
  const admin = getSupabaseAdmin();
  const userClient = getSupabaseUserClient(token);
  const verifier = admin ?? userClient;
  if (!verifier) return { error: 'Supabase is not configured on the server.', status: 503 as const };

  const { data: userData, error: userErr } = await verifier.auth.getUser(token);
  if (userErr || !userData.user) {
    return { error: 'Invalid or expired session token.', status: 401 as const };
  }

  const profileClient = admin ?? userClient!;
  const { data: profile, error: profErr } = await profileClient
    .from('profiles')
    .select('*')
    .eq('id', userData.user.id)
    .single();

  if (profErr || !profile) {
    return { error: 'User profile could not be verified.', status: 403 as const };
  }

  return {
    user: {
      id: userData.user.id,
      email: userData.user.email ?? '',
      accessToken: token,
      profile: profile as Profile,
    },
  };
}

export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) return next();
  const result = await resolveUser(token);
  if ('user' in result && result.user?.profile.account_status === 'active') {
    req.authUser = result.user;
  }
  return next();
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const result = await resolveUser(token);
  if (!('user' in result) || !result.user) {
    return res.status(result.status ?? 401).json({ error: result.error ?? 'Authentication failed.' });
  }
  if (result.user.profile.account_status !== 'active') {
    return res.status(403).json({ error: 'Your account is not active. Please contact an administrator.' });
  }
  req.authUser = result.user;
  return next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const profile = req.authUser?.profile;
    if (!profile) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(profile.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    if (profile.role === 'officer' && !allowedRoles.includes('citizen')) {
      if (!profile.officer_verified || !profile.department_id) {
        return res.status(403).json({
          error: 'Your officer account has not been verified or assigned to a department yet.',
        });
      }
    }
    return next();
  };
}
