// WHERE USED: pages/Stories/index.jsx and pages/Stories/Detail.jsx.
// HOW USED: cover-image selection with attribution plus category label
// formatting — getStoryCoverImage/getStoryCoverCredit resolve a story's
// cover (own image or a CC-licensed fallback), storyHeroImage is the list
// page hero, formatStoryCategory title-cases category slugs.

const bluePotteryCover = {
  src: '/images/stories/blue-pottery-jaipur.jpg',
  credit: {
    creator: 'Neek-Theri',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Jaipur_Blue_Pottery_Vase_with_Raja-Rani_Design.jpg',
  },
};

const textileCover = {
  src: '/images/stories/textile-printing.jpg',
  credit: {
    creator: 'A. Savin',
    license: 'Free Art License (FAL)',
    licenseUrl: 'https://artlibre.org/licence/lal/en',
    source: 'https://commons.wikimedia.org/wiki/File:Jaipur_03-2016_10_textile_printing.jpg',
  },
};

const sandalwoodCover = {
  src: '/images/stories/sandalwood-carvers-1873.jpg',
  credit: {
    creator: 'Unknown photographer (1873)',
    license: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Sandalwood_carvers_at_work_-_1873.jpg',
  },
};

const storyImages = [
  {
    terms: ['blue pottery', 'pottery', 'jaipur'],
    image: bluePotteryCover,
  },
  {
    terms: ['block printing', 'sanganer', 'textile', 'sanganeri'],
    image: textileCover,
  },
  {
    terms: ['sandalwood', 'wood carving', 'woodwork', 'mysore', 'mysuru'],
    image: sandalwoodCover,
  },
];

const categoryImages = {
  history: bluePotteryCover,
  technique: textileCover,
  'artisan-story': sandalwoodCover,
  heritage: bluePotteryCover,
  preservation: sandalwoodCover,
  other: textileCover,
};

const getStoryCover = (story) => {
  if (story?.coverImage?.trim()) {
    return { src: story.coverImage.trim(), credit: null };
  }

  const searchText = [story?.title, story?.craftType, story?.region, ...(story?.tags || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const matchingImage = storyImages.find(({ terms }) =>
    terms.some((term) => searchText.includes(term))
  );

  return matchingImage?.image || categoryImages[story?.category] || textileCover;
};

// WHERE USED: Stories/index.jsx (card + featured images), Stories/Detail.jsx
// (article hero image).
// HOW USED: returns the cover URL — the story's own coverImage when set,
// otherwise a license-matched fallback chosen by title/craft/region/tags.
export const getStoryCoverImage = (story) => getStoryCover(story).src;

// WHERE USED: Stories/index.jsx and Stories/Detail.jsx credit overlays.
// HOW USED: returns the attribution object ({creator, license, licenseUrl,
// source}) for the chosen cover, or null when the story supplies its own image.
export const getStoryCoverCredit = (story) => getStoryCover(story).credit;

// WHERE USED: Stories/index.jsx — journal list page hero banner.
// HOW USED: static cover object (src + CC BY-SA credit) for the Stories header.
export const storyHeroImage = {
  src: '/images/stories/journal-hero-ruma-devi.jpg',
  credit: {
    creator: 'Ruma Devi, Barmer',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Ruma_Devi.jpg',
  },
};

// WHERE USED: Stories/index.jsx (category chips) and Stories/Detail.jsx
// (breadcrumb + heading).
// HOW USED: turns a slug like 'artisan-story' into 'Artisan Story'; empty or
// missing values yield ''.
export const formatStoryCategory = (category = '') =>
  String(category || '')
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
