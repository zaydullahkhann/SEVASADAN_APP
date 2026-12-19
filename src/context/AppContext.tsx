import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Appointment,
  Prescription,
  TokenQueueStatus,
  BookingFormState,
  UserRole,
  DoctorDutyStatus,
  Doctor,
  Clinic,
  DeskStaff,
  CareService,
  RevenueAuditRecord,
  RevenueAuditSummary,
  AdminDashboardStats,
  EMRLogRecord,
  DeskCashRegister,
  AuthUser,
  PastPatient,
} from '../types';
import { apiClient, ApiError } from '../services/apiClient';
import {
  authApi,
  publicApi,
  patientApi,
  doctorApi,
  staffApi,
  adminApi,
  branchApi,
} from '../services/api';
import { signOutFirebase } from '../services/firebasePhoneAuth';
import { translate } from '../i18n';

const STORAGE_KEYS = {
  TOKEN: '@sevasadan_auth_token',
  REFRESH_TOKEN: '@sevasadan_auth_refresh_token',
  USER: '@sevasadan_auth_user',
  ROLE: '@sevasadan_auth_role',
  PHONE: '@sevasadan_auth_phone',
  DOCTOR_ID: '@sevasadan_active_doc_id',
  DESK_BRANCH_ID: '@sevasadan_desk_branch_id',
};

const saveSession = async (
  token: string | null,
  user: AuthUser | null,
  role: UserRole,
  phone?: string,
  doctorId?: string,
  deskBranchId?: string,
  refreshToken?: string | null
) => {
  try {
    const entries: Record<string, string> = {
      [STORAGE_KEYS.ROLE]: role,
    };
    if (token) entries[STORAGE_KEYS.TOKEN] = token;
    if (refreshToken) entries[STORAGE_KEYS.REFRESH_TOKEN] = refreshToken;
    if (user) entries[STORAGE_KEYS.USER] = JSON.stringify(user);
    if (phone) entries[STORAGE_KEYS.PHONE] = phone;
    if (doctorId) entries[STORAGE_KEYS.DOCTOR_ID] = doctorId;
    if (deskBranchId) entries[STORAGE_KEYS.DESK_BRANCH_ID] = deskBranchId;

    await AsyncStorage.setMany(entries);
  } catch (err) {
    console.log('[SESSION_SAVE_ERROR]', err);
  }
};

const clearSession = async () => {
  try {
    await AsyncStorage.removeMany(Object.values(STORAGE_KEYS));
  } catch (err) {
    console.log('[SESSION_CLEAR_ERROR]', err);
  }
};

export type AdminTabType =
  | 'admin_overview'
  | 'admin_branches'
  | 'admin_doctors'
  | 'admin_staff'
  | 'admin_services'
  | 'admin_revenue'
  | 'admin_emr'
  | 'admin_patients'
  | 'admin_settings';

const computeIsoDateOffset = (days: number): string => {
  const safeDays = Number.isFinite(days) && days > 0 ? Math.min(365, Math.round(days)) : 7;
  const d = new Date();
  d.setDate(d.getDate() + safeDays);
  return d.toISOString().split('T')[0];
};

const mapServerPrescriptionFromAppointment = (a: any): Prescription | null => {
  const rx = a?.prescription;
  if (!rx || typeof rx !== 'object' || !rx.diagnosis) return null;

  const rawItems: any[] = Array.isArray(rx.items)
    ? rx.items
    : Array.isArray(rx.medications)
      ? rx.medications
      : [];

  const medications = rawItems.map((m: any) => ({
    name: m.name || m.medicineName || 'Medicine',
    dosage: m.dosage || '',
    frequency: m.frequency || '1-0-1',
    duration: m.durationDays ? `${m.durationDays} Days` : m.duration || '5 Days',
    instructions: m.specialInstructions || m.timing || m.timeOfDay || m.instructions || '',
  }));

  const adviceText =
    (Array.isArray(rx.adviceList) && rx.adviceList.length > 0
      ? rx.adviceList.join('\n')
      : '') ||
    rx.clinicalNotes ||
    rx.advice ||
    'Take prescribed medications on time.';

  const followUpRaw = rx.nextFollowUpDate || rx.followUpDate || '';
  const followUpStr = followUpRaw
    ? String(followUpRaw).includes('T')
      ? String(followUpRaw).split('T')[0]
      : String(followUpRaw)
    : '';

  return {
    id: rx.id || `rx-${a.id}`,
    appointmentId: a.id,
    doctorId: a.doctorId || rx.doctorId,
    patientName: rx.patientName || a.patientName || a.patient?.name || 'Patient',
    patientPhone: rx.patientPhone || a.patientPhone || a.patient?.phone || '',
    doctorName: rx.doctorName || a.doctor?.name || 'Dr. Ankur Deshwali',
    doctorSpecialization:
      rx.doctorSpecialization || a.doctor?.specialization || 'Specialist Consultant',
    clinicName: rx.clinicName || a.branch?.name || 'Janseva Arogyam Hospital',
    date: a.appointmentDate
      ? new Date(a.appointmentDate).toISOString().split('T')[0]
      : rx.date || 'Today',
    diagnosis: rx.diagnosis,
    symptomsRecorded: Array.isArray(rx.symptoms)
      ? rx.symptoms
      : Array.isArray(a.symptoms)
        ? a.symptoms
        : [],
    medications,
    advice: adviceText,
    followUpDays: rx.followUpDays || 7,
    followUpDate: followUpStr || 'As advised',
    followUpAdvised: Boolean(followUpStr) && rx.followUpAdvised !== false,
  };
};

export type AppTabType =
  | 'home'
  | 'doctors'
  | 'clinics'
  | 'care_services'
  | 'lab'
  | 'pharmacy'
  | 'appointments'
  | 'prescriptions'
  | 'articles'
  | 'profile'
  | AdminTabType;

interface AppContextType {
  // Authentication
  isAuthChecking: boolean;
  isAuthenticated: boolean;
  authUser: AuthUser | null;
  login: (id: string, pass: string, role: UserRole) => Promise<boolean>;
  loginPatientWithFirebaseToken: (phone: string, idToken: string) => Promise<boolean>;
  registerPatientWithFirebaseToken: (
    name: string,
    phone: string,
    idToken: string
  ) => Promise<{ success: boolean; user?: AuthUser }>;
  loginPatientWithMpin: (phone: string, mpin: string) => Promise<boolean>;
  registerPatientWithMpin: (name: string, phone: string) => Promise<{ success: boolean; mpin: string }>;
  signup: (patientData: {
    name: string;
    phone: string;
    age: string;
    gender: 'Male' | 'Female' | 'Other';
    city: string;
    pass: string;
  }) => Promise<void>;
  logout: () => void;
  updateAuthUserProfile: (patch: Partial<AuthUser>) => Promise<void>;

  // Role & Navigation
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  activeDoctorId: string;
  setActiveDoctorId: (id: string) => void;
  activeDeskBranchId: string;
  setActiveDeskBranchId: (id: string) => void;

  selectedBranchId: string; // 'all' or branch id
  setSelectedBranchId: (id: string) => void;
  appointments: Appointment[];
  prescriptions: Prescription[];
  queueStatuses: Record<string, TokenQueueStatus>;
  doctors: Doctor[];
  deskRegisters: Record<string, DeskCashRegister>;

  activeTab: AppTabType;
  setActiveTab: (tab: AppTabType) => void;

  // Admin Specific Tab
  activeAdminTab: AdminTabType;
  setActiveAdminTab: (tab: AdminTabType) => void;

  // Drawer
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;

  // Modals & Flows
  isBookingModalOpen: boolean;
  bookingPrefill: Partial<BookingFormState> | null;
  openBookingModal: (prefill?: Partial<BookingFormState>) => void;
  closeBookingModal: () => void;

  isWalkInModalOpen: boolean;
  openWalkInModal: () => void;
  closeWalkInModal: () => void;

  isRoleSwitcherOpen: boolean;
  openRoleSwitcher: () => void;
  closeRoleSwitcher: () => void;

  isAboutDoctorModalOpen: boolean;
  openAboutDoctorModal: () => void;
  closeAboutDoctorModal: () => void;

  isPrescriptionModalOpen: boolean;
  prescriptionModalApt: Appointment | null;
  openPrescriptionModal: (apt: Appointment) => void;
  closePrescriptionModal: () => void;

  activeVideoAppointment: Appointment | null;
  openVideoCall: (apt: Appointment) => void;
  closeVideoCall: () => void;

  currentUserPhone: string;
  setCurrentUserPhone: (phone: string) => void;

  // Loading & Sync States
  isLoading: boolean;
  isSyncing: boolean;
  isRefreshing: boolean;
  refreshAll: () => Promise<void>;

  // Dynamic Data Sync
  refreshPublicCatalog: () => Promise<void>;
  refreshRoleData: () => Promise<void>;

  createAppointment: (
    data: Omit<Appointment, 'id' | 'tokenNumber' | 'tokenIndex' | 'createdAt'> & {
      id?: string;
      tokenNumber?: string;
    }
  ) => Appointment;
  cancelAppointment: (id: string) => void;
  rescheduleAppointment: (id: string, appointmentDate: string, timeSlot: string) => Promise<boolean>;
  discardPendingAppointment: (id: string) => Promise<boolean>;
  advanceQueue: (clinicId: string) => void;
  lookupPatientByPhone: (phone: string) =>
    | {
        id?: string;
        name: string;
        phone: string;
        age?: string;
        gender?: string;
        totalVisits?: number;
      }
    | undefined;
  addPrescription: (rx: Prescription) => void;

