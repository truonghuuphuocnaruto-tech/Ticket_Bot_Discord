import 'dotenv/config';
import { Client, Events, GatewayIntentBits } from 'discord.js';
import { createConfigStore } from './configStore.js';
import { buildInviteUrl, deployCommands } from './deploy-commands.js';
import { createHandlers } from './handlers.js';
import { resolveDiscordToken } from './tokenProvider.js';

const token = resolveDiscordToken();
const guildId = process.env.GUILD_ID;

if (!token) {
  console.error('❌ Thiếu DISCORD_TOKEN trong biến môi trường, file .env hoặc GNOME Keyring.');
  process.exit(1);
}

const store = createConfigStore();
const handleInteraction = createHandlers({ store });

let activeClient = null;
let shuttingDown = false;

function handleShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`🛑 Nhận tín hiệu ${signal}, đang dừng bot gọn gàng...`);
  try {
    activeClient?.destroy();
  } finally {
    process.exit(0);
  }
}

process.once('SIGTERM', () => handleShutdown('SIGTERM'));
process.once('SIGINT', () => handleShutdown('SIGINT'));

function startBot(withMessageContent = true) {
  const intents = withMessageContent
    ? [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
      ]
    : [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages];

  const client = new Client({ intents });
  activeClient = client;

  client.once(Events.ClientReady, async (readyClient) => {
    const clientId = process.env.CLIENT_ID || readyClient.user.id;
    console.log(`✅ Bot đã online: ${readyClient.user.tag} (${clientId})`);
    if (!withMessageContent) {
      console.log(
        'ℹ️ Đang chạy ở chế độ không cần Message Content Intent (bật trong Developer Portal nếu muốn transcript lưu cả tin nhắn chữ của thành viên).',
      );
    }
    console.log(`🔗 Link mời bot vào server: ${buildInviteUrl(clientId)}`);

    const guildIds = guildId
      ? [guildId]
      : [...readyClient.guilds.cache.keys()];

    try {
      if (guildIds.length > 0) {
        const res = await deployCommands({ token, clientId, guildIds });
        console.log(`✅ Đã đồng bộ ${res.count} slash commands cho ${res.guildIds.length} server.`);
      } else {
        const res = await deployCommands({ token, clientId });
        console.log(`✅ Đã đồng bộ ${res.count} slash commands (global).`);
      }
    } catch (err) {
      console.error('⚠️ Không thể tự động đồng bộ slash commands:', err.message);
    }
  });

  client.on(Events.GuildCreate, async (guild) => {
    const clientId = process.env.CLIENT_ID || client.user?.id;
    if (!clientId) return;
    try {
      await deployCommands({ token, clientId, guildIds: [guild.id] });
      console.log(`✅ Đã đồng bộ slash commands cho server mới: ${guild.name} (${guild.id})`);
    } catch (err) {
      console.error(`⚠️ Lỗi đồng bộ lệnh cho server ${guild.id}:`, err.message);
    }
  });

  client.on(Events.InteractionCreate, handleInteraction);

  client.on(Events.ChannelDelete, (channel) => {
    if (store.getTicket(channel.id)) {
      store.deleteTicket(channel.id);
    }
  });

  client.on(Events.Error, (err) => {
    console.error('⚠️ Discord client error:', err.message);
  });

  client.login(token).catch((err) => {
    if (withMessageContent && String(err.message).includes('Used disallowed intents')) {
      client.destroy();
      startBot(false);
      return;
    }
    console.error('❌ Đăng nhập thất bại:', err.message);
    process.exit(1);
  });
}

startBot(true);
