import type { BookingStage, City, VehicleType } from './types.ts';

export const BRAND_NAME = 'DrivingZone Self Rental';
export const BRAND_TAGLINE = 'Drive Your Way... Your Car, Our Service';
export const DEFAULT_LOGO_URL = '/src/assets/images/drivingzone_logo_1796501146906.jpg';

export const CATEGORY_IMAGES: Record<VehicleType, string> = {
  Hatchback: '/src/assets/images/vehicle_hatchback_1796501146669.jpg',
  Sedan: '/src/assets/images/vehicle_sedan_1796501148136.jpg',
  SUV: '/src/assets/images/vehicle_suv_1796501149003.jpg',
  Bike: '/src/assets/images/vehicle_bike_1796501149648.jpg',
  Scooter: '/src/assets/images/vehicle_scooter_1796501150970.jpg',
};

export const CITIES: City[] = ['Gwalior', 'Indore', 'Agra'];

export const VEHICLE_FILTERS: Array<'All' | VehicleType> = [
  'All',
  'Hatchback',
  'Sedan',
  'SUV',
  'Bike',
  'Scooter',
];

export const BOOKING_STAGES: BookingStage[] = [
  'Enquiry received',
  'Confirmed',
  'Vehicle handed over',
  'Vehicle returned',
  'Deposit refunded',
];

export const ALL_BOOKING_STATUSES: BookingStage[] = [
  ...BOOKING_STAGES,
  'Cancelled',
];

export const RENTAL_AGREEMENT_CLAUSES: string[] = [
  'Only the customer drives, with a valid licence; no handover without written approval.',
  'Carry the original licence; pay challans, tolls, parking and penalties.',
  'No drink or drug driving, racing, overloading, sub-renting or illegal use.',
  'Helmets for bikes (maximum two riders); seat belts for cars.',
  'Responsible for damage, loss or theft not covered by insurance.',
  'Report accidents, breakdowns or theft immediately.',
  'Return on time with the agreed fuel and condition; late charges may apply.',
  'Dues and damages may be deducted from the deposit; excess is payable.',
];

export const CITY_HUBS: Record<City, { hub: string; hours: string }> = {
  Gwalior: { hub: 'City Centre & Railway Station Road, Gwalior, MP', hours: '7:00 AM – 10:00 PM IST' },
  Indore: { hub: 'Vijay Nagar & Bhawarkua Pickup Hub, Indore, MP', hours: '7:00 AM – 10:00 PM IST' },
  Agra: { hub: 'Taj Nagri & Sanjay Place Hub, Agra, UP', hours: '7:00 AM – 10:00 PM IST' },
};
