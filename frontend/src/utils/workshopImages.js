export const WORKSHOP_PHOTOS = {
  default: {
    craft: 'Artisan at work',
    alt: 'Ruma Devi working on a traditional craft',
    image: '/images/workshops/artisan-ruma-devi.jpg',
    title: 'Ruma Devi',
    creator: 'Ruma Devi, Barmer',
    source: 'https://commons.wikimedia.org/wiki/File:Ruma_Devi.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  textiles: {
    craft: 'Hand block printing',
    alt: 'Artisan hand-printing fabric in a Jaipur workshop',
    image: '/images/workshops/block-printing-workshop.jpg',
    title: 'Jaipur 03-2016 10 textile printing',
    creator: 'A. Savin',
    source: 'https://commons.wikimedia.org/wiki/File:Jaipur_03-2016_10_textile_printing.jpg',
    license: 'Free Art License (FAL)',
    licenseUrl: 'https://artlibre.org/licence/lal/en',
  },
  pottery: {
    craft: 'Pottery wheel',
    alt: 'Potter shaping clay on a wheel in a black-and-white workshop photo',
    image: '/images/workshops/pottery-wheel-workshop.jpg',
    title: 'Turn Turn Turn',
    creator: 'Sudhamshu',
    source: 'https://www.flickr.com/photos/10934572@N00/3518668561',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
  },
  woodwork: {
    craft: 'Sandalwood carving',
    alt: 'Sandalwood carvers working together in 1873',
    image: '/images/workshops/sandalwood-carving-workshop.jpg',
    title: 'Sandalwood carvers at work - 1873',
    creator: 'Unknown photographer (1873)',
    source: 'https://commons.wikimedia.org/wiki/File:Sandalwood_carvers_at_work_-_1873.jpg',
    license: 'Public domain',
    licenseUrl: 'https://commons.wikimedia.org/wiki/File:Sandalwood_carvers_at_work_-_1873.jpg',
  },
};

export const getWorkshopPhoto = (workshop) => {
  const searchText = `${workshop?.craftType || ''} ${workshop?.title || ''}`.toLowerCase();

  if (/textile|weav|block|print|embroider|bandhani/.test(searchText)) {
    return WORKSHOP_PHOTOS.textiles;
  }
  if (/potter|pottery|ceramic|clay|terracotta/.test(searchText)) {
    return WORKSHOP_PHOTOS.pottery;
  }
  if (/wood|carv|sandal/.test(searchText)) {
    return WORKSHOP_PHOTOS.woodwork;
  }
  return WORKSHOP_PHOTOS.default;
};
