export type ConsultationMode = 'IN_CLINIC' | 'ONLINE_VIDEO';

export type PatientType = 'NEW' | 'EXISTING' | 'FOLLOW_UP';

export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type PaymentMethod = 'ONLINE_UPI' | 'QR' | 'CASH_COUNTER';

export type PaymentStatus = 'PAID' | 'PENDING' | 'WAIVED' | 'PROOF_SUBMITTED' | 'VERIFIED' | 'REJECTED';

export type UserRole = 'PATIENT' | 'DOCTOR' | 'FRONT_DESK' | 'ADMIN';

export type DoctorDutyStatus = 'AVAILABLE' | 'IN_SURGERY' | 'ON_BREAK' | 'OFF_DUTY';

export interface Clinic {
  id: string;
  name: string;
  shortName: string;
  fullName: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  emergencyHelpline: string;
  operatingHours: string;
  activeDoctorCount: number;
  rating: number;
  tokenPrefix: string;
  slotIntervalMinutes?: number;
  coordinates: {
    lat: number;
    lng: number;
  };
}

export interface Doctor {
  id: string;
  name: string;
  title: string;
  qualification: string;
  specialization: string;
  regNumber: string;
  bio: string;
  experienceYears: number;
  rating: number;
  totalReviews: number;
  consultationFeeClinic: number;
  consultationFeeOnline: number;
  clinicsCovered: string[]; // clinic IDs
  awards: string[];
  languages: string[];
  opdSchedule: string;
  isHeadSurgeon?: boolean;
  dutyStatus?: DoctorDutyStatus;
  isActive?: boolean;
}

export interface DeskStaff {
  id: string;
  name: string;
  email: string;
  phone: string;
  clinicId: string;
  clinicName: string;
  roleTitle: string;
  status: 'ACTIVE' | 'INACTIVE';
  joinedDate: string;
}

export interface CareService {
  id: string;
  name: string;
  category: 'DIAGNOSTICS' | 'PHARMACY' | 'LABORATORY' | 'CLINICAL' | 'SURGERY';
  price: number;
  description: string;
  turnaroundTime?: string;
  homeCollectionAvailable?: boolean;
}

export interface RevenueAuditRecord {
  id: string;
  paymentId?: string;
  patientName: string;
  patientPhone?: string;
  doctorName: string;
  clinicName: string;
  clinicId: string;
  method: 'CASH' | 'ONLINE' | 'ONLINE_UPI' | 'NET_BANKING' | string;
  amount: number;
  status: 'PAID' | 'PENDING' | 'SETTLED' | string;
  date: string;
  tokenNumber?: string;
}

export interface RevenueAuditSummary {
  totalGrossRevenue: number;
  onlineCollections: number;
  offlineCash: number;
  doctorPerformance?: any[];
}

export interface AdminDashboardStats {
  totalNetworkRevenue: number;
  onlineRevenue: number;
  cashRevenue: number;
  totalConsultations: number;
  totalBookedAppointments: number;
  totalRescheduledAppointments: number;
  totalCancelledAppointments: number;
  totalConfirmedAppointments: number;
  totalCompletedAppointments: number;
  activeBranchesCount: number;
  activeDoctorsCount: number;
}

export interface EMRLogRecord {
  id: string;
  tokenNumber: string;
  patientName: string;
  patientPhone: string;
  patientAge?: string;
  patientGender?: string;
  doctorName: string;
  clinicName: string;
  clinicId: string;
  mode: 'PHYSICAL' | 'ONLINE_VIDEO';
  amount: number;
  status: AppointmentStatus;
  date: string;
  timeSlot?: string;
}

export interface Appointment {
  id: string;
  tokenNumber: string;
  tokenIndex: number;
  consultationMode: ConsultationMode;
  patientType: PatientType;
  clinicId: string;
  clinicName: string;
  doctorId: string;
  doctorName: string;
  date: string;
  timeSlot: string;
  patientName: string;
  patientPhone: string;
  patientAge: string;
  patientGender: 'Male' | 'Female' | 'Other';
  reasonForVisit: string;
  symptoms: string[];
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  feePaid: number;
  telemedicineConsentAccepted: boolean;
  createdAt: string;
  linkedPrescriptionId?: string;
  previousAppointmentId?: string;
  isWalkIn?: boolean;
  arrivedAtClinic?: boolean;
  utrNumber?: string;
  holdExpiresAt?: string;
  payment?: {
    id: string;
    utrNumber: string;
    status: PaymentStatus;
    amount?: number;
    rejectReason?: string | null;
    submittedAt?: string;
    verifiedAt?: string | null;
    rejectedAt?: string | null;
  } | null;
}

