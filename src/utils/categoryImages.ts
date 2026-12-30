import { CategoryId, Listing } from '../types';
import phonesStudioImg from '../assets/images/cat_phones_studio_1798634650029.jpg';
import vehiclesStudioImg from '../assets/images/cat_vehicles_studio_1798634648775.jpg';
import propertyStudioImg from '../assets/images/cat_property_studio_1798634649896.jpg';
import electronicsStudioImg from '../assets/images/cat_electronics_studio_1798634650588.jpg';
import laptopsStudioImg from '../assets/images/cat_laptops_studio_1798634649990.jpg';
import furnitureStudioImg from '../assets/images/cat_furniture_studio_1798634649828.jpg';

const STUDIO_CATEGORY_IMAGES: Partial<Record<CategoryId, string>> = {
  phones: phonesStudioImg,
  vehicles: vehiclesStudioImg,
  property: propertyStudioImg,
  electronics: electronicsStudioImg,
  laptops: laptopsStudioImg,
  furniture: furnitureStudioImg,
};

export function getCategoryPicture(
  categoryId: CategoryId,
  listings: Listing[]
): string | null {
  if (categoryId === 'all') return null;

  const studioImg = STUDIO_CATEGORY_IMAGES[categoryId];
  if (studioImg) return studioImg;

  const matchingListing = listings.find(
    (item) => item.category === categoryId && Boolean(item.imageUrl)
  );
  if (matchingListing?.imageUrl) {
    return matchingListing.imageUrl;
  }

  return null;
}
