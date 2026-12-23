export const environments = {
  test: {
    label: 'TEST 서버',
    shortLabel: 'TEST',
    projectId: 'ban-pick-simulator',
    config: {
      apiKey: 'AIzaSyDDw0DN-3Hv5rpSccdjeygfh0XYLVD1txo',
      authDomain: 'ban-pick-simulator.firebaseapp.com',
      projectId: 'ban-pick-simulator',
      storageBucket: 'ban-pick-simulator.firebasestorage.app',
      messagingSenderId: '127477049099',
      appId: '1:127477049099:web:c11a93f52655e4a0dd640e',
    },
  },
  production: {
    label: '모시겜 본 서버',
    shortLabel: '본 서버',
    projectId: 'project0000-ec01e',
    config: {
      apiKey: 'AIzaSyCFlcgnRCa-qS7_CjBvEgoAtiNO2USNoBA',
      authDomain: 'project0000-ec01e.firebaseapp.com',
      projectId: 'project0000-ec01e',
      storageBucket: 'project0000-ec01e.firebasestorage.app',
      messagingSenderId: '93097008048',
      appId: '1:93097008048:web:0f1a8474555be068d49475',
    },
  },
};
export const locales = [
  ['ko', '한국어'],
  ['en', 'English'],
  ['zh-Hans', '简体中文'],
  ['zh-Hant', '繁體中文'],
];
export const defaults = {
  notice: {
    active: false,
    showStoreButton: true,
    localized: {
      ko: { title: '', body: '' },
      en: { title: '', body: '' },
      'zh-Hans': { title: '', body: '' },
      'zh-Hant': { title: '', body: '' },
    },
  },
  maintenance: {
    active: false,
    maintenancePeriod: '',
    localized: {
      ko: { title: '서버 점검 안내', body: '더 나은 서비스를 위해 잠시 점검 중입니다.' },
      en: { title: 'Maintenance notice', body: 'We are temporarily performing maintenance.' },
      'zh-Hans': { title: '服务器维护通知', body: '我们正在进行临时维护。' },
      'zh-Hant': { title: '伺服器維護通知', body: '我們正在進行暫時維護。' },
    },
  },
  alert: {
    localized: {
      ko: { title: '', body: '' },
      en: { title: '', body: '' },
      'zh-Hans': { title: '', body: '' },
      'zh-Hant': { title: '', body: '' },
    },
  },
};
