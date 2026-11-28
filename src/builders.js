import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { formatFormFieldsText } from './configStore.js';

const BUTTON_STYLES = {
  Primary: ButtonStyle.Primary,
  Secondary: ButtonStyle.Secondary,
  Success: ButtonStyle.Success,
  Danger: ButtonStyle.Danger,
};

export function isValidHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolveColor(hex, fallback = 0x5865f2) {
  if (typeof hex === 'number' && Number.isInteger(hex)) return hex;
  if (typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return Number.parseInt(cleaned, 16);
}

export function resolveButtonStyle(name) {
  return BUTTON_STYLES[name] ?? ButtonStyle.Danger;
}

export function formatTemplate(text, vars = {}) {
  return String(text ?? '')
    .replaceAll('{user}', vars.user ?? '')
    .replaceAll('{username}', vars.username ?? '')
    .replaceAll('{ticketId}', vars.ticketId ?? '')
    .replaceAll('{type}', vars.type ?? '');
}

export function sanitizeChannelName(prefix, username, ticketNumber) {
  const safePrefix = String(prefix || 'ticket')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 16) || 'ticket';

  const safeUser = String(username || 'user')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20) || 'user';

  const padded = String(ticketNumber).padStart(4, '0');
  return `${safePrefix}-${safeUser}-${padded}`;
}

export function buildPanelMessage(config, { botAvatarUrl } = {}) {
  const panel = config.panel ?? {};
  const embed = new EmbedBuilder()
    .setColor(resolveColor(panel.color, 0x00e5ff))
    .setTitle(panel.title || 'Open a Ticket')
    .setDescription(panel.description || 'Chọn nút bên dưới để mở ticket.');

  if (panel.authorName) {
    embed.setAuthor({
      name: panel.authorName,
      iconURL: isValidHttpUrl(botAvatarUrl) ? botAvatarUrl : undefined,
    });
  }

  if (Array.isArray(panel.fields) && panel.fields.length > 0) {
    embed.addFields(
      panel.fields.slice(0, 25).map((f) => ({
        name: String(f.name || '\u200b').slice(0, 256),
        value: String(f.value || '\u200b').slice(0, 1024),
        inline: Boolean(f.inline),
      })),
    );
  }

  const thumbUrl = isValidHttpUrl(panel.thumbnailUrl)
    ? panel.thumbnailUrl.trim()
    : panel.useBotAvatar !== false && isValidHttpUrl(botAvatarUrl)
      ? botAvatarUrl
      : '';
  if (thumbUrl) {
    embed.setThumbnail(thumbUrl);
  }

  if (isValidHttpUrl(panel.imageUrl)) {
    embed.setImage(panel.imageUrl.trim());
  }
  if (panel.footerText) {
    embed.setFooter({
      text: panel.footerText,
      iconURL: isValidHttpUrl(botAvatarUrl) ? botAvatarUrl : undefined,
    });
  }

  const row = new ActionRowBuilder();
  for (const typeKey of ['buy', 'support']) {
    const ticketCfg = config.tickets?.[typeKey];
    if (!ticketCfg) continue;
    const button = new ButtonBuilder()
      .setCustomId(`ticket_open:${typeKey}`)
      .setLabel((ticketCfg.label || typeKey).slice(0, 80))
      .setStyle(resolveButtonStyle(ticketCfg.buttonStyle));

    if (ticketCfg.emoji) {
      button.setEmoji(ticketCfg.emoji);
    }
    row.addComponents(button);
  }

  return {
    embeds: [embed],
    components: row.components.length > 0 ? [row] : [],
  };
}

export function buildTicketFormModal(type, ticketCfg) {
  const form = ticketCfg.form ?? {};
  const modal = new ModalBuilder()
    .setCustomId(`ticket_form:${type}`)
    .setTitle((form.title || `Mở ticket ${ticketCfg.label || type}`).slice(0, 45));

  const fields = (form.fields ?? []).slice(0, 5);
  for (let i = 0; i < fields.length; i += 1) {
    const field = fields[i];
    const input = new TextInputBuilder()
      .setCustomId(field.id || `field_${i + 1}`)
      .setLabel((field.label || `Câu hỏi ${i + 1}`).slice(0, 45))
      .setStyle(field.style === 'Paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(field.required !== false);

    if (field.placeholder) {
      input.setPlaceholder(field.placeholder.slice(0, 100));
    }
    if (Number.isInteger(field.maxLength) && field.maxLength > 0) {
      input.setMaxLength(Math.min(field.maxLength, 4000));
    }

    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }

  return modal;
}

export function buildWelcomeEmbed(type, ticketCfg, vars = {}) {
  const welcome = ticketCfg.welcome ?? {};
  const embed = new EmbedBuilder()
    .setColor(resolveColor(welcome.color, 0x5865f2))
    .setTitle(formatTemplate(welcome.title || `Ticket ${ticketCfg.label || type}`, vars).slice(0, 256))
    .setDescription(
      formatTemplate(
        welcome.description || 'Chào {user}, vui lòng mô tả chi tiết yêu cầu của bạn.',
        vars,
      ).slice(0, 4096),
    )
    .setTimestamp();

  if (isValidHttpUrl(welcome.thumbnailUrl)) {
    embed.setThumbnail(welcome.thumbnailUrl.trim());
  }
  if (isValidHttpUrl(welcome.imageUrl)) {
    embed.setImage(welcome.imageUrl.trim());
  }
  if (welcome.footerText) {
    embed.setFooter({ text: formatTemplate(welcome.footerText, vars).slice(0, 2048) });
  }

  return embed;
}

export function buildAnswersEmbed(ticketCfg, answers, user) {
  const embed = new EmbedBuilder()
    .setColor(resolveColor(ticketCfg.welcome?.color, 0x2b2d31))
    .setTitle(`📋 Thông tin ${ticketCfg.label || 'Ticket'}`)
    .setTimestamp();

  if (user) {
    embed.setAuthor({
      name: user.tag || user.username,
      iconURL: typeof user.displayAvatarURL === 'function' ? user.displayAvatarURL() : undefined,
    });
  }

  for (const item of answers) {
    embed.addFields({
      name: String(item.label || 'Thông tin').slice(0, 256),
      value: String(item.value || '*Không nhập*').slice(0, 1024),
      inline: false,
    });
  }

  return embed;
}

export function buildTicketControlRow({ claimedBy = null, closed = false } = {}) {
  if (closed) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('ticket_reopen')
        .setLabel('Mở lại')
        .setEmoji('🔓')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('ticket_transcript')
        .setLabel('Lưu Transcript')
        .setEmoji('📄')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('ticket_delete')
        .setLabel('Xoá kênh')
        .setEmoji('🗑️')
        .setStyle(ButtonStyle.Danger),
    );
  }

  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_claim')
      .setLabel(claimedBy ? 'Huỷ nhận (Claimed)' : 'Nhận xử lý (Claim)')
      .setEmoji('🙋')
      .setStyle(claimedBy ? ButtonStyle.Success : ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('ticket_close')
      .setLabel('Đóng Ticket')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger),
  );
}

