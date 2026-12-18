// Renders the employer page (/hire and /es/contratar) from content/hire.{en,es}.json.
// Called by tools/build.mjs. Placeholders ([bracketed] text) are filtered here at build
// time, so they never reach the HTML; the build prints what was hidden.

import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://www.paolabramlett.com';
const ROUTES = { en: '/hire/', es: '/es/contratar/' };
const HIRE_CSS_V = '1';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ── Placeholders ────────────────────────────────────── */
export const isPlaceholder = v => typeof v === 'string' && /\[[^\]]*\]/.test(v);
const isReal = v => typeof v === 'string' && v.trim() !== '' && !isPlaceholder(v);

function makeTracker() {
  const hidden = [];
  // real(where, value): true when the value can be shown; records it when hidden
  const real = (where, value) => {
    if (isReal(value)) return true;
    if (isPlaceholder(value)) hidden.push(`${where}: ${value}`);
    return false;
  };
  return { hidden, real };
}

/* ── Shared bits ─────────────────────────────────────── */
const arrow = '<span class="arrow" aria-hidden="true">→</span>';
const lines = arr => arr.map(esc).join('<br />');

function resolveHref(href, links) {
  return links[href] || href;
}

function button(cta, links, extraClass = '') {
  const href = resolveHref(cta.href, links);
  const cls = `btn btn--${cta.style === 'primary' ? 'primary' : 'secondary'}${extraClass}`;
  const isResume = cta.href === 'resume';
  const ext = /^https?:/.test(href);
  const attrs = isResume ? ' download target="_blank" rel="noopener"' : ext ? ' target="_blank" rel="me noopener"' : '';
  return `<a class="${cls}" href="${esc(href)}"${attrs}>${esc(cta.label)}</a>`;
}

function sectionHead({ eyebrow, title, lead }, id, t, where) {
  return `        <div class="section-head">
          <div class="hire-head">
            <p class="hire-eyebrow">${esc(eyebrow)}</p>
            <h2 class="h2" id="${id}-title">${lines(title)}</h2>
          </div>${lead && t.real(`${where}.lead`, lead) ? `\n          <p class="body-lg">${esc(lead)}</p>` : ''}
        </div>`;
}

/* ── Components ──────────────────────────────────────── */
function factsList(hero, t) {
  const facts = hero.facts.filter((f, i) => t.real(`hero.facts[${i}].value`, f.value) && t.real(`hero.facts[${i}].label`, f.label));
  return `<h2 class="sr-only">${esc(hero.factsLabel)}</h2><dl class="hire-facts">${facts.map((f, i) => `<div><dt>${esc(f.label)}</dt><dd><span class="hire-facts__value">${esc(f.value)}</span>${t.real(`hero.facts[${i}].sub`, f.sub) ? `<span class="hire-facts__sub">${esc(f.sub)}</span>` : ''}</dd></div>`).join('')}</dl>`;
}

function capabilityCard(item, i) {
  return `          <article class="card hire-card reveal" style="--d:${i * 60}"><p class="hire-num" aria-hidden="true">${esc(item.n)}</p><h3>${esc(item.title)}</h3><p>${esc(item.body)}</p></article>`;
}

// External links (a live site) open in a new tab and say so to screen readers
function caseLink(link, labels) {
  const ext = link.external === true;
  return `<a class="link-arrow" href="${esc(link.href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(link.label)} ${arrow}${ext ? `<span class="sr-only"> ${esc(labels.newTab)}</span>` : ''}</a>`;
}

