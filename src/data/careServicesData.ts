import { CareService } from '../types';

export interface CareServiceItem extends CareService {
  category: 'LABORATORY' | 'DIAGNOSTICS' | 'PHARMACY';
  sampleType?: string;
  fastingRequired?: boolean;
  popular?: boolean;
  tag?: string;
  prescriptionRequired?: boolean;
}

export const CARE_SERVICES_DATA: CareServiceItem[] = [
  // 💊 1. PHARMACY
  {
    id: 'pharma-first-aid',
    name: 'First Aid & Dressing Pack',
    category: 'PHARMACY',
    price: 899,
    description: 'Sterile gauze, povidone-iodine solution, micropore tape, and cotton pack for minor wound care.',
    turnaroundTime: 'Instant Dispatch',
    homeCollectionAvailable: true,
  },
  {
    id: 'pharma-pain-relief',
    name: 'Paracetamol & Pain Relief Kit',
    category: 'PHARMACY',
    price: 790,
    description: 'Pack of prescribed analgesic and anti-inflammatory medications with dosage instruction leaflet.',
    turnaroundTime: 'Instant Dispatch',
    homeCollectionAvailable: true,
  },

  // 🩺 2. DIAGNOSTICS
  {
    id: 'diag-cbc',
    name: 'Complete Blood Count (CBC)',
    category: 'DIAGNOSTICS',
    price: 350,
    description: 'Standard automated blood panel covering RBC, WBC, platelet count, and hemoglobin levels.',
    turnaroundTime: '2 Hours',
    homeCollectionAvailable: true,
  },
  {
    id: 'diag-lipid',
    name: 'Lipid Profile Screen',
    category: 'DIAGNOSTICS',
    price: 650,
    description: 'Fasting test measuring HDL, LDL, triglycerides, and total cholesterol. Fasting 10–12 hrs required.',
    turnaroundTime: '3 Hours',
    fastingRequired: true,
    homeCollectionAvailable: true,
  },
  {
    id: 'diag-ortho-consult',
    name: 'Orthopedic Consultation',
    category: 'DIAGNOSTICS',
    price: 500,
    description: 'In-person assessment for joint pain, bone injuries, spine issues, and sports-related trauma.',
    turnaroundTime: 'Same Day',
    homeCollectionAvailable: false,
  },

  // 🔬 3. LABORATORY
  {
    id: 'lab-ortho-review',
    name: 'Follow-up Ortho Review',
    category: 'LABORATORY',
    price: 600,
    description: 'Routine progress evaluation and recovery check post-treatment or surgery',
    turnaroundTime: 'Same Day',
    homeCollectionAvailable: true,
  },
];
