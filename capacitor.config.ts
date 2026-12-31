const config = {
  appId: 'com.ozaraexpress.app',
  appName: 'Ozara Express',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // Uncomment if you want the APK to load your live hosted server directly:
    // url: 'https://YOUR_DEPLOYED_APP_URL',
    // cleartext: false,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