  // Doctor Actions
  callNextPatient: (clinicId: string, doctorId: string) => Appointment | null;
  updateAppointmentStatus: (appointmentId: string, status: 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') => Promise<void>;
  completeConsultation: (
    appointmentId: string,
    rxData?: Partial<Prescription> & { followUpIsoDate?: string | null }
  ) => Promise<void>;
  setDoctorDuty: (doctorId: string, status: DoctorDutyStatus) => void;

  // Front Desk Actions
  checkInPatient: (appointmentId: string) => void;
  recordDeskPayment: (clinicId: string, amount: number, method: 'CASH' | 'UPI', isWalkIn: boolean) => void;

  // Admin State & Actions
  adminBranches: Clinic[];
  addAdminBranch: (branch: Clinic) => void;
  updateAdminBranch: (branch: Clinic) => void;
  deleteAdminBranch: (id: string) => void;

  adminDoctors: Doctor[];
  addAdminDoctor: (doctor: Doctor) => void;
  updateAdminDoctor: (doctor: Doctor) => void;
  deleteAdminDoctor: (id: string) => void;

  deskStaffList: DeskStaff[];
  addDeskStaff: (staff: DeskStaff) => void;
  updateDeskStaff: (staff: DeskStaff) => void;
  deleteDeskStaff: (id: string) => void;

  // Doctor Past Patients Data
  doctorPastPatients: PastPatient[];

  careServices: CareService[];
  addCareService: (service: CareService) => void;
  updateCareService: (service: CareService) => void;
  deleteCareService: (id: string) => void;

  adminDashboardStats: AdminDashboardStats | null;
  revenueAuditSummary: RevenueAuditSummary;
  revenueRecords: RevenueAuditRecord[];
  addRevenueRecord: (record: RevenueAuditRecord) => void;
  updateRevenueStatus: (id: string, status: 'PAID' | 'PENDING' | 'SETTLED') => void;

  emrLogs: EMRLogRecord[];

  updateDoctorFee: (doctorId: string, clinicFee: number, onlineFee: number) => void;
  updateDoctorBranches: (doctorId: string, clinicIds: string[]) => void;
  toggleDoctorActive: (doctorId: string, isActive: boolean) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  // Role State
  const [activeRole, setActiveRole] = useState<UserRole>('PATIENT');
  const [activeDoctorId, setActiveDoctorId] = useState<string>('');
  const [activeDeskBranchId, setActiveDeskBranchId] = useState<string>('sarangpur');

  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [queueStatuses, setQueueStatuses] = useState<Record<string, TokenQueueStatus>>({});
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [deskRegisters, setDeskRegisters] = useState<Record<string, DeskCashRegister>>({});

  // Tab & Navigation State
  const [activeTab, setActiveTab] = useState<AppTabType>('home');
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTabType>('admin_overview');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  // Admin Data State
  const [adminBranches, setAdminBranches] = useState<Clinic[]>([]);
  const [adminDoctors, setAdminDoctors] = useState<Doctor[]>([]);
  const [deskStaffList, setDeskStaffList] = useState<DeskStaff[]>([]);
  const [careServices, setCareServices] = useState<CareService[]>([]);
  const [adminDashboardStats, setAdminDashboardStats] = useState<AdminDashboardStats | null>(null);
  const [revenueAuditSummary, setRevenueAuditSummary] = useState<RevenueAuditSummary>({
    totalGrossRevenue: 0,
    onlineCollections: 0,
    offlineCash: 0,
    doctorPerformance: [],
  });
  const [revenueRecords, setRevenueRecords] = useState<RevenueAuditRecord[]>([]);
  const [emrLogs, setEmrLogs] = useState<EMRLogRecord[]>([]);
  const [doctorPastPatients, setDoctorPastPatients] = useState<PastPatient[]>([]);

  const openDrawer = () => setIsDrawerOpen(true);
  const closeDrawer = () => setIsDrawerOpen(false);

  // Modals
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingPrefill, setBookingPrefill] = useState<Partial<BookingFormState> | null>(null);

  const [isWalkInModalOpen, setIsWalkInModalOpen] = useState(false);
  const [isRoleSwitcherOpen, setIsRoleSwitcherOpen] = useState(false);
  const [isAboutDoctorModalOpen, setIsAboutDoctorModalOpen] = useState(false);

  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const [prescriptionModalApt, setPrescriptionModalApt] = useState<Appointment | null>(null);

  const [activeVideoAppointment, setActiveVideoAppointment] = useState<Appointment | null>(null);
  const [currentUserPhone, setCurrentUserPhone] = useState('');

  // Loading & Sync States
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Setup unauthenticated session handler (Session Expiry & Single Session Enforcement)
  useEffect(() => {
    let isHandlingUnauthorized = false;
    apiClient.setOnUnauthorized((serverMessage?: string) => {
      if (isHandlingUnauthorized) return;
      isHandlingUnauthorized = true;

      console.log('[SESSION_EXPIRED]', serverMessage);
      clearSession();
      apiClient.setToken(null);
      apiClient.setRefreshToken(null);
      setIsAuthenticated(false);
      setAuthUser(null);
      setActiveRole('PATIENT');
      setActiveTab('home');
      setActiveAdminTab('admin_overview');

      const userDisplayMsg =
        serverMessage && serverMessage.length > 5
          ? serverMessage
          : translate('common.sessionExpiredMsg', 'Your session has expired. Please log in again.');

      Alert.alert(
        translate('common.sessionExpired', 'Session Expired'),
        userDisplayMsg,
        [
          {
            text: translate('common.logInNow', 'Log In Now'),
            onPress: () => {
              isHandlingUnauthorized = false;
            },
          },
        ],
        { cancelable: false }
      );

      setTimeout(() => {
        isHandlingUnauthorized = false;
      }, 5000);
    });

    // Auto-persist refreshed tokens
    apiClient.setOnTokenRefreshed(async (newAccessToken: string, newRefreshToken: string) => {
      try {
        const entries: Record<string, string> = {
          [STORAGE_KEYS.TOKEN]: newAccessToken,
        };
        if (newRefreshToken) {
          entries[STORAGE_KEYS.REFRESH_TOKEN] = newRefreshToken;
        }
        await AsyncStorage.setMany(entries);
      } catch (err) {
        console.log('[TOKEN_REFRESH_PERSIST_ERROR]', err);
      }
    });
  }, []);

  // Restore persisted user session across refreshes and app restarts
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const keys = Object.values(STORAGE_KEYS);
        const sessionMap = await AsyncStorage.getMany(keys);

        const savedToken = sessionMap[STORAGE_KEYS.TOKEN];
        const savedRefreshToken = sessionMap[STORAGE_KEYS.REFRESH_TOKEN];
        const savedUserJson = sessionMap[STORAGE_KEYS.USER];
        const savedRole = sessionMap[STORAGE_KEYS.ROLE] as UserRole | null;
        const savedPhone = sessionMap[STORAGE_KEYS.PHONE];
        const savedDocId = sessionMap[STORAGE_KEYS.DOCTOR_ID];
        const savedDeskBranch = sessionMap[STORAGE_KEYS.DESK_BRANCH_ID];

