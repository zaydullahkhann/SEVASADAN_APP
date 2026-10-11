import { Appointment, Prescription, TokenQueueStatus } from '../types';

export const INITIAL_APPOINTMENTS: Appointment[] = [];

export const INITIAL_PRESCRIPTIONS: Prescription[] = [];

export const INITIAL_QUEUES: Record<string, TokenQueueStatus> = {
  sarangpur: {
    clinicId: 'sarangpur',
    clinicName: 'Sarangpur Branch',
    currentServingToken: 'SAR-001',
    currentServingIndex: 1,
    totalIssuedToday: 0,
    estimatedWaitMinutesPerPatient: 8,
  },
  shujalpur: {
    clinicId: 'shujalpur',
    clinicName: 'Shujalpur Branch',
    currentServingToken: 'SHU-001',
    currentServingIndex: 1,
    totalIssuedToday: 0,
    estimatedWaitMinutesPerPatient: 10,
  },
  rajgarh: {
    clinicId: 'rajgarh',
    clinicName: 'Rajgarh Branch',
    currentServingToken: 'RAJ-001',
    currentServingIndex: 1,
    totalIssuedToday: 0,
    estimatedWaitMinutesPerPatient: 7,
  },
  biaora: {
    clinicId: 'biaora',
    clinicName: 'Biaora Branch',
    currentServingToken: 'BIA-001',
    currentServingIndex: 1,
    totalIssuedToday: 0,
    estimatedWaitMinutesPerPatient: 9,
  },
};

export interface RegisteredPatient {
  phone: string;
  name: string;
  age: string;
  gender: 'Male' | 'Female' | 'Other';
  city: string;
  parentName?: string;
}

export const REGISTERED_PATIENTS: RegisteredPatient[] = [];
