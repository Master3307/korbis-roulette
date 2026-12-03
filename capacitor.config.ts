import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.korbi.roulettelogging',
  appName: "Korbi's Roulette 2/3",
  webDir: 'dist',
  backgroundColor: '#0b3d24',
  android: {
    allowMixedContent: false,
  },
};

export default config;