export interface PendingPaymentRecord {
  id: string;
  amount: number;
  utrNumber: string;
  status: PaymentStatus;
  submittedAt: string;
  appointmentId?: string | null;
  serviceOrderId?: string | null;
  hasScreenshot?: boolean;
  appointment?: {
    id: string;
    appointmentDate: string;
    timeSlot: string;
    branchId?: string | null;
    holdExpiresAt?: string | null;
    patient?: { id: string; name: string; phone?: string | null; patientId?: string | null } | null;
    doctor?: { id: string; name: string; specialization?: string | null } | null;
    branch?: { id: string; name: string } | null;
  } | null;
  serviceOrder?: {
    id: string;
    patient?: { id: string; name: string; phone?: string | null; patientId?: string | null } | null;
    service?: { id: string; name: string; category: string; price: number } | null;
  } | null;
}

export interface Medication {
  name: string;
  dosage: string; // e.g. 5ml, 500mg
  frequency: string; // e.g. 1-0-1, TDS
  duration: string; // e.g. 5 days
  instructions: string; // e.g. After meals
}

export interface Prescription {
  id: string;
  appointmentId: string;
  doctorId?: string;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  doctorSpecialization: string;
  clinicName: string;
  date: string;
  diagnosis: string;
  symptomsRecorded: string[];
  medications: Medication[];
  advice: string;
  followUpDays: number;
  followUpDate: string;
  followUpAdvised: boolean;
}

export interface PastConsultation {
  appointmentId: string;
  appointmentDate: string;
  timeSlot: string;
  tokenNumber: number | string;
  bookingMode: string;
  prescription?: any;
  diagnosis?: string;
  symptoms?: string[] | string;
  medicines?: any[];
}

export interface PastPatient {
  id: string;
  patientName: string;
  patientPhone: string;
  patientAge: number | string;
  patientGender: string;
  totalConsultations: number;
  lastConsultationDate: string;
  lastTokenNumber: number | string;
  clinicName: string;
  consultationHistory: PastConsultation[];
}

export interface TokenQueueStatus {
  clinicId: string;
  clinicName: string;
  currentServingToken: string;
  currentServingIndex: number;
  totalIssuedToday: number;
  estimatedWaitMinutesPerPatient: number;
}

export interface BookingFormState {
  consultationMode: ConsultationMode;
  patientType: PatientType;
  clinicId: string;
  doctorId: string;
  date: string;
  timeSlot: string;
  patientName: string;
  patientPhone: string;
  patientAge: string;
  patientGender: 'Male' | 'Female' | 'Other';
  symptoms: string[];
  reasonForVisit: string;
  paymentMethod: PaymentMethod;
  telemedicineConsentAccepted: boolean;
  linkedPrescriptionId?: string;
}

export interface DeskCashRegister {
  cashCollected: number;
  upiCollected: number;
  totalTokensIssued: number;
  walkInCount: number;
  onlineCheckInCount: number;
}

export interface AuthUser {
  id: string;
  name: string;
  role: UserRole;
  phone?: string;
  email?: string;
  clinicId?: string;
  doctorId?: string;
  patientId?: string;
  age?: number;
  walletBalance?: number;
  referralCode?: string;
}

export interface DemoCredential {
  role: UserRole;
  id: string;
  pass: string;
  name: string;
  subtitle: string;
  clinicId?: string;
  doctorId?: string;
}

export const DEMO_CREDENTIALS: Record<UserRole, DemoCredential> = {
  PATIENT: {
    role: 'PATIENT',
    id: 'patient@jansevaarogyam.com',
    pass: '1234',
    name: 'Aarav Sharma',
    subtitle: 'Existing Patient (Email OTP Verification)',
    clinicId: 'sarangpur',
  },
  DOCTOR: {
    role: 'DOCTOR',
    id: 'alisamad9571@gmail.com',
    pass: 'Doctor@12345',
    name: 'Dr. Ankur Deshwali',
    subtitle: 'Founder & Chief Pediatric Surgeon (OPD Chamber)',
    doctorId: 'doc-ankur',
    clinicId: 'sarangpur',
  },
  FRONT_DESK: {
    role: 'FRONT_DESK',
    id: 'ayan.08m@outlook.com',
    pass: 'desk123',
    name: 'Ayan (Desk Staff)',
    subtitle: 'Rajgarh & Sarangpur Reception Desk',
    clinicId: 'rajgarh',
  },
  ADMIN: {
    role: 'ADMIN',
    id: 'jansevaarogyam@gmail.com',
    pass: 'Ankur@12345',
    name: 'Hospital Director',
    subtitle: 'Executive Super Admin Console',
  },
};
