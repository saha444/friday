import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-github2';
import { ConfigService } from '@nestjs/config';
import type { GitHubProfile } from '../auth.service';

@Injectable()
export class GitHubOAuthStrategy extends PassportStrategy(Strategy, 'github') {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>('GITHUB_CLIENT_ID') || 'dev_placeholder_client_id',
      clientSecret: config.get<string>('GITHUB_CLIENT_SECRET') || 'dev_placeholder_client_secret',
      callbackURL: `${config.get<string>('BACKEND_URL', 'http://localhost:4000')}/api/auth/github/callback`,
      scope: ['user:email', 'read:org'],
    });
  }

  /**
   * Called by Passport after GitHub returns the user profile.
   * We pass the full profile + access token to the controller.
   */
  validate(
    accessToken: string,
    _refreshToken: string,
    profile: {
      id: string;
      username: string;
      displayName: string;
      emails?: Array<{ value: string }>;
      photos?: Array<{ value: string }>;
    },
    done: (error: null, user: GitHubProfile) => void,
  ): void {
    done(null, {
      id: profile.id,
      username: profile.username,
      displayName: profile.displayName,
      emails: profile.emails,
      photos: profile.photos,
      accessToken,
    });
  }
}
