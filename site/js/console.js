import { defaults, environments } from './config.js';
import {
  same,
  normalize,
  changes,
  validate,
  command,
  parsePeriod,
  formatPeriod,
  season,
  missing,
  flags,
} from './model.js';
import { messagePreview, timeline } from './messages.js';
import { view, saveBar, dialogContent, envTitle } from './views.js';

const $ = (selector) => document.querySelector(selector);
const routes = ['now', 'games', 'shop', 'news', 'push', 'history', 'automatic', 'plan', 'stats'];
const storageKey = 'mosigameOperationsEnvironment';
function blank(env) {
  return {
    env,
    base: {},
    edit: {},
    latest: {},
    conflicts: new Set(),
    errors: {},
    metrics: {},
    days: 7,
    filter: 'all',
    shopKind: 'games',
    shopPick: {},
    theme: 'christmas',
    lang: 'ko',
    push: structuredClone(defaults.alert),
    agreed: false,
    phase: 'checking',
    message: '',
    busy: false,
    periodDirty: false,
    route: 'now',
  };
}
export function startOperationsConsole(sdk, { initialPanel, loadUsage } = {}) {
  const preview = Boolean(initialPanel);
  const runtimes = Object.fromEntries(
    Object.entries(environments).map(([key, { config }]) => {
      const app = sdk.initializeApp(config, 'operations-' + key);
      return [
        key,
        {
          auth: sdk.getAuth(app),
          db: sdk.getFirestore(app),
          functions: sdk.getFunctions(app, 'asia-northeast3'),
        },
      ];
    }),
  );
  const initial =
    { usage: 'stats', login: 'now', notice: 'news', maintenance: 'plan', alert: 'push' }[initialPanel] ||
    initialPanel ||
    'now';
  let s = blank(!preview && localStorage.getItem(storageKey) === 'production' ? 'production' : 'test');
  let unAuth,
    subscriptions = [],
    timer,
    toastTimer,
    checkTimer,
    attempt = 0;
  const root = $('#app'),
    dialog = $('#confirm'),
    toast = $('#toast');
  function report(message, error = false) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toast.classList.toggle('error', error);
    toastTimer = setTimeout(() => (toast.hidden = true), error ? 8500 : 3700);
  }
  function render() {
    const active = document.activeElement;
    const focused = active?.dataset.field;
    const start = active?.selectionStart,
      end = active?.selectionEnd;
    const scrollers = [...root.querySelectorAll('.scroll')].map((el) => el.scrollLeft);
    root.innerHTML = view(s, preview);
    root.inert = s.busy;
    root.querySelectorAll('.scroll').forEach((el, i) => (el.scrollLeft = scrollers[i] || 0));
    if (focused) {
      const node = [...root.querySelectorAll('[data-field]')].find(
        (n) =>
          n.dataset.field === focused &&
          n.dataset.lang === active.dataset.lang &&
          n.dataset.key === active.dataset.key &&
          n.dataset.kind === active.dataset.kind,
      );
      node?.focus({ preventScroll: true });
      if (node && start != null) node.setSelectionRange(start, end);
    }
  }
  function route() {
    const hash = location.hash.slice(1);
    s.route = routes.includes(hash) ? hash : initial;
    if (s.user && s.route === 'stats' && !s.metrics[s.days]) load(s.days);
    render();
    if (['history', 'automatic'].includes(s.route)) document.getElementById(s.route)?.scrollIntoView();
  }
  window.addEventListener('hashchange', route);
  function load(days) {
    const session = s;
    const metric = (s.metrics[days] = { loading: true });
    const call = loadUsage
      ? loadUsage({ days, environment: s.env })
      : sdk
          .httpsCallable(
            runtimes[s.env].functions,
            'getOperationsUsage',
          )({ days })
          .then((r) => r.data);
    Promise.resolve(call)
      .then((data) => {
        metric.data = data;
      })
      .catch((err) => {
        metric.error = '통계 조회 실패 · ' + err.message;
      })
      .finally(() => {
        metric.loading = false;
        if (session === s) render();
      });
  }
  function reset(env) {
    subscriptions.forEach((stop) => stop());
    subscriptions = [];
    clearTimeout(checkTimer);
    clearTimeout(timer);
    if (dialog.open) dialog.close();
    toast.hidden = true;
    s = blank(env);
    route();
  }
  function adopt(key) {
    const { data, revision } = s.latest[key];
    s.base[key] = structuredClone(data);
    s.edit[key] = structuredClone(data);
    if (key === 'themes') s.revision = revision;
    if (key === 'maintenance') {
      s.period = parsePeriod(data.maintenancePeriod);
      s.periodDirty = false;
    }
    s.conflicts.delete(key);
  }
  function subscribe() {
    const session = s,
      db = runtimes[s.env].db;
    const watch = (key, ref, parse) => {
      subscriptions.push(
        sdk.onSnapshot(
          ref,
          (snapshot) => {
            if (session !== s) return;
            delete s.errors[key];
            const value = parse(snapshot);
            if (['history', 'automatic', 'daily'].includes(key)) s[key] = value;
            else {
              const data = normalize(key, value);
              const revision = value?.revision ?? 0;
              s.latest[key] = { data, revision };
              if (!changes(s).some((c) => c.key === key)) adopt(key);
              else if (!same(s.base[key], data) || (key === 'themes' && revision !== s.revision))
                s.conflicts.add(key);
            }
            render();
          },
          (error) => {
            if (session !== s) return;
            s.errors[key] = error.message;
            render();
          },
        ),
      );
    };
    const doc = (key, ...path) =>
      watch(key, sdk.doc(db, ...path), (snap) => (snap.exists() ? snap.data() : null));
    const rows = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    watch('games', sdk.collection(db, 'games'), rows);
    for (const kind of ['notice', 'maintenance']) doc(kind, 'platformAnnouncements', kind);
    doc('themes', 'appConfig', 'seasonalThemes');
    doc('automatic', 'pushDeliveryStatus', 'current');
    watch(
      'history',
      sdk.query(
        sdk.collection(db, 'operationsPushDispatches'),
        sdk.orderBy('createdAt', 'desc'),
        sdk.limit(8),
      ),
      rows,
    );
    // 통계는 비교 기간까지 60일과 오늘을 본다.
    watch(
      'daily',
      sdk.query(sdk.collection(db, 'gameStatsDaily'), sdk.orderBy('date', 'desc'), sdk.limit(61)),
      rows,
    );
    load(7);
    if (s.route === 'stats' && s.days !== 7) load(s.days);
  }
  function observe(env) {
    const id = ++attempt;
    unAuth?.();
    reset(env);
    const auth = runtimes[env].auth;
    let redirectError = '';
    const error = (err) => {
      if (id !== attempt || s.user) return;
      s.phase = 'error';
      s.message = err.message || String(err);
      render();
    };
    timer = setTimeout(() => error('로그인 응답이 지연되고 있습니다. 다시 시도해 주세요.'), 12000);
    unAuth = sdk.onAuthStateChanged(
      auth,
      async (user) => {
        if (id !== attempt) return;
        reset(env);
        if (!user) {
          s.phase = 'out';
          s.message = redirectError;
          render();
          return;
        }
        const session = s;
        s.account = user.email || 'Google 계정';
        render();
        checkTimer = setTimeout(
          () => error('권한 확인이 지연되고 있습니다. 다시 시도해 주세요.'),
          15000,
        );
        try {
          const token = await sdk.getIdTokenResult(user, true);
          if (session !== s) return;
          clearTimeout(checkTimer);
          if (token.claims.operationsAdmin !== true) {
            error('로그인한 계정에 ' + envTitle(s) + ' 운영자 권한이 없습니다.');
            return;
          }
          s.user = user;
          s.phase = 'ready';
          subscribe();
          render();
          if (['history', 'automatic'].includes(s.route)) route();
        } catch (err) {
          if (session === s) {
            clearTimeout(checkTimer);
            error(err);
          }
        }
      },
      error,
    );
    sdk.getRedirectResult(auth).catch((err) => {
      redirectError = err.message;
      error(err);
    });
  }
  async function signIn() {
    const auth = runtimes[s.env].auth,
      id = attempt;
    const provider = new sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    s.phase = 'popup';
    s.message = '';
    render();
    try {
      try {
        await sdk.signInWithPopup(auth, provider);
      } catch (err) {
        if (
          id !== attempt ||
          !['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(err.code)
        )
          throw err;
        await sdk.signInWithRedirect(auth, provider);
      }
    } catch (err) {
      if (id === attempt && !s.user) {
        s.phase = 'error';
        s.message = err.message;
        render();
      }
    }
  }
  const unsaved = () => s.user && (s.busy || changes(s).length || !same(s.push, defaults.alert));
  window.addEventListener('beforeunload', (e) => {
    if (unsaved()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  function confirmAction(action, items) {
    const session = s;
    const snapshot = JSON.stringify(items);
    dialog.innerHTML = dialogContent(s, action, items);
    dialog.showModal();
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    dialog.querySelector('[data-accept]').onclick = () => {
      dialog.close();
      if (session !== s || s.busy || !s.user) return;
      if (action === 'save' && JSON.stringify(changes(s)) !== snapshot)
        return report('변경 사항을 다시 확인해 주세요.', true);
      submit(action);
    };
  }
  async function submit(action) {
    const session = s,
      target = runtimes[s.env];
    if (s.busy || !s.user || target.auth.currentUser?.uid !== s.user.uid) return;
    const call = (name, payload) => sdk.httpsCallable(target.functions, name)(payload);
    s.busy = true;
    render();
    const completed = [];
    try {
      if (action === 'push') {
        if (!s.agreed || missing(s.push).length) return;
        const commandId = (s.commandId ??= 'push_' + crypto.randomUUID());
        const response = await call('sendOperationsPushNotification', {
          commandId,
          localized: structuredClone(s.push.localized),
        });
        if (session !== s) return;
        const { total, success, failure, status } = response.data;
        if (status !== 'completed') throw Error('발송 기록에서 처리 상태를 확인해 주세요.');
        s.agreed = false;
        s.commandId = null;
        s.push = structuredClone(defaults.alert);
        report(
          total ? `FCM 수락 ${success}/${total}대 · 실패 ${failure}대` : '발송 대상 기기가 없습니다.',
          !!failure,
        );
        return;
      }
      const keys = [...new Set(changes(s).map((x) => x.key))];
      validate(s, keys);
      // 각 함수가 독립적으로 저장하므로 성공한 항목만 초안에서 제거한다.
      for (const key of keys) {
        if (session !== s || target.auth.currentUser?.uid !== s.user.uid) return;
        validate(s, [key]);
        const [name, payload] = command(s, key);
        const response = await call(name, payload);
        if (session !== s) return;
        const latest = s.latest[key];
        if (key === 'themes') s.revision = response.data.revision;
        if (key === 'games') {
          s.edit.games = s.edit.games.map((g) => ({ ...g, ...flags(g) }));
        }
        s.base[key] = structuredClone(s.edit[key]);
        if (key === 'maintenance') s.periodDirty = false;
        if (!s.conflicts.has(key)) s.latest[key] = { data: s.base[key], revision: s.revision };
        else if (key !== 'themes' || latest.revision >= s.revision) adopt(key);
        s.conflicts.delete(key);
        completed.push(key);
      }
      report(envTitle(s) + '에 변경 사항을 저장했습니다.');
    } catch (err) {
      if (session !== s) return;
      if (action === 'push') s.agreed = false;
      report(
        (completed.length ? completed.length + '개 영역 저장 완료 · ' : '') +
          (action === 'push' ? '발송 결과를 확인해 주세요. ' : '저장 실패 · ') +
          err.message,
        true,
      );
    } finally {
      if (session === s) {
        s.busy = false;
        render();
      }
    }
  }
  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled || s.busy) return;
    const { action, key, field } = btn.dataset;
    if (action === 'env' && key !== s.env) {
      if (unsaved() && !confirm('작성 중인 내용을 버리고 서버를 바꿀까요?')) return;
      if (
        key === 'production' &&
        !confirm('본 서버로 전환할까요? 이후 저장과 발송은 실제 사용자에게 반영됩니다.')
      )
        return;
      if (!preview) localStorage.setItem(storageKey, key);
      observe(key);
      return;
    }
    if (action === 'login') return signIn();
    if (action === 'logout') {
      if (unsaved() && !confirm('작성 중인 내용을 버리고 로그아웃할까요?')) return;
      try {
        await sdk.signOut(runtimes[s.env].auth);
      } catch (err) {
        report(err.message, true);
      }
      return;
    }
    if (!s.user) return;
    switch (action) {
      case 'nav':
        if (btn.dataset.theme) s.theme = btn.dataset.theme;
        window.scrollTo(0, 0);
        if (location.hash === '#' + key) route();
        else location.hash = key;
        return;
      case 'filter':
        s.filter = key;
        break;
      case 'game':
        s.game = key;
        break;
      case 'shop-kind':
        s.shopKind = key;
        break;
      case 'shop-pick':
        s.shopPick[s.shopKind] = key;
        break;
      case 'lang':
        s.lang = key;
        break;
      case 'switch': {
        const row = s.edit[key];
        row[field] = !row[field];
        break;
      }
      case 'visibility': {
        const row = s.edit.games.find((item) => item.id === key);
        row[field] = !flags(row)[field];
        break;
      }
      case 'theme':
        s.theme = key;
        break;
      case 'season': {
        const row = s.edit.themes[key];
        row.enabled = !row.enabled;
        break;
      }
      case 'override': {
        const row = s.edit.themes[key];
        row.override = row.override ? null : season(key, row);
        break;
      }
      case 'days':
        s.days = Number(key);
        if (!s.metrics[s.days]) load(s.days);
        break;
      case 'refresh':
        load(s.days);
        break;
      case 'undo':
        Object.keys(s.latest).forEach(adopt);
        break;
      case 'save': {
        const items = changes(s);
        try {
          validate(
            s,
            items.map((c) => c.key),
          );
        } catch (err) {
          return report(err.message, true);
        }
        if (items.length) confirmAction(action, items);
        return;
      }
      case 'push':
        if (s.agreed && !missing(s.push).length)
          confirmAction(action, [
            { label: '받는 곳', value: envTitle(s) + ' 휴대폰 전체' },
            { label: '제목', value: s.push.localized.ko.title },
          ]);
        return;
      default:
        return;
    }
    render();

    [...root.querySelectorAll('button')]
      .find((el) => el.dataset.action === action && el.dataset.key === key && el.dataset.field === field)
      ?.focus({ preventScroll: true });
  });
  function updateCopy() {
    root.querySelectorAll('[data-language]').forEach((el) => {
      el.classList.toggle('selected', el.dataset.language === s.lang);
      el.querySelector('button')?.setAttribute('aria-pressed', String(el.dataset.language === s.lang));
    });
    const box = $('#message-preview');
    if (box && (s.route !== 'news' || s.edit.notice)) {
      const push = s.route !== 'news',
        data = push ? s.push : s.edit.notice;
      box.innerHTML = messagePreview(s);
      const list = missing(data);
      $('#completion').textContent = list.length
        ? list.join(', ') + ' 입력 필요'
        : '네 언어 모두 채웠어요';
      $('#completion').classList.toggle('invalid', !!list.length);
      if (push) {
        $('#send').disabled = !s.agreed || !!list.length;
        $('#agree').checked = s.agreed;
      }
    }
    $('#save-area').innerHTML = saveBar(s);
  }
  root.addEventListener('focusin', (e) => {
    const { lang } = e.target.dataset;
    if (lang && lang !== s.lang) {
      s.lang = lang;
      updateCopy();
    }
  });
  root.addEventListener('input', (e) => {
    if (!s.user || s.busy) return;
    const { kind, lang, field } = e.target.dataset;
    if (!field) return;
    const value = e.target.value;
    if (field === 'agree') s.agreed = e.target.checked;
    else if (lang) {
      if (kind === 'push') {
        s.commandId = null;
        s.agreed = false;
      }
      (kind === 'push' ? s.push : s.edit[kind]).localized[lang][field] = value;
    } else if (kind === 'period') {
      s.period[field] = value;
      const period = formatPeriod(s.period);
      s.periodDirty = !same(s.period, parsePeriod(s.base.maintenance.maintenancePeriod));
      s.edit.maintenance.maintenancePeriod = s.periodDirty
        ? period
        : s.base.maintenance.maintenancePeriod;
      $('#period-text').textContent = s.edit.maintenance.maintenancePeriod || '시간을 입력해 주세요';
    } else if (kind === 'dates') s.edit.themes[s.theme].override[field] = value;
    updateCopy();
  });
  // 날짜 입력 도중 폼을 다시 만들면 포커스와 다음 버튼 클릭이 사라진다.
  root.addEventListener('change', (e) => {
    if (!['period', 'dates'].includes(e.target.dataset.kind)) return;
    const chart = $('#timeline');
    const x = chart.querySelector('.scroll').scrollLeft;
    chart.innerHTML = timeline(s);
    chart.querySelector('.scroll').scrollLeft = x;
  });
  observe(s.env);
}