        if (savedUserJson && savedRole) {
          try {
            const parsedUser: AuthUser = JSON.parse(savedUserJson);
            if (savedToken) {
              apiClient.setToken(savedToken);
            }
            if (savedRefreshToken) {
              apiClient.setRefreshToken(savedRefreshToken);
            }
            setAuthUser(parsedUser);
            setActiveRole(savedRole);
            if (savedPhone) setCurrentUserPhone(savedPhone);
            if (savedDocId) setActiveDoctorId(savedDocId);
            if (savedDeskBranch) setActiveDeskBranchId(savedDeskBranch);
            setIsAuthenticated(true);

            if (savedRole === 'ADMIN') {
              setActiveTab('admin_overview');
              setActiveAdminTab('admin_overview');
            } else {
              setActiveTab('home');
            }
          } catch (parseErr) {
            console.log('[SESSION_PARSE_ERROR]', parseErr);
          }
        }
      } catch (err) {
        console.log('[SESSION_RESTORE_ERROR]', err);
      } finally {
        setIsAuthChecking(false);
      }
    };

    restoreSession();
  }, []);

  // Fetch Public Catalogs (Clinics, Doctors, Services)
  const refreshPublicCatalog = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Branches
      const branchRes = await publicApi.getBranches().catch(() => null);
      if (branchRes?.branches && branchRes.branches.length > 0) {
        const mappedBranches: Clinic[] = branchRes.branches.map((b: any) => ({
          id: b.id,
          name: b.name,
          shortName: b.name.replace(/Branch/i, '').trim(),
          fullName: b.title || `Janseva Arogyam Hospital - ${b.name}`,
          address: b.address || 'Civil Lines',
          city: b.city || 'Madhya Pradesh',
          state: 'Madhya Pradesh',
          pincode: '465697',
          phone: b.receptionPhone || '07372-255108',
          emergencyHelpline: b.emergencyPhone || '1800-7382-723',
          operatingHours: b.operatingHours || '24x7 Emergency & OPD (8 AM - 8 PM)',
          activeDoctorCount: 5,
          rating: 4.9,
          tokenPrefix: (b.name || 'OPD').substring(0, 3).toUpperCase(),
          slotIntervalMinutes: b.opdSlotInterval || 10,
          coordinates: { lat: 23.59, lng: 76.60 },
        }));
        setAdminBranches(mappedBranches);
      }

      // 2. Fetch Doctors
      const docRes = await publicApi.getDoctors().catch(() => null);
      if (docRes?.doctors && docRes.doctors.length > 0) {
        const mappedDocs: Doctor[] = docRes.doctors.map((d: any) => ({
          id: d.id,
          name: d.name,
          title: d.qualifications || 'Specialist Consultant',
          qualification: d.qualifications || 'MBBS, MS, MCh',
          specialization: d.specialization || 'General OPD',
          regNumber: d.regNumber || 'MP-12345',
          bio: d.clinicalBio || 'Senior Specialist with rich clinical experience.',
          experienceYears: d.experienceYears || 10,
          rating: 4.9,
          totalReviews: 240,
          consultationFeeClinic: d.consultationFee || 300,
          consultationFeeOnline: d.videoFee || 400,
          clinicsCovered: d.clinicsCovered?.length ? d.clinicsCovered : ['sarangpur', 'rajgarh', 'shujalpur'],
          awards: ['Healthcare Excellence Award'],
          languages: d.languagesSpoken?.length ? d.languagesSpoken : ['Hindi', 'English'],
          opdSchedule: d.opdScheduleSummary || 'Mon - Sat: 9:00 AM - 2:00 PM',
          isHeadSurgeon: false,
          dutyStatus: 'AVAILABLE',
          isActive: d.isActive ?? true,
        }));
        setDoctors(mappedDocs);
        setAdminDoctors(mappedDocs);
      }

      // 3. Fetch Care Services
      const servRes = await publicApi.getCareServices().catch(() => null);
      if (servRes?.services && servRes.services.length > 0) {
        const mappedServices: CareService[] = servRes.services.map((s: any) => ({
          id: s.id,
          name: s.name,
          category: s.category || 'PHARMACY',
          price: s.price,
          description: s.description || 'Comprehensive clinical care service.',
          turnaroundTime: 'Same Day',
          homeCollectionAvailable: true,
        }));
        setCareServices(mappedServices);
      }
    } catch (error) {
      console.log('[CATALOG] Fallback to local catalog assets');
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch Data based on active user role
  const refreshRoleData = async () => {
    if (!isAuthenticated) return;
    setIsSyncing(true);
    try {
      if (activeRole === 'PATIENT') {
        const [aptRes, profileRes] = await Promise.all([
          patientApi.getAppointments().catch(() => null),
          patientApi.getProfile().catch(() => null),
        ]);

        const serverUser = (profileRes as any)?.user || (profileRes as any)?.data?.user;
        if (serverUser && authUser) {
          const mergedUser: AuthUser = {
            ...authUser,
            id: serverUser.id || authUser.id,
            name: serverUser.name || authUser.name,
            phone: serverUser.phone || authUser.phone,
            patientId: serverUser.patientId || authUser.patientId,
            age: typeof serverUser.age === 'number' ? serverUser.age : authUser.age,
            walletBalance:
              typeof serverUser.walletBalance === 'number'
                ? serverUser.walletBalance
                : authUser.walletBalance,
            referralCode: serverUser.referralCode || authUser.referralCode,
          };
          setAuthUser(mergedUser);
          AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(mergedUser)).catch(() => {});
        }

        const rawAptList =
          (aptRes as any)?.appointments ||
          (Array.isArray(aptRes) ? aptRes : null) ||
          (aptRes as any)?.data?.appointments ||
          (Array.isArray((aptRes as any)?.data) ? (aptRes as any)?.data : null);

        if (Array.isArray(rawAptList)) {
          const mapped: Appointment[] = rawAptList.map((a: any) => ({
            id: a.id,
            tokenNumber: a.tokenNumber ? `OPD-${String(a.tokenNumber).padStart(3, '0')}` : `APT-${a.id.substring(0, 5)}`,
            tokenIndex: typeof a.tokenNumber === 'number' ? a.tokenNumber : 1,
            consultationMode: a.bookingMode === 'VIRTUAL' || a.bookingMode === 'ONLINE' ? 'ONLINE_VIDEO' : 'IN_CLINIC',
            patientType: a.patientClassification || 'NEW',
            clinicId: a.branchId || a.branch?.id || 'sarangpur',
            clinicName: a.branch?.name || (a.bookingMode === 'VIRTUAL' ? 'Virtual Telemedicine' : 'Sarangpur Branch'),
            doctorId: a.doctorId,
            doctorName: a.doctor?.name || 'Dr. Ankur Deshwali',
            date: a.appointmentDate ? new Date(a.appointmentDate).toISOString().split('T')[0] : 'Today',
            timeSlot: a.timeSlot || '10:00 AM',
            patientName: a.patientName || a.patient?.name || serverUser?.name || authUser?.name || 'Patient',
            patientPhone: a.patientPhone || a.patient?.phone || serverUser?.phone || authUser?.phone || currentUserPhone,
            patientAge: a.patientAge ? String(a.patientAge) : (a.patient?.age ? String(a.patient.age) : '28'),
            patientGender: (a.patientGender as any) || 'Male',
            reasonForVisit: a.medicalConcerns || (a.symptoms ? (Array.isArray(a.symptoms) ? a.symptoms.join(', ') : a.symptoms) : 'Routine Checkup'),
            symptoms: Array.isArray(a.symptoms) ? a.symptoms : (a.symptoms ? [a.symptoms] : []),
            status: a.status || 'CONFIRMED',
            paymentMethod: a.paymentMode === 'QR' || a.paymentMode === 'ONLINE' ? 'QR' : 'CASH_COUNTER',
            paymentStatus: a.paymentStatus || 'PENDING',
            feePaid: a.amountPaid ?? a.fee ?? 300,
            utrNumber: a.payment?.utrNumber || undefined,
            holdExpiresAt: a.holdExpiresAt || undefined,
            payment: a.payment || null,
            telemedicineConsentAccepted: true,
            createdAt: a.createdAt || new Date().toISOString(),
          }));
          setAppointments(mapped);

          const mappedRx: Prescription[] = rawAptList
            .map(mapServerPrescriptionFromAppointment)
            .filter((rx): rx is Prescription => rx !== null);

          if (mappedRx.length > 0) {
            setPrescriptions((prev) => {
              const serverIds = new Set(mappedRx.map((m) => m.id));
              const localOnly = prev.filter((p) => !serverIds.has(p.id));
              return [...mappedRx, ...localOnly];
            });
          }
        } else {
          setAppointments([]);
        }
      } else if (activeRole === 'DOCTOR') {
        const [queueRes, pastRes] = await Promise.all([
          doctorApi.getQueue().catch(() => null),
          doctorApi.getPastPatients().catch(() => null),
        ]);

        const rawQueueList =
          (queueRes as any)?.appointments ||
          (Array.isArray(queueRes) ? queueRes : null) ||
          (queueRes as any)?.data?.appointments ||
          (Array.isArray((queueRes as any)?.data) ? (queueRes as any)?.data : null);

        if (Array.isArray(rawQueueList)) {
          const mapped: Appointment[] = rawQueueList.map((a: any) => ({
            id: a.id,
            tokenNumber: a.tokenNumber ? `OPD-${String(a.tokenNumber).padStart(3, '0')}` : `APT-${a.id.substring(0, 5)}`,
            tokenIndex: typeof a.tokenNumber === 'number' ? a.tokenNumber : 1,
            consultationMode: a.bookingMode === 'VIRTUAL' || a.bookingMode === 'ONLINE' ? 'ONLINE_VIDEO' : 'IN_CLINIC',
            patientType: a.patientClassification || 'NEW',
            clinicId: a.branchId || a.branch?.id || 'sarangpur',
            clinicName: a.branch?.name || (a.bookingMode === 'VIRTUAL' ? 'Virtual Video OPD' : 'Rajgarh Branch'),
            doctorId: a.doctorId,
            doctorName: a.doctor?.name || 'Dr. Syed',
            date: a.appointmentDate ? new Date(a.appointmentDate).toISOString().split('T')[0] : 'Today',
            timeSlot: a.timeSlot || '10:00 AM',
            patientName: a.patient?.name || a.patientName || 'Patient',
            patientPhone: a.patient?.phone || a.patientPhone || '',
            patientAge: a.patient?.age ? String(a.patient.age) : (a.patientAge ? String(a.patientAge) : '30'),
            patientGender: (a.patient?.gender as any) || (a.patientGender as any) || 'Male',
            reasonForVisit: a.medicalConcerns || (a.symptoms ? (Array.isArray(a.symptoms) ? a.symptoms.join(', ') : a.symptoms) : 'Consultation'),
            symptoms: Array.isArray(a.symptoms) ? a.symptoms : (a.symptoms ? [a.symptoms] : []),
            status: a.status || 'CONFIRMED',
            paymentMethod: a.paymentMode === 'QR' || a.paymentMode === 'ONLINE' ? 'QR' : 'CASH_COUNTER',
            paymentStatus: a.paymentStatus || 'VERIFIED',
            feePaid: a.amountPaid ?? a.fee ?? 300,
            utrNumber: a.payment?.utrNumber || undefined,
            payment: a.payment || null,
            telemedicineConsentAccepted: true,
            createdAt: a.createdAt || new Date().toISOString(),
          }));
          setAppointments(mapped);

          const mappedDocRx: Prescription[] = rawQueueList
            .map(mapServerPrescriptionFromAppointment)
            .filter((rx): rx is Prescription => rx !== null);

          if (mappedDocRx.length > 0) {
            setPrescriptions((prev) => {
              const serverIds = new Set(mappedDocRx.map((m) => m.id));
              const localOnly = prev.filter((p) => !serverIds.has(p.id));
              return [...mappedDocRx, ...localOnly];
            });
          }
        } else {
          setAppointments([]);
        }

        const rawPastList =
          (pastRes as any)?.pastPatients ||
          (Array.isArray(pastRes) ? pastRes : null) ||
          (pastRes as any)?.data?.pastPatients ||
          (Array.isArray((pastRes as any)?.data) ? (pastRes as any)?.data : null);

        if (Array.isArray(rawPastList)) {
          const mappedPastPatients: PastPatient[] = rawPastList.map((p: any) => ({
            id: p.id,
            patientName: p.patientName || 'Patient',
            patientPhone: p.patientPhone || 'N/A',
            patientAge: p.patientAge || 'N/A',
            patientGender: p.patientGender || 'N/A',
            totalConsultations: p.totalConsultations || (p.consultationHistory ? p.consultationHistory.length : 1),
            lastConsultationDate: p.lastConsultationDate || (p.consultationHistory?.[0]?.appointmentDate) || 'Recent',
            lastTokenNumber: p.lastTokenNumber || (p.consultationHistory?.[0]?.tokenNumber) || 1,
            clinicName: p.clinicName || 'Rajgarh Branch',
            consultationHistory: Array.isArray(p.consultationHistory) ? p.consultationHistory : [],
          }));
          setDoctorPastPatients(mappedPastPatients);
        } else {
          setDoctorPastPatients([]);
        }
      } else if (activeRole === 'FRONT_DESK') {
        const res = await staffApi.getLiveQueue().catch(() => null);
        const rawDeskQueue =
          (res as any)?.queue ||
          (res as any)?.appointments ||
          (Array.isArray(res) ? res : null) ||
          (res as any)?.data?.queue ||
          (Array.isArray((res as any)?.data) ? (res as any)?.data : null);

        if (Array.isArray(rawDeskQueue) && rawDeskQueue.length > 0) {
          const mapped: Appointment[] = rawDeskQueue.map((a: any) => ({
            id: a.id,
            tokenNumber: a.tokenNumber ? `OPD-${String(a.tokenNumber).padStart(3, '0')}` : `APT-${a.id.substring(0, 5)}`,
            tokenIndex: a.tokenNumber || 1,
            consultationMode: a.bookingMode === 'VIRTUAL' || a.bookingMode === 'ONLINE' ? 'ONLINE_VIDEO' : 'IN_CLINIC',
            patientType: a.patientClassification || 'NEW',
            clinicId: a.branchId || 'sarangpur',
            clinicName: a.branch?.name || 'Sarangpur Branch',
            doctorId: a.doctorId,
            doctorName: a.doctor?.name || 'Dr. Ankur Deshwali',
            date: a.appointmentDate ? new Date(a.appointmentDate).toISOString().split('T')[0] : 'Today',
            timeSlot: a.timeSlot || '10:00 AM',
            patientName: a.patient?.name || 'Walk-in Patient',
            patientPhone: a.patient?.phone || '',
            patientAge: a.patient?.age ? String(a.patient.age) : '30',
            patientGender: 'Male',
            reasonForVisit: a.medicalConcerns || 'OPD Checkup',
            symptoms: Array.isArray(a.symptoms) ? a.symptoms : (a.symptoms ? [a.symptoms] : []),
            status: a.status || 'CONFIRMED',
            paymentMethod: a.paymentMode === 'QR' || a.paymentMode === 'ONLINE' ? 'QR' : 'CASH_COUNTER',
            paymentStatus: a.paymentStatus || 'VERIFIED',
            feePaid: a.amountPaid ?? a.fee ?? 300,
            utrNumber: a.payment?.utrNumber || undefined,
            payment: a.payment || null,
            telemedicineConsentAccepted: true,
            createdAt: a.createdAt || new Date().toISOString(),
          }));
          setAppointments((prev) => {
            const serverIds = new Set(mapped.map((m) => m.id));
            const localOnly = prev.filter((p) => !serverIds.has(p.id));
            return [...mapped, ...localOnly];
          });
        }
      } else if (activeRole === 'ADMIN') {
        const [statsRes, emrRes, staffRes, docRes, branchRes, servRes, txRes, revAuditRes] = await Promise.all([
          adminApi.getDashboardStats().catch(() => null),
          adminApi.getEmrLogs().catch(() => null),
          adminApi.getStaff().catch(() => null),
          adminApi.getDoctors().catch(() => null),
          branchApi.getBranches().catch(() => null),
          adminApi.getCareServices().catch(() => null),
          adminApi.getTransactions().catch(() => null),
          adminApi.getRevenueAudit().catch(() => null),
        ]);

        if (statsRes) {
          const statsData = (statsRes as any)?.data || statsRes;
          setAdminDashboardStats({
            totalNetworkRevenue: Number(statsData.totalNetworkRevenue) || 0,
            onlineRevenue: Number(statsData.onlineRevenue) || 0,
            cashRevenue: Number(statsData.cashRevenue) || 0,
            totalConsultations: Number(statsData.totalConsultations) || 0,
            totalBookedAppointments: Number(statsData.totalBookedAppointments) || 0,
            totalRescheduledAppointments: Number(statsData.totalRescheduledAppointments) || 0,
            totalCancelledAppointments: Number(statsData.totalCancelledAppointments) || 0,
            totalConfirmedAppointments: Number(statsData.totalConfirmedAppointments) || 0,
            totalCompletedAppointments: Number(statsData.totalCompletedAppointments) || 0,
            activeBranchesCount: Number(statsData.activeBranchesCount) || 0,
            activeDoctorsCount: Number(statsData.activeDoctorsCount) || 0,
          });
        }

        if (revAuditRes) {
          const auditData = (revAuditRes as any)?.data || revAuditRes;
          setRevenueAuditSummary({
            totalGrossRevenue: Number(auditData.totalGrossRevenue) || 0,
            onlineCollections: Number(auditData.onlineCollections) || 0,
            offlineCash: Number(auditData.offlineCash) || 0,
            doctorPerformance: auditData.doctorPerformance || [],
          });
        }

        let mappedBranches: Clinic[] = [];
        if (branchRes?.branches && Array.isArray(branchRes.branches)) {
          mappedBranches = branchRes.branches.map((b: any) => ({
            id: b.id,
            name: b.name,
            shortName: b.name.replace(/Branch/i, '').trim(),
            fullName: b.title || `Janseva Arogyam Hospital - ${b.name}`,
            address: b.address || 'Hospital Road',
            city: b.city || 'Rajgarh',
            state: b.state || 'Madhya Pradesh',
            pincode: '465661',
            phone: b.phone || '07372-255108',
            emergencyHelpline: '1800-7382-723',
            operatingHours: b.operatingHours || 'Monday – Saturday: 08:00 AM – 08:00 PM',
            activeDoctorCount: 2,
            rating: 4.9,
            tokenPrefix: b.code || (b.name || 'OPD').substring(0, 3).toUpperCase(),
            slotIntervalMinutes: 15,
            coordinates: { lat: 24.0, lng: 76.7 },
          }));
          setAdminBranches(mappedBranches);
        }

        if (docRes?.doctors && Array.isArray(docRes.doctors)) {
          const mappedDocs: Doctor[] = docRes.doctors.map((d: any) => ({
            id: d.id,
            name: d.name,
            title: d.qualifications || 'Specialist Consultant',
            qualification: d.qualifications || 'MBBS, MS, MCh',
            specialization: d.specialization || 'General Specialist',
            regNumber: d.regNumber || 'MP-00000',
            bio: d.clinicalBio || 'Consultant Specialist at Janseva Arogyam Healthcare Network.',
            experienceYears: d.experienceYears || 8,
            rating: 4.9,
            totalReviews: 120,
            consultationFeeClinic: d.consultationFee || 400,
            consultationFeeOnline: d.videoFee || 500,
            clinicsCovered: d.clinicsCovered || ['rajgarh', 'sarangpur'],
            awards: ['Specialist Board Certified'],
            languages: ['Hindi', 'English'],
            opdSchedule: d.opdScheduleSummary || 'Mon-Sat: 09:00 AM - 05:00 PM',
            isHeadSurgeon: false,
            dutyStatus: 'AVAILABLE',
            isActive: d.isActive ?? true,
          }));
          setAdminDoctors(mappedDocs);
          setDoctors(mappedDocs);
        }

        if (emrRes?.logs && Array.isArray(emrRes.logs)) {
          const mappedEmr: EMRLogRecord[] = emrRes.logs.map((l: any) => ({
            id: l.id,
            tokenNumber: l.token || l.tokenNumber,
            patientName: l.patientName,
            patientPhone: l.patientPhone,
            patientAge: '30',
            patientGender: 'Male',
            doctorName: l.doctorName,
            clinicName: l.branchName,
            clinicId: 'sarangpur',
            mode: l.mode === 'VIRTUAL' ? 'ONLINE_VIDEO' : 'PHYSICAL',
            amount: l.amount,
            status: l.status,
            date: 'Today',
          }));
          setEmrLogs(mappedEmr);
        } else {
          setEmrLogs([]);
        }

        const rawStaffList =
          (staffRes as any)?.staff ||
          (staffRes as any)?.data?.staff ||
          (Array.isArray(staffRes) ? staffRes : null) ||
          (Array.isArray((staffRes as any)?.data) ? (staffRes as any)?.data : null);

        if (Array.isArray(rawStaffList)) {
          const mappedStaff: DeskStaff[] = rawStaffList.map((s: any) => {
            const branchMatch = mappedBranches.find(
              (b: any) =>
                b.id === s.branch ||
                b.id === s.branchId ||
                b.name?.toLowerCase() === (s.branch || '').toLowerCase()
            );
            return {
              id: s.id,
              name: s.name || 'Staff',
              email: s.email || '',
              phone: s.phone || '',
              clinicId: s.branch || (branchMatch ? branchMatch.id : 'sarangpur'),
              clinicName: branchMatch ? branchMatch.name : (s.branchName || (s.branch && s.branch.length < 30 ? s.branch : 'Sarangpur Branch')),
              roleTitle: s.role || 'Front Desk Executive',
              status: s.isActive === false ? 'INACTIVE' : 'ACTIVE',
              joinedDate: '2026',
            };
          });
          setDeskStaffList(mappedStaff);
        } else {
          setDeskStaffList([]);
        }

        const rawTxList =
          (txRes as any)?.transactions ||
          (txRes as any)?.data?.transactions ||
          (Array.isArray(txRes) ? txRes : null) ||
          (Array.isArray((txRes as any)?.data) ? (txRes as any)?.data : null);

        if (Array.isArray(rawTxList)) {
          const mappedRev: RevenueAuditRecord[] = rawTxList.map((t: any) => ({
            id: t.id,
            paymentId: t.paymentId || `CASH-${t.id.substring(0, 6).toUpperCase()}`,
            patientName: t.patientName || 'Patient',
            patientPhone: t.patientPhone || '',
            doctorName: t.doctorName || 'Dr. Ankur Deshwali',
            clinicName: t.branchName || t.clinicName || 'Rajgarh Branch',
            clinicId: t.branchId || 'sarangpur',
            method: t.method === 'CASH' ? 'CASH' : (t.method === 'ONLINE' ? 'ONLINE' : (t.method || 'CASH')),
            amount: Number(t.amount) || 0,
            status: (t.status || 'PENDING').toUpperCase() as any,
            date: t.date || 'Today',
            tokenNumber: t.paymentId || 'CASH-001',
          }));
          setRevenueRecords(mappedRev);
        } else {
          setRevenueRecords([]);
        }

        if (servRes && Array.isArray(servRes)) {
          const mappedServices: CareService[] = servRes.map((s: any) => ({
            id: s.id,
            name: s.name,
            category: s.category || 'DIAGNOSTICS',
            price: s.price,
            description: s.description || 'Quality medical care service.',
            turnaroundTime: '2 Hours',
            homeCollectionAvailable: true,
          }));
          setCareServices(mappedServices);
        }
      }
    } catch (error) {
      console.log('[ROLE_SYNC] Error syncing live role data');
    } finally {
      setIsSyncing(false);
    }
  };

  const refreshAll = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        refreshPublicCatalog(),
        refreshRoleData(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      refreshPublicCatalog();
      refreshRoleData();
    }
  }, [isAuthenticated, activeRole]);

  const openBookingModal = (prefill?: Partial<BookingFormState>) => {
    setBookingPrefill(prefill || null);
    setIsBookingModalOpen(true);
  };

  const closeBookingModal = () => {
    setIsBookingModalOpen(false);
    setBookingPrefill(null);
  };

  const openWalkInModal = () => setIsWalkInModalOpen(true);
  const closeWalkInModal = () => setIsWalkInModalOpen(false);

  const openRoleSwitcher = () => setIsRoleSwitcherOpen(true);
  const closeRoleSwitcher = () => setIsRoleSwitcherOpen(false);

  const openAboutDoctorModal = () => setIsAboutDoctorModalOpen(true);
  const closeAboutDoctorModal = () => setIsAboutDoctorModalOpen(false);

  const openPrescriptionModal = (apt: Appointment) => {
    setPrescriptionModalApt(apt);
    setIsPrescriptionModalOpen(true);
  };
  const closePrescriptionModal = () => {
    setPrescriptionModalApt(null);
    setIsPrescriptionModalOpen(false);
  };

  const openVideoCall = (apt: Appointment) => {
    if (activeRole !== 'DOCTOR' && activeRole !== 'PATIENT') {
      Alert.alert(
        translate('common.accessRestricted', 'Access Restricted'),
        translate('common.accessRestrictedMsg', 'Live video consultations are exclusively reserved between Doctor and Patient roles.')
      );
      return;
    }
    setActiveVideoAppointment(apt);
  };
  const closeVideoCall = () => setActiveVideoAppointment(null);

  const addPrescription = (rx: Prescription) => {
    setPrescriptions((prev) => [rx, ...prev]);
  };

  /**
   * Login Patient with Verified Firebase Phone OTP ID Token
   */
  const loginPatientWithFirebaseToken = async (
    phone: string,
    idToken: string
  ): Promise<boolean> => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);

    try {
      const res = await authApi.loginPatientWithOtp(cleanPhone, idToken);
      if (res?.accessToken) {
        apiClient.setToken(res.accessToken);
        if (res?.refreshToken) {
          apiClient.setRefreshToken(res.refreshToken);
        }
        const patientName = res?.user?.name || 'Patient';
        const patientPhone = res?.user?.phone || cleanPhone;
        if (patientPhone) {
          setCurrentUserPhone(patientPhone);
        }
        setActiveRole('PATIENT');
        const patientAuthUser: AuthUser = {
          id: res?.user?.id || cleanPhone,
          name: patientName,
          email: res?.user?.email,
          phone: patientPhone,
          role: 'PATIENT',
          clinicId: 'sarangpur',
        };
        setAuthUser(patientAuthUser);
        setIsAuthenticated(true);
        setActiveTab('home');

        await saveSession(
          res.accessToken,
          patientAuthUser,
          'PATIENT',
          patientPhone,
          undefined,
          undefined,
          res.refreshToken
        );
        return true;
      }
      return false;
    } catch (err: any) {
      const msg =
        (typeof err?.message === 'string' && err.message) ||
        (typeof err === 'string' && err) ||
        'Failed to verify OTP login with server.';
      Alert.alert(translate('auth.signInFailed', 'Sign In Failed'), msg);
      return false;
    }
  };

  /**
   * Register Patient with Verified Firebase Phone OTP ID Token
   */
  const registerPatientWithFirebaseToken = async (
    name: string,
    phone: string,
    idToken: string
  ): Promise<{ success: boolean; user?: AuthUser }> => {
    const cleanName = name.trim();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);

    try {
      const res = await authApi.registerPatientWithOtp(cleanName, cleanPhone, idToken);
      if (res?.accessToken) {
        apiClient.setToken(res.accessToken);
        if (res?.refreshToken) {
          apiClient.setRefreshToken(res.refreshToken);
        }
        const patientName = res?.user?.name || cleanName;
        const patientPhone = res?.user?.phone || cleanPhone;
        if (patientPhone) {
          setCurrentUserPhone(patientPhone);
        }
        setActiveRole('PATIENT');
        const patientAuthUser: AuthUser = {
          id: res?.user?.id || cleanPhone,
          name: patientName,
          email: res?.user?.email,
          phone: patientPhone,
          role: 'PATIENT',
          clinicId: 'sarangpur',
        };
        setAuthUser(patientAuthUser);
        setIsAuthenticated(true);
        setActiveTab('home');

        await saveSession(
          res.accessToken,
          patientAuthUser,
          'PATIENT',
          patientPhone,
          undefined,
          undefined,
          res.refreshToken
        );
        return { success: true, user: patientAuthUser };
      }
      return { success: false };
    } catch (err: any) {
      const msg =
        (typeof err?.message === 'string' && err.message) ||
        (typeof err === 'string' && err) ||
        'Failed to create patient account. Please try again.';
      Alert.alert(translate('auth.registrationFailed', 'Registration Failed'), msg);
      return { success: false };
    }
  };

  /**
   * Login Patient with 4-Digit MPIN (Default: 0786)
   */
  const loginPatientWithMpin = async (phone: string, mpin: string): Promise<boolean> => {
    const cleanPhone = phone.replace(/\D/g, '');
    const cleanMpin = mpin.trim();

    try {
      const res = await authApi.loginPatientWithMpin(cleanPhone, cleanMpin);
      if (res?.accessToken) {
        apiClient.setToken(res.accessToken);
        if (res?.refreshToken) {
          apiClient.setRefreshToken(res.refreshToken);
        }
        const patientName = res?.user?.name || 'Patient';
        const patientPhone = res?.user?.phone || cleanPhone;
        if (patientPhone) {
          setCurrentUserPhone(patientPhone);
        }
        setActiveRole('PATIENT');
        const patientAuthUser: AuthUser = {
          id: res?.user?.id || cleanPhone,
          name: patientName,
          email: res?.user?.email,
          phone: patientPhone,
          role: 'PATIENT',
          clinicId: 'sarangpur',
        };
        setAuthUser(patientAuthUser);
        setIsAuthenticated(true);
        setActiveTab('home');

        await saveSession(
          res.accessToken,
          patientAuthUser,
          'PATIENT',
          patientPhone,
          undefined,
          undefined,
          res.refreshToken
        );
        return true;
      }
      return false;
    } catch (err: any) {
      const msg =
        (typeof err?.message === 'string' && err.message) ||
        (typeof err === 'string' && err) ||
        'Failed to log in with MPIN. Please check your mobile number and MPIN.';
      Alert.alert(translate('auth.signInFailed', 'Sign In Failed'), msg);
      return false;
    }
  };

  /**
   * Register Patient with 4-Digit MPIN (Default: 0786)
   */
  const registerPatientWithMpin = async (
    name: string,
    phone: string
  ): Promise<{ success: boolean; mpin: string }> => {
    const cleanName = name.trim();
    const cleanPhone = phone.replace(/\D/g, '');

    try {
      const res = await authApi.registerPatientWithMpin(cleanName, cleanPhone);
      const mpin = res?.mpin || '0786';
      if (res?.accessToken) {
        apiClient.setToken(res.accessToken);
        if (res?.refreshToken) {
          apiClient.setRefreshToken(res.refreshToken);
        }
        const patientName = res?.user?.name || cleanName;
        const patientPhone = res?.user?.phone || cleanPhone;
        if (patientPhone) {
          setCurrentUserPhone(patientPhone);
        }
        setActiveRole('PATIENT');
        const patientAuthUser: AuthUser = {
          id: res?.user?.id || cleanPhone,
          name: patientName,
          email: res?.user?.email,
          phone: patientPhone,
          role: 'PATIENT',
          clinicId: 'sarangpur',
        };
        setAuthUser(patientAuthUser);
        setIsAuthenticated(true);
        setActiveTab('home');

        await saveSession(
          res.accessToken,
          patientAuthUser,
          'PATIENT',
          patientPhone,
          undefined,
          undefined,
          res.refreshToken
        );
      }
      return { success: true, mpin };
    } catch (err: any) {
      const msg =
        (typeof err?.message === 'string' && err.message) ||
        (typeof err === 'string' && err) ||
        'Failed to create patient account. Please try again.';
      Alert.alert(translate('auth.registrationFailed', 'Registration Failed'), msg);
      return { success: false, mpin: '0786' };
    }
  };

  /**
   * Universal Dynamic Login for all 4 Roles
   */
  const login = async (id: string, pass: string, role: UserRole): Promise<boolean> => {
    const cleanId = id.trim().toLowerCase();
    const cleanPass = pass.trim();

    try {
      if (role === 'PATIENT') {
        // If 10 digit number and 4 digit MPIN, attempt MPIN login
        const numericId = cleanId.replace(/\D/g, '');
        if (numericId.length === 10 && cleanPass.length === 4) {
          return await loginPatientWithMpin(numericId, cleanPass);
        }

        // Patient OTP verification flow (/api/v1/auth/patient/verify-otp)
        try {
          const verifyRes = await authApi.verifyPatientOtp({
            identifier: cleanId,
            otp: cleanPass,
          });
          if (verifyRes?.accessToken) {
            apiClient.setToken(verifyRes.accessToken);
          }
          if (verifyRes?.refreshToken) {
            apiClient.setRefreshToken(verifyRes.refreshToken);
          }
          const patientName = verifyRes?.user?.name || (cleanId.includes('@') ? cleanId.split('@')[0] : 'Patient');
          const isEmail = cleanId.includes('@');
          const patientPhone = verifyRes?.user?.phone || (!isEmail ? cleanId : undefined);
          if (patientPhone) {
            setCurrentUserPhone(patientPhone);
          }
          setActiveRole('PATIENT');
          const patientAuthUser: AuthUser = {
            id: verifyRes?.user?.id || cleanId,
            name: patientName,
            email: isEmail ? cleanId : verifyRes?.user?.email,
            phone: patientPhone,
            role: 'PATIENT',
            clinicId: 'sarangpur',
          };
          setAuthUser(patientAuthUser);
          setIsAuthenticated(true);
          setActiveTab('home');

          // Persist session across restarts
          await saveSession(
            verifyRes?.accessToken || 'patient_token',
            patientAuthUser,
            'PATIENT',
            patientPhone,
            undefined,
            undefined,
            verifyRes?.refreshToken
          );
          return true;
        } catch (apiErr: any) {
          const msg =
            (typeof apiErr?.message === 'string' && apiErr.message) ||
            (typeof apiErr === 'string' && apiErr) ||
            'Invalid verification code. Please check and try again.';
          Alert.alert(translate('auth.registrationFailed', 'Verification Failed'), msg);
          return false;
        }
      }

      // DOCTOR, FRONT_DESK (STAFF), ADMIN login via backend /api/v1/auth/login
      try {
        const res = await authApi.login(cleanId, cleanPass);
        if (res?.accessToken) {
          apiClient.setToken(res.accessToken);
          if (res?.refreshToken) {
            apiClient.setRefreshToken(res.refreshToken);
          }
          const backendRole = res.user.role;
          const mappedRole: UserRole =
            backendRole === 'STAFF' ? 'FRONT_DESK' : (backendRole as UserRole);

          setActiveRole(mappedRole);
          const newAuthUser: AuthUser = {
            id: res.user.id,
            name: res.user.name,
            email: res.user.email,
            role: mappedRole,
            clinicId: res.user.branch || 'sarangpur',
            doctorId: mappedRole === 'DOCTOR' ? res.user.id : undefined,
          };
          setAuthUser(newAuthUser);

          if (mappedRole === 'DOCTOR') {
            setActiveDoctorId(res.user.id);
          } else if (mappedRole === 'FRONT_DESK') {
            setActiveDeskBranchId(res.user.branch || 'sarangpur');
          }

          setIsAuthenticated(true);
          if (mappedRole === 'ADMIN') {
            setActiveTab('admin_overview');
            setActiveAdminTab('admin_overview');
          } else {
            setActiveTab('home');
          }

          // Persist session across restarts
          await saveSession(
            res.accessToken,
            newAuthUser,
            mappedRole,
            undefined,
            mappedRole === 'DOCTOR' ? res.user.id : undefined,
            res.user.branch || 'sarangpur',
            res.refreshToken
          );
          return true;
        }
      } catch (authErr: any) {
        const msg =
          (typeof authErr?.message === 'string' && authErr.message) ||
          (typeof authErr === 'string' && authErr) ||
          'Invalid email or password.';
        Alert.alert(translate('auth.signInFailed', 'Authentication Failed'), msg);
        return false;
      }
    } catch (generalError: any) {
      const msg =
        (typeof generalError?.message === 'string' && generalError.message) ||
        'An unexpected error occurred.';
      Alert.alert(translate('auth.loginError', 'Login Error'), msg);
      return false;
    }

    return false;
  };

  const signup = async (patientData: {
    name: string;
    phone: string;
    age: string;
    gender: 'Male' | 'Female' | 'Other';
    city: string;
    pass: string;
  }) => {
    const cleanPhone = patientData.phone.replace(/[^0-9]/g, '');
    let token = 'patient_token';
    let refreshToken: string | undefined;

    try {
      await authApi.sendPatientOtp(cleanPhone).catch(() => null);
      const verifyRes = await authApi.verifyPatientOtp({
        identifier: cleanPhone,
        otp: '1234',
        name: patientData.name,
      }).catch(() => null);

      if (verifyRes?.accessToken) {
        token = verifyRes.accessToken;
        apiClient.setToken(verifyRes.accessToken);
      }
      if (verifyRes?.refreshToken) {
        refreshToken = verifyRes.refreshToken;
        apiClient.setRefreshToken(verifyRes.refreshToken);
      }
    } catch (e) {
      console.log('[SIGNUP] Patient registered locally');
    }

    setCurrentUserPhone(cleanPhone);
    setActiveRole('PATIENT');
    const newPatientUser: AuthUser = {
      id: cleanPhone,
      name: patientData.name,
      phone: cleanPhone,
      role: 'PATIENT',
      clinicId: 'sarangpur',
    };
    setAuthUser(newPatientUser);
    setIsAuthenticated(true);
    setActiveTab('home');

    await saveSession(token, newPatientUser, 'PATIENT', cleanPhone, undefined, undefined, refreshToken);
  };

  const updateAuthUserProfile = async (patch: Partial<AuthUser>) => {
    setAuthUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const logout = async () => {
    try {
      await authApi.logout().catch(() => {});
    } catch (e) {
      // Ignore
    }
    await signOutFirebase();
    await clearSession();
    apiClient.setToken(null);
    apiClient.setRefreshToken(null);
    setIsAuthenticated(false);
    setAuthUser(null);
    setActiveRole('PATIENT');
    setActiveTab('home');
    setActiveAdminTab('admin_overview');
  };

  const lookupPatientByPhone = (phone: string) => {
    const clean = phone.replace(/[^0-9]/g, '');
    const foundApt = appointments.find((a) => a.patientPhone?.replace(/[^0-9]/g, '') === clean);
    if (foundApt) {
      return {
        id: foundApt.id,
        name: foundApt.patientName,
        phone: foundApt.patientPhone,
        age: foundApt.patientAge,
        gender: foundApt.patientGender,
        totalVisits: 1,
      };
    }
    return undefined;
  };

  /**
   * Create & Book Appointment (Dynamic API sync)
   */
  const createAppointment = (
    data: Omit<Appointment, 'id' | 'tokenNumber' | 'tokenIndex' | 'createdAt'> & {
      id?: string;
      tokenNumber?: string;
    }
  ): Appointment => {
    const clinic = adminBranches.find((c) => c.id === data.clinicId) || adminBranches[0] || {
      id: data.clinicId || 'sarangpur',
      name: data.clinicName || 'Sarangpur Branch',
      tokenPrefix: 'OPD',
    };
    const currentQueue = queueStatuses[clinic.id] || {
      clinicId: clinic.id,
      clinicName: clinic.name,
      currentServingToken: `${clinic.tokenPrefix}-001`,
      currentServingIndex: 1,
      totalIssuedToday: 1,
      estimatedWaitMinutesPerPatient: 8,
    };

    const nextTokenIndex = currentQueue.totalIssuedToday + 1;
    const tokenNumber =
      data.tokenNumber ||
      (data.consultationMode === 'ONLINE_VIDEO'
        ? `VID-${String(nextTokenIndex).padStart(3, '0')}`
        : `${clinic.tokenPrefix}-${String(nextTokenIndex).padStart(3, '0')}`);

    const bookedId = data.id || `apt-${Date.now()}`;

    // Background API Sync only when not already created via server booking modal
    if (!data.id) {
      patientApi.bookAppointment({
        doctorId: data.doctorId,
        branchId: data.clinicId,
        bookingMode: data.consultationMode === 'ONLINE_VIDEO' ? 'VIRTUAL' : 'PHYSICAL',
        appointmentDate: data.date || new Date().toISOString().split('T')[0],
        timeSlot: data.timeSlot || '10:00 AM',
        symptoms: data.symptoms || [],
        medicalConcerns: data.reasonForVisit,
        paymentMode: 'CASH',
        consentAccepted: true,
        patientName: data.patientName,
        patientAge: data.patientAge,
        patientPhone: data.patientPhone,
      }).catch(() => {
        console.log('[BOOKING] Processed in local state');
      });
    }

    // Update queue total
    setQueueStatuses((prev) => ({
      ...prev,
      [clinic.id]: {
        ...currentQueue,
        totalIssuedToday: nextTokenIndex,
      },
    }));

    // Update desk register tally
    const isWalkIn = !!data.isWalkIn;
    const isCash = data.paymentMethod === 'CASH_COUNTER';
    setDeskRegisters((prev) => {
      const reg = prev[clinic.id] || {
        cashCollected: 0,
        upiCollected: 0,
        totalTokensIssued: 0,
        walkInCount: 0,
        onlineCheckInCount: 0,
      };
      return {
        ...prev,
        [clinic.id]: {
          ...reg,
          cashCollected: isCash ? reg.cashCollected + data.feePaid : reg.cashCollected,
          upiCollected: !isCash ? reg.upiCollected + data.feePaid : reg.upiCollected,
          totalTokensIssued: reg.totalTokensIssued + 1,
          walkInCount: isWalkIn ? reg.walkInCount + 1 : reg.walkInCount,
          onlineCheckInCount: !isWalkIn ? reg.onlineCheckInCount + 1 : reg.onlineCheckInCount,
        },
      };
    });

    const newAppointment: Appointment = {
      ...data,
      id: bookedId,
      tokenNumber,
      tokenIndex: nextTokenIndex,
      createdAt: new Date().toISOString(),
      arrivedAtClinic: isWalkIn,
    };

    setAppointments((prev) => [newAppointment, ...prev]);

    // Also add to EMR Logs & Revenue Audit
    const newEmr: EMRLogRecord = {
      id: `emr-${Date.now()}`,
      tokenNumber,
      patientName: data.patientName,
      patientPhone: data.patientPhone,
      patientAge: data.patientAge,
      patientGender: data.patientGender,
      doctorName: data.doctorName,
      clinicName: data.clinicName,
      clinicId: data.clinicId,
      mode: data.consultationMode === 'ONLINE_VIDEO' ? 'ONLINE_VIDEO' : 'PHYSICAL',
      amount: data.feePaid,
      status: 'CONFIRMED',
      date: 'Today',
      timeSlot: data.timeSlot,
    };
    setEmrLogs((prev) => [newEmr, ...prev]);

    const newRev: RevenueAuditRecord = {
      id: `CASH-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      patientName: data.patientName,
      doctorName: data.doctorName,
      clinicName: data.clinicName,
      clinicId: data.clinicId,
      method: isCash ? 'CASH' : 'ONLINE_UPI',
      amount: data.feePaid,
      status: isCash ? 'PENDING' : 'PAID',
      date: 'Today',
      tokenNumber,
    };
    setRevenueRecords((prev) => [newRev, ...prev]);

    return newAppointment;
  };

  const cancelAppointment = (id: string) => {
    patientApi.cancelAppointment(id).catch(() => {});

    setAppointments((prev) =>
      prev.map((apt) => (apt.id === id ? { ...apt, status: 'CANCELLED' } : apt))
    );
  };

  const rescheduleAppointment = async (
    id: string,
    appointmentDate: string,
    timeSlot: string
  ): Promise<boolean> => {
    if (activeRole === 'DOCTOR') {
      await doctorApi.rescheduleAppointment(id, appointmentDate, timeSlot);
    } else {
      await patientApi.rescheduleAppointment(id, appointmentDate, timeSlot);
    }
    setAppointments((prev) =>
      prev.map((apt) =>
        apt.id === id
          ? {
              ...apt,
              date: appointmentDate,
              timeSlot,
            }
          : apt
      )
    );
    return true;
  };

  const discardPendingAppointment = async (id: string): Promise<boolean> => {
    await patientApi.cancelPendingAppointment(id);
    setAppointments((prev) => prev.filter((apt) => apt.id !== id));
    return true;
  };

  const advanceQueue = (clinicId: string) => {
    setQueueStatuses((prev) => {
      const q = prev[clinicId];
      if (!q) return prev;
      const clinic = adminBranches.find((c) => c.id === clinicId);
      const prefix = clinic?.tokenPrefix || 'OPD';
      const nextServing = q.currentServingIndex + 1;
      return {
        ...prev,
        [clinicId]: {
          ...q,
          currentServingIndex: nextServing,
          currentServingToken: `${prefix}-${String(nextServing).padStart(3, '0')}`,
        },
      };
    });
  };

  // Doctor Operations
  const callNextPatient = (clinicId: string, docId: string): Appointment | null => {
    const waitingApt = appointments.find(
      (a) =>
        a.status === 'CONFIRMED' &&
        (a.doctorId === docId || !docId) &&
        (a.clinicId === clinicId || clinicId === 'all')
    );

    if (waitingApt) {
      doctorApi.updateAppointmentStatus(waitingApt.id, 'IN_PROGRESS').catch(() => {});

      setAppointments((prev) =>
        prev.map((a) => (a.id === waitingApt.id ? { ...a, status: 'IN_PROGRESS' } : a))
      );
      advanceQueue(waitingApt.clinicId);
      return { ...waitingApt, status: 'IN_PROGRESS' };
    }
    return null;
  };

  const updateAppointmentStatus = async (
    appointmentId: string,
    status: 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  ) => {
    try {
      if (activeRole === 'DOCTOR') {
        await doctorApi.updateAppointmentStatus(appointmentId, status);
      } else if (activeRole === 'FRONT_DESK') {
        await staffApi.updateAppointmentStatus(appointmentId, status);
      }
    } catch (e) {
      console.log('[STATUS_UPDATE] Backend update error', e);
    }

    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, status } : a))
    );
  };

  const completeConsultation = async (
    appointmentId: string,
    rxData?: Partial<Prescription> & { followUpIsoDate?: string | null }
  ) => {
    const apt = appointments.find((a) => a.id === appointmentId);

    if (rxData && rxData.diagnosis) {
      const followUpIso =
        rxData.followUpAdvised === false
          ? null
          : rxData.followUpIsoDate || computeIsoDateOffset(rxData.followUpDays || 7);

      const items = (rxData.medications || [])
        .filter((m) => m.name && m.name.trim().length > 0)
        .map((m) => ({
          name: m.name.trim(),
          dosage: m.dosage?.trim() || '',
          frequency: m.frequency?.trim() || 'As directed',
          durationDays: Math.max(
            1,
            Math.min(365, parseInt(String(m.duration || '5').replace(/[^0-9]/g, ''), 10) || 5)
          ),
          ...(m.instructions?.trim() ? { timing: m.instructions.trim() } : {}),
        }));

      const adviceList = (rxData.advice || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const parsedAge = parseInt(String(apt?.patientAge || '').replace(/[^0-9]/g, ''), 10);

      await doctorApi.writePrescription(appointmentId, {
        diagnosis: rxData.diagnosis.trim(),
        symptoms: rxData.symptomsRecorded || apt?.symptoms || [],
        items:
          items.length > 0
            ? items
            : [
                {
                  name: 'Supportive Care',
                  dosage: 'As advised',
                  frequency: 'As directed',
                  durationDays: 5,
                },
              ],
        nextFollowUpDate: followUpIso,
        ...(rxData.advice?.trim() ? { clinicalNotes: rxData.advice.trim() } : {}),
        ...(adviceList.length > 0 ? { adviceList } : {}),
        ...(rxData.patientName || apt?.patientName
          ? { patientName: rxData.patientName || apt?.patientName }
          : {}),
        ...(Number.isFinite(parsedAge) && parsedAge > 0 ? { patientAge: parsedAge } : {}),
        ...(apt?.patientGender ? { patientGender: apt.patientGender } : {}),
        ...(rxData.patientPhone || apt?.patientPhone
          ? { patientPhone: rxData.patientPhone || apt?.patientPhone }
          : {}),
        ...(rxData.clinicName || apt?.clinicName
          ? { clinicName: rxData.clinicName || apt?.clinicName }
          : {}),
      });
    }

    await doctorApi.updateAppointmentStatus(appointmentId, 'COMPLETED').catch(() => {});

    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, status: 'COMPLETED' } : a))
    );

    if (rxData && rxData.diagnosis) {
      const followUpIso =
        rxData.followUpAdvised === false
          ? 'As advised'
          : rxData.followUpIsoDate || computeIsoDateOffset(rxData.followUpDays || 7);

      const newRx: Prescription = {
        id: `rx-${Date.now()}`,
        appointmentId,
        doctorId: rxData.doctorId || apt?.doctorId || activeDoctorId,
        patientName: rxData.patientName || apt?.patientName || 'Patient',
        patientPhone: rxData.patientPhone || apt?.patientPhone || '',
        doctorName: rxData.doctorName || apt?.doctorName || 'Dr. Ankur Deshwali',
        doctorSpecialization: rxData.doctorSpecialization || 'Super Specialty OPD',
        clinicName: rxData.clinicName || apt?.clinicName || 'Sarangpur Branch',
        date: new Date().toISOString().split('T')[0],
        diagnosis: rxData.diagnosis,
        symptomsRecorded: rxData.symptomsRecorded || apt?.symptoms || [],
        medications: rxData.medications || [],
        advice: rxData.advice || 'Follow prescription guidelines. Rest well.',
        followUpDays: rxData.followUpDays || 7,
        followUpDate: rxData.followUpDate || followUpIso,
        followUpAdvised: rxData.followUpAdvised ?? true,
      };
      addPrescription(newRx);
    }
  };

  const setDoctorDuty = (docId: string, status: DoctorDutyStatus) => {
    setDoctors((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, dutyStatus: status } : d))
    );
    setAdminDoctors((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, dutyStatus: status } : d))
    );
  };

  // Front Desk Operations
  const checkInPatient = (appointmentId: string) => {
    staffApi.updateAppointmentStatus(appointmentId, 'CONFIRMED').catch(() => {});

    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, arrivedAtClinic: true } : a))
    );
  };

  const recordDeskPayment = (
    clinicId: string,
    amount: number,
    method: 'CASH' | 'UPI',
    isWalkIn: boolean
  ) => {
    setDeskRegisters((prev) => {
      const reg = prev[clinicId] || {
        cashCollected: 0,
        upiCollected: 0,
        totalTokensIssued: 0,
        walkInCount: 0,
        onlineCheckInCount: 0,
      };
      return {
        ...prev,
        [clinicId]: {
          ...reg,
          cashCollected: method === 'CASH' ? reg.cashCollected + amount : reg.cashCollected,
          upiCollected: method === 'UPI' ? reg.upiCollected + amount : reg.upiCollected,
          totalTokensIssued: reg.totalTokensIssued + 1,
          walkInCount: isWalkIn ? reg.walkInCount + 1 : reg.walkInCount,
        },
      };
    });
  };

  // Admin Operations - Branches
  const normalizePhone10 = (raw?: string, fallback: string = '9826011223'): string => {
    const digits = (raw || '').replace(/\D/g, '');
    const clean = digits.length >= 10 ? digits.slice(-10) : fallback;
    return /^\d{10}$/.test(clean) ? clean : fallback;
  };

  const addAdminBranch = async (branch: Clinic) => {
    setAdminBranches((prev) => [...prev, branch]);
    try {
      const reception10 = normalizePhone10(branch.phone, '9826011223');
      const emergency10 = normalizePhone10(branch.emergencyHelpline, reception10);
      const res = await branchApi.createBranch({
        name: branch.name,
        title: branch.fullName || branch.shortName || branch.name,
        city: branch.city || 'Rajgarh',
        address: branch.address || 'Hospital Road, MP',
        receptionPhone: reception10,
        emergencyPhone: emergency10,
        operatingHours: branch.operatingHours || 'Monday – Saturday: 08:00 AM – 08:00 PM',
        opdSlotInterval: Math.max(1, Math.min(30, Number(branch.slotIntervalMinutes) || 15)),
      });
      const created = (res as any)?.data?.branch || (res as any)?.branch || (res as any)?.data;
      if (created && created.id) {
        setAdminBranches((prev) =>
          prev.map((b) => (b.id === branch.id ? { ...b, id: created.id } : b))
        );
      }
    } catch (err: any) {
      console.warn('API addAdminBranch error:', err?.message || err);
    }
  };

  const updateAdminBranch = async (branch: Clinic) => {
    setAdminBranches((prev) => prev.map((b) => (b.id === branch.id ? branch : b)));
    try {
      const reception10 = normalizePhone10(branch.phone, '9826011223');
      const emergency10 = normalizePhone10(branch.emergencyHelpline, reception10);
      await branchApi.updateBranch(branch.id, {
        name: branch.name,
        title: branch.fullName || branch.shortName || branch.name,
        address: branch.address || 'Hospital Road, MP',
        city: branch.city || 'Rajgarh',
        receptionPhone: reception10,
        emergencyPhone: emergency10,
        operatingHours: branch.operatingHours || 'Monday – Saturday: 08:00 AM – 08:00 PM',
        opdSlotInterval: Math.max(1, Math.min(30, Number(branch.slotIntervalMinutes) || 15)),
      });
    } catch (err: any) {
      console.warn('API updateAdminBranch error:', err?.message || err);
    }
  };

  const deleteAdminBranch = async (id: string) => {
    setAdminBranches((prev) => prev.filter((b) => b.id !== id));
    try {
      await branchApi.deleteBranch(id);
    } catch (err: any) {
      console.warn('API deleteAdminBranch error:', err?.message || err);
    }
  };

  // Admin Operations - Doctors
  const addAdminDoctor = async (doctor: Doctor) => {
    setAdminDoctors((prev) => [...prev, doctor]);
    setDoctors((prev) => [...prev, doctor]);
    try {
      const slug = doctor.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const uniqueNum = Math.floor(1000 + Math.random() * 9000);
      const res = await adminApi.createDoctor({
        name: doctor.name,
        email: `dr.${slug || 'specialist'}.${uniqueNum}@jansevaarogyam.com`,
        phone: `9826${Math.floor(100000 + Math.random() * 900000)}`,
        specialization: doctor.specialization,
        qualifications: doctor.qualification,
        regNumber: doctor.regNumber,
        consultationFee: doctor.consultationFeeClinic,
        videoFee: doctor.consultationFeeOnline,
        experienceYears: doctor.experienceYears,
        clinicalBio: doctor.bio,
        opdScheduleSummary: doctor.opdSchedule,
        clinicsCovered: doctor.clinicsCovered,
      });
      const created = (res as any)?.data?.doctor || (res as any)?.data;
      if (created && created.id) {
        setAdminDoctors((prev) =>
          prev.map((d) => (d.id === doctor.id ? { ...d, id: created.id } : d))
        );
        setDoctors((prev) =>
          prev.map((d) => (d.id === doctor.id ? { ...d, id: created.id } : d))
        );
      }
    } catch (err: any) {
      console.warn('API addAdminDoctor error:', err?.message || err);
    }
  };

  const updateAdminDoctor = async (doctor: Doctor) => {
    setAdminDoctors((prev) => prev.map((d) => (d.id === doctor.id ? doctor : d)));
    setDoctors((prev) => prev.map((d) => (d.id === doctor.id ? doctor : d)));
    try {
      await adminApi.updateDoctor(doctor.id, {
        name: doctor.name,
        specialization: doctor.specialization,
        qualifications: doctor.qualification,
        regNumber: doctor.regNumber,
        consultationFee: doctor.consultationFeeClinic,
        videoFee: doctor.consultationFeeOnline,
        experienceYears: doctor.experienceYears,
        clinicalBio: doctor.bio,
        opdScheduleSummary: doctor.opdSchedule,
        clinicsCovered: doctor.clinicsCovered,
      });
    } catch (err: any) {
      console.warn('API updateAdminDoctor error:', err?.message || err);
    }
  };

  const deleteAdminDoctor = async (id: string) => {
    setAdminDoctors((prev) => prev.filter((d) => d.id !== id));
    setDoctors((prev) => prev.filter((d) => d.id !== id));
    try {
      await adminApi.deleteDoctor(id);
    } catch (err: any) {
      console.warn('API deleteAdminDoctor error:', err?.message || err);
    }
  };

  // Admin Operations - Desk Staff
  const addDeskStaff = async (staff: DeskStaff) => {
    try {
      const res = await adminApi.createStaff({
        name: staff.name,
        email: staff.email,
        phone: staff.phone,
        branch: staff.clinicId,
      });
      const created = (res as any)?.data?.staff || (res as any)?.staff || (res as any)?.data;
      const createdStaff: DeskStaff = {
        ...staff,
        id: created?.id || staff.id,
      };
      setDeskStaffList((prev) => [createdStaff, ...prev.filter((s) => s.id !== staff.id && s.email !== staff.email)]);
      return createdStaff;
    } catch (err: any) {
      console.warn('API addDeskStaff error:', err?.message || err);
      throw err;
    }
  };

  const updateDeskStaff = async (staff: DeskStaff) => {
    try {
      await adminApi.updateStaff(staff.id, {
        name: staff.name,
        phone: staff.phone,
        branch: staff.clinicId,
      });
      setDeskStaffList((prev) => prev.map((s) => (s.id === staff.id ? staff : s)));
    } catch (err: any) {
      console.warn('API updateDeskStaff error:', err?.message || err);
      throw err;
    }
  };

  const deleteDeskStaff = async (id: string) => {
    try {
      await adminApi.deleteStaff(id);
      setDeskStaffList((prev) => prev.filter((s) => s.id !== id));
    } catch (err: any) {
      console.warn('API deleteDeskStaff error:', err?.message || err);
      throw err;
    }
  };

  // Admin Operations - Care Services
  const addCareService = async (service: CareService) => {
    setCareServices((prev) => [...prev, service]);
    try {
      const validCat =
        service.category === 'PHARMACY' ||
        service.category === 'DIAGNOSTICS' ||
        service.category === 'LABORATORY'
          ? service.category
          : 'DIAGNOSTICS';
      const resolvedDoctorId =
        (service as any).doctorId || adminDoctors[0]?.id || doctors[0]?.id || activeDoctorId || undefined;
      const res = await adminApi.createCareService({
        name: service.name,
        category: validCat,
        price: service.price,
        description: service.description,
        doctorId: resolvedDoctorId,
      });
      const created = (res as any)?.data?.service || (res as any)?.service || (res as any)?.data;
      if (created && created.id) {
        setCareServices((prev) =>
          prev.map((s) => (s.id === service.id ? { ...s, id: created.id } : s))
        );
      }
    } catch (err: any) {
      console.warn('API addCareService error:', err?.message || err);
    }
  };

  const updateCareService = async (service: CareService) => {
    setCareServices((prev) => prev.map((s) => (s.id === service.id ? service : s)));
    try {
      await adminApi.updateCareService(service.id, {
        name: service.name,
        category: service.category,
        price: service.price,
        description: service.description,
      });
    } catch (err: any) {
      console.warn('API updateCareService error:', err?.message || err);
    }
  };

  const deleteCareService = async (id: string) => {
    setCareServices((prev) => prev.filter((s) => s.id !== id));
    try {
      await adminApi.deleteCareService(id);
    } catch (err: any) {
      console.warn('API deleteCareService error:', err?.message || err);
    }
  };

  // Admin Operations - Revenue Records
  const addRevenueRecord = (record: RevenueAuditRecord) => {
    setRevenueRecords((prev) => [record, ...prev]);
  };

  const updateRevenueStatus = (id: string, status: 'PAID' | 'PENDING' | 'SETTLED') => {
    setRevenueRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r))
    );
  };

  const updateDoctorFee = (docId: string, clinicFee: number, onlineFee: number) => {
    setDoctors((prev) =>
      prev.map((d) =>
        d.id === docId
          ? { ...d, consultationFeeClinic: clinicFee, consultationFeeOnline: onlineFee }
          : d
      )
    );
    setAdminDoctors((prev) =>
      prev.map((d) =>
        d.id === docId
          ? { ...d, consultationFeeClinic: clinicFee, consultationFeeOnline: onlineFee }
          : d
      )
    );
  };

  const updateDoctorBranches = (docId: string, clinicIds: string[]) => {
    setDoctors((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, clinicsCovered: clinicIds } : d))
    );
    setAdminDoctors((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, clinicsCovered: clinicIds } : d))
    );
  };

  const toggleDoctorActive = (docId: string, isActive: boolean) => {
    setDoctors((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, isActive } : d))
    );
    setAdminDoctors((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, isActive } : d))
    );
  };

  const handleSetActiveRole = (role: UserRole) => {
    setActiveRole(role);
    AsyncStorage.setItem(STORAGE_KEYS.ROLE, role).catch(() => {});
  };

  return (
    <AppContext.Provider
      value={{
        isAuthChecking,
        isAuthenticated,
        authUser,
        login,
        loginPatientWithFirebaseToken,
        registerPatientWithFirebaseToken,
        loginPatientWithMpin,
        registerPatientWithMpin,
        signup,
        logout,
        updateAuthUserProfile,
        activeRole,
        setActiveRole: handleSetActiveRole,
        activeDoctorId,
        setActiveDoctorId,
        activeDeskBranchId,
        setActiveDeskBranchId,
        selectedBranchId,
        setSelectedBranchId,
        appointments,
        prescriptions,
        queueStatuses,
        doctors,
        deskRegisters,
        activeTab,
        setActiveTab,
        activeAdminTab,
        setActiveAdminTab,
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        isBookingModalOpen,
        bookingPrefill,
        openBookingModal,
        closeBookingModal,
        isWalkInModalOpen,
        openWalkInModal,
        closeWalkInModal,
        isRoleSwitcherOpen,
        openRoleSwitcher,
        closeRoleSwitcher,
        isAboutDoctorModalOpen,
        openAboutDoctorModal,
        closeAboutDoctorModal,
        isPrescriptionModalOpen,
        prescriptionModalApt,
        openPrescriptionModal,
        closePrescriptionModal,
        activeVideoAppointment,
        openVideoCall,
        closeVideoCall,
        currentUserPhone,
        setCurrentUserPhone,
        isLoading,
        isSyncing,
        isRefreshing,
        refreshAll,
        refreshPublicCatalog,
        refreshRoleData,
        createAppointment,
        cancelAppointment,
        rescheduleAppointment,
        discardPendingAppointment,
        advanceQueue,
        lookupPatientByPhone,
        addPrescription,
        callNextPatient,
        updateAppointmentStatus,
        completeConsultation,
        setDoctorDuty,
        checkInPatient,
        recordDeskPayment,
        adminBranches,
        addAdminBranch,
        updateAdminBranch,
        deleteAdminBranch,
        adminDoctors,
        addAdminDoctor,
        updateAdminDoctor,
        deleteAdminDoctor,
        deskStaffList,
        addDeskStaff,
        updateDeskStaff,
        deleteDeskStaff,
        doctorPastPatients,
        careServices,
        addCareService,
        updateCareService,
        deleteCareService,
        adminDashboardStats,
        revenueAuditSummary,
        revenueRecords,
        addRevenueRecord,
        updateRevenueStatus,
        emrLogs,
        updateDoctorFee,
        updateDoctorBranches,
        toggleDoctorActive,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
