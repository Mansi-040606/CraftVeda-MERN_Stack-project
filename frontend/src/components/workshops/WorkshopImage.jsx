import ProductImage from '../product/ProductImage';
import { getWorkshopPhoto } from '../../utils/workshopImages';

// WHERE USED: Workshops list cards and the WorkshopDetail hero.
// HOW USED: takes a `workshop` (+ className/width/height); shows the workshop's
// first uploaded image, falling back to a stock photo from getWorkshopPhoto.
export default function WorkshopImage({ workshop, className = '', width = 640, height = 400 }) {
  const photo = getWorkshopPhoto(workshop);
  const uploadedImage = workshop.images?.[0];

  return (
    <div className={`relative overflow-hidden bg-parchment ${className}`}>
      <ProductImage
        src={uploadedImage || photo.image}
        alt={uploadedImage ? workshop.title : photo.alt}
        frame="h-full w-full"
        w={width}
        h={height}
      />
    </div>
  );
}
