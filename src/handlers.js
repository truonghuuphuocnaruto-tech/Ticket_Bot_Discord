import {
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';
import {
  buildAnswersEmbed,
  buildEditFormModal,
  buildEditPanelModal,
  buildEditWelcomeModal,
  buildPanelMessage,
  buildTicketControlRow,
  buildTicketFormModal,
  buildWelcomeEmbed,
  isValidHttpUrl,
  resolveColor,
  sanitizeChannelName,
} from './builders.js';
import { parseFormFieldsText } from './configStore.js';
import { generateChannelTranscript } from './transcript.js';
import { THEME_META, applyServerTheme } from "./themes.js";

export function getEffectiveStaffRoleId(config, type) {
  const ticketCfg = config.tickets?.[type];
  if (ticketCfg?.adminOnly) return '';
  if (ticketCfg?.staffRoleId) return ticketCfg.staffRoleId;
  return config.staffRoleId || '';
}

export function getEffectiveLogChannelId(config, type) {
  return config.tickets?.[type]?.logChannelId || config.logChannelId || '';
}

export function isStaffMember(member, config, type) {
  if (!member) return false;
  if (
    member.permissions?.has(PermissionFlagsBits.Administrator) ||
    member.permissions?.has(PermissionFlagsBits.ManageGuild)
  ) {
    return true;
  }
  const roleId = getEffectiveStaffRoleId(config, type);
  if (!roleId) return false;
  return Boolean(member.roles?.cache?.has(roleId));
}

async function resolveActiveOpenTickets(guild, store, userId, type) {
  const candidates = store.getOpenTicketsForUser(guild.id, userId, type);
  const alive = [];
  for (const ticket of candidates) {
    let exists = guild.channels.cache.has(ticket.channelId);
    if (!exists) {
      try {
        const fetched = await guild.channels.fetch(ticket.channelId);
        exists = Boolean(fetched);
      } catch {
        exists = false;
      }
    }
    if (exists) {
      alive.push(ticket);
    } else {
      store.deleteTicket(ticket.channelId);
    }
  }
  return alive;
}

async function sendTranscriptToLog(guild, config, channel, ticket, actionLabel) {
  const logChannelId = getEffectiveLogChannelId(config, ticket.type);
  if (!logChannelId) return false;
  try {
    const logChannel =
      guild.channels.cache.get(logChannelId) ??
      (await guild.channels.fetch(logChannelId).catch(() => null));
    if (!logChannel || !logChannel.isTextBased()) return false;

    const attachment = await generateChannelTranscript(channel, {
      type: ticket.type,
      userId: ticket.userId,
      ownerTag: ticket.ownerTag,
    });

    const logEmbed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`📄 Transcript — #${channel.name}`)
      .addFields(
        { name: 'Loại', value: ticket.type.toUpperCase(), inline: true },
        { name: 'Người mở', value: `<@${ticket.userId}>`, inline: true },
        { name: 'Trạng thái', value: actionLabel, inline: true },
      )
      .setTimestamp();

    await logChannel.send({ embeds: [logEmbed], files: [attachment] });
    return true;
  } catch (err) {
    console.error('[Transcript] Không thể gửi transcript vào kênh log:', err.message);
    return false;
  }
}

