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

// ---- Theme (colors, fonts, sizes, logo) — edited from the dashboard ----
const FONTS = {
  // English headings
  'Instrument Serif': 'ital@0;1', 'Playfair Display': 'ital,wght@0,400;0,600;1,400', 'DM Serif Display': 'ital@0;1', 'Fraunces': 'ital,wght@0,400;0,600;1,400', 'Cormorant Garamond': 'ital,wght@0,500;0,700;1,500', 'Space Grotesk': 'wght@400;600', 'Sora': 'wght@400;600', 'Syne': 'wght@500;700',
  // English body
  'Inter': 'wght@400;500;600', 'Manrope': 'wght@400;500;600', 'DM Sans': 'wght@400;500;600', 'Plus Jakarta Sans': 'wght@400;500;600', 'Work Sans': 'wght@400;500;600', 'Source Sans 3': 'wght@400;500;600', 'Poppins': 'wght@400;500;600',
  // Arabic
  'IBM Plex Sans Arabic': 'wght@400;500;600;700', 'Cairo': 'wght@400;500;600;700', 'Tajawal': 'wght@400;500;700', 'Almarai': 'wght@400;700', 'Noto Kufi Arabic': 'wght@400;500;600;700', 'Readex Pro': 'wght@400;500;600;700', 'Rubik': 'wght@400;500;600;700', 'Alexandria': 'wght@400;500;600;700',
  // Logo (Arabic display)
  'Aref Ruqaa': 'wght@700', 'Reem Kufi': 'wght@700', 'Lalezar': '', 'Amiri': 'wght@700', 'El Messiri': 'wght@700', 'Marhey': 'wght@600', 'Rakkas': '',
  // Handwritten notes
  'Caveat': 'wght@600', 'Kalam': 'wght@400;700', 'Patrick Hand': '', 'Gloria Hallelujah': '', 'Shadows Into Light': '',
};
const TH = { bg: '#120f0c', surface: '#1a1612', line: '#2e2720', text: '#efe6d3', muted: '#9c917e', accent: '#e8a33d', accent_text: '#2a1a04', font_heading: 'Instrument Serif', font_body: 'Inter', font_arabic: 'IBM Plex Sans Arabic', font_logo: 'Aref Ruqaa', font_note: 'Caveat', radius: 22, heading_size: 100, logo_ar: 'إسماعيل', logo_en: 'Ismael', logo_image: '', ...Object.fromEntries(Object.entries(site.theme || {}).filter(([, v]) => v !== '' && v != null)) };
const hex = (v, d) => (/^#[0-9a-fA-F]{3,8}$/.test(String(v || '').trim()) ? String(v).trim() : d);
const famList = [...new Set([TH.font_heading, TH.font_body, TH.font_arabic, TH.font_logo, TH.font_note])];
const fontsUrl = 'https://fonts.googleapis.com/css2?' + famList.map((f) => 'family=' + f.replace(/ /g, '+') + (FONTS[f] ? ':' + FONTS[f] : '')).join('&') + '&display=swap';
const cssFont = (f) => `"${String(f).replace(/"/g, '')}"`;
const lum = (h) => { const c = hex(h, '#000000').slice(1); const f = c.length === 3 ? c.split('').map((x) => x + x).join('') : c.slice(0, 6); const [r, g, bb] = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * bb; };
const themeVars = `color-scheme:${lum(TH.bg) > 0.5 ? 'light' : 'dark'};--bg:${hex(TH.bg, '#120f0c')};--bg2:${hex(TH.surface, '#1a1612')};--line:${hex(TH.line, '#2e2720')};--ink:${hex(TH.text, '#efe6d3')};--mut:${hex(TH.muted, '#9c917e')};--acc:${hex(TH.accent, '#e8a33d')};--accink:${hex(TH.accent_text, '#2a1a04')};--f-head:${cssFont(TH.font_heading)};--f-body:${cssFont(TH.font_body)};--f-ar:${cssFont(TH.font_arabic)};--f-logo:${cssFont(TH.font_logo)};--f-note:${cssFont(TH.font_note)};--r:${Math.max(0, Math.min(40, Number(TH.radius) || 0))}px;--h1:${Math.max(60, Math.min(140, Number(TH.heading_size) || 100)) / 100}`;
const logoHtml = (prefix) => (TH.logo_image ? `<img src="${prefix}${esc(String(TH.logo_image).replace(/^\//, ''))}" alt="${esc(TH.logo_en || TH.logo_ar)}">` : `${TH.logo_ar ? `<b>${esc(TH.logo_ar)}</b>` : ''}${TH.logo_en ? `<i>${esc(TH.logo_en)}</i>` : ''}`);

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
  h = h.replace('{{@fonts_url}}', fontsUrl.replace(/&/g, '&amp;')).replace('{{@theme_vars}}', themeVars).replace('{{@theme_bg}}', hex(TH.bg, '#120f0c'));
  h = h.split('{{@logo}}').join(logoHtml(prefix)).replace('{{@logo_label}}', esc((TH.logo_en || TH.logo_ar) + ' — home')).replace('{{@ghost}}', esc(TH.logo_ar || TH.logo_en));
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
