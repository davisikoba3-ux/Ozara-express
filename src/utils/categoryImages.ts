import { CategoryId, Listing } from '../types';
import phonesStudioImg from '../assets/images/cat_phones_studio_1798634650029.jpg';
import vehiclesStudioImg from '../assets/images/cat_vehicles_studio_1798634648775.jpg';
import propertyStudioImg from '../assets/images/cat_property_studio_1798634649896.jpg';
import electronicsStudioImg from '../assets/images/cat_electronics_studio_1798634650588.jpg';
import laptopsStudioImg from '../assets/images/cat_laptops_studio_1798634649990.jpg';
import furnitureStudioImg from '../assets/images/cat_furniture_studio_1798634649828.jpg';
import fashionCutoutImg from '../assets/images/cat_fashion_cutout_1798648902846.jpg';
import beautyCutoutImg from '../assets/images/cat_beauty_cutout_1798648903241.jpg';
import appliancesCutoutImg from '../assets/images/cat_appliances_cutout_1798648904106.jpg';
import motorcyclesCutoutImg from '../assets/images/cat_motorcycles_cutout_1798648904360.jpg';
import agricultureCutoutImg from '../assets/images/cat_agriculture_cutout_1798648904590.jpg';
import animalsCutoutImg from '../assets/images/cat_animals_cutout_1798648904261.jpg';
import sparepartsCutoutImg from '../assets/images/cat_spareparts_cutout_1798665848987.jpg';
import solarCutoutImg from '../assets/images/cat_solar_cutout_1798665850039.jpg';
import babiesCutoutImg from '../assets/images/cat_babies_cutout_1798665849210.jpg';
import sportsCutoutImg from '../assets/images/cat_sports_cutout_1798665849706.jpg';
import constructionCutoutImg from '../assets/images/cat_construction_cutout_1798665849417.jpg';
import booksCutoutImg from '../assets/images/cat_books_cutout_1798665850295.jpg';
import jobsCutoutImg from '../assets/images/cat_jobs_cutout_1798665866389.jpg';
import servicesCutoutImg from '../assets/images/cat_services_cutout_1798665868474.jpg';

const STUDIO_CATEGORY_IMAGES: Partial<Record<CategoryId, string>> = {
  phones: phonesStudioImg,
  vehicles: vehiclesStudioImg,
  property: propertyStudioImg,
  electronics: electronicsStudioImg,
  laptops: laptopsStudioImg,
  furniture: furnitureStudioImg,
  fashion: fashionCutoutImg,
  beauty: beautyCutoutImg,
  appliances: appliancesCutoutImg,
  motorcycles: motorcyclesCutoutImg,
  agriculture: agricultureCutoutImg,
  animals: animalsCutoutImg,
  spareparts: sparepartsCutoutImg,
  solar: solarCutoutImg,
  babies: babiesCutoutImg,
  sports: sportsCutoutImg,
  construction: constructionCutoutImg,
  books: booksCutoutImg,
  jobs: jobsCutoutImg,
  services: servicesCutoutImg,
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
