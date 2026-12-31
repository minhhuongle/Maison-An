import { identity } from '../config/identity';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, Building2, ChartNoAxesCombined, CloudSun, Code2, Crown, Database, Facebook, HeartHandshake, QrCode, Server, Sparkles } from 'lucide-react';
import { LandingLanguageProvider, useLandingLanguage } from '../i18n/LandingLanguageContext';
const HotelExperience = lazy(() => import('./hotel-tour/HotelExperience'));
import './editorial.css';

const base = import.meta.env.BASE_URL;
const photos = base + 'aurelia-saigon/public/';
const heroImage = base + 'hospitality/aurelia-grand-entry-';
const standalone = import.meta.env.MODE === 'showcase';
const pmsUrl = standalone ? import.meta.env.VITE_SHOWCASE_PMS_URL : '/maisonan/?screen=/login';
const guestUrl = standalone ? import.meta.env.VITE_SHOWCASE_AURELIA_URL : '/aurelia-saigon';
const featureIcons = [Building2, ChartNoAxesCombined, Crown, QrCode, CloudSun, Sparkles];
const stack = [
  { Icon: Code2, items: ['TypeScript', 'React', 'Tailwind CSS', 'Framer Motion', 'Three.js', 'React Three Fiber'] },
  { Icon: Server, items: ['Node.js', 'Express'] },
  { Icon: Database, items: ['SQLite', 'Prisma'] },
];
const team = [
  { name: 'Lê Minh Hương', initials: 'MH', facebookUrl: 'https://www.facebook.com/boiboi.0207/' },
  { name: 'Lê Việt Anh', initials: 'VA', facebookUrl: 'https://www.facebook.com/viet.anh.349849' },
];
const external = { target: '_blank', rel: 'noopener noreferrer' } as const;
const wordmark = <span className="ed-mark"><span aria-hidden="true">✦</span>{identity.product}</span>;
const sections = ['giai-phap', 'cong-nghe', 'trai-nghiem-3d', 'doi-ngu'];

function TourEntry() {
  const anchor = useRef<HTMLElement>(null);
  const [load, setLoad] = useState(() => location.hash === '#trai-nghiem-3d' || /\/lobby-3d\/?$/.test(location.pathname));
  useEffect(() => {
    if (load) return;
    if (!window.IntersectionObserver) { setLoad(true); return; }
    const near = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setLoad(true);
    }, {rootMargin: '420px'});
    if (anchor.current) near.observe(anchor.current);
    return () => near.disconnect();
  }, [load]);
  const placeholder = <section className="ed-section" id="trai-nghiem-3d" ref={anchor} style={{minHeight:'72vh'}} aria-busy="true" />;
  return load ? <Suspense fallback={placeholder}><HotelExperience /></Suspense> : placeholder;
}

