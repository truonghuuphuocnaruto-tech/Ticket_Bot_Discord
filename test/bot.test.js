import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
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
  sanitizeChannelName,
} from '../src/builders.js';
import { buildCommandDefinitions } from '../src/commands.js';
import {
  createConfigStore,
  formatFormFieldsText,
  parseFormFieldsText, resolveStoragePaths } from '../src/configStore.js';
import { createHandlers, getEffectiveStaffRoleId, isStaffMember } from '../src/handlers.js';
import { formatMessagesAsTranscript } from '../src/transcript.js';
import { buildInviteUrl } from "../src/deploy-commands.js";
import { PermissionFlagsBits, ChannelType } from "discord.js";
import { resolveDiscordToken } from "../src/tokenProvider.js";
import { applyServerTheme, planThemeChanges } from "../src/themes.js";

function createTempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ticket-bot-test-'));
  const configPath = path.join(dir, 'config.json');
  const statePath = path.join(dir, 'state.json');
  fs.copyFileSync(path.resolve(process.cwd(), 'config.json'), configPath);
  const store = createConfigStore({ configPath, statePath });
  return { dir, configPath, statePath, store };
}

test('configStore loads default config, persists edits and tracks ticket state', () => {
  const { dir, configPath, statePath, store } = createTempStore();
  try {
    const cfg = store.getConfig();
    assert.ok(cfg.tickets.buy);
    assert.ok(cfg.tickets.support);
    assert.equal(cfg.tickets.buy.form.enabled, true);

    cfg.staffRoleId = '123456789';
    store.saveConfig(cfg);

    const store2 = createConfigStore({ configPath, statePath });
    assert.equal(store2.getConfig().staffRoleId, '123456789');

    const n1 = store2.nextTicketNumber();
    const n2 = store2.nextTicketNumber();
    assert.equal(n1, 1);
    assert.equal(n2, 2);

    store2.setTicket('ch-1', {
      id: n1,
      type: 'buy',
      guildId: 'g-1',
      userId: 'u-1',
      closed: false,
    });
    assert.equal(store2.getOpenTicketsForUser('g-1', 'u-1', 'buy').length, 1);
    assert.equal(store2.getOpenTicketsForUser('g-1', 'u-1', 'support').length, 0);

    store2.deleteTicket('ch-1');
    assert.equal(store2.getTicket('ch-1'), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('parseFormFieldsText and formatFormFieldsText handle Vietnamese options and cap at 5 fields', () => {
  const raw = [
    'Sản phẩm | VD: VIP | short | required',
    'Ghi chú | Mô tả chi tiết | dài | không',
    'Câu 3',
    'Câu 4 | placeholder 4 | paragraph | optional',
    'Câu 5 | placeholder 5 | short | required',
    'Câu 6 bị cắt bỏ',
  ].join('\n');

  const fields = parseFormFieldsText(raw);
  assert.equal(fields.length, 5);
  assert.equal(fields[0].label, 'Sản phẩm');
  assert.equal(fields[0].style, 'Short');
  assert.equal(fields[0].required, true);

  assert.equal(fields[1].style, 'Paragraph');
  assert.equal(fields[1].required, false);

  assert.equal(fields[2].label, 'Câu 3');
  assert.equal(fields[2].style, 'Short');
  assert.equal(fields[2].required, true);

  const roundtrip = formatFormFieldsText(fields);
  const parsedAgain = parseFormFieldsText(roundtrip);
  assert.equal(parsedAgain.length, 5);
  assert.equal(parsedAgain[1].style, 'Paragraph');
  assert.equal(parsedAgain[1].required, false);
});

test('builders generate valid Discord panel, modals, embeds, and sanitized channel names', () => {
  const { dir, store } = createTempStore();
  try {
    const cfg = store.getConfig();
    const panel = buildPanelMessage(cfg);
    assert.equal(panel.embeds.length, 1);
    assert.equal(panel.components.length, 1);
    const buttons = panel.components[0].toJSON().components;
    assert.deepEqual(
      buttons.map((b) => b.custom_id),
      ['ticket_open:buy', 'ticket_open:support'],
    );

    const buyModal = buildTicketFormModal('buy', cfg.tickets.buy).toJSON();
    assert.equal(buyModal.custom_id, 'ticket_form:buy');
    assert.equal(buyModal.components.length, cfg.tickets.buy.form.fields.length);

    const welcome = buildWelcomeEmbed('buy', cfg.tickets.buy, {
      user: '<@42>',
      username: 'ayumi',
      ticketId: '0001',
      type: 'Buy',
    }).toJSON();
    assert.match(welcome.description, /<@42>/);

    const answersEmbed = buildAnswersEmbed(
      cfg.tickets.buy,
      [{ label: 'Sản phẩm', value: 'Gói VIP' }],
      { tag: 'ayumi#0001', username: 'ayumi' },
    ).toJSON();
    assert.equal(answersEmbed.fields[0].value, 'Gói VIP');

    assert.equal(buildEditWelcomeModal('buy', cfg.tickets.buy).toJSON().custom_id, 'ticket_edit_welcome:buy');
    assert.equal(buildEditFormModal('support', cfg.tickets.support).toJSON().custom_id, 'ticket_edit_form:support');
    assert.equal(buildEditPanelModal(cfg).toJSON().custom_id, 'ticket_edit_panel');

    assert.equal(buildTicketControlRow({ closed: false }).toJSON().components.length, 2);
    assert.equal(buildTicketControlRow({ closed: true }).toJSON().components.length, 3);

    assert.equal(sanitizeChannelName('buy', 'Nguyễn Văn A!!', 7), 'buy-nguyen-van-a-0007');
    assert.equal(isValidHttpUrl('https://example.com/qr.png'), true);
    assert.equal(isValidHttpUrl('not-a-url'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('commands definition builds all 9 slash commands cleanly and invite URL is valid', () => {
  const cmds = buildCommandDefinitions();
  const names = cmds.map((c) => c.name);
  assert.deepEqual(names, [
    'ticket-setup',
    'ticket-panel',
    'ticket-config',
    'ticket-edit-welcome',
    'ticket-edit-form',
    'ticket-edit-panel',
    'ticket-add',
    'ticket-remove',
    'server-theme',
  ]);
  const url = buildInviteUrl('123456789012345678');
  assert.match(url, /^https:\/\/discord\.com\/oauth2\/authorize\?/);
  assert.match(url, /client_id=123456789012345678/);
  assert.match(url, /applications\.commands/);
});

test('formatMessagesAsTranscript outputs messages, embeds and attachments', () => {
  const out = formatMessagesAsTranscript(
    [
      {
        createdAt: new Date('2025-01-01T10:00:00.000Z'),
        author: { tag: 'khach#0001' },
        content: 'Mình muốn mua gói VIP',
        embeds: [],
        attachments: [{ name: 'bill.png', url: 'https://cdn.example/bill.png' }],
      },
    ],
    { channelName: 'buy-khach-0001', type: 'buy', ownerTag: 'khach#0001' },
  );
  assert.match(out, /#buy-khach-0001/);
  assert.match(out, /Mình muốn mua gói VIP/);
  assert.match(out, /bill\.png/);
});

test('handlers flow: Buy button -> form modal -> ticket channel creation -> edit welcome guide', async () => {
  const { dir, configPath, store } = createTempStore();
  try {
    const handleInteraction = createHandlers({ store });

    // 1. Clicking Buy button opens the Buy form modal
    let shownModal = null;
    await handleInteraction({
      isChatInputCommand: () => false,
      isButton: () => true,
      isModalSubmit: () => false,
      customId: 'ticket_open:buy',
      user: { id: 'u-100', username: 'minh', tag: 'minh#0001' },
      guild: { id: 'g-1', channels: { cache: new Map(), fetch: async () => null } },
      showModal: async (modal) => {
        shownModal = modal.toJSON();
      },
      reply: async () => {},
    });
    assert.equal(shownModal.custom_id, 'ticket_form:buy');

    // 2. Submitting Buy form creates channel & posts welcome guide + form answers
    const createdChannels = [];
    const sentMessages = [];
    let finalEditReply = null;
    const fieldValues = {
      package: '1 Tháng',
      upgrade_type: 'Nâng chính chủ qua Email',
      email: 'khach@gmail.com',
      payment: 'Chuyển khoản ngân hàng (QR)',
      note: 'Cần kích hoạt sớm',
    };

    await handleInteraction({
      isChatInputCommand: () => false,
      isButton: () => false,
      isModalSubmit: () => true,
      customId: 'ticket_form:buy',
      user: { id: 'u-100', username: 'minh', tag: 'minh#0001', displayAvatarURL: () => undefined },
      fields: {
        getTextInputValue: (id) => fieldValues[id] ?? '',
      },
      guild: {
        id: 'g-1',
        members: { me: { id: 'bot-1' } },
        roles: { cache: new Map() },
        channels: {
          cache: new Map(),
          fetch: async () => null,
          create: async (opts) => {
            const ch = {
              id: 'ch-buy-1',
              name: opts.name,
              send: async (payload) => {
                sentMessages.push(payload);
                return { id: 'msg-welcome-1' };
              },
            };
            createdChannels.push(opts);
            return ch;
          },
        },
      },
      deferReply: async () => {},
      editReply: async (payload) => {
        finalEditReply = payload;
      },
    });

    assert.equal(createdChannels.length, 1);
    assert.equal(createdChannels[0].name, 'buy-minh-0001');
    assert.equal(sentMessages.length, 1);
    assert.equal(sentMessages[0].embeds.length, 2);
    assert.match(sentMessages[0].embeds[0].toJSON().title, /Gemini Pro/);
    assert.equal(sentMessages[0].embeds[1].toJSON().fields[0].value, '1 Tháng');
    assert.equal(sentMessages[0].embeds[1].toJSON().fields[2].value, 'khach@gmail.com');
    assert.match(finalEditReply.content, /<#ch-buy-1>/);
    assert.equal(store.getTicket('ch-buy-1').type, 'buy');

    // 3. Admin edits Buy welcome guide via modal -> saved directly into config.json
    let editReply = null;
    await handleInteraction({
      isChatInputCommand: () => false,
      isButton: () => false,
      isModalSubmit: () => true,
      customId: 'ticket_edit_welcome:buy',
      user: { id: 'admin-1', username: 'admin' },
      fields: {
        getTextInputValue: (id) =>
          ({
            welcome_title: 'Hướng dẫn thanh toán mới',
            welcome_description: 'Chào {user}, chuyển khoản theo QR bên dưới!',
            welcome_image: 'https://example.com/qr.png',
            welcome_color: '#00AAFF',
          })[id],
      },
      reply: async (payload) => {
        editReply = payload;
      },
    });

    assert.match(editReply.content, /Đã lưu hướng dẫn/);
    const savedOnDisk = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(savedOnDisk.tickets.buy.welcome.title, 'Hướng dẫn thanh toán mới');
    assert.equal(savedOnDisk.tickets.buy.welcome.imageUrl, 'https://example.com/qr.png');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ticket-setup isolates Buy and Support roles, categories and log channels', async () => {
  const { dir, configPath, store } = createTempStore();
  try {
    const handleInteraction = createHandlers({ store });
    const created = [];
    const panelMessages = [];
    let replyPayload = null;

    const fakeRoles = new Map();
    const fakeChannels = new Map();
    const fakeGuild = {
      id: 'guild-1',
      members: { me: { id: 'bot-1' } },
      roles: {
        cache: { find: (fn) => [...fakeRoles.values()].find(fn) },
        create: async (opts) => {
          const role = { id: `role-${fakeRoles.size + 1}`, name: opts.name };
          fakeRoles.set(role.id, role);
          return role;
        },
      },
      channels: {
        cache: {
          get: (id) => fakeChannels.get(id),
          find: (fn) => [...fakeChannels.values()].find(fn),
        },
        create: async (opts) => {
          const ch = {
            id: `ch-${created.length + 1}`,
            name: opts.name,
            type: opts.type,
            permissionOverwrites: Object.assign([...opts.permissionOverwrites], {
              set: async (next) => {
                ch.permissionOverwrites = Object.assign([...next], { set: ch.permissionOverwrites.set });
              },
            }),
            send: async (msg) => {
              panelMessages.push(msg);
              return { id: 'panel-msg-1' };
            },
          };
          created.push(ch);
          fakeChannels.set(ch.id, ch);
          return ch;
        },
      },
    };

    const runSetup = () =>
      handleInteraction({
        isChatInputCommand: () => true,
        isButton: () => false,
        isModalSubmit: () => false,
        commandName: 'ticket-setup',
        guild: fakeGuild,
        options: {
          getRole: () => null,
          getBoolean: () => false,
        },
        deferReply: async () => {},
        editReply: async (payload) => {
          replyPayload = payload;
        },
      });

    await runSetup();
    assert.equal(created.length, 5);
    await runSetup();
    assert.equal(created.length, 5);
    assert.equal(panelMessages.length, 1);
    assert.equal(panelMessages[0].components[0].toJSON().components.length, 2);
    assert.match(replyPayload.embeds[0].toJSON().title, /phân quyền riêng/);

    const saved = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(saved.staffRoleId, '');
    assert.equal(saved.tickets.buy.staffRoleId, 'role-1');
    assert.equal(saved.tickets.support.staffRoleId, 'role-2');
    assert.equal(saved.tickets.buy.categoryId, 'ch-1');
    assert.equal(saved.tickets.support.categoryId, 'ch-2');
    assert.equal(saved.tickets.buy.logChannelId, 'ch-3');
    assert.equal(saved.tickets.support.logChannelId, 'ch-4');

    // Support Staff must be explicitly denied ViewChannel on Buy category & Buy logs
    const buyCatDeny = created[0].permissionOverwrites.find((o) => o.id === 'role-2');
    assert.deepEqual(buyCatDeny.deny, [PermissionFlagsBits.ViewChannel]);
    const buyLogDeny = created[2].permissionOverwrites.find((o) => o.id === 'role-2');
    assert.deepEqual(buyLogDeny.deny, [PermissionFlagsBits.ViewChannel]);

    // Support Staff member cannot act as staff on Buy tickets, only Support tickets
    const supportOnlyMember = {
      permissions: { has: () => false },
      roles: { cache: new Set(['role-2']) },
    };
    assert.equal(isStaffMember(supportOnlyMember, saved, 'buy'), false);
    assert.equal(isStaffMember(supportOnlyMember, saved, 'support'), true);

    // buy_admin_only hides Buy from everyone except Administrators even if global staffRoleId exists
    saved.staffRoleId = 'role-2';
    saved.tickets.buy.adminOnly = true;
    saved.tickets.buy.staffRoleId = '';
    assert.equal(getEffectiveStaffRoleId(saved, 'buy'), '');
    assert.equal(isStaffMember(supportOnlyMember, saved, 'buy'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('resolveDiscordToken prefers env var, falls back to secret-tool, and handles failures cleanly', () => {
  let called = false;
  const fromEnv = resolveDiscordToken({
    env: { DISCORD_TOKEN: '  env-token-123  ' },
    execFileSyncFn: () => {
      called = true;
      return 'keyring-token';
    },
  });
  assert.equal(fromEnv, 'env-token-123');
  assert.equal(called, false);

  const fromKeyring = resolveDiscordToken({
    env: {},
    execFileSyncFn: (cmd, args) => {
      assert.equal(cmd, 'secret-tool');
      assert.deepEqual(args, ['lookup', 'service', 'discord-ticket-bot', 'key', 'DISCORD_TOKEN']);
      return 'keyring-token-456\n';
    },
  });
  assert.equal(fromKeyring, 'keyring-token-456');

  const onMissing = resolveDiscordToken({
    env: {},
    execFileSyncFn: () => {
      throw new Error('keyring locked');
    },
  });
  assert.equal(onMissing, '');
});

test('resolveStoragePaths switches to writable persistent dir (e.g. FadeHost /data) when present', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ticket-data-dir-'));
  try {
    const resolved = resolveStoragePaths({
      cwd: '/app',
      env: {},
      persistentDir: dir,
    });
    assert.equal(resolved.configPath, path.join(dir, 'config.json'));
    assert.equal(resolved.statePath, path.join(dir, 'state.json'));
    assert.equal(resolved.seedConfigPath, '/app/config.json');

    const fallback = resolveStoragePaths({
      cwd: '/app',
      env: {},
      persistentDir: path.join(dir, 'does-not-exist'),
    });
    assert.equal(fallback.configPath, '/app/config.json');
    assert.equal(fallback.statePath, '/app/data/state.json');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('server-theme switches cleanly between terminal -> cyber -> minimal -> restore and handles extra voice rooms', async () => {
  const { dir, store } = createTempStore();
  try {
    const channelData = [
      { id: 'c-voice', type: ChannelType.GuildCategory, name: 'Voice-Code', parentId: null },
      { id: 'c-vmusic', type: ChannelType.GuildText, name: '🎵-bot-music', parentId: 'c-voice' },
      { id: 'c-jtc', type: ChannelType.GuildVoice, name: 'Join to Create', parentId: 'c-voice' },
      { id: 'c-team', type: ChannelType.GuildVoice, name: 'Team-Code', parentId: 'c-voice' },
      { id: 'c-time', type: ChannelType.GuildVoice, name: 'code-time', parentId: 'c-voice' },
      { id: 'c-priv', type: ChannelType.GuildVoice, name: 'Learn-Private', parentId: 'c-voice' },
      { id: 'c-py', type: ChannelType.GuildCategory, name: 'Python', parentId: null },
      { id: 'c-py-code', type: ChannelType.GuildText, name: 'chat-code', parentId: 'c-py' },
      { id: 'c-py-prac', type: ChannelType.GuildForum, name: 'partice', parentId: 'c-py' },
      { id: 'c-cpp', type: ChannelType.GuildCategory, name: 'C++', parentId: null },
      { id: 'c-cpp-code', type: ChannelType.GuildText, name: 'chat-code', parentId: 'c-cpp' },
      { id: 'c-cpp-prac', type: ChannelType.GuildForum, name: 'partice', parentId: 'c-cpp' },
    ];

    const channelsMap = new Map(
      channelData.map((raw) => {
        const ch = {
          ...raw,
          setName: async (next) => {
            ch.name = next;
          },
        };
        return [ch.id, ch];
      }),
    );

    let nextId = 100;
    const fakeGuild = {
      id: 'guild-theme-1',
      channels: {
        fetch: async () => channelsMap,
        create: async (opts) => {
          const id = `c-extra-${nextId++}`;
          const ch = {
            id,
            type: opts.type,
            name: opts.name,
            parentId: opts.parent ?? null,
            setName: async (next) => {
              ch.name = next;
            },
          };
          channelsMap.set(id, ch);
          return ch;
        },
      },
    };

    // 1. Preview does not mutate channel names
    const prev = await applyServerTheme(fakeGuild, store, {
      theme: 'terminal',
      scope: 'voice',
      addExtraVoice: true,
      preview: true,
    });
    assert.equal(prev.preview, true);
    assert.equal(prev.renamed.length, 6);
    assert.equal(prev.created.length, 2);
    assert.equal(channelsMap.get('c-team').name, 'Team-Code');

    // 2. Apply terminal on all + create 2 extra voice channels
    const r1 = await applyServerTheme(fakeGuild, store, {
      theme: 'terminal',
      scope: 'all',
      addExtraVoice: true,
    });
    assert.equal(r1.failed.length, 0);
    assert.equal(r1.created.length, 2);
    assert.equal(channelsMap.get('c-voice').name, '🎙️ // VOICE-TERMINAL');
    assert.equal(channelsMap.get('c-team').name, '🚀┃pair-programming');
    assert.equal(channelsMap.get('c-py-code').name, '⚡┃py-code');
    assert.equal(channelsMap.get('c-cpp').name, '💠 // C-PLUS-PLUS');
    assert.equal(channelsMap.get('c-cpp-code').name, '💠┃cpp-code');
    assert.equal(channelsMap.get('c-py-prac').name, '🧪┃practice');

    // 3. Switch to cyber -> renames cleanly including extra voice rooms, creates 0 duplicates
    const r2 = await applyServerTheme(fakeGuild, store, {
      theme: 'cyber',
      scope: 'all',
      addExtraVoice: true,
    });
    assert.equal(r2.created.length, 0);
    assert.equal(channelsMap.get('c-voice').name, '┌── 🎙️ VOICE・CODE HUB');
    assert.equal(channelsMap.get('c-team').name, '├ 🚀・Team::Build');
    assert.equal(channelsMap.get('c-cpp-code').name, '💠・cpp-code');

    // 4. Switch to minimal
    await applyServerTheme(fakeGuild, store, { theme: 'minimal', scope: 'voice' });
    assert.equal(channelsMap.get('c-team').name, '🚀 Team Code');

    // 5. Restore original names
    const rRestore = await applyServerTheme(fakeGuild, store, { theme: 'restore', scope: 'all' });
    assert.equal(rRestore.failed.length, 0);
    assert.equal(channelsMap.get('c-voice').name, 'Voice-Code');
    assert.equal(channelsMap.get('c-team').name, 'Team-Code');
    assert.equal(channelsMap.get('c-py-code').name, 'chat-code');
    assert.equal(channelsMap.get('c-cpp-code').name, 'chat-code');
    assert.equal(channelsMap.get('c-py-prac').name, 'partice');

    // Sanity check pure planner (after restore, 2 extra channels are already at their initial terminal names)
    const planTerminal = planThemeChanges([...channelsMap.values()], { theme: 'terminal', scope: 'voice' });
    assert.equal(planTerminal.renames.length, 6);
    const planCyber = planThemeChanges([...channelsMap.values()], { theme: 'cyber', scope: 'voice' });
    assert.equal(planCyber.renames.length, 8);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});




