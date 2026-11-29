import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.everydaydiary.app',
  appName: 'EveryDay Diary',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
}

export default config
