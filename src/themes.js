import { ChannelType } from 'discord.js';

export const THEME_META = {
  terminal: {
    id: 'terminal',
    label: 'Terminal / Dev',
    color: 0x00e5ff,
    description: 'Phong cách lập trình viên với // và ┃, đồng bộ Panel Terminal Neon.',
  },
  cyber: {
    id: 'cyber',
    label: 'Cyber Tree',
    color: 0xc084fc,
    description: 'Khung nối cây thư mục (┌ ├ └) kiểu VS Code Explorer + cú pháp :: / ().',
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal IDE',
    color: 0x34d399,
    description: 'Gọn gàng kiểu VS Code Explorer, sạch sẽ trên cả PC lẫn điện thoại.',
  },
  restore: {
    id: 'restore',
    label: 'Khôi phục tên gốc',
    color: 0x949ba4,
    description: 'Đưa toàn bộ tên kênh đã đổi về lại tên gốc ban đầu.',
  },
};

export const THEME_SLOTS = [
  // Voice category & channels (scope: voice + all)
  {
    key: 'cat_voice',
    scope: 'voice',
    type: ChannelType.GuildCategory,
    parent: null,
    aliases: ['Voice-Code', '⚡ // VOICE-TERMINAL', '┌── 🎧 VOICE・CODE HUB'],
    names: {
      terminal: '🎙️ // VOICE-TERMINAL',
      cyber: '┌── 🎙️ VOICE・CODE HUB',
      minimal: '▸ 🎙️ VOICE WORKSPACE',
    },
  },
  {
    key: 'ch_voice_music',
    scope: 'voice',
    type: ChannelType.GuildText,
    parent: 'cat_voice',
    aliases: ['🎵-bot-music', 'bot-music', '🎵┃music-player', '🎵・music-cmd'],
    names: {
      terminal: '🎧┃music-bot',
      cyber: '🎧・music-cmd',
      minimal: '🎧・bot-music',
    },
  },
  {
    key: 'ch_voice_jtc',
    scope: 'voice',
    type: ChannelType.GuildVoice,
    parent: 'cat_voice',
    aliases: ['Join to Create'],
    names: {
      terminal: '➕┃mkdir-room (Tạo phòng)',
      cyber: '├ ➕・CreateRoom()',
      minimal: '＋ New Room',
    },
  },
  {
    key: 'ch_voice_team',
    scope: 'voice',
    type: ChannelType.GuildVoice,
    parent: 'cat_voice',
    aliases: ['Team-Code', '👥┃pair-programming', '⚡ Team Code'],
    names: {
      terminal: '🚀┃pair-programming',
      cyber: '├ 🚀・Team::Build',
      minimal: '🚀 Team Code',
    },
  },
  {
    key: 'ch_voice_codetime',
    scope: 'voice',
    type: ChannelType.GuildVoice,
    parent: 'cat_voice',
    aliases: ['code-time', '├ ⌨️・Code::Time'],
    names: {
      terminal: '💻┃coding-session',
      cyber: '├ 💻・Code::Time',
      minimal: '💻 Code Time',
    },
  },
  {
    key: 'ch_voice_private',
    scope: 'voice',
    type: ChannelType.GuildVoice,
    parent: 'cat_voice',
    aliases: ['Learn-Private', '🔒┃mentor-1on1', '🔐 1-on-1 Mentor'],
    names: {
      terminal: '🛡️┃mentor-1on1',
      cyber: '├ 🛡️・Mentor::Private',
      minimal: '🛡️ 1-on-1 Mentor',
    },
  },
  {
    key: 'ch_voice_focus',
    scope: 'voice',
    type: ChannelType.GuildVoice,
    parent: 'cat_voice',
    extra: true,
    aliases: ['Deep Focus', '├ 🎧・LoFi::Focus'],
    names: {
      terminal: '🎯┃deep-focus (No-Mic)',
      cyber: '├ 🎯・LoFi::Focus',
      minimal: '🌙 Deep Work (Lofi)',
    },
  },
  {
    key: 'ch_voice_afk',
    scope: 'voice',
    type: ChannelType.GuildVoice,
    parent: 'cat_voice',
    extra: true,
    aliases: ['AFK'],
    names: {
      terminal: '💤┃sleep(∞) — AFK',
      cyber: '└ 💤・AFK::Sleep',
      minimal: '☕ AFK Lounge',
    },
  },

  // Other server categories & channels (scope: all)
  {
    key: 'cat_notif',
    scope: 'all',
    type: ChannelType.GuildCategory,
    parent: null,
    aliases: ['Notification'],
    names: {
      terminal: '📢 // SYSTEM-NOTICE',
      cyber: '┌── 📡 SYSTEM・INFO',
      minimal: '▸ 📌 INFORMATION',
    },
  },
  {
    key: 'ch_rules',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_notif',
    aliases: ['rules'],
    names: {
      terminal: '📜┃rules',
      cyber: '📌・rules',
      minimal: '📜・rules',
    },
  },
  {
    key: 'ch_open_ticket',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_notif',
    aliases: ['open-ticket'],
    names: {
      terminal: '🎫┃open-ticket',
      cyber: '⚡・open-ticket',
      minimal: '🎫・open-ticket',
    },
  },
  {
    key: 'cat_main',
    scope: 'all',
    type: ChannelType.GuildCategory,
    parent: null,
    aliases: ['Main'],
    names: {
      terminal: '💬 // MAIN-BRANCH',
      cyber: '┌── 🌐 MAIN・LOBBY',
      minimal: '▸ 💬 COMMUNITY',
    },
  },
  {
    key: 'ch_chat',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_main',
    aliases: ['chat-chit'],
    names: {
      terminal: '☕┃chill-chat',
      cyber: '💭・chat-chit',
      minimal: '☕・general-chat',
    },
  },
  {
    key: 'cat_sql',
    scope: 'all',
    type: ChannelType.GuildCategory,
    parent: null,
    aliases: ['SQL (DataBase)', '🗄️ // SQL-DATABASE', '┌── 🗄️ LAB・SQL', '▸ 🗄️ SQL DATABASE'],
    names: {
      terminal: '🛢️ // SQL-SERVER',
      cyber: '┌── 🛢️ LAB・SQL-SERVER',
      minimal: '▸ 🛢️ SQL SERVER',
    },
  },
  {
    key: 'ch_sql_chat',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_sql',
    aliases: ['chat-sql', '💬┃chat-sql', '💬・chat-sql'],
    names: {
      terminal: '🗃️┃chat-sql',
      cyber: '🗃️・chat-sql',
      minimal: '🗃️・chat-sql',
    },
  },
  {
    key: 'ch_sql_code',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_sql',
    aliases: ['chat-code', '⌨️┃sql-code', '🧩・sql-code', 'code-sql'],
    names: {
      terminal: '📊┃sql-query',
      cyber: '📊・sql-query',
      minimal: 'sql-query',
    },
  },
  {
    key: 'ch_sql_note',
    scope: 'all',
    type: ChannelType.GuildForum,
    parent: 'cat_sql',
    aliases: ['note-opcode'],
    names: {
      terminal: '📌┃note-opcode',
      cyber: '📝・note-opcode',
      minimal: 'note-opcode',
    },
  },
  {
    key: 'ch_sql_ex',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_sql',
    aliases: ['file-exercise'],
    names: {
      terminal: '📂┃file-exercise',
      cyber: '📁・file-exercise',
      minimal: 'exercises',
    },
  },
  {
    key: 'cat_java',
    scope: 'all',
    type: ChannelType.GuildCategory,
    parent: null,
    aliases: ['Java'],
    names: {
      terminal: '☕ // JAVA-JDK',
      cyber: '┌── ☕ LAB・JAVA',
      minimal: '▸ ☕ JAVA',
    },
  },
  {
    key: 'ch_java_chat',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_java',
    aliases: ['chat-java', '💬┃chat-java', '💬・chat-java'],
    names: {
      terminal: '☕┃chat-java',
      cyber: '☕・chat-java',
      minimal: '☕・chat-java',
    },
  },
  {
    key: 'ch_java_ex',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_java',
    aliases: ['file-exercise'],
    names: {
      terminal: '📂┃file-exercise',
      cyber: '📁・file-exercise',
      minimal: 'exercises',
    },
  },
  {
    key: 'cat_python',
    scope: 'all',
    type: ChannelType.GuildCategory,
    parent: null,
    aliases: ['Python'],
    names: {
      terminal: '🐍 // PYTHON-3',
      cyber: '┌── 🐍 LAB・PYTHON',
      minimal: '▸ 🐍 PYTHON',
    },
  },
  {
    key: 'ch_py_chat',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_python',
    aliases: ['chat-python', '💬┃chat-python', '💬・chat-python'],
    names: {
      terminal: '🐍┃chat-python',
      cyber: '🐍・chat-python',
      minimal: '🐍・chat-python',
    },
  },
  {
    key: 'ch_py_code',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_python',
    aliases: ['chat-code', '⌨️┃py-code', '🧩・py-code'],
    names: {
      terminal: '⚡┃py-code',
      cyber: '⚡・py-code',
      minimal: 'code-python',
    },
  },
  {
    key: 'ch_py_ex',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_python',
    aliases: ['file-exercise'],
    names: {
      terminal: '📂┃file-exercise',
      cyber: '📁・file-exercise',
      minimal: 'exercises',
    },
  },
  {
    key: 'ch_py_note',
    scope: 'all',
    type: ChannelType.GuildForum,
    parent: 'cat_python',
    aliases: ['note-opcode'],
    names: {
      terminal: '📌┃note-opcode',
      cyber: '📝・note-opcode',
      minimal: 'note-opcode',
    },
  },
  {
    key: 'ch_py_practice',
    scope: 'all',
    type: ChannelType.GuildForum,
    parent: 'cat_python',
    aliases: ['partice', 'practice'],
    names: {
      terminal: '🧪┃practice',
      cyber: '⚡・practice',
      minimal: 'practice',
    },
  },
  {
    key: 'ch_py_lesson',
    scope: 'all',
    type: ChannelType.GuildForum,
    parent: 'cat_python',
    aliases: ['lesson'],
    names: {
      terminal: '📚┃lesson',
      cyber: '📖・lesson',
      minimal: 'lesson',
    },
  },
  {
    key: 'cat_cpp',
    scope: 'all',
    type: ChannelType.GuildCategory,
    parent: null,
    aliases: ['C++', '⚙️ // C-PLUS-PLUS', '┌── ⚙️ LAB・C++', '▸ ⚙️ C++'],
    names: {
      terminal: '💠 // C-PLUS-PLUS',
      cyber: '┌── 💠 LAB・C++',
      minimal: '▸ 💠 C++',
    },
  },
  {
    key: 'ch_cpp_chat',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_cpp',
    aliases: ['chat-cplusplus', '💬┃chat-cpp', '💬・chat-cpp', 'chat-cpp'],
    names: {
      terminal: '🔷┃chat-cpp',
      cyber: '🔷・chat-cpp',
      minimal: '🔷・chat-cpp',
    },
  },
  {
    key: 'ch_cpp_code',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_cpp',
    aliases: ['chat-code', '⌨️┃cpp-code', '🧩・cpp-code'],
    names: {
      terminal: '💠┃cpp-code',
      cyber: '💠・cpp-code',
      minimal: 'code-cpp',
    },
  },
  {
    key: 'ch_cpp_ex',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_cpp',
    aliases: ['file-exercise'],
    names: {
      terminal: '📂┃file-exercise',
      cyber: '📁・file-exercise',
      minimal: 'exercises',
    },
  },
  {
    key: 'ch_cpp_note',
    scope: 'all',
    type: ChannelType.GuildForum,
    parent: 'cat_cpp',
    aliases: ['note-opcode'],
    names: {
      terminal: '📌┃note-opcode',
      cyber: '📝・note-opcode',
      minimal: 'note-opcode',
    },
  },
  {
    key: 'ch_cpp_practice',
    scope: 'all',
    type: ChannelType.GuildForum,
    parent: 'cat_cpp',
    aliases: ['partice', 'practice'],
    names: {
      terminal: '🧪┃practice',
      cyber: '⚡・practice',
      minimal: 'practice',
    },
  },
  {
    key: 'ch_cpp_lesson',
    scope: 'all',
    type: ChannelType.GuildForum,
    parent: 'cat_cpp',
    aliases: ['lesson'],
    names: {
      terminal: '📚┃lesson',
      cyber: '📖・lesson',
      minimal: 'lesson',
    },
  },
  {
    key: 'cat_buy',
    scope: 'all',
    type: ChannelType.GuildCategory,
    parent: null,
    configTicketKey: 'buy',
    aliases: ['📦・BUY TICKETS'],
    names: {
      terminal: '📦 // BUY-TICKETS',
      cyber: '┌── 📦 TICKETS・BUY',
      minimal: '▸ 📦 BUY TICKETS',
    },
  },
  {
    key: 'cat_support',
    scope: 'all',
    type: ChannelType.GuildCategory,
    parent: null,
    configTicketKey: 'support',
    aliases: ['🛠️・SUPPORT TICKETS'],
    names: {
      terminal: '🛠️ // SUPPORT-TICKETS',
      cyber: '┌── 🛠️ TICKETS・SUPPORT',
      minimal: '▸ 🛠️ SUPPORT TICKETS',
    },
  },
  {
    key: 'cat_private',
    scope: 'all',
    type: ChannelType.GuildCategory,
    parent: null,
    aliases: ['Private'],
    names: {
      terminal: '🔐 // ROOT-PRIVATE',
      cyber: '┌── 🔒 ROOT・PRIVATE',
      minimal: '▸ 🔒 PRIVATE',
    },
  },
  {
    key: 'ch_priv_music',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_private',
    aliases: ['music'],
    names: {
      terminal: '🎶┃music',
      cyber: '🎵・music',
      minimal: 'music',
    },
  },
  {
    key: 'ch_priv_nsfw',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_private',
    aliases: ['chat-sex'],
    names: {
      terminal: '🔞┃chat-nsfw',
      cyber: '🔞・chat-nsfw',
      minimal: 'nsfw',
    },
  },
  {
    key: 'ch_priv_testbot',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_private',
    aliases: ['test-bot'],
    names: {
      terminal: '🤖┃test-bot',
      cyber: '🧪・test-bot',
      minimal: 'test-bot',
    },
  },
  {
    key: 'ch_priv_tut',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_private',
    aliases: ['share-tut'],
    names: {
      terminal: '📘┃share-tut',
      cyber: '📚・share-tut',
      minimal: 'share-tut',
    },
  },
  {
    key: 'ch_priv_prompt',
    scope: 'all',
    type: ChannelType.GuildText,
    parent: 'cat_private',
    aliases: ['jailbreak-prompt'],
    names: {
      terminal: '🧠┃jailbreak-prompt',
      cyber: '🤖・jailbreak-prompt',
      minimal: 'jailbreak-prompt',
    },
  },
];