function Landing() {
  const { copy, language, setLanguage } = useLandingLanguage();
  const hero = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] });
  const caption = useTransform(scrollYProgress, [0, 1], [0, -46]);
  const offline = language === 'vi' ? 'Demo online chưa khả dụng' : 'Online demo unavailable';
  const launch = (url: string | undefined, label: string, classes: string, size: number) => url
    ? <a className={classes} href={url} {...external}>{label} <ArrowUpRight size={size} /></a>
    : <span className={classes} aria-disabled="true" title={label}>{offline}</span>;

  return <div className="ed" lang={language}>
    <a className="ed-skip" href="#ed-main">{copy.skip}</a>
    <header className="ed-head">
      <a href={base} aria-label={copy.home}>{wordmark}</a>
      <nav aria-label={copy.nav}>{sections.map((id, i) => <a key={id} href={'#' + id}>{copy.sections[i]}</a>)}</nav>
      <div className="ed-header-actions">
        <div className="ed-language" role="group" aria-label={copy.language}>
          <button type="button" lang="vi" aria-label="Tiếng Việt" aria-pressed={language === 'vi'} onClick={() => setLanguage('vi')}>VI</button>
          <button type="button" lang="en" aria-label="English" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
        </div>
        {launch(pmsUrl, copy.enter, 'ed-head-action', 15)}
      </div>
    </header>
    <main id="ed-main">
      <section className="ed-hero" ref={hero} aria-labelledby="ed-title">
        <div className="ed-hero-copy">
          <p className="ed-label">{copy.eyebrow}</p>
          <h1 id="ed-title">{copy.title}<br />{' '}<em>{copy.titleHotel}</em><br />{' '}<span className="ed-title-resort">{copy.titleResort}</span></h1>
          <p className="ed-lead">{copy.product}</p>
          <div className="ed-actions">
            {launch(pmsUrl, copy.open, 'ed-button ed-gold', 17)}
            {launch(guestUrl, copy.discover, 'ed-button ed-outline', 17)}
          </div>
        </div>
        <figure className="ed-hero-media">
          <div className="ed-hero-photo">
            <picture><source type="image/webp" srcSet={[640, 1120, 1600].map((width) => heroImage + width + '.webp ' + width + 'w').join(', ')}
              sizes="(max-width: 820px) 100vw, 59vw" />
              <img src={base + 'hospitality/aurelia-saigon-hero.jpg'} alt={copy.heroAlt} width={1672} height={941} fetchPriority="high" decoding="async" />
            </picture>
          </div>
          <motion.figcaption style={reduced ? undefined : { y: caption }}><span>Aurelia Grand Saigon</span><span>{copy.location}</span></motion.figcaption>
        </figure>
        <a href="#giai-phap" className="ed-down" aria-label={copy.viewSolutions}><ArrowDown size={19} /></a>
      </section>

      <section className="ed-section ed-intro" id="giai-phap">
        <div className="ed-section-head">
          <div><p className="ed-label">{copy.intro}</p><h2>{copy.introTitle}<br /><em>{copy.introEmphasis}</em></h2></div>
          <p>{copy.introBody}</p>
        </div>
        <div className="ed-launch-grid">
          <article><Building2 size={25} strokeWidth={1.4} /><h3>{identity.product}</h3><p>{copy.management}</p>{launch(pmsUrl, copy.managementLink, 'ed-project-link', 16)}</article>
          <article><Crown size={25} strokeWidth={1.4} /><h3>Aurelia Grand Saigon</h3><p>{copy.guests}</p>{launch(guestUrl, copy.guestsLink, 'ed-project-link', 16)}</article>
        </div>
      </section>

      <TourEntry />

      <section className="ed-section ed-features" id="nang-luc">
        <div className="ed-section-head">
          <div><p className="ed-label">{copy.features}</p><h2>{copy.featuresTitle}<br /><em>{copy.featuresEmphasis}</em></h2></div>
          <p>{copy.featuresBody}</p>
        </div>
        <div className="ed-feature-grid">{featureIcons.map((Icon, i) => <article key={i} className="ed-glass">
          <span className="ed-feature-icon"><Icon size={23} strokeWidth={1.55} /></span><h3>{copy.capabilities[i][0]}</h3><p>{copy.capabilities[i][1]}</p>
        </article>)}</div>
        <section className="ed-tech" id="cong-nghe" aria-labelledby="ed-tech-title">
          <div className="ed-tech-head"><h2 id="ed-tech-title">{copy.architecture}</h2><p>{copy.architectureIntro}</p></div>
          <div className="ed-tech-layers">{stack.map(({ Icon, items }, i) => <article key={items[0]} className="ed-tech-layer">
            <span className="ed-tech-icon"><Icon size={38} strokeWidth={1.55} aria-hidden="true" /></span>
            <h3>{copy.stack[i][0]}</h3><p>{copy.stack[i][1]}</p>
            <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>)}</div>
        </section>
      </section>

      <section className="ed-mission" id="doi-ngu">
        <figure><img src={photos + 'aurelia-afternoon-tea.jpg'} alt={copy.missionAlt} loading="lazy" /></figure>
        <div>
          <p className="ed-label">{copy.mission}</p>
          <h2>{copy.missionTitle}<br /><em>{copy.missionEmphasis}</em></h2>
          <p>{copy.missionBody}</p>
          <h3>{copy.team}</h3>
          <div className="ed-team">{team.map((member) => (
            <a key={member.name} href={member.facebookUrl} {...external} aria-label={member.name + ' ' + copy.facebook}>
              <span aria-hidden="true">{member.initials}</span>
              <strong>{member.name}</strong>
              <Facebook size={15} aria-hidden="true" focusable="false" />
            </a>
          ))}</div>
        </div>
      </section>

      <section className="ed-thanks">
        <HeartHandshake size={25} strokeWidth={1.4} /><h2>{copy.thanks}</h2>
        <p>{copy.thanksBody}</p>
        {pmsUrl ? <a href={pmsUrl} className="ed-text-link" {...external}>{copy.explore} <ArrowRight size={16} /></a> :
          <span className="ed-text-link" aria-disabled="true">{offline}</span>}
      </section>
    </main>
    <footer className="ed-foot"><a href={base} aria-label={copy.home}>{wordmark}</a>
      <span>{copy.footer}</span><a href="#ed-main">{copy.top}</a>
    </footer>
  </div>;
}

export default function Editorial() {
  return <LandingLanguageProvider><Landing /></LandingLanguageProvider>;
}
