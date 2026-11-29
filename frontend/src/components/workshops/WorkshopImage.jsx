import ProductImage from '../product/ProductImage';
import { getWorkshopPhoto } from '../../utils/workshopImages';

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
      {!uploadedImage && (
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-x-1 bg-ink/75 px-3 py-2 text-[10px] leading-4 text-white">
          <a href={photo.source} target="_blank" rel="noreferrer" className="hover:underline">
            Photo: {photo.creator}
          </a>
          <span aria-hidden="true">·</span>
          <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className="hover:underline">
            {photo.license}
          </a>
          <span>· Cropped for display</span>
        </div>
      )}
    </div>
  );
}