export function createHandlers({ store }) {
  async function createTicketChannel(interaction, type, answers = []) {
    const config = store.getConfig();
    const ticketCfg = store.getTicketTypeConfig(type);
    if (!ticketCfg) {
      await interaction.editReply({ content: 'Loại ticket này không tồn tại trong cấu hình.' });
      return;
    }

    const guild = interaction.guild;
    const maxOpen = Number(config.maxOpenPerType) || 1;
    const activeTickets = await resolveActiveOpenTickets(guild, store, interaction.user.id, type);
    if (activeTickets.length >= maxOpen) {
      const links = activeTickets.map((t) => `<#${t.channelId}>`).join(', ');
      await interaction.editReply({
        content: `Bạn đã mở tối đa **${maxOpen}** ticket **${ticketCfg.label}**: ${links}`,
      });
      return;
    }

    const ticketNumber = store.nextTicketNumber();
    const channelName = sanitizeChannelName(
      ticketCfg.channelPrefix || type,
      interaction.user.username,
      ticketNumber,
    );
    const staffRoleId = getEffectiveStaffRoleId(config, type);

    const permissionOverwrites = [
      {
        id: guild.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
        ],
      },
    ];

    if (guild.members.me) {
      permissionOverwrites.push({
        id: guild.members.me.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
        ],
      });
    }

    if (staffRoleId && guild.roles.cache.has(staffRoleId)) {
      permissionOverwrites.push({
        id: staffRoleId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ManageMessages,
        ],
      });
    }

    const otherType = type === 'buy' ? 'support' : 'buy';
    const otherRoleId = getEffectiveStaffRoleId(config, otherType);
    if (otherRoleId && otherRoleId !== staffRoleId && guild.roles.cache.has(otherRoleId)) {
      permissionOverwrites.push({
        id: otherRoleId,
        deny: [PermissionFlagsBits.ViewChannel],
      });
    }

    let parentId;
    if (ticketCfg.categoryId) {
      const cat =
        guild.channels.cache.get(ticketCfg.categoryId) ??
        (await guild.channels.fetch(ticketCfg.categoryId).catch(() => null));
      if (cat && cat.type === ChannelType.GuildCategory) {
        parentId = cat.id;
      }
    }

    const channel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: parentId,
      topic: `Ticket #${ticketNumber} | ${ticketCfg.label} | User: ${interaction.user.tag} (${interaction.user.id})`,
      permissionOverwrites,
    });

    const welcomeEmbed = buildWelcomeEmbed(type, ticketCfg, {
      user: `<@${interaction.user.id}>`,
      username: interaction.user.username,
      ticketId: String(ticketNumber).padStart(4, '0'),
      type: ticketCfg.label || type,
    });

    const embeds = [welcomeEmbed];
    if (answers.length > 0) {
      embeds.push(buildAnswersEmbed(ticketCfg, answers, interaction.user));
    }

    const mentionParts = [`<@${interaction.user.id}>`];
    if (ticketCfg.pingStaff && staffRoleId && guild.roles.cache.has(staffRoleId)) {
      mentionParts.push(`<@&${staffRoleId}>`);
    }

    const welcomeMsg = await channel.send({
      content: mentionParts.join(' '),
      embeds,
      components: [buildTicketControlRow({ closed: false })],
    });

    store.setTicket(channel.id, {
      id: ticketNumber,
      type,
      guildId: guild.id,
      userId: interaction.user.id,
      ownerTag: interaction.user.tag,
      welcomeMessageId: welcomeMsg.id,
      claimedBy: null,
      closed: false,
      createdAt: Date.now(),
    });

    await interaction.editReply({
      content: `✅ Đã tạo ticket **${ticketCfg.label}** của bạn: <#${channel.id}>`,
    });
  }

  async function handleSlashCommand(interaction) {
    const config = store.getConfig();

    switch (interaction.commandName) {
      case 'ticket-setup': {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const guild = interaction.guild;

        const buyAdminOnly = interaction.options.getBoolean('buy_admin_only') ?? false;
        let buyRole = buyAdminOnly ? null : interaction.options.getRole('buy_role');
        if (!buyAdminOnly && !buyRole) {
          buyRole =
            guild.roles.cache.find((r) => r.name.toLowerCase() === 'buy staff') ??
            (await guild.roles.create({
              name: 'Buy Staff',
              colors: { primaryColor: 0xed4245 },
              reason: 'Auto setup Ticket Bot (Buy)',
            }));
        }

        let supportRole = interaction.options.getRole('support_role');
        if (!supportRole) {
          supportRole =
            guild.roles.cache.find((r) => r.name.toLowerCase() === 'support staff') ??
            (await guild.roles.create({
              name: 'Support Staff',
              colors: { primaryColor: 0x5865f2 },
              reason: 'Auto setup Ticket Bot (Support)',
            }));
        }

        const botMeId = guild.members.me?.id;
        const makeCategoryOverwrites = (allowedRole, deniedRole) => {
          const overwrites = [{ id: guild.id, deny: [PermissionFlagsBits.ViewChannel] }];
          if (botMeId) {
            overwrites.push({
              id: botMeId,
              allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ManageChannels,
                PermissionFlagsBits.ReadMessageHistory,
                PermissionFlagsBits.AttachFiles,
                PermissionFlagsBits.EmbedLinks,
              ],
            });
          }
          if (allowedRole) {
            overwrites.push({
              id: allowedRole.id,
              allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ReadMessageHistory,
              ],
            });
          }
          if (deniedRole && deniedRole.id !== allowedRole?.id) {
            overwrites.push({
              id: deniedRole.id,
              deny: [PermissionFlagsBits.ViewChannel],
            });
          }
          return overwrites;
        };

        const makeLogOverwrites = (allowedRole, deniedRole) => {
          const overwrites = [{ id: guild.id, deny: [PermissionFlagsBits.ViewChannel] }];
          if (botMeId) {
            overwrites.push({
              id: botMeId,
              allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.AttachFiles,
                PermissionFlagsBits.EmbedLinks,
              ],
            });
          }
          if (allowedRole) {
            overwrites.push({
              id: allowedRole.id,
              allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
              deny: [PermissionFlagsBits.SendMessages],
            });
          }
          if (deniedRole && deniedRole.id !== allowedRole?.id) {
            overwrites.push({
              id: deniedRole.id,
              deny: [PermissionFlagsBits.ViewChannel],
            });
          }
          return overwrites;
        };

        const findOrCreateChannel = async (existingId, name, type, permissionOverwrites) => {
          const cache = guild.channels.cache;
          let existing = null;
          if (cache) {
            if (existingId && typeof cache.get === 'function') {
              const byId = cache.get(existingId);
              if (byId && byId.type === type) existing = byId;
            }
            if (!existing && typeof cache.find === 'function') {
              existing = cache.find((c) => c.type === type && c.name === name) ?? null;
            }
          }
          if (existing) {
            if (existing.permissionOverwrites?.set) {
              await existing.permissionOverwrites.set(permissionOverwrites);
            }
            return { channel: existing, created: false };
          }
          const created = await guild.channels.create({ name, type, permissionOverwrites });
          return { channel: created, created: true };
        };

        const { channel: buyCategory } = await findOrCreateChannel(
          config.tickets?.buy?.categoryId,
          '📦・BUY TICKETS',
          ChannelType.GuildCategory,
          makeCategoryOverwrites(buyRole, supportRole),
        );

        const { channel: supportCategory } = await findOrCreateChannel(
          config.tickets?.support?.categoryId,
          '🛠️・SUPPORT TICKETS',
          ChannelType.GuildCategory,
          makeCategoryOverwrites(supportRole, buyRole),
        );

        const { channel: buyLogChannel } = await findOrCreateChannel(
          config.tickets?.buy?.logChannelId,
          'buy-logs',
          ChannelType.GuildText,
          makeLogOverwrites(buyRole, supportRole),
        );

        const { channel: supportLogChannel } = await findOrCreateChannel(
          config.tickets?.support?.logChannelId,
          'support-logs',
          ChannelType.GuildText,
          makeLogOverwrites(supportRole, buyRole),
        );

        const panelOverwrites = [
          {
            id: guild.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
            deny: [PermissionFlagsBits.SendMessages],
          },
        ];
        if (botMeId) {
          panelOverwrites.push({
            id: botMeId,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.EmbedLinks,
            ],
          });
        }

        const { channel: panelChannel, created: panelCreated } = await findOrCreateChannel(
          null,
          'open-ticket',
          ChannelType.GuildText,
          panelOverwrites,
        );

        config.staffRoleId = '';
        config.logChannelId = '';
        if (config.tickets?.buy) {
          config.tickets.buy.staffRoleId = buyRole ? buyRole.id : '';
          config.tickets.buy.adminOnly = buyAdminOnly;
          config.tickets.buy.categoryId = buyCategory.id;
          config.tickets.buy.logChannelId = buyLogChannel.id;
        }
        if (config.tickets?.support) {
          config.tickets.support.staffRoleId = supportRole.id;
          config.tickets.support.adminOnly = false;
          config.tickets.support.categoryId = supportCategory.id;
          config.tickets.support.logChannelId = supportLogChannel.id;
        }
        store.saveConfig(config);

        if (panelCreated) {
          const botAvatarUrl = interaction.client?.user?.displayAvatarURL?.();
          await panelChannel.send(buildPanelMessage(config, { botAvatarUrl }));
        }

        const doneEmbed = new EmbedBuilder()
          .setColor(0x57f287)
          .setTitle('✅ Đã thiết lập xong hệ thống Ticket (phân quyền riêng)!')
          .setDescription(
            [
              `• **Quyền xem Buy (Bán hàng):** ${buyAdminOnly ? '**Chỉ Admin** (ẩn hoàn toàn với Support)' : `<@&${buyRole.id}>`}`,
              `• **Quyền xem Support (Hướng dẫn):** <@&${supportRole.id}> *(không thấy ticket Buy & #buy-logs)*`,
              `• **Kênh Mở Ticket (đã gửi sẵn Panel):** <#${panelChannel.id}>`,
              `• **Category Buy / Log Buy:** <#${buyCategory.id}> / <#${buyLogChannel.id}>`,
              `• **Category Support / Log Support:** <#${supportCategory.id}> / <#${supportLogChannel.id}>`,
              '',
              'Dùng `/ticket-config` để đổi role bất kỳ lúc nào mà không cần tạo lại kênh.',
            ].join('\n'),
          );

        await interaction.editReply({ embeds: [doneEmbed] });
        return;
      }

      case 'ticket-panel': {
        const targetChannel = interaction.options.getChannel('channel') ?? interaction.channel;
        const botAvatarUrl = interaction.client?.user?.displayAvatarURL?.();
        await targetChannel.send(buildPanelMessage(config, { botAvatarUrl }));
        await interaction.reply({
          content: `✅ Đã gửi bảng chọn ticket vào <#${targetChannel.id}>.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      case 'ticket-config': {
        const buyRole = interaction.options.getRole('buy_role');
        const supportRole = interaction.options.getRole('support_role');
        const buyAdminOnly = interaction.options.getBoolean('buy_admin_only');
        const buyLogChannel = interaction.options.getChannel('buy_log_channel');
        const supportLogChannel = interaction.options.getChannel('support_log_channel');
        const buyCategory = interaction.options.getChannel('buy_category');
        const supportCategory = interaction.options.getChannel('support_category');
        const maxOpen = interaction.options.getInteger('max_open');

        let updated = false;
        if (buyRole && config.tickets?.buy) {
          config.tickets.buy.staffRoleId = buyRole.id;
          config.tickets.buy.adminOnly = false;
          config.staffRoleId = '';
          updated = true;
        }
        if (supportRole && config.tickets?.support) {
          config.tickets.support.staffRoleId = supportRole.id;
          config.tickets.support.adminOnly = false;
          config.staffRoleId = '';
          updated = true;
        }
        if (buyAdminOnly !== null && config.tickets?.buy) {
          config.tickets.buy.adminOnly = buyAdminOnly;
          if (buyAdminOnly) {
            config.tickets.buy.staffRoleId = '';
          }
          updated = true;
        }
        if (buyLogChannel && config.tickets?.buy) {
          config.tickets.buy.logChannelId = buyLogChannel.id;
          updated = true;
        }
        if (supportLogChannel && config.tickets?.support) {
          config.tickets.support.logChannelId = supportLogChannel.id;
          updated = true;
        }
        if (buyCategory && config.tickets?.buy) {
          config.tickets.buy.categoryId = buyCategory.id;
          updated = true;
        }
        if (supportCategory && config.tickets?.support) {
          config.tickets.support.categoryId = supportCategory.id;
          updated = true;
        }
        if (maxOpen !== null) {
          config.maxOpenPerType = maxOpen;
          updated = true;
        }

        if (updated) {
          store.saveConfig(config);
        }

        const buyRoleId = getEffectiveStaffRoleId(config, 'buy');
        const supportRoleId = getEffectiveStaffRoleId(config, 'support');
        const buyLogId = getEffectiveLogChannelId(config, 'buy');
        const supportLogId = getEffectiveLogChannelId(config, 'support');

        const embed = new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle(updated ? '✅ Đã cập nhật cấu hình Ticket' : '⚙️ Cấu hình Ticket hiện tại')
          .addFields(
            {
              name: 'Role Buy (Bán hàng)',
              value: config.tickets?.buy?.adminOnly
                ? '🔒 Chỉ Admin'
                : buyRoleId
                  ? `<@&${buyRoleId}>`
                  : '*Chưa cài*',
              inline: true,
            },
            {
              name: 'Role Support (Hướng dẫn)',
              value: supportRoleId ? `<@&${supportRoleId}>` : '*Chưa cài*',
              inline: true,
            },
            {
              name: 'Giới hạn mở / loại',
              value: `${config.maxOpenPerType ?? 1}`,
              inline: true,
            },
            {
              name: 'Category / Log Buy',
              value: `${config.tickets?.buy?.categoryId ? `<#${config.tickets.buy.categoryId}>` : '*Mặc định*'} / ${buyLogId ? `<#${buyLogId}>` : '*Chưa cài*'}`,
              inline: true,
            },
            {
              name: 'Category / Log Support',
              value: `${config.tickets?.support?.categoryId ? `<#${config.tickets.support.categoryId}>` : '*Mặc định*'} / ${supportLogId ? `<#${supportLogId}>` : '*Chưa cài*'}`,
              inline: true,
            },
            {
              name: 'Form Buy / Support',
              value: `Buy: ${config.tickets?.buy?.form?.enabled ? `Bật (${config.tickets.buy.form.fields.length} câu hỏi)` : 'Tắt'}\nSupport: ${config.tickets?.support?.form?.enabled ? `Bật (${config.tickets.support.form.fields.length} câu hỏi)` : 'Tắt'}`,
              inline: false,
            },
          );

        await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        return;
      }

      case 'ticket-edit-welcome': {
        const type = interaction.options.getString('type', true);
        const ticketCfg = store.getTicketTypeConfig(type);
        if (!ticketCfg) {
          await interaction.reply({
            content: 'Không tìm thấy loại ticket này.',
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        await interaction.showModal(buildEditWelcomeModal(type, ticketCfg));
        return;
      }

      case 'ticket-edit-form': {
        const type = interaction.options.getString('type', true);
        const ticketCfg = store.getTicketTypeConfig(type);
        if (!ticketCfg) {
          await interaction.reply({
            content: 'Không tìm thấy loại ticket này.',
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        await interaction.showModal(buildEditFormModal(type, ticketCfg));
        return;
      }

      case 'ticket-edit-panel': {
        await interaction.showModal(buildEditPanelModal(config));
        return;
      }

      case 'server-theme': {
        const theme = interaction.options.getString('theme', true);
        const scope = interaction.options.getString('scope') ?? 'voice';
        const addExtraVoice = interaction.options.getBoolean('add_extra_voice') ?? false;
        const preview = interaction.options.getBoolean('preview') ?? false;
        const meta = THEME_META[theme];
        if (!meta) {
          await interaction.reply({
            content: 'Mẫu giao diện không hợp lệ.',
            flags: MessageFlags.Ephemeral,
          });
          return;
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const result = await applyServerTheme(interaction.guild, store, {
          theme,
          scope,
          addExtraVoice,
          preview,
        });

        const scopeLabel = scope === 'all' ? 'Toàn bộ Server' : 'Chỉ Kênh Thoại (Voice-Code)';
        const lines = [];
        if (result.renamed.length > 0) {
          lines.push(
            `**${preview ? 'Sẽ đổi tên' : 'Đã đổi tên'} (${result.renamed.length}):**`,
            ...result.renamed
              .slice(0, 20)
              .map((r) => `• \`${r.from}\` → \`${r.to}\``),
          );
          if (result.renamed.length > 20) {
            lines.push(`*...và ${result.renamed.length - 20} kênh khác*`);
          }
        }
        if (result.created.length > 0) {
          lines.push(
            '',
            `**${preview ? 'Sẽ tạo thêm' : 'Đã tạo thêm'} (${result.created.length}):**`,
            ...result.created.map((c) => `• \`${c.name}\``),
          );
        }
        if (result.failed.length > 0) {
          lines.push(
            '',
            `**⚠️ Không đổi được (${result.failed.length}):**`,
            ...result.failed
              .slice(0, 5)
              .map((f) => `• \`${f.name}\`: ${f.error}`),
          );
        }
        if (lines.length === 0) {
          lines.push(
            theme === 'restore'
              ? 'Không có kênh nào cần khôi phục (tất cả đã ở tên gốc hoặc chưa từng đổi mẫu).'
              : 'Tất cả kênh khớp đã đang dùng mẫu này rồi!',
          );
        }

        const embed = new EmbedBuilder()
          .setColor(meta.color)
          .setTitle(
            `${preview ? '👀 Xem trước' : '🎨 Đã áp dụng'} mẫu: ${meta.label}`,
          )
          .setDescription(lines.join('\n').slice(0, 4096))
          .setFooter({
            text: preview
              ? `Phạm vi: ${scopeLabel} • Chạy lại với preview:False để áp dụng`
              : `Phạm vi: ${scopeLabel} • Lưu ý: Discord giới hạn đổi tên mỗi kênh tối đa 2 lần/10 phút`,
          });

        await interaction.editReply({ embeds: [embed] });
        return;
      }

      case 'ticket-add':
      case 'ticket-remove': {
        const ticket = store.getTicket(interaction.channelId);
        if (!ticket) {
          await interaction.reply({
            content: 'Lệnh này chỉ dùng được bên trong kênh ticket.',
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        if (!isStaffMember(interaction.member, config, ticket.type)) {
          await interaction.reply({
            content: 'Chỉ Staff hoặc Admin mới có quyền thêm/gỡ người trong ticket.',
            flags: MessageFlags.Ephemeral,
          });
          return;
        }

        const targetUser = interaction.options.getUser('user', true);
        if (interaction.commandName === 'ticket-add') {
          await interaction.channel.permissionOverwrites.edit(targetUser.id, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true,
            AttachFiles: true,
            EmbedLinks: true,
          });
          await interaction.reply({ content: `✅ Đã thêm <@${targetUser.id}> vào ticket.` });
        } else {
          if (targetUser.id === ticket.userId) {
            await interaction.reply({
              content: 'Không thể gỡ người tạo ticket.',
              flags: MessageFlags.Ephemeral,
            });
            return;
          }
          await interaction.channel.permissionOverwrites.delete(targetUser.id);
          await interaction.reply({ content: `✅ Đã gỡ <@${targetUser.id}> khỏi ticket.` });
        }
        return;
      }
    }
  }

  async function handleButton(interaction) {
    const config = store.getConfig();
    const { customId } = interaction;

    if (customId.startsWith('ticket_open:')) {
      const type = customId.split(':')[1];
      const ticketCfg = store.getTicketTypeConfig(type);
      if (!ticketCfg) {
        await interaction.reply({
          content: 'Loại ticket này không hợp lệ.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      const maxOpen = Number(config.maxOpenPerType) || 1;
      const activeTickets = await resolveActiveOpenTickets(
        interaction.guild,
        store,
        interaction.user.id,
        type,
      );
      if (activeTickets.length >= maxOpen) {
        const links = activeTickets.map((t) => `<#${t.channelId}>`).join(', ');
        await interaction.reply({
          content: `Bạn đã có ticket **${ticketCfg.label}** đang mở: ${links}`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (ticketCfg.form?.enabled && Array.isArray(ticketCfg.form.fields) && ticketCfg.form.fields.length > 0) {
        await interaction.showModal(buildTicketFormModal(type, ticketCfg));
        return;
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await createTicketChannel(interaction, type, []);
      return;
    }

    const ticket = store.getTicket(interaction.channelId);
    if (!ticket) {
      await interaction.reply({
        content: 'Không tìm thấy dữ liệu cho kênh ticket này.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const staff = isStaffMember(interaction.member, config, ticket.type);

    if (customId === 'ticket_claim') {
      if (!staff) {
        await interaction.reply({
          content: 'Chỉ Staff mới có quyền nhận xử lý ticket.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (ticket.claimedBy && ticket.claimedBy !== interaction.user.id) {
        const isAdmin = interaction.member.permissions?.has(PermissionFlagsBits.Administrator);
        if (!isAdmin) {
          await interaction.reply({
            content: `Ticket này đã được <@${ticket.claimedBy}> nhận xử lý.`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
      }

      const nextClaimedBy = ticket.claimedBy === interaction.user.id ? null : interaction.user.id;
      ticket.claimedBy = nextClaimedBy;
      store.setTicket(interaction.channelId, ticket);

      await interaction.update({
        components: [buildTicketControlRow({ claimedBy: nextClaimedBy, closed: ticket.closed })],
      });
      await interaction.channel.send(
        nextClaimedBy
          ? `🙋 <@${interaction.user.id}> đã nhận xử lý ticket này.`
          : `↩️ <@${interaction.user.id}> đã huỷ nhận xử lý ticket này.`,
      );
      return;
    }

    if (customId === 'ticket_close') {
      if (!staff && interaction.user.id !== ticket.userId) {
        await interaction.reply({
          content: 'Chỉ người mở ticket hoặc Staff mới có thể đóng ticket.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      if (ticket.closed) {
        await interaction.reply({
          content: 'Ticket này đã đóng rồi.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await interaction.deferUpdate();

      try {
        await interaction.channel.permissionOverwrites.edit(ticket.userId, {
          SendMessages: false,
        });
      } catch {
        // User may have left the server
      }

      ticket.closed = true;
      ticket.closedAt = Date.now();
      store.setTicket(interaction.channelId, ticket);

      await interaction.message.edit({
        components: [buildTicketControlRow({ claimedBy: ticket.claimedBy, closed: true })],
      });

      const logged = await sendTranscriptToLog(
        interaction.guild,
        config,
        interaction.channel,
        ticket,
        `Đóng bởi ${interaction.user.tag}`,
      );

      const closeEmbed = new EmbedBuilder()
        .setColor(0xfee75c)
        .setDescription(
          `🔒 Ticket đã được đóng bởi <@${interaction.user.id}>.${logged ? '\n📄 Transcript đã tự động lưu vào kênh log.' : ''}`,
        );

      await interaction.channel.send({ embeds: [closeEmbed] });
      return;
    }

    if (customId === 'ticket_reopen') {
      if (!staff) {
        await interaction.reply({
          content: 'Chỉ Staff mới có quyền mở lại ticket.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      try {
        await interaction.channel.permissionOverwrites.edit(ticket.userId, {
          SendMessages: true,
        });
      } catch {
        // User may have left the server
      }

      ticket.closed = false;
      ticket.closedAt = null;
      store.setTicket(interaction.channelId, ticket);

      await interaction.update({
        components: [buildTicketControlRow({ claimedBy: ticket.claimedBy, closed: false })],
      });
      await interaction.channel.send(`🔓 Ticket đã được mở lại bởi <@${interaction.user.id}>.`);
      return;
    }

    if (customId === 'ticket_transcript') {
      if (!staff) {
        await interaction.reply({
          content: 'Chỉ Staff mới có quyền xuất transcript.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const attachment = await generateChannelTranscript(interaction.channel, {
        type: ticket.type,
        userId: ticket.userId,
        ownerTag: ticket.ownerTag,
      });

      await interaction.editReply({
        content: '📄 Đây là file lịch sử chat (transcript) của ticket:',
        files: [attachment],
      });
      return;
    }

    if (customId === 'ticket_delete') {
      if (!staff) {
        await interaction.reply({
          content: 'Chỉ Staff mới có quyền xoá kênh ticket.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await interaction.reply({ content: '🗑️ Đang lưu transcript và xoá kênh sau 3 giây...' });

      await sendTranscriptToLog(
        interaction.guild,
        config,
        interaction.channel,
        ticket,
        `Xoá bởi ${interaction.user.tag}`,
      );

      store.deleteTicket(interaction.channelId);

      setTimeout(async () => {
        try {
          await interaction.channel.delete(`Ticket deleted by ${interaction.user.tag}`);
        } catch (err) {
          console.error('[Delete] Không thể xoá kênh:', err.message);
        }
      }, 3000);
    }
  }

  async function handleModalSubmit(interaction) {
    const config = store.getConfig();
    const { customId } = interaction;

    if (customId.startsWith('ticket_form:')) {
      const type = customId.split(':')[1];
      const ticketCfg = store.getTicketTypeConfig(type);
      if (!ticketCfg) {
        await interaction.reply({
          content: 'Loại ticket này không hợp lệ.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      const fields = (ticketCfg.form?.fields ?? []).slice(0, 5);
      const answers = fields.map((field, index) => {
        const fieldId = field.id || `field_${index + 1}`;
        let value = '';
        try {
          value = interaction.fields.getTextInputValue(fieldId).trim();
        } catch {
          value = '';
        }
        return {
          label: field.label,
          value: value || '*Không nhập*',
        };
      });

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await createTicketChannel(interaction, type, answers);
      return;
    }

    if (customId.startsWith('ticket_edit_welcome:')) {
      const type = customId.split(':')[1];
      const ticketCfg = store.getTicketTypeConfig(type);
      if (!ticketCfg) {
        await interaction.reply({
          content: 'Loại ticket không hợp lệ.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      const title = interaction.fields.getTextInputValue('welcome_title').trim();
      const description = interaction.fields.getTextInputValue('welcome_description').trim();
      const imageUrl = interaction.fields.getTextInputValue('welcome_image').trim();
      const colorRaw = interaction.fields.getTextInputValue('welcome_color').trim();

      if (imageUrl && !isValidHttpUrl(imageUrl)) {
        await interaction.reply({
          content: '❌ Link ảnh không hợp lệ (phải bắt đầu bằng `http://` hoặc `https://`).',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      ticketCfg.welcome = {
        ...ticketCfg.welcome,
        title,
        description,
        imageUrl,
        color: colorRaw ? `#${resolveColor(colorRaw).toString(16).padStart(6, '0')}` : ticketCfg.welcome?.color,
      };
      store.saveConfig(config);

      const preview = buildWelcomeEmbed(type, ticketCfg, {
        user: `<@${interaction.user.id}>`,
        username: interaction.user.username,
        ticketId: '0001',
        type: ticketCfg.label || type,
      });

      await interaction.reply({
        content: `✅ Đã lưu hướng dẫn cho ticket **${ticketCfg.label}**. Xem trước bên dưới:`,
        embeds: [preview],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (customId.startsWith('ticket_edit_form:')) {
      const type = customId.split(':')[1];
      const ticketCfg = store.getTicketTypeConfig(type);
      if (!ticketCfg) {
        await interaction.reply({
          content: 'Loại ticket không hợp lệ.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      const enabledRaw = interaction.fields.getTextInputValue('form_enabled').trim().toLowerCase();
      const enabled = !['off', 'false', '0', 'no', 'tat', 'tắt'].includes(enabledRaw);
      const title = interaction.fields.getTextInputValue('form_title').trim().slice(0, 45);
      const fieldsRaw = interaction.fields.getTextInputValue('form_fields');
      const fields = parseFormFieldsText(fieldsRaw);

      if (enabled && fields.length === 0) {
        await interaction.reply({
          content: '❌ Khi bật form (`on`), cần ít nhất 1 dòng câu hỏi (hoặc gõ `off` để tắt form).',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      ticketCfg.form = {
        enabled,
        title: title || `Thông tin ${ticketCfg.label || type}`,
        fields,
      };
      store.saveConfig(config);

      const summary = fields.length
        ? fields
            .map(
              (f, idx) =>
                `${idx + 1}. **${f.label}** (${f.style === 'Paragraph' ? 'Đoạn dài' : 'Ngắn'}, ${f.required ? 'Bắt buộc' : 'Tuỳ chọn'})`,
            )
            .join('\n')
        : '*Không có câu hỏi*';

      await interaction.reply({
        content: `✅ Đã cập nhật form cho **${ticketCfg.label}**!\n- Trạng thái: **${enabled ? 'BẬT' : 'TẮT'}**\n- Tiêu đề: **${ticketCfg.form.title}**\n- Danh sách câu hỏi:\n${summary}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (customId === 'ticket_edit_panel') {
      const title = interaction.fields.getTextInputValue('panel_title').trim();
      const description = interaction.fields.getTextInputValue('panel_description').trim();
      const thumbnailUrl = interaction.fields.getTextInputValue('panel_thumbnail').trim();
      const imageUrl = interaction.fields.getTextInputValue('panel_image').trim();
      const footerText = interaction.fields.getTextInputValue('panel_footer').trim();

      if ((thumbnailUrl && !isValidHttpUrl(thumbnailUrl)) || (imageUrl && !isValidHttpUrl(imageUrl))) {
        await interaction.reply({
          content: '❌ Link ảnh thumbnail hoặc banner không hợp lệ (cần `http://` hoặc `https://`).',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      config.panel = {
        ...config.panel,
        title,
        description,
        thumbnailUrl,
        imageUrl,
        footerText,
      };
      store.saveConfig(config);

      const botAvatarUrl = interaction.client?.user?.displayAvatarURL?.();
      const preview = buildPanelMessage(config, { botAvatarUrl });
      await interaction.reply({
        content: '✅ Đã lưu Panel mới! Chạy `/ticket-panel` để gửi panel mới ra kênh. Xem trước:',
        embeds: preview.embeds,
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  return async function handleInteraction(interaction) {
    try {
      if (interaction.isChatInputCommand()) {
        await handleSlashCommand(interaction);
      } else if (interaction.isButton()) {
        await handleButton(interaction);
      } else if (interaction.isModalSubmit()) {
        await handleModalSubmit(interaction);
      }
    } catch (error) {
      console.error('[Interaction Error]', error);
      const msg = '❌ Đã xảy ra lỗi khi xử lý thao tác. Kiểm tra lại quyền của bot (Manage Channels, Send Messages) và thử lại.';
      try {
        if (interaction.deferred || interaction.replied) {
          await interaction.followUp({ content: msg, flags: MessageFlags.Ephemeral });
        } else {
          await interaction.reply({ content: msg, flags: MessageFlags.Ephemeral });
        }
      } catch {
        // Ignore follow-up failure
      }
    }
  };
}
