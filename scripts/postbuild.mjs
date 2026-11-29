// After `vite build`: give every route its own index.html (same app; route title, description, canonical,
// Open Graph and robots; a static no-JavaScript fallback with the route's links), then 404.html, sitemap.xml
// and robots.txt. Deep links then load directly from any static host, and the checkers can test each route.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('site');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const { site, routes } = JSON.parse(fs.readFileSync('routes.json', 'utf8'));
const byId = Object.fromEntries(routes.map((r) => [r.id, r]));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const label = { home: 'Cura home', overview: 'Overview', patients: 'Patients', patient: 'Ramesh Sharma (sample patient)', 'consult-new': 'New consultation', 'consult-live': 'Live consultation (sample)', 'consult-notes': 'Clinical notes (sample)', 'consult-rx': 'Prescription review (sample)', prescription: 'Approved prescription (sample)', 'not-found': 'Page not found' };

function page(r) {
  const url = site.origin + (r.path.endsWith('.html') ? '/' + r.path.replace(/^\//, '') : r.path);
  const head = [
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    r.indexable ? '' : '<meta name="robots" content="noindex" />',
  ].filter(Boolean).join('\n  ');
  let out = html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(r.title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*"/, `$1${esc(r.description)}"`)
    .replace(/(<meta property="og:title" content=")[^"]*"/, `$1${esc(r.title)}"`)
    .replace(/(<meta property="og:image" content=")\/og\.png"/, `$1${site.origin}/og.png"`)
    .replace('</head>', `  ${head}\n</head>`);
  if (r.id !== 'home') {
    const links = r.links.map((id) => byId[id]).filter(Boolean).map((t) => `<li><a href="${t.path}">${esc(label[t.id] ?? t.title)}</a></li>`).join('');
    out = out.replace(/<main id="main">[\s\S]*?<\/main>/, `<main id="main">\n        <p>Cura · demo workspace</p>\n        <h1>${esc(r.title.replace(/ · Cura$/, ''))}</h1>\n        <p>${esc(r.description)}</p>\n        <p>The Cura workspace needs JavaScript to run. All data is fictional and stays in this browser.</p>\n        <ul>${links}<li><a href="/">Back to website</a></li></ul>\n      </main>`);
  }
  return out;
}
let n = 0;
for (const r of routes) {
  const file = r.path === '/' ? path.join(root, 'index.html') : r.path.endsWith('.html') ? path.join(root, r.path) : path.join(root, r.path, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, page(r)); n++;
}
for (const [p, t] of [['/app/patients/CUR-1071/', 'Fatima Khan · Cura'], ['/app/patients/CUR-1057/', 'Sunita Verma · Cura'], ['/app/consultations/CON-2001/', 'Consultation · Cura'], ['/app/prescriptions/RX-2987/', 'Prescription · Cura']]) {
  const file = path.join(root, p, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, page({ id: 'x', path: p, title: t, description: 'A page in the Cura demo workspace, with fictional patient data stored in this browser.', links: ['overview'], indexable: false })); n++;
}
fs.writeFileSync(path.join(root, '404.html'), page({ id: 'not-found', path: '/404.html', title: 'Page not found · Cura', description: 'This page does not exist in Cura. Go to the overview or back to the website.', links: ['overview'], indexable: false })); n++;
const indexable = routes.filter((r) => r.indexable);
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map((r) => `  <url><loc>${site.origin}${r.path}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(root, 'robots.txt'), `User-agent: *\nDisallow: /app/\nSitemap: ${site.origin}/sitemap.xml\n`);
console.log(`postbuild: wrote ${n} route pages, sitemap.xml, robots.txt`);