function normalizeName(str) {
  return String(str ?? '').trim().toLowerCase();
}

function getAllKnownNames(slot) {
  const set = new Set();
  for (const alias of slot.aliases ?? []) set.add(normalizeName(alias));
  for (const val of Object.values(slot.names ?? {})) set.add(normalizeName(val));
  return set;
}

export function planThemeChanges(
  channelsList,
  { theme, scope = 'voice', addExtraVoice = false, savedThemeState = null, config = null } = {},
) {
  const channelsById = new Map(channelsList.map((ch) => [ch.id, ch]));
  const slotToChannelId = { ...(savedThemeState?.slotToChannelId ?? {}) };
  const originals = { ...(savedThemeState?.originals ?? {}) };
  const resolvedSlots = new Map();
  const usedIds = new Set();

  const activeSlots = THEME_SLOTS.filter((slot) =>
    scope === 'all' ? true : slot.scope === 'voice',
  );

  // Pass 1: resolve categories first, then child channels
  const ordered = [
    ...activeSlots.filter((s) => s.parent === null),
    ...activeSlots.filter((s) => s.parent !== null),
  ];

  for (const slot of ordered) {
    let matched = null;

    // 1. Saved mapping
    const savedId = slotToChannelId[slot.key];
    if (savedId && channelsById.has(savedId) && !usedIds.has(savedId)) {
      const ch = channelsById.get(savedId);
      if (ch.type === slot.type) matched = ch;
    }

    // 2. Config ticket category ID
    if (!matched && slot.configTicketKey && config?.tickets?.[slot.configTicketKey]?.categoryId) {
      const cfgId = config.tickets[slot.configTicketKey].categoryId;
      if (channelsById.has(cfgId) && !usedIds.has(cfgId)) {
        const ch = channelsById.get(cfgId);
        if (ch.type === slot.type) matched = ch;
      }
    }

    // 3. Name match scoped strictly by parent category (when parent is specified)
    if (!matched) {
      const expectedParentId = slot.parent ? resolvedSlots.get(slot.parent)?.id ?? null : null;
      if (slot.parent && !expectedParentId) {
        continue;
      }
      const known = getAllKnownNames(slot);
      matched =
        channelsList.find((ch) => {
          if (usedIds.has(ch.id) || ch.type !== slot.type) return false;
          if (slot.parent && ch.parentId !== expectedParentId) return false;
          return known.has(normalizeName(ch.name));
        }) ?? null;
    }

    if (matched) {
      resolvedSlots.set(slot.key, matched);
      slotToChannelId[slot.key] = matched.id;
      usedIds.add(matched.id);
    }
  }

  const renames = [];
  const creates = [];

  if (theme === 'restore') {
    for (const slot of ordered) {
      const ch = resolvedSlots.get(slot.key);
      if (!ch) continue;
      const origName = originals[ch.id];
      if (origName && ch.name !== origName) {
        renames.push({ slotKey: slot.key, channel: ch, from: ch.name, to: origName });
      }
    }
    return { renames, creates, slotToChannelId, originals, resolvedSlots };
  }

  for (const slot of ordered) {
    const targetName = slot.names?.[theme];
    if (!targetName) continue;

    const ch = resolvedSlots.get(slot.key);
    if (ch) {
      if (!originals[ch.id]) {
        originals[ch.id] = ch.name;
      }
      if (ch.name !== targetName) {
        renames.push({ slotKey: slot.key, channel: ch, from: ch.name, to: targetName });
      }
    } else if (slot.extra && addExtraVoice) {
      const parentCh = slot.parent ? resolvedSlots.get(slot.parent) ?? null : null;
      creates.push({
        slotKey: slot.key,
        name: targetName,
        type: slot.type,
        parentId: parentCh?.id ?? null,
      });
    }
  }

  return { renames, creates, slotToChannelId, originals, resolvedSlots };
}

