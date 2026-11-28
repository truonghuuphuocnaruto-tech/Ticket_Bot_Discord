import { AttachmentBuilder } from 'discord.js';

export function formatMessagesAsTranscript(messages, meta = {}) {
  const header = [
    '========================================',
    `TICKET TRANSCRIPT: #${meta.channelName || 'unknown'}`,
    `Loại: ${meta.type || 'unknown'}`,
    `Người mở: ${meta.ownerTag || meta.userId || 'unknown'}`,
    `Thời gian xuất: ${new Date().toISOString()}`,
    '========================================',
    '',
  ];

  const lines = messages.map((msg) => {
    const time =
      msg.createdAt instanceof Date
        ? msg.createdAt.toISOString()
        : new Date(msg.createdTimestamp || Date.now()).toISOString();
    const author = msg.author?.tag || msg.author?.username || 'Unknown';
    const parts = [];

    if (msg.content) {
      parts.push(msg.content);
    }

    if (Array.isArray(msg.embeds) && msg.embeds.length > 0) {
      for (const embed of msg.embeds) {
        const title = embed.title ? `[Embed: ${embed.title}]` : '[Embed]';
        const desc = embed.description ? ` ${embed.description.replace(/\r?\n/g, ' ')}` : '';
        parts.push(`${title}${desc}`);
      }
    }

    const attachments = msg.attachments
      ? Array.from(typeof msg.attachments.values === 'function' ? msg.attachments.values() : msg.attachments)
      : [];
    for (const file of attachments) {
      parts.push(`[Attachment: ${file.name || 'file'} - ${file.url}]`);
    }

    const body = parts.length > 0 ? parts.join(' | ') : '(không có nội dung)';
    return `[${time}] ${author}: ${body}`;
  });

  return [...header, ...lines, ''].join('\n');
}

export async function generateChannelTranscript(channel, meta = {}, maxMessages = 500) {
  const collected = [];
  let before;

  while (collected.length < maxMessages) {
    const batch = await channel.messages.fetch({
      limit: Math.min(100, maxMessages - collected.length),
      ...(before ? { before } : {}),
    });

    if (batch.size === 0) break;
    for (const msg of batch.values()) {
      collected.push(msg);
    }
    before = batch.last().id;
    if (batch.size < 100) break;
  }

  collected.reverse();

  const text = formatMessagesAsTranscript(collected, {
    channelName: channel.name,
    ...meta,
  });

  const fileName = `transcript-${channel.name || channel.id}.txt`;
  return new AttachmentBuilder(Buffer.from(text, 'utf8'), { name: fileName });
}
