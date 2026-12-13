// Builds the static site from content/site.json + content/projects.json.
// Output: dist/index.html (English) and dist/ar/index.html (Arabic), plus static files.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';

const site = JSON.parse(readFileSync('content/site.json', 'utf8'));
const projects = JSON.parse(readFileSync('content/projects.json', 'utf8'));
const rawTpl = readFileSync('template.html', 'utf8');
// Sections that can be shown, hidden and reordered from the dashboard (site.sections).
const blocks = {};
let tpl = rawTpl.replace(/<section id="(what|skills|tools|how|work|kind)">[\s\S]*?<\/section>\n?/g, (m, id) => { const first = !Object.keys(blocks).length; blocks[id === 'kind' ? 'testimonials' : id] = m; return first ? '{{@sections}}' : ''; });


const iconCache = {};
const iconSvg = (name) => {
  if (!(name in iconCache)) {
    const f = `icons/${name}.svg`;
    iconCache[name] = existsSync(f) ? readFileSync(f, 'utf8').replace(/\s*\n\s*/g, ' ').replace(/ class="[^"]*"/, '').replace(/width="24"/, 'width="1em"').replace(/height="24"/, 'height="1em"').replace('<svg', '<svg aria-hidden="true"') : '';
  }
  return iconCache[name];
};
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Text fields may contain <em>…</em> for the accent word; everything else is escaped.
const rich = (t) => esc(t).replace(/&lt;em&gt;/g, '<em>').replace(/&lt;\/em&gt;/g, '</em>').replace(/&lt;em style=&quot;([^&]*)&quot;&gt;/g, '<em style="$1">');
const pair = (en, ar, fn = esc) => `<span lang="en">${fn(en)}</span><span lang="ar">${fn(ar)}</span>`;

const skillsHtml = site.skills.map((s) => `<article><i class="ti ti-${esc(s.icon)}" aria-hidden="true"></i><h3>${pair(s.title_en, s.title_ar)}</h3><p>${pair(s.text_en, s.text_ar)}</p></article>`).join('');

