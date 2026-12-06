export type City = 'Gwalior' | 'Indore' | 'Agra';

export type VehicleType = 'Hatchback' | 'Sedan' | 'SUV' | 'Bike' | 'Scooter';

export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Electric';

export type GearType = 'Manual' | 'Automatic';

export type BookingStage =
  | 'Enquiry received'
  | 'Confirmed'
  | 'Vehicle handed over'
  | 'Vehicle returned'
  | 'Deposit refunded'
  | 'Cancelled';

export type PaymentStatus = 'Pending' | 'Paid' | 'Pay at Pickup';

export type RefundStatus = 'Not Due' | 'Pending' | 'Initiated' | 'Refunded';

export type EnquiryStatus = 'New' | 'Contacted' | 'Approved' | 'Closed';

export interface Vehicle {
  id: string;
  name: string;
  type: VehicleType;
  city: City;
  seats: number;
  fuel: FuelType;
  gear: GearType;
  dailyRate: number;
  deposit: number;
  registrationNumber: string;
  imageUrl: string;
  active: boolean;
  updatedAt: string;
}

export interface SignedAgreement {
  id: string;
  bookingId: string;
  bookingRef: string;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  drivingLicenceNumber: string;
  vehicleId: string;
  vehicleName: string;
  vehicleType: VehicleType;
  registrationNumber: string;
  city: City;
  pickupDate: string;
  returnDate: string;
  days: number;
  dailyRate: number;
  rentalAmount: number;
  depositAmount: number;
  totalAmount: number;
  acceptedTerms: boolean;
  signatureDataUrl: string;
  signedAtIst: string;
  signedAtIso: string;
}

export interface Booking {
  id: string;
  bookingRef: string;
  vehicleId: string;
  vehicleName: string;
  vehicleType: VehicleType;
  registrationNumber: string;
  city: City;
  pickupDate: string;
  returnDate: string;
  days: number;
  dailyRate: number;
  rentalAmount: number;
  depositAmount: number;
  totalAmount: number;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  drivingLicenceNumber: string;
  kycLicenceFileId?: string;
  kycLicenceName?: string;
  kycIdFileId?: string;
  kycIdName?: string;
  status: BookingStage;
  paymentStatus: PaymentStatus;
  paymentMethod: 'Razorpay Online' | 'Sandbox UPI / Card' | 'Pay at Pickup';
  paymentId?: string;
  paymentOrderId?: string;
  refundStatus: RefundStatus;
  refundAmount: number;
  deductionAmount: number;
  refundReference?: string;
  refundNote?: string;
  refundUpdatedAtIst?: string;
  agreement: SignedAgreement;
  createdAtIst: string;
  updatedAtIst: string;
}

export interface OwnerEnquiry {
  id: string;
  ownerName: string;
  mobile: string;
  city: City;
  model: string;
  registrationNumber: string;
  status: EnquiryStatus;
  createdAtIst: string;
}

export interface NotificationLog {
  id: string;
  channel: 'WhatsApp' | 'SMS';
  recipientRole: 'Customer' | 'Owner';
  recipientMobile: string;
  event: string;
  bookingRef?: string;
  message: string;
  deliveryMode: 'Live Provider' | 'Queued (Configure Secrets)';
  whatsappUrl: string;
  createdAtIst: string;
}

export interface AvailabilityBlock {
  vehicleId: string;
  pickupDate: string;
  returnDate: string;
  bookingRef: string;
}