export function buildEditWelcomeModal(type, ticketCfg) {
  const welcome = ticketCfg.welcome ?? {};
  const modal = new ModalBuilder()
    .setCustomId(`ticket_edit_welcome:${type}`)
    .setTitle(`Sửa hướng dẫn: ${ticketCfg.label || type}`.slice(0, 45));

  const titleInput = new TextInputBuilder()
    .setCustomId('welcome_title')
    .setLabel('Tiêu đề hướng dẫn')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(200)
    .setValue((welcome.title || '').slice(0, 200));

  const descInput = new TextInputBuilder()
    .setCustomId('welcome_description')
    .setLabel('Nội dung hướng dẫn (hỗ trợ {user})')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(4000)
    .setValue((welcome.description || '').slice(0, 4000));

  const imageInput = new TextInputBuilder()
    .setCustomId('welcome_image')
    .setLabel('Link ảnh minh hoạ / QR (để trống nếu không)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(500)
    .setValue((welcome.imageUrl || '').slice(0, 500));

  const colorInput = new TextInputBuilder()
    .setCustomId('welcome_color')
    .setLabel('Màu viền HEX (VD: #ED4245 hoặc #5865F2)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(7)
    .setValue((welcome.color || '#5865F2').slice(0, 7));

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(descInput),
    new ActionRowBuilder().addComponents(imageInput),
    new ActionRowBuilder().addComponents(colorInput),
  );

  return modal;
}

export function buildEditFormModal(type, ticketCfg) {
  const form = ticketCfg.form ?? {};
  const modal = new ModalBuilder()
    .setCustomId(`ticket_edit_form:${type}`)
    .setTitle(`Sửa form: ${ticketCfg.label || type}`.slice(0, 45));

  const enabledInput = new TextInputBuilder()
    .setCustomId('form_enabled')
    .setLabel('Bật form hỏi trước khi tạo? (on / off)')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(10)
    .setValue(form.enabled === false ? 'off' : 'on');

  const titleInput = new TextInputBuilder()
    .setCustomId('form_title')
    .setLabel('Tiêu đề cửa sổ Form (tối đa 45 ký tự)')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(45)
    .setValue((form.title || `Thông tin ${ticketCfg.label || type}`).slice(0, 45));

  const fieldsInput = new TextInputBuilder()
    .setCustomId('form_fields')
    .setLabel('Câu hỏi (tối đa 5 dòng: Tên|Gợi ý|short|req)')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false)
    .setMaxLength(2000)
    .setPlaceholder('VD: Sản phẩm muốn mua | VD: Gói VIP | short | required')
    .setValue(formatFormFieldsText(form.fields).slice(0, 2000));

  modal.addComponents(
    new ActionRowBuilder().addComponents(enabledInput),
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(fieldsInput),
  );

  return modal;
}

export function buildEditPanelModal(config) {
  const panel = config.panel ?? {};
  const modal = new ModalBuilder()
    .setCustomId('ticket_edit_panel')
    .setTitle('Chỉnh sửa Panel mở Ticket');

  const titleInput = new TextInputBuilder()
    .setCustomId('panel_title')
    .setLabel('Tiêu đề Panel')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(200)
    .setValue((panel.title || '').slice(0, 200));

  const descInput = new TextInputBuilder()
    .setCustomId('panel_description')
    .setLabel('Mô tả Panel')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(4000)
    .setValue((panel.description || '').slice(0, 4000));

  const thumbInput = new TextInputBuilder()
    .setCustomId('panel_thumbnail')
    .setLabel('Link ảnh nhỏ góc phải (Thumbnail URL)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(500)
    .setValue((panel.thumbnailUrl || '').slice(0, 500));

  const imageInput = new TextInputBuilder()
    .setCustomId('panel_image')
    .setLabel('Link ảnh banner lớn (Image URL)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(500)
    .setValue((panel.imageUrl || '').slice(0, 500));

  const footerInput = new TextInputBuilder()
    .setCustomId('panel_footer')
    .setLabel('Dòng chân trang (Footer)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(200)
    .setValue((panel.footerText || '').slice(0, 200));

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(descInput),
    new ActionRowBuilder().addComponents(thumbInput),
    new ActionRowBuilder().addComponents(imageInput),
    new ActionRowBuilder().addComponents(footerInput),
  );

  return modal;
}
