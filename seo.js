// Title, canonical, Open Graph, and JSON-LD for https://dubbedanime.in.
(function () {
  const ORIGIN = 'https://dubbedanime.in';
  const SITE = 'DubbedAnime';

  const HOME = {
    title: 'Dubbed Anime List — Tamil, Hindi & Telugu | DubbedAnime',
    description: 'Indian dubbed anime list for Tamil, Telugu, Hindi, Malayalam, and Kannada. See which series and movies are dubbed, and where to stream them.',
  };

  const LANGUAGES = {
    Tamil: {
      title: 'Tamil Dubbed Anime List | DubbedAnime',
      description: 'Explore the Tamil dubbed anime list in India. See which series and movies have a Tamil dub, and where to stream them.',
    },
    Telugu: {
      title: 'Telugu Dubbed Anime List | DubbedAnime',
      description: 'Explore the Telugu dubbed anime list in India. See which series and movies have a Telugu dub, and where to stream them.',
    },
    Hindi: {
      title: 'Hindi Dubbed Anime List | DubbedAnime',
      description: 'Explore the Hindi dubbed anime list in India. See which series and movies have a Hindi dub, and where to stream them.',
    },
    Malayalam: {
      title: 'Malayalam Dubbed Anime List | DubbedAnime',
      description: 'Explore the Malayalam dubbed anime list in India. See which series and movies have a Malayalam dub, and where to stream them.',
    },
    Kannada: {
      title: 'Kannada Dubbed Anime List | DubbedAnime',
      description: 'Explore the Kannada dubbed anime list in India. See which series and movies have a Kannada dub, and where to stream them.',
    },
  };

  const TYPES = {
    Series: {
      title: 'Dubbed Anime Series | DubbedAnime',
      description: 'Anime series dubbed in Tamil, Telugu, Hindi, Malayalam, or Kannada, and where to stream them in India.',
      heading: 'Dubbed Anime Series',
    },
    Movie: {
      title: 'Dubbed Anime Movies | DubbedAnime',
      description: 'Anime movies dubbed in Tamil, Telugu, Hindi, Malayalam, or Kannada, and where to stream them in India.',
      heading: 'Dubbed Anime Movies',
    },
  };

  function clip(text, max) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= max) return clean;
    return clean.slice(0, max - 1).trimEnd() + '…';
  }

  function abs(path) {
    if (!path) return ORIGIN + '/';
    if (/^https?:\/\//i.test(path)) return path;
    if (path.startsWith('/')) return ORIGIN + path;
    return ORIGIN + '/' + path.replace(/^\.\//, '');
  }

  function upsertMeta(attr, key, content) {
    let el = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  }

  function removeMeta(attr, key) {
    document.head.querySelectorAll(`meta[${attr}="${key}"]`).forEach((el) => el.remove());
  }

  function apply(opts) {
    const title = opts.title || SITE;
    const description = clip(opts.description || '', 160);
    const url = abs(opts.path == null ? '/' : opts.path);
    document.title = title;
    if (description) upsertMeta('name', 'description', description);
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = url;
    upsertMeta('property', 'og:title', title);
    if (description) upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:type', opts.type || 'website');
    upsertMeta('property', 'og:site_name', SITE);
    upsertMeta('property', 'og:locale', 'en_IN');
    upsertMeta('name', 'twitter:title', title);
    if (description) upsertMeta('name', 'twitter:description', description);
    if (opts.image) {
      upsertMeta('property', 'og:image', opts.image);
      upsertMeta('property', 'og:image:alt', opts.imageAlt || title);
      upsertMeta('name', 'twitter:image', opts.image);
      upsertMeta('name', 'twitter:card', 'summary_large_image');
    } else {
      removeMeta('property', 'og:image');
      removeMeta('property', 'og:image:alt');
      removeMeta('name', 'twitter:image');
      upsertMeta('name', 'twitter:card', 'summary');
    }
    upsertMeta('name', 'robots', opts.robots || 'index, follow');
  }

  function jsonLd(data, id) {
    const elId = id || 'seo-jsonld';
    let el = document.getElementById(elId);
    if (!el) {
      el = document.createElement('script');
      el.type = 'application/ld+json';
      el.id = elId;
      document.head.appendChild(el);
    }
    el.textContent = JSON.stringify(data);
  }

  function setImage(url) {
    if (!url) return;
    upsertMeta('property', 'og:image', url);
    upsertMeta('property', 'og:image:alt', document.title);
    upsertMeta('name', 'twitter:image', url);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
  }

  function stateFromLocation() {
    const p = new URLSearchParams(location.search);
    return {
      lang: p.get('lang') || 'All',
      genre: p.get('genre') || '',
      type: p.get('type') || '',
      status: p.get('status') || '',
      sort: p.get('sort') || 'recently_added',
      q: (p.get('q') || '').trim(),
      page: Math.max(1, parseInt(p.get('page') || '1', 10) || 1),
    };
  }

  // Homepage and single-language views are worth indexing. Other filter mixes
  // are thin copies, so they stay out of the index.
  function libraryMeta(state) {
    const lang = state.lang && state.lang !== 'All' ? state.lang : '';
    const type = state.type || '';
    const q = (state.q || '').trim();
    const page = state.page || 1;
    const sort = state.sort || 'recently_added';
    const clear = !q && !state.genre && !state.status && sort === 'recently_added' && page === 1;

    if (clear && !lang && !type) {
      return { title: HOME.title, description: HOME.description, path: '/', robots: 'index, follow' };
    }
    if (clear && lang && !type && LANGUAGES[lang]) {
      return {
        title: LANGUAGES[lang].title,
        description: LANGUAGES[lang].description,
        path: `/?lang=${encodeURIComponent(lang)}`,
        robots: 'index, follow',
      };
    }
    if (clear && !lang && TYPES[type]) {
      return {
        title: TYPES[type].title,
        description: TYPES[type].description,
        path: `/?type=${encodeURIComponent(type)}`,
        robots: 'index, follow',
      };
    }

    const sortLabels = {
      title_asc: 'A to Z',
      title_desc: 'Z to A',
      year_desc: 'newest year',
      year_asc: 'oldest year',
    };
    const bits = [];
    if (q) bits.push('Search: ' + q);
    if (lang) bits.push(lang);
    if (state.genre) bits.push(state.genre);
    if (state.type) bits.push(state.type);
    if (state.status) bits.push(state.status);
    if (sortLabels[sort]) bits.push(sortLabels[sort]);
    if (page > 1) bits.push('page ' + page);

    const params = new URLSearchParams();
    if (lang) params.set('lang', lang);
    if (state.genre) params.set('genre', state.genre);
    if (state.type) params.set('type', state.type);
    if (state.status) params.set('status', state.status);
    if (sort && sort !== 'recently_added') params.set('sort', sort);
    if (q) params.set('q', q);
    if (page > 1) params.set('page', String(page));
    const qs = params.toString();

    return {
      title: clip((bits.join(' · ') || SITE) + (bits.length ? ` — ${SITE}` : ''), 70),
      description: q
        ? `Search results for ${q} in the DubbedAnime Indian dub library.`
        : 'Filtered anime from the DubbedAnime Indian dub library.',
      path: qs ? `/?${qs}` : '/',
      robots: 'noindex, follow',
    };
  }

  function applyLibrary(state) {
    apply(libraryMeta(state || stateFromLocation()));
  }

  window.seo = {
    origin: ORIGIN,
    siteName: SITE,
    home: HOME,
    languages: LANGUAGES,
    types: TYPES,
    apply,
    applyLibrary,
    jsonLd,
    setImage,
    clip,
    abs,
  };
})();
