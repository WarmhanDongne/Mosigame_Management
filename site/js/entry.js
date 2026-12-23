import { startOperationsConsole } from './console.js';

try {
  const sdk = Object.assign(
    {},
    ...(await Promise.all([
      import('https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js'),
      import('https://www.gstatic.com/firebasejs/12.6.0/firebase-functions.js'),
    ])),
  );
  startOperationsConsole(sdk);
} catch (error) {
  document.querySelector('#app').textContent =
    '관리페이지에 연결할 수 없습니다. 네트워크를 확인하고 새로고침해 주세요.';
  console.error(error);
}
