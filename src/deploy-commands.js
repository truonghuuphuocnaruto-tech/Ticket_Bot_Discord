import 'dotenv/config';
import { PermissionFlagsBits, PermissionsBitField, REST, Routes } from 'discord.js';
import { pathToFileURL } from 'node:url';
import { buildCommandDefinitions } from './commands.js';

export const BOT_PERMISSIONS = [
  PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.EmbedLinks,
  PermissionFlagsBits.AttachFiles,
  PermissionFlagsBits.ReadMessageHistory,
];

export function buildInviteUrl(clientId) {
  const bitfield = new PermissionsBitField(BOT_PERMISSIONS).bitfield.toString();
  const params = new URLSearchParams({
    client_id: String(clientId),
    permissions: bitfield,
    scope: 'bot applications.commands',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export async function deployCommands({
  token = process.env.DISCORD_TOKEN,
  clientId = process.env.CLIENT_ID,
  guildId = process.env.GUILD_ID,
  guildIds = [],
} = {}) {
  if (!token || !clientId) {
    throw new Error('Thiếu DISCORD_TOKEN hoặc CLIENT_ID');
  }

  const rest = new REST({ version: '10' }).setToken(token);
  const body = buildCommandDefinitions();

  const targets = new Set(guildIds.filter(Boolean));
  if (guildId) targets.add(guildId);

  if (targets.size > 0) {
    for (const id of targets) {
      await rest.put(Routes.applicationGuildCommands(clientId, id), { body });
    }
    return { scope: 'guild', guildIds: [...targets], count: body.length };
  }

  await rest.put(Routes.applicationCommands(clientId), { body });
  return { scope: 'global', guildIds: [], count: body.length };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  deployCommands()
    .then((res) => {
      console.log(
        `✅ Đã đăng ký ${res.count} lệnh slash (${res.scope === 'guild' ? `server: ${res.guildIds.join(', ')}` : 'global'}).`,
      );
    })
    .catch((err) => {
      console.error('❌ Lỗi đăng ký lệnh:', err.message);
      process.exit(1);
    });
}
