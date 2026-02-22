import { config } from 'dotenv';
config();

export const newRelicConfig = {
  app_name: [process.env.NEW_RELIC_APP_NAME || 'GoComet Ride Hailing'],
  license_key: process.env.NEW_RELIC_LICENSE_KEY || 'fake-key',
  logging: {
    level: 'info'
  },
  rules: {
    ignore: ['/health']
  }
};
