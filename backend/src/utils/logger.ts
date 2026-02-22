import fs from 'fs';

const LOG_FILE = './backend.log';

export const logger = {
  info: (msg: string, ...args: unknown[]) => {
    const log = `[${new Date().toISOString()}] [INFO] ${msg} ${args.length ? JSON.stringify(args) : ''}`;
    console.log(log);
    fs.appendFileSync(LOG_FILE, log + '\n');
  },
  error: (msg: string, ...args: unknown[]) => {
    const log = `[${new Date().toISOString()}] [ERROR] ${msg} ${args.length ? JSON.stringify(args) : ''}`;
    console.error(log);
    fs.appendFileSync(LOG_FILE, log + '\n');
  },
  warn: (msg: string, ...args: unknown[]) => {
    const log = `[${new Date().toISOString()}] [WARN] ${msg} ${args.length ? JSON.stringify(args) : ''}`;
    console.warn(log);
    fs.appendFileSync(LOG_FILE, log + '\n');
  }
};

fs.writeFileSync(LOG_FILE, '');
logger.info('Logger initialized, log file cleared');