function caseCard(c, labels, t, i) {
  const w = `work.cases.${c.id}`;
  const rows = [
    ['role', labels.role, c.role],
    ['scope', labels.scope, c.scope],
    ['status', labels.status, c.status],
  ].filter(([k, , v]) => t.real(`${w}.${k}`, v));
  const rowHtml = rows.map(([k, label, v]) => k === 'status'
    ? `<div><dt>${esc(label)}</dt><dd class="state--${c.statusTone === 'live' ? 'live' : 'dev'}"><span class="dot dot--${c.statusTone === 'live' ? 'live' : 'dev'}" aria-hidden="true"></span>${esc(v)}</dd></div>`
    : `<div><dt>${esc(label)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const did = (c.did || []).filter((b, n) => t.real(`${w}.did[${n}]`, b));
  const outcome = t.real(`${w}.outcome`, c.outcome) ? c.outcome : null;
  const v = c.visual;
  const ar = `${v.w2} / ${v.h2}`;
  const img = `<img src="${v.src}-1x.webp" srcset="${v.src}-1x.webp 680w, ${v.src}-2x.webp ${v.w2}w" sizes="(max-width: 1023px) calc(100vw - 32px), 680px" width="${v.w2}" height="${v.h2}" alt="${esc(v.alt)}" loading="lazy" decoding="async" />`;
  return `          <article class="hire-case reveal" aria-labelledby="case-${esc(c.id)}">
            <div class="hire-case__body">
              <p class="hire-eyebrow">${esc(c.tag)}</p>
              <h3 id="case-${esc(c.id)}">${esc(c.title)}</h3>
              <p class="hire-case__summary">${esc(c.summary)}</p>
${rowHtml ? `              <dl class="spec hire-spec">${rowHtml}</dl>\n` : ''}${did.length ? `              <p class="hire-eyebrow hire-eyebrow--muted">${esc(labels.did)}</p>
              <ul class="hire-bullets">${did.map(b => `<li>${esc(b)}</li>`).join('')}</ul>\n` : ''}${outcome ? `              <div class="hire-outcome"><p class="hire-eyebrow">${esc(labels.outcome)}</p><p>${esc(outcome)}</p></div>\n` : ''}              ${caseLink(c.link, labels)}
            </div>
            <figure class="hire-case__visual" style="--ar:${ar}${v.focus ? `;--focus:${esc(v.focus)}` : ''}">${img}<figcaption class="caption-pill">${esc(v.caption)}</figcaption></figure>
          </article>`;
}

function toolingCard(tl) {
  return `          <article class="hire-tooling reveal">
            <div>
              <p class="hire-eyebrow">${esc(tl.tag)}</p>
              <h3>${esc(tl.title)}</h3>
              <p>${esc(tl.body)}</p>
            </div>
            <a class="link-arrow" href="${esc(tl.link.href)}">${esc(tl.link.label)} ${arrow}</a>
          </article>`;
}

function processStep(s, i) {
  return `          <li class="hire-step reveal" style="--d:${i * 60}"><p class="hire-num" aria-hidden="true">${esc(s.n)}</p><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`;
}

function toolkitGroup(g, i) {
  return `          <article class="card hire-tools reveal" style="--d:${i * 60}"><h3>${esc(g.name)}</h3><ul class="chip-row">${g.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></article>`;
}

function experienceRow(r, i, t) {
  const w = `experience.rows[${i}]`;
  // A row without real dates, role or company is hidden entirely.
  if (!t.real(`${w}.dates`, r.dates) | !t.real(`${w}.role`, r.role) | !t.real(`${w}.company`, r.company)) return '';
  return `          <li class="hire-exp reveal">
            <p class="hire-exp__dates">${esc(r.dates)}</p>
            <div class="hire-exp__role"><h3>${esc(r.role)}</h3><p>${esc(r.company)}</p></div>
${t.real(`${w}.description`, r.description) ? `            <p class="hire-exp__desc">${esc(r.description)}</p>\n` : ''}          </li>`;
}

// Reusable: one quote card
export function quoteCard(q) {
  return `          <figure class="hire-quote reveal">
            <span class="hire-quote__mark" aria-hidden="true">“</span>
            <blockquote><p>${esc(q.quote)}</p></blockquote>
            <figcaption><strong>${esc(q.name)}</strong><span>${esc(q.role)}</span></figcaption>
          </figure>`;
}

// Reusable: the whole References section, or '' when it must not render
export function referencesSection(data, t) {
  const tm = data.testimonials;
  if (!tm || tm.enabled !== true) {
    if (tm && isPlaceholder(tm.lead)) t.hidden.push(`testimonials.lead (section disabled): ${tm.lead}`);
    if (tm) (tm.items || []).forEach((q, i) => ['quote', 'name', 'role'].forEach(k => isPlaceholder(q[k]) && t.hidden.push(`testimonials.items[${i}].${k} (section disabled): ${q[k]}`)));
    return '';
  }
  const valid = (tm.items || []).filter((q, i) => [t.real(`testimonials.items[${i}].quote`, q.quote), t.real(`testimonials.items[${i}].name`, q.name), t.real(`testimonials.items[${i}].role`, q.role)].every(Boolean));
  if (!valid.length) return '';
  return `    <section class="section section--alt hire-section" id="references" aria-labelledby="references-title">
      <div class="wrap">
${sectionHead(tm, 'references', t, 'testimonials')}
        <div class="hire-quotes" data-count="${valid.length}">
${valid.map(quoteCard).join('\n')}
        </div>
      </div>
    </section>`;
}

/* ── Page ────────────────────────────────────────────── */
function page(L, d, t, V) {
  const other = L === 'en' ? 'es' : 'en';
  const url = SITE + ROUTES[L];
  const links = d.links;
  // Case cards with "enabled": false stay in the data but are skipped entirely
  const cases = d.work.cases.filter(c => {
    if (c.enabled !== false) return true;
    t.hidden.push(`work.cases.${c.id} (card disabled)`);
    return false;
  });
  const homeHref = L === 'es' ? '/es/' : '/';

  const exp = d.experience.rows.map((r, i) => experienceRow(r, i, t)).filter(Boolean);
  const references = referencesSection(d, t);
  const rendered = { bring: true, work: true, experience: exp.length > 0, toolkit: true, contact: true };
  const navLinks = d.nav.links.filter(l => rendered[l.href.slice(1)] !== false);

  const resumeBtn = (cls = '') => `<a class="btn btn--primary${cls}" href="${esc(links.resume)}" download target="_blank" rel="noopener">${esc(d.nav.resume)}</a>`;
  const lang = `<div class="lang" role="group" aria-label="${esc(d.nav.language)}"><a href="${ROUTES.en}" hreflang="en" lang="en"${L === 'en' ? ' aria-current="true"' : ''}>EN<span class="sr-only"> English</span></a><span class="lang__sep" aria-hidden="true">/</span><a href="${ROUTES.es}" hreflang="es" lang="es"${L === 'es' ? ' aria-current="true"' : ''}>ES<span class="sr-only"> Español</span></a></div>`;

  return `<!DOCTYPE html>
<html lang="${L}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${esc(d.meta.title)}</title>
  <meta name="description" content="${esc(d.meta.description)}" />
  <meta name="robots" content="noindex, follow" />
  <link rel="canonical" href="${url}" />
  <link rel="alternate" hreflang="${other}" href="${SITE}${ROUTES[other]}" />
  <meta name="author" content="Paola Bramlett" />
  <meta name="theme-color" content="#ffffff" />
  <meta property="og:type" content="profile" />
  <meta property="og:title" content="${esc(d.meta.title)}" />
  <meta property="og:description" content="${esc(d.meta.description)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${SITE}/assets/og-image.jpg" />
  <meta property="og:locale" content="${L === 'es' ? 'es_MX' : 'en_US'}" />
  <link rel="icon" href="/assets/icon-32.png" sizes="32x32" type="image/png" />
  <link rel="apple-touch-icon" href="/assets/icon-180.png" />

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@500&amp;family=Geist:wght@400;500;600&amp;family=Montserrat:wght@600;700&amp;display=swap" media="print" onload="this.media='all'" />
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@500&amp;family=Geist:wght@400;500;600&amp;family=Montserrat:wght@600;700&amp;display=swap" /></noscript>
  <link rel="stylesheet" href="/styles.css?v=${V}" />
  <link rel="stylesheet" href="/hire.css?v=${HIRE_CSS_V}" />
  <script>document.documentElement.classList.add('js');setTimeout(function(){if(!window.__pb)document.documentElement.classList.remove('js')},4000)</script>
</head>
<body class="hire-page">
  <a class="skip-link" href="#main">${L === 'es' ? 'Saltar al contenido' : 'Skip to content'}</a>
  <header class="nav">
    <nav class="wrap nav__inner" aria-label="${esc(d.nav.label)}">
      <a class="nav__logo" href="${homeHref}" aria-label="${esc(d.nav.home)}"><img src="/img/logo-p.webp" alt="" width="125" height="96" />Paola Bramlett</a>
      <ul class="nav__links">
${navLinks.map(l => `        <li><a href="${l.href}">${esc(l.label)}</a></li>`).join('\n')}
      </ul>
      <div class="nav__actions">
        ${lang}
        ${resumeBtn(' btn--sm')}
        <button class="nav__menu-btn" type="button" aria-expanded="false" aria-controls="nav-sheet" aria-label="${esc(d.nav.menu)}"><span></span><span></span></button>
      </div>
    </nav>
  </header>
  <div class="nav__sheet" id="nav-sheet">
${navLinks.map((l, i) => `    <a class="big" href="${l.href}" style="--i:${i}">${esc(l.label)}</a>`).join('\n')}
    ${resumeBtn().replace('class="btn', `style="--i:${navLinks.length}" class="btn`)}
  </div>

  <main id="main" class="hire">
    <section class="hire-hero" aria-labelledby="hire-title">
      <div class="aurora" aria-hidden="true"><div class="aurora__layer"><i class="aurora__glow"></i><i class="aurora__glow"></i><i class="aurora__glow"></i></div></div>
      <div class="wrap">
${t.real('hero.availability', d.hero.availability) ? `        <p class="hire-pill"><span class="dot dot--live" aria-hidden="true"></span>${esc(d.hero.availability)}</p>\n` : ''}        <h1 class="hire-title" id="hire-title"><span>${esc(d.hero.h1[0])}</span> <span class="gradient-text">${esc(d.hero.h1[1])}</span></h1>
        <div class="hire-hero__row">
          <p class="lead">${esc(d.hero.intro)}</p>
          <div class="hire-ctas">${d.hero.ctas.map(c => button(c, links)).join('')}</div>
        </div>
        ${factsList(d.hero, t)}
      </div>
    </section>

    <section class="section hire-section" id="bring" aria-labelledby="bring-title">
      <div class="wrap">
${sectionHead(d.bring, 'bring', t, 'bring')}
        <div class="hire-grid-3">
${d.bring.items.map(capabilityCard).join('\n')}
        </div>
      </div>
    </section>

    <section class="section hire-section" id="work" aria-labelledby="work-title">
      <div class="wrap">
${sectionHead(d.work, 'work', t, 'work')}
        <div class="hire-cases">
${cases.map((c, i) => caseCard(c, d.work.labels, t, i)).join('\n')}
${toolingCard(d.work.tooling)}
        </div>
      </div>
    </section>

    <section class="section hire-section" id="how-i-work" aria-labelledby="how-i-work-title">
      <div class="wrap">
${sectionHead(d.process, 'how-i-work', t, 'process')}
        <ol class="hire-steps">
${d.process.steps.map(processStep).join('\n')}
        </ol>
      </div>
    </section>

    <section class="section section--alt hire-section" id="toolkit" aria-labelledby="toolkit-title">
      <div class="wrap">
${sectionHead(d.toolkit, 'toolkit', t, 'toolkit')}
        <div class="hire-grid-3">
${d.toolkit.groups.map(toolkitGroup).join('\n')}
        </div>
      </div>
    </section>
${exp.length ? `
    <section class="section hire-section" id="experience" aria-labelledby="experience-title">
      <div class="wrap">
${sectionHead(d.experience, 'experience', t, 'experience')}
        <ol class="hire-exp-list">
${exp.join('\n')}
        </ol>
      </div>
    </section>
` : ''}${references ? `\n${references}\n` : ''}
    <section class="section hire-section" id="contact" aria-labelledby="contact-title">
      <div class="wrap">
        <div class="hire-band reveal">
          <p class="hire-eyebrow">${esc(d.contact.eyebrow)}</p>
          <h2 class="h2" id="contact-title">${lines(d.contact.title)}</h2>
          <p class="body-lg">${esc(d.contact.body)}</p>
          <div class="hire-ctas hire-ctas--center">${d.contact.ctas.map(c => button(c, links)).join('')}</div>
        </div>
      </div>
    </section>
  </main>

  <footer class="hire-footer">
    <div class="wrap">
      <p>${esc(d.footer.text)}</p>
      <a class="link-arrow" href="${esc(d.footer.link.href)}">${esc(d.footer.link.label)} ${arrow}</a>
    </div>
  </footer>

  <script src="/script.js?v=${V}" defer></script>
</body>
</html>
`;
}

export function buildHire({ ROOT, V, log = console.log }) {
  for (const L of ['en', 'es']) {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', `hire.${L}.json`), 'utf8'));
    const t = makeTracker();
    const html = page(L, data, t, V);
    const out = path.join(ROOT, ROUTES[L].replace(/^\//, ''), 'index.html');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, html);
    log('wrote', path.relative(ROOT, out));
    if (t.hidden.length) {
      log(`  [hire:${L}] ${t.hidden.length} placeholder(s) hidden:`);
      t.hidden.forEach(h => log('   -', h));
    }
  }
}
