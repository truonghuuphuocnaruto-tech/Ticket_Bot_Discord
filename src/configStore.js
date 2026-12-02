import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_CONFIG_PATH = path.resolve(process.cwd(), 'config.json');
export const DEFAULT_STATE_PATH = path.resolve(process.cwd(), 'data/state.json');

const EMPTY_STATE = {
  counter: 0,
  tickets: {},
  themes: {},
};

function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export function resolveStoragePaths({
  cwd = process.cwd(),
  env = process.env,
  persistentDir = '/data',
} = {}) {
  const bundledConfig = path.resolve(cwd, 'config.json');
  const bundledState = path.resolve(cwd, 'data/state.json');

  const candidateDir = env?.DATA_DIR ? path.resolve(env.DATA_DIR) : persistentDir;
  let writableDir = null;
  if (candidateDir) {
    try {
      if (fs.existsSync(candidateDir) && fs.statSync(candidateDir).isDirectory()) {
        fs.accessSync(candidateDir, fs.constants.W_OK);
        writableDir = candidateDir;
      }
    } catch {
      writableDir = null;
    }
  }

  if (!writableDir) {
    return {
      configPath: bundledConfig,
      statePath: bundledState,
      seedConfigPath: bundledConfig,
      seedStatePath: bundledState,
    };
  }

  return {
    configPath: path.join(writableDir, 'config.json'),
    statePath: path.join(writableDir, 'state.json'),
    seedConfigPath: bundledConfig,
    seedStatePath: bundledState,
  };
}

function seedFileIfMissing(targetPath, seedPath) {
  if (targetPath === seedPath || fs.existsSync(targetPath)) return;
  if (!seedPath || !fs.existsSync(seedPath)) return;
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.copyFileSync(seedPath, targetPath);
}

export function createConfigStore({
  configPath,
  statePath,
} = {}) {
  const defaults = resolveStoragePaths();
  const finalConfigPath = configPath ?? defaults.configPath;
  const finalStatePath = statePath ?? defaults.statePath;

  if (!configPath) {
    seedFileIfMissing(finalConfigPath, defaults.seedConfigPath);
  }
  if (!statePath) {
    seedFileIfMissing(finalStatePath, defaults.seedStatePath);
  }

  let config = JSON.parse(fs.readFileSync(finalConfigPath, 'utf8'));
  let state = loadState(finalStatePath);

  function loadState(targetPath) {
    if (!fs.existsSync(targetPath)) {
      return structuredClone(EMPTY_STATE);
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
      return {
        counter: Number.isInteger(parsed.counter) ? parsed.counter : 0,
        tickets: parsed.tickets && typeof parsed.tickets === 'object' ? parsed.tickets : {},
        themes: parsed.themes && typeof parsed.themes === 'object' ? parsed.themes : {},
      };
    } catch {
      return structuredClone(EMPTY_STATE);
    }
  }

  return {
    getConfig() {
      return config;
    },

    reloadConfig() {
      config = JSON.parse(fs.readFileSync(finalConfigPath, 'utf8'));
      return config;
    },

    saveConfig(nextConfig = config) {
      config = nextConfig;
      atomicWriteJson(finalConfigPath, config);
      return config;
    },

    getTicketTypeConfig(type) {
      return config.tickets?.[type] ?? null;
    },

    getState() {
      return state;
    },

    nextTicketNumber() {
      state.counter += 1;
      atomicWriteJson(finalStatePath, state);
      return state.counter;
    },

    getTicket(channelId) {
      return state.tickets[channelId] ?? null;
    },

    setTicket(channelId, ticketData) {
      state.tickets[channelId] = ticketData;
      atomicWriteJson(finalStatePath, state);
      return ticketData;
    },

    deleteTicket(channelId) {
      if (state.tickets[channelId]) {
        delete state.tickets[channelId];
        atomicWriteJson(finalStatePath, state);
      }
    },

    getOpenTicketsForUser(guildId, userId, type) {
      return Object.entries(state.tickets)
        .filter(
          ([, ticket]) =>
            ticket.guildId === guildId &&
            ticket.userId === userId &&
            ticket.type === type &&
            !ticket.closed,
        )
        .map(([channelId, ticket]) => ({ channelId, ...ticket }));
    },

    getThemeState(guildId) {
      return state.themes?.[guildId] ?? null;
    },

    setThemeState(guildId, themeData) {
      if (!state.themes || typeof state.themes !== 'object') {
        state.themes = {};
      }
      state.themes[guildId] = themeData;
      atomicWriteJson(finalStatePath, state);
      return themeData;
    },
  };
}

export function parseFormFieldsText(rawText) {
  const lines = String(rawText ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 5);

  return lines.map((line, index) => {
    const parts = line.split('|').map((part) => part.trim());
    const label = (parts[0] || `Câu hỏi ${index + 1}`).slice(0, 45);
    const placeholder = (parts[1] || '').slice(0, 100);
    const styleRaw = (parts[2] || 'short').toLowerCase();
    const style =
      styleRaw === 'paragraph' || styleRaw === 'long' || styleRaw === 'dai' || styleRaw === 'dài'
        ? 'Paragraph'
        : 'Short';
    const reqRaw = (parts[3] || 'required').toLowerCase();
    const required = !(
      reqRaw === 'optional' ||
      reqRaw === 'no' ||
      reqRaw === 'false' ||
      reqRaw === 'khong' ||
      reqRaw === 'không'
    );

    return {
      id: `field_${index + 1}`,
      label,
      placeholder,
      style,
      required,
      maxLength: style === 'Paragraph' ? 1000 : 200,
    };
  });
}

export function formatFormFieldsText(fields) {
  if (!Array.isArray(fields) || fields.length === 0) {
    return '';
  }
  return fields
    .slice(0, 5)
    .map((field) => {
      const style = field.style === 'Paragraph' ? 'paragraph' : 'short';
      const req = field.required === false ? 'optional' : 'required';
      return `${field.label} | ${field.placeholder || ''} | ${style} | ${req}`;
    })
    .join('\n');
}
