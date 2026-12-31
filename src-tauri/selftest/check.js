// Runs inside the real window of a build made with `--features selftest`; see scripts/selftest.mjs.
(async () => {
  // WebView2 says "finished" once more after a navigation the app refused, and runs this again.
  if (window.top !== window || window.selftest) return;
  window.selftest = true;
  const out = {};
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, ms = 15000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(50)) if (f()) return true;
    return false;
  };
  const invoke = window.__TAURI_INTERNALS__.invoke;
  const refused = (command, args) =>
    invoke(command, args).then(
      () => false,
      () => true,
    );
  const blocked = [];
  document.addEventListener('securitypolicyviolation', (e) => blocked.push(`${e.violatedDirective} ${e.blockedURI}`));
  try {
    // A second visit to this script means that a navigation went through.
    if (sessionStorage.getItem('selftest')) throw new Error('trang bị tải lại');
    sessionStorage.setItem('selftest', '1');
    out.app = window.loafstackApp;
    out.address = location.origin;
    out.opened = location.hash;
    out.routes = [];
    addEventListener('hashchange', () => out.routes.push(location.hash));
    out.restored = JSON.parse(localStorage.getItem('loafstack:v1'))?.state?.report?.['them-xe'] ?? null;
    out.textSize = document.documentElement.style.fontSize;

    location.hash = '#/pho?muc=7&xe=8&kiot=1&tu=1&day=1&phu=1&kho=2';
    out.scene = await until(
      () => document.querySelector('.stage canvas') && document.querySelectorAll('.tag').length > 8,
    );
    out.webgl = Boolean(document.createElement('canvas').getContext('webgl2'));
    await wait(1500);
    let frames = 0;
    let going = true;
    (function tick() {
      frames++;
      if (going) requestAnimationFrame(tick);
    })();
    const from = performance.now();
    await wait(2500);
    going = false;
    out.fps = Math.round((frames * 1000) / (performance.now() - from));

    // Saving goes to a file; the script that started the app reads it afterwards.
    location.hash = '#/on-tap';
    const press = async (text) => {
      const find = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text));
      if (!(await until(find, 5000))) throw new Error(`không thấy nút ${text}`);
      find().click();
      await wait(100);
    };
    await press('Bắt đầu lật thẻ');
    await press('Lật thẻ');
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
    await wait(700);

    // The licences of what is inside have to come along with the app.
    location.hash = '#/gioi-thieu';
    await press('Xem toàn văn');
    out.licences = await until(() => document.querySelector('.licences')?.textContent.includes('tauri'), 5000);

    // The page must be able to do only what it needs.
    out.ownPagesClean = blocked.length === 0 ? true : blocked.slice(0, 5);
    out.offline = await fetch('https://example.com').then(
      () => false,
      () => true,
    );
    out.noOpenDialog = await refused('plugin:dialog|open', { options: {} });
    out.noWindowControl = await refused('plugin:window|close', { label: 'main' });
    out.noUnknown = await refused('khong_co', {});
    out.badProgressRefused = await refused('save_progress', { text: 'không phải json' });
    out.newWindow = window.open('https://example.com') === null;
    location.href = 'https://example.com/';
    await wait(1200);
    out.stayed = location.origin === out.address;
  } catch (e) {
    out.error = String(e?.message ?? e);
  }
  await invoke('selftest_done', { report: out });
})();
