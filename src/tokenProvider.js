import { execFileSync } from 'node:child_process';

export const KEYRING_SERVICE = 'discord-ticket-bot';
export const KEYRING_KEY = 'DISCORD_TOKEN';

export function resolveDiscordToken({
  env = process.env,
  execFileSyncFn = execFileSync,
} = {}) {
  const fromEnv = typeof env?.DISCORD_TOKEN === 'string' ? env.DISCORD_TOKEN.trim() : '';
  if (fromEnv) {
    return fromEnv;
  }

  try {
    const out = execFileSyncFn(
      'secret-tool',
      ['lookup', 'service', KEYRING_SERVICE, 'key', KEYRING_KEY],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 },
    );
    return typeof out === 'string' ? out.trim() : '';
  } catch {
    return '';
  }
}
