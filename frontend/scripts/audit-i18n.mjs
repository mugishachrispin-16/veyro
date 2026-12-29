import fs from 'fs';
import path from 'path';

const dir = path.resolve('src/pages');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.jsx'));

function extract(src) {
  const tCalls = [];
  const reT = /\bt\(\s*(?:'([^'\\]*(?:\\.[^'\\]*)*)'|"([^"\\]*(?:\\.[^"\\]*)*)"|`([^`\\]*(?:\\.[^`\\]*)*)`)/g;
  let m;
  while ((m = reT.exec(src))) tCalls.push(m[1] || m[2] || m[3]);

  let s = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

  const jsx = [];
  const reJ = />([^<>{}\n][^<>{}]*)</g;
  while ((m = reJ.exec(s))) {
    const txt = m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
    if (txt && /[A-Za-z]{3,}/.test(txt) && !/^[A-Z0-9_ ]+$/.test(txt) && txt.length > 2) jsx.push(txt);
  }

  const attrs = [];
  const reA = /(placeholder|title|aria-label|alt)\s*=\s*["']([^"']+)["']/g;
  while ((m = reA.exec(s))) attrs.push(m[2]);

  const toasts = [];
  const reToast = /(?:toast\.(?:success|error|info|warning)|setError|alert)\(\s*["']([^"']{6,})["']/g;
  while ((m = reToast.exec(s))) toasts.push(m[1]);

  return { tCalls, jsx, attrs, toasts, usesI18n: /useI18n/.test(src) };
}

const routes = {
  LandingPage: '/',
  Login: '/login',
  ForcePasswordChange: '/force-password-change',
  Dashboard: '/dashboard',
  AdminDashboard: '/dashboard (admin)',
  StaffDashboard: '/dashboard (staff)',
  Analytics: '/analytics',
  Inventory: '/inventory',
  StockIn: '/stock-in',
  StockOut: '/stock-out',
  Adjustments: '/adjustments',
  Borrowings: '/borrowings',
  Returns: '/returns',
  Requests: '/requests',
  Leftovers: '/leftovers',
  DamageLiabilities: '/damage-liabilities',
  Budget: '/budget',
  Reports: '/reports',
  Suppliers: '/suppliers',
  Departments: '/departments',
  Users: '/users',
  ActivityLogs: '/activity-logs',
  Notifications: '/notifications',
  Profile: '/profile',
};

const report = [];
for (const f of files.sort()) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const r = extract(src);
  const hard = [...new Set([...r.jsx, ...r.attrs, ...r.toasts])];
  const name = f.replace('.jsx', '');
  report.push({
    file: f,
    route: routes[name] || '',
    usesI18n: r.usesI18n,
    tCount: r.tCalls.length,
    hardCount: hard.length,
    sample: hard.slice(0, 8),
  });
}

console.log(JSON.stringify(report, null, 2));