export async function applyServerTheme(
  guild,
  store,
  { theme, scope = 'voice', addExtraVoice = false, preview = false } = {},
) {
  const fetched = await guild.channels.fetch();
  const channelsList = [...fetched.values()].filter(Boolean);
  const savedThemeState = store.getThemeState(guild.id);
  const config = store.getConfig();

  const plan = planThemeChanges(channelsList, {
    theme,
    scope,
    addExtraVoice,
    savedThemeState,
    config,
  });

  if (preview) {
    return {
      preview: true,
      renamed: plan.renames.map((r) => ({ from: r.from, to: r.to })),
      created: plan.creates.map((c) => ({ name: c.name })),
      failed: [],
    };
  }

  const renamed = [];
  const created = [];
  const failed = [];

  for (const item of plan.renames) {
    try {
      await item.channel.setName(item.to, `Server theme: ${theme}`);
      renamed.push({ from: item.from, to: item.to });
    } catch (err) {
      failed.push({ name: item.from, target: item.to, error: err.message });
    }
  }

  for (const item of plan.creates) {
    try {
      const ch = await guild.channels.create({
        name: item.name,
        type: item.type,
        parent: item.parentId ?? undefined,
        reason: `Server theme extra voice (${theme})`,
      });
      plan.slotToChannelId[item.slotKey] = ch.id;
      plan.originals[ch.id] = item.name;
      created.push({ id: ch.id, name: ch.name });
    } catch (err) {
      failed.push({ name: item.name, target: item.name, error: err.message });
    }
  }

  store.setThemeState(guild.id, {
    activeTheme: theme,
    slotToChannelId: plan.slotToChannelId,
    originals: plan.originals,
    updatedAt: Date.now(),
  });

  return { preview: false, renamed, created, failed };
}
