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

export const getStoryCoverImage = (story) => getStoryCover(story).src;

export const getStoryCoverCredit = (story) => getStoryCover(story).credit;

export const storyHeroImage = {
  src: '/images/stories/journal-hero-ruma-devi.jpg',
  credit: {
    creator: 'Ruma Devi, Barmer',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Ruma_Devi.jpg',
  },
};

export const formatStoryCategory = (category = '') =>
  String(category || '')
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