const toolsHtml = site.tools.map((g) => `<div><h3>${pair(g.group_en, g.group_ar)}</h3><ul>${(g.items || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('');

const L = { live: ['Live', 'يعمل حالياً'], built: ['Built and tested', 'مبني ومُختبر'], testing: ['In testing', 'قيد الاختبار'], demo: ['Demo project', 'مشروع تجريبي'] };
const groups = site.work_groups || [];
const workHtml = (prefix) => groups.map((g) => {
  const items = projects.filter((w) => !w.hidden && (w.group || 'automation') === g.id);
  if (!items.length) return '';
  const shots = items.filter((w) => w.cover && w.status !== 'coming-soon');
  const img = (w) => `${prefix}${esc(w.cover.replace(/^\//, ''))}`;
  const gallery = shots.length ? `<div class="gal"><div><div class="cv"><img src="${img(shots[0])}" alt="${esc(shots[0].title_en)}" loading="lazy"></div>${shots.length > 1 ? `<div class="th">${shots.map((w, i) => `<button type="button" data-src="${img(w)}" data-id="${esc(w.id)}" aria-label="${esc(w.title_en)}"${i ? '' : ' aria-current="true"'}><img src="${img(w)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div></div>` : '';
  const line = (en, ar, ven, var_, cls = '') => (ven ? `<div${cls}><dt>${pair(en, ar)}</dt><dd>${pair(ven, var_)}</dd></div>` : '');
  const list = items.map((w) => {
    if (w.status === 'coming-soon') return `<li class="pj soon-pj"><h4>${pair(w.title_en, w.title_ar)}</h4><span class="soon">${pair('Case study coming soon', 'دراسة الحالة قريباً')}</span></li>`;
    const dl = (en, ar, ven, var_) => (ven ? `<dt>${pair(en, ar)}</dt><dd>${pair(ven, var_)}</dd>` : '');
    const details = dl('The problem', 'المشكلة', w.problem_en, w.problem_ar) + dl('The targeting hook', 'فكرة الاستهداف', w.hook_en, w.hook_ar) + dl('What I built', 'ما بنيته', w.solution_en, w.solution_ar);
    const res = w.results_en ? `<dl class="rs"><dt>${pair('Results', 'النتائج')}</dt><dd>${pair(w.results_en, w.results_ar)}</dd></dl>` : '';
    return `<li class="pj"${w.cover ? ` data-src="${img(w)}" data-id="${esc(w.id)}"` : ''}><div class="pjh"><h4>${pair(w.title_en, w.title_ar)}</h4><span class="st ${w.status === 'live' ? 'live' : ''}">${pair(...(L[w.status] || ['', '']))}</span></div><div class="pjb"><details class="more"><summary>${pair('Details', 'التفاصيل')}</summary><dl>${details}</dl></details>${res}</div></li>`;
  }).join('');
  const allTags = [...new Set(items.flatMap((w) => w.tags || []))];
  return `<article class="grp${gallery ? '' : ' nogal'}">${gallery}<div class="bd"><div class="gh"><i class="ti ti-${esc(g.icon)}" aria-hidden="true"></i><div><h3>${pair(g.title_en, g.title_ar)}</h3><p>${pair(g.text_en, g.text_ar)}</p></div><span class="ct">${items.length}</span></div><ul class="pjs">${list}</ul><div class="tg">${allTags.map((t) => `<span>${esc(t)}</span>`).join('')}</div></div></article>`;
}).join('');

const c = site.contact || {};
const waNum = String(c.whatsapp || '').replace(/[^\d]/g, '');
const waLink = (lang) => `https://wa.me/${waNum}?text=${encodeURIComponent(lang === 'ar' ? c.whatsapp_message_ar || '' : c.whatsapp_message_en || '')}`;

const defaultSections = ['what', 'skills', 'tools', 'how', 'work', 'testimonials'].map((type) => ({ type }));
const sectionList = (site.sections && site.sections.length ? site.sections : defaultSections).filter((s) => s && s.show !== false);
const shown = new Set(sectionList.map((s) => s.type));
const slug = (s, i) => 'sec-' + (String(s.id || '').toLowerCase().replace(/[^a-z0-9-]/g, '') || i);
function customHtml(s, i, prefix) {
  const items = (s.items || []).filter((x) => x.title_en || x.title_ar || x.text_en);
  const img = s.image ? `<div class="cimg"><img src="${prefix}${esc(String(s.image).replace(/^\//, ''))}" alt="${esc(s.title_en || s.label_en || '')}" loading="lazy"></div>` : '';
  const grid = items.length ? `<div class="sk">${items.map((x) => `<article>${x.icon ? `<i class="ti ti-${esc(x.icon)}" aria-hidden="true"></i>` : ''}<h3>${pair(x.title_en, x.title_ar)}</h3><p>${pair(x.text_en, x.text_ar)}</p></article>`).join('')}</div>` : '';
  const btn = s.button_link ? `<a class="btn p cbtn" data-ev="custom_${esc(slug(s, i))}" href="${esc(s.button_link)}">${pair(s.button_en || 'Learn more', s.button_ar || 'اعرف المزيد')}</a>` : '';
  return `<section id="${slug(s, i)}" class="cs"><div class="wrap">${s.label_en || s.label_ar ? `<h2 class="lab">${pair(s.label_en, s.label_ar)}</h2>` : ''}${s.title_en || s.title_ar ? `<h3 class="ct2">${pair(s.title_en, s.title_ar)}</h3>` : ''}${s.text_en || s.text_ar ? `<p class="ctx">${pair(s.text_en, s.text_ar)}</p>` : ''}${img}${grid}${btn}</div></section>\n`;
}
const stepsHtml = (site.steps || []).map((s) => `<div><b>${pair(s.title_en, s.title_ar)}</b><p>${pair(s.text_en, s.text_ar)}</p></div>`).join('');

function render(lang) {
  const prefix = lang === 'ar' ? '../' : '';
  const used = new Set();
  const secHtml = sectionList.map((s, i) => { if (s.type === 'custom') return customHtml(s, i, prefix); if (!blocks[s.type] || used.has(s.type)) return ''; used.add(s.type); return blocks[s.type]; }).join('');
  let h = tpl.replace('{{@sections}}', secHtml);
  const nav = [['skills', 'nav_skills'], ['how', 'nav_approach'], ['work', 'nav_work']].filter(([id]) => shown.has(id)).map(([id, k]) => `<a href="#${id}">{{${k}}}</a>`).join('\n ');
  h = h.replace('{{@nav_links}}', nav).replace('{{@steps}}', stepsHtml);
  for (const [k, v] of Object.entries(site.text)) h = h.split(`{{${k}}}`).join(pair(v.en, v.ar, rich));
  h = h.replace('{{@skills}}', skillsHtml).replace('{{@tools}}', toolsHtml).replace('{{@work}}', workHtml(prefix));
  const ill = site.hero_visual === 'illustration';
  h = h.split('{{@hero_src}}').join(prefix + (ill ? 'images/ismael-avatar.svg' : 'images/ismael-cut.webp')).replace('{{@hero_cls}}', ill ? ' ill' : '');
  h = h.split('{{@email}}').join(esc(c.email)).split('{{@linkedin}}').join(esc(c.linkedin));
  h = h.replace('{{@whatsapp_btn}}', waNum ? `<a class="btn p" data-ev="whatsapp" href="${esc(waLink(lang))}"><i class="ti ti-brand-whatsapp"></i>${pair(site.text.btn_whatsapp.en, site.text.btn_whatsapp.ar)}</a>` : '');
  h = h.replace('{{@hero_wa}}', waNum ? `<a class="btn p" data-ev="hero_whatsapp" href="${esc(waLink(lang))}"><i class="ti ti-brand-whatsapp"></i>${pair(site.text.btn_whatsapp.en, site.text.btn_whatsapp.ar)}</a>` : '');
  const tl = (site.testimonials || []).filter((x) => x.quote_en || x.quote_ar);
  h = h.replace('{{@testimonials}}', tl.length ? `<div class="wrap"><h2 class="lab">${pair('What people say', 'ماذا يقولون')}</h2><div class="tst">${tl.map((x) => `<figure><blockquote>${pair(x.quote_en, x.quote_ar)}</blockquote><figcaption>${pair(x.who_en, x.who_ar)}</figcaption></figure>`).join('')}</div></div>` : '');
  h = h.replace('<section id="kind"></section>\n', '');
  h = h.replace('{{@whatsapp_float}}', waNum ? `<a class="wa" data-ev="whatsapp_float" href="${esc(waLink(lang))}" aria-label="WhatsApp"><i class="ti ti-brand-whatsapp"></i></a>` : '');
  h = h.replace('/*SITE*/', JSON.stringify({ contact: { email: c.email }, bubble_lines: site.bubble_lines }).replace(/</g, '\\u003c'));
  h = h.replace(/<i class="ti ti-([a-z0-9-]+)"([^>]*)><\/i>/g, (m, n, rest) => `<i class="ti ti-${n}"${rest}>${iconSvg(n)}</i>`);
  if (/\{\{[@a-z_]+\}\}/.test(h)) throw new Error('Unfilled placeholder: ' + h.match(/\{\{[@a-z_]+\}\}/)[0]);
  if (lang === 'ar') {
    const R = [
      ['<html lang="en" dir="ltr">', '<html lang="ar" dir="rtl">'],
      ['<title>Ismael — Senior Growth Marketer</title>', '<title>إسماعيل — مسوّق نمو أول</title>'],
      ['<link rel="canonical" href="https://ismael-growth.digital/">', '<link rel="canonical" href="https://ismael-growth.digital/ar/">'],
      ['<meta property="og:url" content="https://ismael-growth.digital/">', '<meta property="og:url" content="https://ismael-growth.digital/ar/">'],
      ['<meta property="og:title" content="Ismael — Senior Growth Marketer">', '<meta property="og:title" content="إسماعيل — مسوّق نمو أول">'],
      ['<meta property="og:locale" content="en_US">\n<meta property="og:locale:alternate" content="ar_AR">', '<meta property="og:locale" content="ar_AR">\n<meta property="og:locale:alternate" content="en_US">'],
    ];
    for (const [a, b] of R) h = h.replace(a, b);
    h = h.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(site.seo?.description_ar || '')}">`);
    h = h.replace(/(href|src)="(images\/|favicon\.svg)/g, '$1="../$2');
  } else {
    h = h.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(site.seo?.description_en || '')}">`);
  }
  return h;
}

if (existsSync('dist')) rmSync('dist', { recursive: true });
mkdirSync('dist/ar', { recursive: true });
cpSync('static', 'dist', { recursive: true });
writeFileSync('dist/index.html', render('en'));
writeFileSync('dist/ar/index.html', render('ar'));
console.log('Built dist/index.html and dist/ar/index.html');
