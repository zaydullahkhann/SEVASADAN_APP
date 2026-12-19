import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  RefreshControl,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useApp, AdminTabType } from '../../context/AppContext';
import { Clinic, Doctor, DeskStaff, CareService } from '../../types';
import { Icon } from '../../components/common/Icon';
import { DoctorAvatar } from '../../components/common/DoctorAvatar';
import { Badge } from '../../components/common/Badge';
import { CompactCard } from '../../components/common/CompactCard';
import { Button } from '../../components/common/Button';
import { PendingQrPaymentsPanel } from '../../components/common/PendingQrPaymentsPanel';
import { adminApi } from '../../services/api';
import { useTranslation } from '../../i18n';

const ADMIN_MODULE_TABS = [
  { id: 'admin_overview', key: 'admin.overview', fallback: 'Overview', icon: 'activity' },
  { id: 'admin_branches', key: 'admin.branches', fallback: 'Branches', icon: 'hospital' },
  { id: 'admin_doctors', key: 'admin.doctors', fallback: 'Doctors', icon: 'stethoscope' },
  { id: 'admin_staff', key: 'admin.staff', fallback: 'Staff', icon: 'users' },
  { id: 'admin_patients', key: 'admin.patients', fallback: 'Patients', icon: 'user' },
  { id: 'admin_services', key: 'admin.services', fallback: 'Services', icon: 'prescription' },
  { id: 'admin_revenue', key: 'admin.revenue', fallback: 'Revenue', icon: 'receipt' },
  { id: 'admin_emr', key: 'admin.emrLogs', fallback: 'EMR Logs', icon: 'calendar' },
  { id: 'admin_settings', key: 'admin.settings', fallback: 'Settings', icon: 'shield' },
] as const;

export const AdminDashboardScreen: React.FC = () => {
  const { t } = useTranslation();
  const {
    activeAdminTab,
    setActiveAdminTab,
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
    careServices,
    addCareService,
    updateCareService,
    deleteCareService,
    revenueAuditSummary,
    adminDashboardStats,
    revenueRecords,
    updateRevenueStatus,
    emrLogs,
    openDrawer,
    isRefreshing,
    isSyncing,
    refreshAll,
  } = useApp();

  // Search & Filter States
  const [doctorSearch, setDoctorSearch] = useState('');
  const [branchSearch, setBranchSearch] = useState('');
  const [staffSearch, setStaffSearch] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [transactionSearch, setTransactionSearch] = useState('');
  const [emrSearch, setEmrSearch] = useState('');
  const [emrFilter, setEmrFilter] = useState<'ALL' | 'CONFIRMED' | 'COMPLETED' | 'RESCHEDULED' | 'PENDING'>('ALL');
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState<string>('ALL');

  // Admin Patients Directory & Settings state
  const [adminPatients, setAdminPatients] = useState<any[]>([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [loadingPatients, setLoadingPatients] = useState(false);

  const [settingsForm, setSettingsForm] = useState({
    REFERRAL_BONUS_AMOUNT: '50',
    REFERRAL_DISCOUNT_PERCENT: '10',
    COMMISSION_RATE_DOCTOR: '0',
    COMMISSION_RATE_PHARMACY: '0',
    COMMISSION_RATE_DIAGNOSTICS: '0',
    COMMISSION_RATE_LABORATORY: '0',
  });
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (activeAdminTab === 'admin_patients') {
      setLoadingPatients(true);
      adminApi
        .getPatients()
        .then((res) => {
          const list = (res as any)?.patients || (res as any)?.data?.patients || [];
          setAdminPatients(Array.isArray(list) ? list : []);
        })
        .catch(() => setAdminPatients([]))
        .finally(() => setLoadingPatients(false));
    } else if (activeAdminTab === 'admin_settings') {
      setLoadingSettings(true);
      adminApi
        .getSettings()
        .then((res) => {
          const s = (res as any)?.settings || (res as any)?.data?.settings || {};
          setSettingsForm((prev) => ({
            REFERRAL_BONUS_AMOUNT: String(s.REFERRAL_BONUS_AMOUNT ?? prev.REFERRAL_BONUS_AMOUNT),
            REFERRAL_DISCOUNT_PERCENT: String(s.REFERRAL_DISCOUNT_PERCENT ?? prev.REFERRAL_DISCOUNT_PERCENT),
            COMMISSION_RATE_DOCTOR: String(s.COMMISSION_RATE_DOCTOR ?? prev.COMMISSION_RATE_DOCTOR),
            COMMISSION_RATE_PHARMACY: String(s.COMMISSION_RATE_PHARMACY ?? prev.COMMISSION_RATE_PHARMACY),
            COMMISSION_RATE_DIAGNOSTICS: String(s.COMMISSION_RATE_DIAGNOSTICS ?? prev.COMMISSION_RATE_DIAGNOSTICS),
            COMMISSION_RATE_LABORATORY: String(s.COMMISSION_RATE_LABORATORY ?? prev.COMMISSION_RATE_LABORATORY),
          }));
        })
        .catch(() => {})
        .finally(() => setLoadingSettings(false));
    }
  }, [activeAdminTab]);

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const payload = {
        REFERRAL_BONUS_AMOUNT: Number(settingsForm.REFERRAL_BONUS_AMOUNT) || 0,
        REFERRAL_DISCOUNT_PERCENT: Number(settingsForm.REFERRAL_DISCOUNT_PERCENT) || 0,
        COMMISSION_RATE_DOCTOR: Number(settingsForm.COMMISSION_RATE_DOCTOR) || 0,
        COMMISSION_RATE_PHARMACY: Number(settingsForm.COMMISSION_RATE_PHARMACY) || 0,
        COMMISSION_RATE_DIAGNOSTICS: Number(settingsForm.COMMISSION_RATE_DIAGNOSTICS) || 0,
        COMMISSION_RATE_LABORATORY: Number(settingsForm.COMMISSION_RATE_LABORATORY) || 0,
      };
      await adminApi.updateSettings(payload);
      Alert.alert('Settings Saved', 'Hospital referral and commission settings updated.');
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Unable to save system settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  // Modals States
  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Clinic | null>(null);
  const [branchForm, setBranchForm] = useState({
    name: '',
    shortName: '',
    address: '',
    city: 'Rajgarh',
    phone: '',
    operatingHours: 'Monday – Saturday: 08:00 AM – 08:00 PM',
    slotIntervalMinutes: '15',
    tokenPrefix: 'BRN',
  });

  const [isDoctorModalOpen, setIsDoctorModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [doctorForm, setDoctorForm] = useState({
    name: '',
    title: 'Consultant Specialist',
    qualification: 'MBBS, MD',
    specialization: 'General Specialist',
    regNumber: 'MP-00000',
    experienceYears: '10',
    consultationFeeClinic: '400',
    consultationFeeOnline: '500',
    opdSchedule: 'Mon-Sat: 09:00 AM - 05:00 PM',
    bio: '',
    selectedBranches: ['rajgarh', 'sarangpur'],
  });

  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [isStaffSubmitting, setIsStaffSubmitting] = useState(false);
  const [editingStaff, setEditingStaff] = useState<DeskStaff | null>(null);
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    phone: '',
    clinicId: 'rajgarh',
    roleTitle: 'OPD Reception Officer',
  });

  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<CareService | null>(null);
  const [serviceForm, setServiceForm] = useState({
    name: '',
    category: 'DIAGNOSTICS' as CareService['category'],
    price: '300',
    description: '',
    turnaroundTime: '2 Hours',
  });

  // Financial & Operational Metrics (from /admin/dashboard-stats or live records)
  const totalRevenue = adminDashboardStats != null
    ? adminDashboardStats.totalNetworkRevenue
    : (revenueAuditSummary.totalGrossRevenue > 0
        ? revenueAuditSummary.totalGrossRevenue
        : revenueRecords.reduce((sum, r) => sum + r.amount, 0));

  const cashRevenue = adminDashboardStats != null
    ? adminDashboardStats.cashRevenue
    : (revenueAuditSummary.offlineCash > 0
        ? revenueAuditSummary.offlineCash
        : revenueRecords.filter((r) => r.method === 'CASH').reduce((sum, r) => sum + r.amount, 0));

  const onlineRevenue = adminDashboardStats != null
    ? adminDashboardStats.onlineRevenue
    : (revenueAuditSummary.onlineCollections > 0
        ? revenueAuditSummary.onlineCollections
        : revenueRecords
            .filter((r) => r.method === 'ONLINE' || r.method === 'ONLINE_UPI' || r.method === 'NET_BANKING')
            .reduce((sum, r) => sum + r.amount, 0));

  const totalConsultations = adminDashboardStats != null
    ? adminDashboardStats.totalConsultations
    : emrLogs.length;

  const activeBranchesCount = adminDashboardStats != null
    ? adminDashboardStats.activeBranchesCount
    : adminBranches.length;

  const activeDoctorsCount = adminDashboardStats != null
    ? adminDashboardStats.activeDoctorsCount
    : adminDoctors.length;

  // --- BRANCH HANDLERS ---
  const handleOpenAddBranch = () => {
    setEditingBranch(null);
    setBranchForm({
      name: '',
      shortName: '',
      address: '',
      city: 'Rajgarh',
      phone: '',
      operatingHours: 'Monday – Saturday: 08:00 AM – 08:00 PM',
      slotIntervalMinutes: '15',
      tokenPrefix: 'BRN',
    });
    setIsBranchModalOpen(true);
  };

  const handleOpenEditBranch = (b: Clinic) => {
    setEditingBranch(b);
    setBranchForm({
      name: b.name,
      shortName: b.shortName,
      address: b.address,
      city: b.city,
      phone: b.phone,
      operatingHours: b.operatingHours,
      slotIntervalMinutes: String(b.slotIntervalMinutes || 15),
      tokenPrefix: b.tokenPrefix,
    });
    setIsBranchModalOpen(true);
  };

  const handleSaveBranch = async () => {
    if (!branchForm.name.trim() || !branchForm.shortName.trim()) {
      Alert.alert(t('common.required', 'Required'), t('admin.branchRequiredMsg', 'Please enter branch name and short name.'));
      return;
    }
    const branchData: Clinic = {
      id: editingBranch ? editingBranch.id : `branch-${Date.now()}`,
      name: branchForm.name.trim(),
      shortName: branchForm.shortName.trim(),
      fullName: branchForm.name.trim(),
      address: branchForm.address.trim() || 'Hospital Road, MP',
      city: branchForm.city.trim() || 'Rajgarh',
      state: 'Madhya Pradesh',
      pincode: '465661',
      phone: branchForm.phone.trim() || '+91 98260 11223',
      emergencyHelpline: branchForm.phone.trim() || '+91 98260 11223',
      operatingHours: branchForm.operatingHours,
      activeDoctorCount: 2,
      rating: 4.9,
      tokenPrefix: branchForm.tokenPrefix.toUpperCase().trim() || 'BRN',
      slotIntervalMinutes: parseInt(branchForm.slotIntervalMinutes, 10) || 15,
      coordinates: { lat: 24.0, lng: 76.7 },
    };

    if (editingBranch) {
      await updateAdminBranch(branchData);
      Alert.alert(t('common.updated', 'Updated'), t('admin.branchUpdatedMsg', 'Branch information updated successfully.'));
    } else {
      await addAdminBranch(branchData);
      Alert.alert(t('common.success', 'Success'), t('admin.branchAddedMsg', 'New hospital branch added.'));
    }
    setIsBranchModalOpen(false);
  };

  // --- DOCTOR HANDLERS ---
  const handleOpenAddDoctor = () => {
    setEditingDoctor(null);
    setDoctorForm({
      name: '',
      title: 'Consultant Specialist',
      qualification: 'MBBS, MD',
      specialization: 'General Specialist',
      regNumber: 'MP-00000',
      experienceYears: '8',
      consultationFeeClinic: '400',
      consultationFeeOnline: '500',
      opdSchedule: 'Mon-Sat: 09:00 AM - 05:00 PM',
      bio: '',
      selectedBranches: ['rajgarh', 'sarangpur'],
    });
    setIsDoctorModalOpen(true);
  };

  const handleOpenEditDoctor = (d: Doctor) => {
    setEditingDoctor(d);
    setDoctorForm({
      name: d.name,
      title: d.title,
      qualification: d.qualification,
      specialization: d.specialization,
      regNumber: d.regNumber,
      experienceYears: String(d.experienceYears),
      consultationFeeClinic: String(d.consultationFeeClinic),
      consultationFeeOnline: String(d.consultationFeeOnline),
      opdSchedule: d.opdSchedule,
      bio: d.bio,
      selectedBranches: d.clinicsCovered || ['rajgarh'],
    });
    setIsDoctorModalOpen(true);
  };

  const handleSaveDoctor = async () => {
    if (!doctorForm.name.trim()) {
      Alert.alert(t('common.required', 'Required'), t('admin.doctorRequiredMsg', 'Please enter doctor name.'));
      return;
    }
    const cFee = parseInt(doctorForm.consultationFeeClinic, 10) || 400;
    const oFee = parseInt(doctorForm.consultationFeeOnline, 10) || 500;
    const exp = parseInt(doctorForm.experienceYears, 10) || 5;

    const docData: Doctor = {
      id: editingDoctor ? editingDoctor.id : `doc-${Date.now()}`,
      name: doctorForm.name.trim(),
      title: doctorForm.title.trim(),
      qualification: doctorForm.qualification.trim(),
      specialization: doctorForm.specialization.trim(),
      regNumber: doctorForm.regNumber.trim(),
      experienceYears: exp,
      rating: 4.9,
      totalReviews: 120,
      consultationFeeClinic: cFee,
      consultationFeeOnline: oFee,
      clinicsCovered: doctorForm.selectedBranches.length ? doctorForm.selectedBranches : ['rajgarh'],
      awards: ['Specialist Board Certified'],
      languages: ['Hindi', 'English'],
      opdSchedule: doctorForm.opdSchedule,
      bio: doctorForm.bio || 'Consultant Specialist at Janseva Arogyam Healthcare Network.',
      isActive: editingDoctor ? editingDoctor.isActive : true,
      dutyStatus: editingDoctor ? editingDoctor.dutyStatus : 'AVAILABLE',
    };

    if (editingDoctor) {
      await updateAdminDoctor(docData);
      Alert.alert(t('common.updated', 'Updated'), t('admin.doctorUpdatedMsg', 'Doctor roster profile updated.'));
    } else {
      await addAdminDoctor(docData);
      Alert.alert(t('common.success', 'Success'), t('admin.doctorAddedMsg', 'New Doctor registered to Hospital Roster.'));
    }
    setIsDoctorModalOpen(false);
  };

  // --- DESK STAFF HANDLERS ---
  const handleOpenAddStaff = () => {
    setEditingStaff(null);
    setStaffForm({
      name: '',
      email: '',
      phone: '',
      clinicId: 'rajgarh',
      roleTitle: 'OPD Reception Officer',
    });
    setIsStaffModalOpen(true);
  };

  const handleOpenEditStaff = (s: DeskStaff) => {
    setEditingStaff(s);
    setStaffForm({
      name: s.name,
      email: s.email,
      phone: s.phone,
      clinicId: s.clinicId,
      roleTitle: s.roleTitle,
    });
    setIsStaffModalOpen(true);
  };

  const handleSaveStaff = async () => {
    if (!staffForm.name.trim() || !staffForm.email.trim()) {
      Alert.alert(t('common.required', 'Required Fields'), t('admin.staffRequiredMsg', 'Please enter staff member full name and login email ID.'));
      return;
    }

    const cleanPhone = staffForm.phone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length !== 10 || !/^[6-9]/.test(cleanPhone)) {
      Alert.alert(t('auth.invalidMobile', 'Invalid Mobile Number'), t('admin.invalidPhoneMsg', 'Please enter a valid 10-digit Indian mobile number (starts with 6-9).'));
      return;
    }

    const branch = adminBranches.find((b) => b.id === staffForm.clinicId);
    const staffData: DeskStaff = {
      id: editingStaff ? editingStaff.id : `staff-${Date.now()}`,
      name: staffForm.name.trim(),
      email: staffForm.email.trim().toLowerCase(),
      phone: cleanPhone,
      clinicId: staffForm.clinicId,
      clinicName: branch ? branch.name : 'Rajgarh Branch',
      roleTitle: staffForm.roleTitle.trim() || 'Front Desk Executive',
      status: editingStaff ? editingStaff.status : 'ACTIVE',
      joinedDate: editingStaff ? editingStaff.joinedDate : 'Today',
    };

    setIsStaffSubmitting(true);
    try {
      if (editingStaff) {
        await updateDeskStaff(staffData);
        Alert.alert(t('admin.staffUpdatedTitle', 'Staff Profile Updated'), `Desk Staff member ${staffData.name} profile has been updated.`);
      } else {
        await addDeskStaff(staffData);
        Alert.alert(
          t('admin.staffRegisteredTitle', 'Staff Registered Successfully'),
          `New Reception Staff ${staffData.name} has been created.\n\nPortal login credentials have been dispatched to ${staffData.email}.`
        );
      }
      setIsStaffModalOpen(false);
    } catch (err: any) {
      Alert.alert(
        t('admin.staffFailedTitle', 'Staff Operation Failed'),
        err?.response?.data?.message || err?.message || 'Failed to process staff member. Please check details and try again.'
      );
    } finally {
      setIsStaffSubmitting(false);
    }
  };

  // --- CARE SERVICE HANDLERS ---
  const handleOpenAddService = () => {
    setEditingService(null);
    setServiceForm({
      name: '',
      category: 'DIAGNOSTICS',
      price: '300',
      description: '',
      turnaroundTime: '2 Hours',
    });
    setIsServiceModalOpen(true);
  };

  const handleOpenEditService = (s: CareService) => {
    setEditingService(s);
    setServiceForm({
      name: s.name,
      category: s.category,
      price: String(s.price),
      description: s.description,
      turnaroundTime: s.turnaroundTime || '2 Hours',
    });
    setIsServiceModalOpen(true);
  };

  const handleSaveService = async () => {
    if (!serviceForm.name.trim()) {
      Alert.alert(t('common.required', 'Required'), t('admin.serviceRequiredMsg', 'Please enter test/service name.'));
      return;
    }
    const price = parseInt(serviceForm.price, 10) || 300;
    const srvData: CareService = {
      id: editingService ? editingService.id : `srv-${Date.now()}`,
      name: serviceForm.name.trim(),
      category: serviceForm.category,
      price,
      description: serviceForm.description.trim() || 'Quality medical care service.',
      turnaroundTime: serviceForm.turnaroundTime.trim(),
      homeCollectionAvailable: serviceForm.category === 'DIAGNOSTICS',
    };

    if (editingService) {
      await updateCareService(srvData);
      Alert.alert(t('common.updated', 'Updated'), t('admin.serviceUpdated', 'Service catalog item updated.'));
    } else {
      await addCareService(srvData);
      Alert.alert(t('common.success', 'Success'), t('admin.serviceAdded', 'New Test / Service added to catalog.'));
    }
    setIsServiceModalOpen(false);
  };

  // ----------------------------------------------------
  // RENDER 1: OVERVIEW TAB
  // ----------------------------------------------------
  const renderOverview = () => (
    <View style={styles.tabContent}>
      {/* 4 Core Financial & Operational KPI Cards */}
      <View style={styles.kpiGrid}>
        <CompactCard style={styles.kpiCard} borderAccent="#7C3AED">
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiLabel}>{t('admin.totalNetworkRevenue', 'TOTAL NETWORK REVENUE')}</Text>
            <Icon name="receipt" size={14} color="#7C3AED" />
          </View>
          <Text style={[styles.kpiValue, { color: '#6D28D9' }]}>
            ₹{totalRevenue.toLocaleString()}
          </Text>
          <View style={styles.kpiBreakdownRow}>
            <Text style={styles.kpiSubText}>Online: ₹{onlineRevenue}</Text>
            <Text style={styles.kpiSubText}>• Cash: ₹{cashRevenue}</Text>
          </View>
        </CompactCard>

        <CompactCard style={styles.kpiCard} borderAccent="#0F4C81">
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiLabel}>{t('admin.totalConsultations', 'TOTAL CONSULTATIONS')}</Text>
            <Icon name="calendar" size={14} color="#0F4C81" />
          </View>
          <Text style={[styles.kpiValue, { color: '#0F4C81' }]}>
            {totalConsultations}
          </Text>
          <Text style={styles.kpiSubText}>{t('admin.inClinicAndVideo', 'In-Clinic & Video OPDs')}</Text>
        </CompactCard>

        <CompactCard style={styles.kpiCard} borderAccent="#10B981">
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiLabel}>{t('admin.activeBranchesCount', 'ACTIVE BRANCHES')}</Text>
            <Icon name="hospital" size={14} color="#10B981" />
          </View>
          <Text style={[styles.kpiValue, { color: '#047857' }]}>
            {activeBranchesCount}
          </Text>
          <Text style={styles.kpiSubText}>{t('admin.branchesListSub', 'Rajgarh, Sarangpur & Shujalpur')}</Text>
        </CompactCard>

        <CompactCard style={styles.kpiCard} borderAccent="#F59E0B">
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiLabel}>{t('admin.doctorsRoster', 'DOCTORS ROSTER')}</Text>
            <Icon name="stethoscope" size={14} color="#F59E0B" />
          </View>
          <Text style={[styles.kpiValue, { color: '#B45309' }]}>
            {activeDoctorsCount}
          </Text>
          <Text style={styles.kpiSubText}>{t('admin.boardCertified', 'Board Certified Specialists')}</Text>
        </CompactCard>
      </View>

      {/* Appointment Lifecycle Breakdown (from /admin/dashboard-stats) */}
      {adminDashboardStats != null && (
        <CompactCard style={styles.aptSummaryCard} borderAccent="#0284C7">
          <View style={styles.aptSummaryHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.aptSummaryTitle}>{t('admin.appointmentsOverview', 'APPOINTMENTS OVERVIEW')}</Text>
              <Text style={styles.aptSummarySub}>{t('admin.totalBookings', 'Total Bookings')}: {adminDashboardStats.totalBookedAppointments}</Text>
            </View>
            <View style={styles.aptTotalBadge}>
              <Text style={styles.aptTotalBadgeText}>{adminDashboardStats.totalBookedAppointments} {t('booking.booked', 'BOOKED').toUpperCase()}</Text>
            </View>
          </View>

          <View style={styles.aptSummaryGrid}>
            <View style={styles.aptSummaryItem}>
              <Text style={[styles.aptSummaryNum, { color: '#047857' }]}>{adminDashboardStats.totalConfirmedAppointments}</Text>
              <Text style={styles.aptSummaryLbl}>{t('admin.confirmed', 'Confirmed')}</Text>
            </View>
            <View style={styles.aptSummaryItem}>
              <Text style={[styles.aptSummaryNum, { color: '#0284C7' }]}>{adminDashboardStats.totalCompletedAppointments}</Text>
              <Text style={styles.aptSummaryLbl}>{t('admin.completed', 'Completed')}</Text>
            </View>
            <View style={styles.aptSummaryItem}>
              <Text style={[styles.aptSummaryNum, { color: '#D97706' }]}>{adminDashboardStats.totalRescheduledAppointments}</Text>
              <Text style={styles.aptSummaryLbl}>{t('admin.rescheduled', 'Rescheduled')}</Text>
            </View>
            <View style={styles.aptSummaryItem}>
              <Text style={[styles.aptSummaryNum, { color: '#DC2626' }]}>{adminDashboardStats.totalCancelledAppointments}</Text>
              <Text style={styles.aptSummaryLbl}>{t('admin.cancelled', 'Cancelled')}</Text>
            </View>
          </View>
        </CompactCard>
      )}

      {/* Quick Action Buttons */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('admin.quickAdminActions', 'Quick Admin Actions')}</Text>
        <Text style={styles.sectionSub}>{t('admin.quickActionsSub', 'Instant registration and updates')}</Text>
      </View>

      <View style={styles.quickActionsRow}>
        <TouchableOpacity
          style={styles.quickActionBtn}
          onPress={handleOpenAddDoctor}
          activeOpacity={0.8}
        >
          <View style={[styles.quickActionIconWrap, { backgroundColor: '#EDE9FE' }]}>
            <Icon name="plus" size={14} color="#7C3AED" />
          </View>
          <Text style={styles.quickActionBtnTitle}>{t('admin.addDoctor', 'Add Doctor')}</Text>
          <Text style={styles.quickActionBtnSub}>{t('admin.registerSpecialist', 'Register Specialist')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionBtn}
          onPress={handleOpenAddBranch}
          activeOpacity={0.8}
        >
          <View style={[styles.quickActionIconWrap, { backgroundColor: '#D1FAE5' }]}>
            <Icon name="hospital" size={14} color="#059669" />
          </View>
          <Text style={styles.quickActionBtnTitle}>{t('admin.addBranch', 'Add Branch')}</Text>
          <Text style={styles.quickActionBtnSub}>{t('admin.newOpdCenter', 'New OPD Center')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionBtn}
          onPress={handleOpenAddService}
          activeOpacity={0.8}
        >
          <View style={[styles.quickActionIconWrap, { backgroundColor: '#FEF3C7' }]}>
            <Icon name="prescription" size={14} color="#D97706" />
          </View>
          <Text style={styles.quickActionBtnTitle}>{t('admin.addService', 'Add Service')}</Text>
          <Text style={styles.quickActionBtnSub}>{t('admin.labCarePack', 'Lab & Care Pack')}</Text>
        </TouchableOpacity>
      </View>

      {/* Branch Performance Summary Cards */}
      <View style={[styles.sectionHeader, { marginTop: 14 }]}>
        <View style={styles.titleRowBetween}>
          <Text style={styles.sectionTitle}>{t('admin.branchPerformance', 'Branch Performance Summary')}</Text>
          <TouchableOpacity onPress={() => setActiveAdminTab('admin_branches')}>
            <Text style={styles.viewAllLink}>{t('admin.viewAllBranches', 'View All Branches →')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {adminBranches.map((branch) => {
        const branchRecords = revenueRecords.filter((r) => r.clinicId === branch.id);
        const branchTotal = branchRecords.reduce((sum, r) => sum + r.amount, 0);
        const branchEmrCount = emrLogs.filter((e) => e.clinicId === branch.id).length;

        return (
          <CompactCard key={branch.id} style={styles.branchSummaryCard}>
            <View style={styles.branchCardTop}>
              <View style={styles.branchIconWrap}>
                <Icon name="hospital" size={16} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.branchBadgeRow}>
                  <Text style={styles.branchNameText}>{branch.name}</Text>
                  <Badge label={t('common.operational', 'OPERATIONAL')} variant="success" size="sm" />
                </View>
                <View style={styles.branchAddressRow}>
                  <Icon name="map-pin" size={11} color={colors.textMuted} />
                  <Text style={styles.branchAddressText} numberOfLines={1}>
                    {branch.address}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.branchStatsGrid}>
              <View style={styles.branchStatCol}>
                <View style={styles.statIconLabelRow}>
                  <Icon name="credit-card" size={11} color={colors.primary} />
                  <Text style={styles.branchStatLabel}>{t('admin.revenue', 'Revenue')}</Text>
                </View>
                <Text style={styles.branchStatValue}>₹{branchTotal.toLocaleString()}</Text>
              </View>
              <View style={styles.branchStatDivider} />
              <View style={styles.branchStatCol}>
                <View style={styles.statIconLabelRow}>
                  <Icon name="calendar" size={11} color="#0F4C81" />
                  <Text style={styles.branchStatLabel}>{t('admin.appointments', 'Appointments')}</Text>
                </View>
                <Text style={[styles.branchStatValue, { color: '#0F4C81' }]}>{branchEmrCount}</Text>
              </View>
              <View style={styles.branchStatDivider} />
              <View style={styles.branchStatCol}>
                <View style={styles.statIconLabelRow}>
                  <Icon name="clock" size={11} color="#D97706" />
                  <Text style={styles.branchStatLabel}>{t('admin.slotInterval', 'Slot Interval')}</Text>
                </View>
                <Text style={[styles.branchStatValue, { color: '#D97706' }]}>{branch.slotIntervalMinutes || 15}m</Text>
              </View>
            </View>
          </CompactCard>
        );
      })}
    </View>
  );

  // ----------------------------------------------------
  // RENDER 2: BRANCHES & OPD TAB
  // ----------------------------------------------------
  const filteredBranches = adminBranches.filter((b) =>
    b.name.toLowerCase().includes(branchSearch.toLowerCase()) ||
    b.city.toLowerCase().includes(branchSearch.toLowerCase()) ||
    b.address.toLowerCase().includes(branchSearch.toLowerCase()) ||
    (b.tokenPrefix && b.tokenPrefix.toLowerCase().includes(branchSearch.toLowerCase()))
  );

  const renderBranches = () => (
    <View style={styles.tabContent}>
      <View style={styles.sectionHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{t('admin.hospitalBranchesTitle', 'Hospital Branches & OPD Centers')}</Text>
          <Text style={styles.sectionSub}>
            {t('admin.hospitalBranchesSub', 'Manage locations, timings & slot intervals')}
          </Text>
        </View>
        <Button
          title={t('admin.addBranch', 'Add Branch')}
          onPress={handleOpenAddBranch}
          variant="primary"
          size="sm"
          icon="plus"
        />
      </View>

      {/* Search Bar */}
      <View style={styles.searchBarWrap}>
        <Icon name="search" size={14} color={colors.textMuted} />
        <TextInput
          placeholder={t('admin.searchBranchPlaceholder', 'Search branch by name, city or address...')}
          value={branchSearch}
          onChangeText={setBranchSearch}
          style={styles.searchInput}
          placeholderTextColor="#64748B"
        />
        {branchSearch.length > 0 && (
          <TouchableOpacity onPress={() => setBranchSearch('')}>
            <Icon name="close" size={12} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {filteredBranches.map((b) => (
        <CompactCard key={b.id} style={styles.adminBranchCard} borderAccent={colors.primary}>
          <View style={styles.branchCardHeader}>
            <View style={{ flex: 1 }}>
              <View style={styles.branchTitleRow}>
                <Text style={styles.branchCardTitle}>{b.name}</Text>
                <Badge label={`Prefix: ${b.tokenPrefix}`} variant="neutral" size="sm" />
              </View>
              <Text style={styles.branchAddressFull}>{b.address}</Text>
            </View>
          </View>

          <View style={styles.branchMetaRow}>
            <View style={styles.metaItem}>
              <Icon name="phone" size={11} color={colors.primary} />
              <Text style={styles.metaText}>{b.phone}</Text>
            </View>
            <View style={styles.metaItem}>
              <Icon name="clock" size={11} color={colors.secondaryDark} />
              <Text style={styles.metaText}>{b.slotIntervalMinutes || 15} {t('common.min', 'min')}</Text>
            </View>
          </View>

          <View style={styles.branchHoursBox}>
            <Text style={styles.hoursLabel}>{t('admin.opdSchedule', 'OPD Schedule:')}</Text>
            <Text style={styles.hoursText}>{b.operatingHours}</Text>
          </View>

          <View style={styles.cardActionsRow}>
            <Button
              title={t('common.edit', 'Edit Details')}
              onPress={() => handleOpenEditBranch(b)}
              variant="outline"
              size="sm"
              icon="token"
              style={{ flex: 1 }}
            />
            {adminBranches.length > 1 && (
              <Button
                title={t('admin.remove', 'Remove')}
                onPress={() => {
                  Alert.alert(t('admin.deleteBranchTitle', 'Delete Branch'), `Are you sure you want to remove ${b.name}?`, [
                    { text: t('common.cancel', 'Cancel'), style: 'cancel' },
                    { text: t('common.delete', 'Delete'), style: 'destructive', onPress: () => deleteAdminBranch(b.id) },
                  ]);
                }}
                variant="danger-outline"
                size="sm"
                icon="trash"
                style={{ flex: 0.8 }}
              />
            )}
          </View>
        </CompactCard>
      ))}
    </View>
  );

  // ----------------------------------------------------
  // RENDER 3: DOCTORS ROSTER TAB
  // ----------------------------------------------------
  const filteredDoctors = adminDoctors.filter((d) =>
    d.name.toLowerCase().includes(doctorSearch.toLowerCase()) ||
    d.specialization.toLowerCase().includes(doctorSearch.toLowerCase())
  );

  const renderDoctors = () => (
    <View style={styles.tabContent}>
      <View style={styles.sectionHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{t('admin.specialistRosterTitle', 'Specialist Doctors Roster')}</Text>
          <Text style={styles.sectionSub}>
            {t('admin.specialistRosterSub', 'Manage doctors, consultation fees & OPD branch coverage')}
          </Text>
        </View>
        <Button
          title={t('admin.addDoctor', 'Add Doctor')}
          onPress={handleOpenAddDoctor}
          variant="primary"
          size="sm"
          icon="plus"
        />
      </View>

      {/* Search Bar */}
      <View style={styles.searchBarWrap}>
        <Icon name="user" size={14} color={colors.textMuted} />
        <TextInput
          placeholder={t('admin.searchDoctorPlaceholder', 'Search doctor by name or specialty...')}
          value={doctorSearch}
          onChangeText={setDoctorSearch}
          style={styles.searchInput}
          placeholderTextColor="#64748B"
        />
        {doctorSearch.length > 0 && (
          <TouchableOpacity onPress={() => setDoctorSearch('')}>
            <Icon name="close" size={12} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {filteredDoctors.map((doc) => (
        <CompactCard
          key={doc.id}
          style={styles.docRosterCard}
          borderAccent={doc.isHeadSurgeon ? colors.primary : colors.secondary}
        >
          <View style={styles.docHeaderRow}>
            <DoctorAvatar gender="male" size={42} isHeadSurgeon={!!doc.isHeadSurgeon} />
            <View style={styles.docInfoCol}>
              <View style={styles.docNameTitleRow}>
                <Text style={styles.docNameText}>{doc.name}</Text>
                {doc.isHeadSurgeon && <Badge label={t('common.lead', 'Lead')} variant="primary" size="sm" />}
              </View>
              <Text style={styles.docSpecText}>{doc.specialization}</Text>
              <Text style={styles.docQualText}>{doc.qualification}</Text>
              <Text style={styles.docRegText}>Reg: {doc.regNumber}</Text>
            </View>
          </View>

          {/* Fee Chips */}
          <View style={styles.docFeesRow}>
            <View style={styles.feeBadgeBox}>
              <Text style={styles.feeBadgeLbl}>{t('admin.inClinicOpd', 'Clinic OPD:')}</Text>
              <Text style={styles.feeBadgeVal}>₹{doc.consultationFeeClinic}</Text>
            </View>
            <View style={styles.feeBadgeBox}>
              <Text style={styles.feeBadgeLbl}>{t('admin.videoConsult', 'Video OPD:')}</Text>
              <Text style={styles.feeBadgeVal}>₹{doc.consultationFeeOnline}</Text>
            </View>
            <View style={styles.feeBadgeBox}>
              <Text style={styles.feeBadgeLbl}>{t('admin.experience', 'Experience:')}</Text>
              <Text style={styles.feeBadgeVal}>{doc.experienceYears} {t('common.years', 'Years')}</Text>
            </View>
          </View>

          {/* Assigned Branches */}
          <View style={styles.docBranchList}>
            <Text style={styles.docBranchLbl}>{t('admin.assignedCenters', 'Assigned Centers:')}</Text>
            <View style={styles.docBranchChips}>
              {doc.clinicsCovered.map((cId) => (
                <View key={cId} style={styles.docBranchChip}>
                  <Text style={styles.docBranchChipText}>
                    {cId.charAt(0).toUpperCase() + cId.slice(1)}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.cardActionsRow}>
            <Button
              title={t('admin.editProfileFees', 'Edit Profile & Fees')}
              onPress={() => handleOpenEditDoctor(doc)}
              variant="outline"
              size="sm"
              icon="token"
              style={{ flex: 1 }}
            />
            <Button
              title={t('admin.remove', 'Remove')}
              onPress={() => {
                Alert.alert(t('admin.removeDoctorTitle', 'Remove Doctor'), `Delete ${doc.name} from hospital roster?`, [
                  { text: t('common.cancel', 'Cancel'), style: 'cancel' },
                  { text: t('common.delete', 'Delete'), style: 'destructive', onPress: () => deleteAdminDoctor(doc.id) },
                ]);
              }}
              variant="danger-outline"
              size="sm"
              icon="trash"
              style={{ flex: 0.8 }}
            />
          </View>
        </CompactCard>
      ))}
    </View>
  );

  // ----------------------------------------------------
  // RENDER 4: DESK STAFF TAB
  // ----------------------------------------------------
  const filteredStaff = deskStaffList.filter((staff) =>
    staff.name.toLowerCase().includes(staffSearch.toLowerCase()) ||
    staff.email.toLowerCase().includes(staffSearch.toLowerCase()) ||
    staff.phone.includes(staffSearch) ||
    (staff.clinicName && staff.clinicName.toLowerCase().includes(staffSearch.toLowerCase()))
  );

  const getStaffBranchDisplayName = (staff: DeskStaff) => {
    const branchObj = adminBranches.find(
      (b) =>
        b.id === staff.clinicId ||
        b.id === (staff as any).branch ||
        b.name.toLowerCase() === (staff.clinicName || '').toLowerCase()
    );
    if (branchObj) {
      return branchObj.name.toUpperCase();
    }
    if (staff.clinicName && staff.clinicName.length < 30) {
      return staff.clinicName.toUpperCase();
    }
    return 'SARANGPUR BRANCH';
  };

  const renderDeskStaff = () => (
    <View style={styles.tabContent}>
      <View style={styles.sectionHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{t('admin.deskStaffTitle', 'Reception & Desk Employees')}</Text>
          <Text style={styles.sectionSub}>
            {t('admin.deskStaffSub', 'Staff operator credentials, center allotments & permissions')}
          </Text>
        </View>
        <Button
          title={t('admin.registerStaff', 'Register Staff')}
          onPress={handleOpenAddStaff}
          variant="primary"
          size="sm"
          icon="plus"
        />
      </View>

      {/* Search Bar */}
      <View style={styles.searchBarWrap}>
        <Icon name="search" size={14} color={colors.textMuted} />
        <TextInput
          placeholder={t('admin.searchStaffPlaceholder', 'Search staff by name, email, phone or branch...')}
          value={staffSearch}
          onChangeText={setStaffSearch}
          style={styles.searchInput}
          placeholderTextColor="#64748B"
        />
        {staffSearch.length > 0 && (
          <TouchableOpacity onPress={() => setStaffSearch('')}>
            <Icon name="close" size={12} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Staff Mobile Cards */}
      {filteredStaff.length === 0 ? (
        <CompactCard style={styles.emptyCard}>
          <Text style={styles.emptyTableText}>{t('admin.noStaffFound', 'No staff records found')}</Text>
        </CompactCard>
      ) : (
        filteredStaff.map((staff) => {
          const initial = staff.name ? staff.name.trim().charAt(0).toUpperCase() : 'S';
          const branchName = getStaffBranchDisplayName(staff);

          return (
            <CompactCard key={staff.id} style={styles.staffMobileCard} borderAccent="#F59E0B">
              {/* Header: Avatar, Name, Branch Pill, and Action Icons */}
              <View style={styles.staffCardHeader}>
                <View style={styles.staffAvatarCircle}>
                  <Text style={styles.staffAvatarInitial}>{initial}</Text>
                </View>

                <View style={{ flex: 1, marginHorizontal: 10 }}>
                  <Text style={styles.staffMobileName} numberOfLines={1}>
                    {staff.name}
                  </Text>
                  <View style={styles.staffBranchPill}>
                    <Text style={styles.staffBranchPillText} numberOfLines={1}>
                      {branchName}
                    </Text>
                  </View>
                </View>

                <View style={styles.staffActionGroup}>
                  <TouchableOpacity
                    onPress={() => handleOpenEditStaff(staff)}
                    style={styles.staffEditBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="edit-2" size={15} color="#B45309" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => {
                      Alert.alert(t('admin.removeStaffTitle', 'Remove Staff'), `Delete ${staff.name} from reception staff?`, [
                        { text: t('common.cancel', 'Cancel'), style: 'cancel' },
                        {
                          text: t('common.delete', 'Delete'),
                          style: 'destructive',
                          onPress: async () => {
                            try {
                              await deleteDeskStaff(staff.id);
                              Alert.alert(t('admin.staffDeletedTitle', 'Staff Deleted'), `${staff.name} has been removed from desk staff roster.`);
                            } catch (err: any) {
                              Alert.alert(t('common.status', 'Delete Failed'), err?.message || 'Failed to remove staff member.');
                            }
                          },
                        },
                      ]);
                    }}
                    style={styles.staffDeleteBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="trash-2" size={15} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Details Box */}
              <View style={styles.staffInfoBox}>
                <View style={styles.staffInfoRow}>
                  <Text style={styles.staffInfoLabel}>{t('admin.emailAddress', 'EMAIL ADDRESS')}</Text>
                  <Text style={styles.staffInfoValue} numberOfLines={1}>
                    {staff.email}
                  </Text>
                </View>

                <View style={styles.staffInfoRow}>
                  <Text style={styles.staffInfoLabel}>{t('admin.loginId', 'LOGIN ID')}</Text>
                  <Text style={[styles.staffInfoValue, { color: '#9A3412', fontWeight: '600' }]} numberOfLines={1}>
                    {staff.email}
                  </Text>
                </View>

                <View style={[styles.staffInfoRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                  <Text style={styles.staffInfoLabel}>{t('admin.phoneNumber', 'PHONE NUMBER')}</Text>
                  <Text style={[styles.staffInfoValue, { color: '#0F172A', fontWeight: '700' }]} numberOfLines={1}>
                    {staff.phone || '—'}
                  </Text>
                </View>
              </View>
            </CompactCard>
          );
        })
      )}
    </View>
  );

  // ----------------------------------------------------
  // RENDER 5: LAB & CARE SERVICES TAB
  // ----------------------------------------------------
  const filteredServices = careServices.filter((s) => {
    const matchesCategory =
      serviceCategoryFilter === 'ALL' || s.category === serviceCategoryFilter;
    const matchesSearch =
      s.name.toLowerCase().includes(serviceSearch.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(serviceSearch.toLowerCase())) ||
      s.category.toLowerCase().includes(serviceSearch.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const categories = ['ALL', 'DIAGNOSTICS', 'PHARMACY', 'LABORATORY', 'CLINICAL'];

  const renderServices = () => (
    <View style={styles.tabContent}>
      <View style={styles.sectionHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{t('admin.servicesCatalogTitle', 'Lab Tests & Healthcare Services Catalog')}</Text>
          <Text style={styles.sectionSub}>
            {t('admin.servicesCatalogSub', 'Manage diagnostics tests, packages & service pricing')}
          </Text>
        </View>
        <Button
          title={t('admin.addServiceBtn', 'Add Service')}
          onPress={handleOpenAddService}
          variant="primary"
          size="sm"
          icon="plus"
        />
      </View>

      {/* Search Bar */}
      <View style={styles.searchBarWrap}>
        <Icon name="search" size={14} color={colors.textMuted} />
        <TextInput
          placeholder={t('admin.searchServicePlaceholder', 'Search test, package, medicine or diagnostic...')}
          value={serviceSearch}
          onChangeText={setServiceSearch}
          style={styles.searchInput}
          placeholderTextColor="#64748B"
        />
        {serviceSearch.length > 0 && (
          <TouchableOpacity onPress={() => setServiceSearch('')}>
            <Icon name="close" size={12} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Category Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryScroll}
      >
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat}
            onPress={() => setServiceCategoryFilter(cat)}
            style={[
              styles.categoryPill,
              serviceCategoryFilter === cat && styles.categoryPillActive,
            ]}
          >
            <Text
              style={[
                styles.categoryPillText,
                serviceCategoryFilter === cat && styles.categoryPillTextActive,
              ]}
            >
              {cat}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filteredServices.map((srv) => (
        <CompactCard key={srv.id} style={styles.serviceCard} borderAccent="#10B981">
          <View style={styles.serviceTopRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.serviceTitleRow}>
                <Text style={styles.serviceName}>{srv.name}</Text>
                <Text style={styles.servicePrice}>₹{srv.price}</Text>
              </View>
              <View style={styles.serviceBadgeRow}>
                <Badge label={srv.category} variant="primary" size="sm" />
                {srv.turnaroundTime && (
                  <Badge label={srv.turnaroundTime} variant="neutral" size="sm" />
                )}
                {srv.homeCollectionAvailable && (
                  <Badge label={t('careServices.homeSample', 'Home Sample')} variant="success" size="sm" />
                )}
              </View>
            </View>
          </View>

          <Text style={styles.serviceDesc}>{srv.description}</Text>

          <View style={styles.cardActionsRow}>
            <Button
              title={t('admin.editService', 'Edit Service')}
              onPress={() => handleOpenEditService(srv)}
              variant="outline"
              size="sm"
              style={{ flex: 1 }}
            />
            <Button
              title={t('common.delete', 'Delete')}
              onPress={() => {
                Alert.alert(t('admin.deleteServiceTitle', 'Delete Service'), `Remove ${srv.name} from catalog?`, [
                  { text: t('common.cancel', 'Cancel'), style: 'cancel' },
                  { text: t('common.delete', 'Delete'), style: 'destructive', onPress: () => deleteCareService(srv.id) },
                ]);
              }}
              variant="danger-outline"
              size="sm"
              icon="trash"
              style={{ flex: 0.8 }}
            />
          </View>
        </CompactCard>
      ))}
    </View>
  );

  // ----------------------------------------------------
  // RENDER 6: REVENUE AUDIT TAB
  // ----------------------------------------------------
  const displayGrossRevenue = revenueAuditSummary.totalGrossRevenue > 0
    ? revenueAuditSummary.totalGrossRevenue
    : totalRevenue;
  const displayOnlineRevenue = revenueAuditSummary.onlineCollections > 0
    ? revenueAuditSummary.onlineCollections
    : onlineRevenue;
  const displayCashRevenue = revenueAuditSummary.offlineCash > 0
    ? revenueAuditSummary.offlineCash
    : cashRevenue;

  const filteredTransactions = revenueRecords.filter((rec) => {
    const q = transactionSearch.toLowerCase();
    return (
      rec.patientName.toLowerCase().includes(q) ||
      (rec.paymentId && rec.paymentId.toLowerCase().includes(q)) ||
      (rec.patientPhone && rec.patientPhone.includes(q)) ||
      rec.doctorName.toLowerCase().includes(q) ||
      rec.clinicName.toLowerCase().includes(q) ||
      rec.method.toLowerCase().includes(q) ||
      rec.status.toLowerCase().includes(q)
    );
  });

  const renderRevenue = () => (
    <View style={styles.tabContent}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('admin.revenueAuditTitle', 'Hospital Revenue & Collections Audit')}</Text>
        <Text style={styles.sectionSub}>
          {t('admin.revenueAuditSub', 'Real-time payment settlements, online UPI and cash register ledger')}
        </Text>
      </View>

      {/* Pending QR Payments Verification */}
      <PendingQrPaymentsPanel onPaymentUpdated={refreshAll} />

      {/* Audit Stats Banner - 3 API Boxes */}
      <CompactCard style={styles.revenueBannerCard} borderAccent="#7C3AED">
        <View style={styles.revBannerGrid}>
          <View style={styles.revBannerItem}>
            <Text style={styles.revBannerLbl}>{t('admin.totalGrossRevenue', 'TOTAL GROSS REVENUE')}</Text>
            <Text style={styles.revBannerVal}>₹{displayGrossRevenue.toLocaleString()}</Text>
          </View>
          <View style={styles.revDivider} />
          <View style={styles.revBannerItem}>
            <Text style={styles.revBannerLbl}>{t('admin.onlineCollections', 'ONLINE COLLECTIONS')}</Text>
            <Text style={[styles.revBannerVal, { color: colors.secondaryDark }]}>
              ₹{displayOnlineRevenue.toLocaleString()}
            </Text>
          </View>
          <View style={styles.revDivider} />
          <View style={styles.revBannerItem}>
            <Text style={styles.revBannerLbl}>{t('admin.offlineCash', 'OFFLINE CASH')}</Text>
            <Text style={[styles.revBannerVal, { color: '#059669' }]}>
              ₹{displayCashRevenue.toLocaleString()}
            </Text>
          </View>
        </View>
      </CompactCard>

      {/* Search Bar for Transactions */}
      <View style={styles.searchBarWrap}>
        <Icon name="search" size={14} color={colors.textMuted} />
        <TextInput
          placeholder={t('admin.searchTransactionPlaceholder', 'Search transaction by patient, payment ID, doctor or phone...')}
          value={transactionSearch}
          onChangeText={setTransactionSearch}
          style={styles.searchInput}
          placeholderTextColor="#64748B"
        />
        {transactionSearch.length > 0 && (
          <TouchableOpacity onPress={() => setTransactionSearch('')}>
            <Icon name="close" size={12} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Transactions List */}
      <Text style={[styles.sectionTitle, { marginTop: 8, marginBottom: 6 }]}>
        {t('admin.auditRecords', 'Audit Transaction Records')} ({filteredTransactions.length})
      </Text>

      {filteredTransactions.map((rec) => {
        const isPending = rec.status === 'PENDING';
        return (
          <CompactCard key={rec.id} style={styles.revRecordCard}>
            <View style={styles.revRecordHeader}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <View style={styles.paymentIdBadgeRow}>
                  <Text style={styles.revIdText}>{rec.paymentId || `TX-${rec.id.substring(0, 8).toUpperCase()}`}</Text>
                  <View style={styles.methodPill}>
                    <Text style={styles.methodPillText}>{rec.method}</Text>
                  </View>
                </View>
                <Text style={styles.revPatientText}>{rec.patientName}</Text>
                {rec.patientPhone ? (
                  <Text style={styles.revPhoneText}>📞 {rec.patientPhone}</Text>
                ) : null}
              </View>

              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.revAmountText}>₹{rec.amount}</Text>
                {isPending ? (
                  <View style={styles.pendingYellowBadge}>
                    <Text style={styles.pendingYellowBadgeText}>{t('common.pending', 'Pending').toUpperCase()}</Text>
                  </View>
                ) : (
                  <View style={styles.paidGreenBadge}>
                    <Text style={styles.paidGreenBadgeText}>{rec.status}</Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.revRecordDetails}>
              <View style={styles.revDetailsRow}>
                <Text style={[styles.revSubText, { flex: 1 }]} numberOfLines={1}>
                  Doctor: <Text style={styles.boldText}>{rec.doctorName}</Text>
                </Text>
                <Text style={[styles.revSubText, { flex: 1, textAlign: 'right' }]} numberOfLines={1}>
                  Branch: <Text style={styles.boldText}>{rec.clinicName}</Text>
                </Text>
              </View>
            </View>
          </CompactCard>
        );
      })}
    </View>
  );

  // ----------------------------------------------------
  // RENDER 7: EMR LOGS TAB
  // ----------------------------------------------------
  const renderEmrStatusBadge = (status: string) => {
    const s = (status || '').toUpperCase();
    if (s === 'PENDING') {
      return (
        <View style={styles.emrStatusPillPending}>
          <Text style={styles.emrStatusTextPending}>{t('common.pending', 'Pending').toUpperCase()}</Text>
        </View>
      );
    }
    if (s === 'CONFIRMED' || s === 'IN_PROGRESS') {
      return (
        <View style={styles.emrStatusPillConfirmed}>
          <Text style={styles.emrStatusTextConfirmed}>{t('common.confirmed', 'Confirmed').toUpperCase()}</Text>
        </View>
      );
    }
    if (s === 'RESCHEDULED') {
      return (
        <View style={styles.emrStatusPillRescheduled}>
          <Text style={styles.emrStatusTextRescheduled}>{t('admin.rescheduled', 'Rescheduled').toUpperCase()}</Text>
        </View>
      );
    }
    if (s === 'COMPLETED') {
      return (
        <View style={styles.emrStatusPillCompleted}>
          <Text style={styles.emrStatusTextCompleted}>{t('common.completed', 'Completed').toUpperCase()}</Text>
        </View>
      );
    }
    if (s === 'CANCELLED') {
      return (
        <View style={styles.emrStatusPillCancelled}>
          <Text style={styles.emrStatusTextCancelled}>{t('common.cancelled', 'Cancelled').toUpperCase()}</Text>
        </View>
      );
    }
    return (
      <View style={styles.emrStatusPillConfirmed}>
        <Text style={styles.emrStatusTextConfirmed}>{s}</Text>
      </View>
    );
  };

  const filteredEmr = emrLogs.filter((e) => {
    const matchSearch =
      e.patientName.toLowerCase().includes(emrSearch.toLowerCase()) ||
      e.tokenNumber.toLowerCase().includes(emrSearch.toLowerCase()) ||
      e.doctorName.toLowerCase().includes(emrSearch.toLowerCase()) ||
      e.clinicName.toLowerCase().includes(emrSearch.toLowerCase());

    if (!matchSearch) return false;
    if (emrFilter === 'ALL') return true;
    return e.status === emrFilter;
  });

  const renderEmr = () => (
    <View style={styles.tabContent}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('admin.emrAuditTitle', 'Electronic Medical Records (EMR) Audit')}</Text>
        <Text style={styles.sectionSub}>
          {t('admin.emrAuditSub', 'Live electronic consultation records, token statuses and doctor chambers')}
        </Text>
      </View>

      {/* Live Search Bar */}
      <View style={styles.searchBarWrap}>
        <Icon name="calendar" size={14} color={colors.textMuted} />
        <TextInput
          placeholder={t('admin.searchEmrPlaceholder', 'Search patient, token (e.g. RAJ-001), doctor or clinic...')}
          value={emrSearch}
          onChangeText={setEmrSearch}
          style={styles.searchInput}
          placeholderTextColor="#64748B"
        />
        {emrSearch.length > 0 && (
          <TouchableOpacity onPress={() => setEmrSearch('')}>
            <Icon name="close" size={12} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Tabs in Horizontal ScrollView */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.emrFilterScroll}
      >
        {(['ALL', 'CONFIRMED', 'COMPLETED', 'RESCHEDULED', 'PENDING'] as const).map((status) => (
          <TouchableOpacity
            key={status}
            onPress={() => setEmrFilter(status)}
            style={[styles.emrFilterPill, emrFilter === status && styles.emrFilterPillActive]}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.emrFilterPillText,
                emrFilter === status && styles.emrFilterPillTextActive,
              ]}
            >
              {status}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filteredEmr.map((emr) => (
        <CompactCard key={emr.id} style={styles.emrCard}>
          <View style={styles.emrTopRow}>
            <View style={styles.tokenPill}>
              <Text style={styles.tokenPillText}>{emr.tokenNumber}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.emrPatientName}>{emr.patientName}</Text>
              <Text style={styles.emrPatientMeta}>
                {emr.patientAge ? `${emr.patientAge}y • ` : ''}
                {emr.patientGender ? `${emr.patientGender} • ` : ''}
                +91 {emr.patientPhone}
              </Text>
            </View>
            {renderEmrStatusBadge(emr.status)}
          </View>

          <View style={styles.emrDetailsGrid}>
            <Text style={styles.emrDetailLine}>
              Doctor: <Text style={styles.boldText}>{emr.doctorName}</Text>
            </Text>
            <Text style={styles.emrDetailLine}>
              Center: {emr.clinicName} • {emr.mode}
            </Text>
            <View style={styles.emrBottomRow}>
              <Text style={styles.emrDateLine}>
                {emr.date} {emr.timeSlot ? `• Slot: ${emr.timeSlot}` : ''}
              </Text>
              <Text style={styles.emrFeeText}>Fee: ₹{emr.amount}</Text>
            </View>
          </View>
        </CompactCard>
      ))}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Top Admin Horizontal Scrollable Tabs */}
      <View style={styles.topAdminTabBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.topAdminTabScroll}
        >
          {ADMIN_MODULE_TABS.map((tab) => {
            const isActive = activeAdminTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveAdminTab(tab.id as any)}
                style={[
                  styles.adminNavTab,
                  isActive && styles.adminNavTabActive,
                ]}
                activeOpacity={0.8}
              >
                <Icon
                  name={tab.icon as any}
                  size={12}
                  color={isActive ? colors.white : '#94A3B8'}
                />
                <Text
                  style={[
                    styles.adminNavTabText,
                    isActive && styles.adminNavTabTextActive,
                  ]}
                >
                  {t(tab.key, tab.fallback)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Scrollable Screen Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refreshAll}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {activeAdminTab === 'admin_overview' && renderOverview()}
        {activeAdminTab === 'admin_branches' && renderBranches()}
        {activeAdminTab === 'admin_doctors' && renderDoctors()}
        {activeAdminTab === 'admin_staff' && renderDeskStaff()}
        {activeAdminTab === 'admin_patients' && (
          <View style={styles.tabContent}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Registered Patients ({adminPatients.length})</Text>
            </View>
            <TextInput
              value={patientSearch}
              onChangeText={setPatientSearch}
              placeholder="Search patient by name, phone, or UHID..."
              placeholderTextColor="#64748B"
              style={[styles.formInput, { marginBottom: 10 }]}
            />
            {loadingPatients ? (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 20 }} />
            ) : (
              adminPatients
                .filter((p) => {
                  const q = patientSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (p.name || '').toLowerCase().includes(q) ||
                    (p.phone || '').includes(q) ||
                    (p.patientId || '').toLowerCase().includes(q)
                  );
                })
                .map((p) => (
                  <CompactCard key={p.id} style={{ marginBottom: 8 }}>
                    <View style={styles.emrTopRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.emrPatientName}>{p.name || 'Patient'}</Text>
                        <Text style={styles.emrPatientMeta}>
                          UHID: {p.patientId || 'N/A'} • +91 {p.phone || 'N/A'}
                          {p.age ? ` • ${p.age}y` : ''}
                        </Text>
                      </View>
                      <Badge label={`Wallet ₹${p.walletBalance ?? 0}`} variant="success" size="sm" />
                    </View>
                  </CompactCard>
                ))
            )}
          </View>
        )}
        {activeAdminTab === 'admin_services' && renderServices()}
        {activeAdminTab === 'admin_revenue' && renderRevenue()}
        {activeAdminTab === 'admin_emr' && renderEmr()}
        {activeAdminTab === 'admin_settings' && (
          <View style={styles.tabContent}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>System & Commission Settings</Text>
            </View>
            {loadingSettings ? (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 20 }} />
            ) : (
              <CompactCard>
                {(
                  [
                    ['REFERRAL_BONUS_AMOUNT', 'Referral Wallet Bonus (₹)'],
                    ['REFERRAL_DISCOUNT_PERCENT', 'Referral Coupon Discount (%)'],
                    ['COMMISSION_RATE_DOCTOR', 'Doctor Consultation Commission (%)'],
                    ['COMMISSION_RATE_PHARMACY', 'Pharmacy Commission (%)'],
                    ['COMMISSION_RATE_DIAGNOSTICS', 'Diagnostics Commission (%)'],
                    ['COMMISSION_RATE_LABORATORY', 'Laboratory Commission (%)'],
                  ] as const
                ).map(([key, label]) => (
                  <View key={key} style={styles.formGroup}>
                    <Text style={styles.inputLabel}>{label}</Text>
                    <TextInput
                      value={settingsForm[key]}
                      onChangeText={(val) =>
                        setSettingsForm((prev) => ({ ...prev, [key]: val.replace(/[^0-9.]/g, '') }))
                      }
                      keyboardType="numeric"
                      style={styles.formInput}
                    />
                  </View>
                ))}
                <Button
                  title={savingSettings ? 'Saving...' : 'Save Settings'}
                  onPress={handleSaveSettings}
                  disabled={savingSettings}
                  size="md"
                  style={{ marginTop: 8 }}
                />
              </CompactCard>
            )}
          </View>
        )}
      </ScrollView>

      {/* ======================================================= */}
      {/* 1. ADD / EDIT BRANCH MODAL */}
      {/* ======================================================= */}
      <Modal
        visible={isBranchModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsBranchModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingBranch ? 'Edit Hospital Branch' : 'Add New Hospital Branch'}
              </Text>
              <TouchableOpacity onPress={() => setIsBranchModalOpen(false)}>
                <Icon name="close" size={16} color={colors.white} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={{ paddingBottom: 28 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.branchFullName', 'Branch Full Name *')}</Text>
                <TextInput
                  value={branchForm.name}
                  onChangeText={(t) => setBranchForm({ ...branchForm, name: t })}
                  placeholder="e.g. Rajgarh Multi-Specialty Clinic"
                  placeholderTextColor="#64748B"
                  style={styles.formInput}
                />
              </View>

              <View style={styles.splitRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.shortName', 'Short Name *')}</Text>
                  <TextInput
                    value={branchForm.shortName}
                    onChangeText={(t) => setBranchForm({ ...branchForm, shortName: t })}
                    placeholder="e.g. Rajgarh"
                    placeholderTextColor="#64748B"
                    style={styles.formInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.tokenPrefix', 'Token Prefix *')}</Text>
                  <TextInput
                    value={branchForm.tokenPrefix}
                    onChangeText={(t) => setBranchForm({ ...branchForm, tokenPrefix: t })}
                    placeholder="e.g. RAJ"
                    placeholderTextColor="#64748B"
                    autoCapitalize="characters"
                    style={styles.formInput}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.completeAddress', 'Complete Address *')}</Text>
                <TextInput
                  value={branchForm.address}
                  onChangeText={(t) => setBranchForm({ ...branchForm, address: t })}
                  placeholder="Hospital Road, Shree Krishna Medical Store..."
                  placeholderTextColor="#64748B"
                  style={styles.formInput}
                />
              </View>

              <View style={styles.splitRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.phoneHelpline', 'Phone / Helpline')}</Text>
                  <TextInput
                    value={branchForm.phone}
                    onChangeText={(t) => setBranchForm({ ...branchForm, phone: t })}
                    placeholder="+91 8516864268"
                    placeholderTextColor="#64748B"
                    keyboardType="phone-pad"
                    style={styles.formInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.slotIntervalMins', 'Slot Interval (Mins)')}</Text>
                  <TextInput
                    value={branchForm.slotIntervalMinutes}
                    onChangeText={(t) =>
                      setBranchForm({ ...branchForm, slotIntervalMinutes: t })
                    }
                    placeholder="15 or 20"
                    placeholderTextColor="#64748B"
                    keyboardType="numeric"
                    style={styles.formInput}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.operatingTimings', 'Operating Timings')}</Text>
                <TextInput
                  value={branchForm.operatingHours}
                  onChangeText={(t) => setBranchForm({ ...branchForm, operatingHours: t })}
                  placeholder="Monday – Saturday: 09:00 AM – 09:00 PM"
                  placeholderTextColor="#64748B"
                  style={styles.formInput}
                />
              </View>

              <Button
                title={editingBranch ? t('admin.saveBranchChanges', 'Save Branch Changes') : t('admin.createBranch', 'Create Branch')}
                onPress={handleSaveBranch}
                variant="primary"
                size="md"
                style={{ marginTop: 10, marginBottom: 12 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ======================================================= */}
      {/* 2. ADD / EDIT DOCTOR MODAL */}
      {/* ======================================================= */}
      <Modal
        visible={isDoctorModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsDoctorModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingDoctor ? t('admin.editDoctorProfile', 'Edit Doctor Profile') : t('admin.registerDoctorRoster', 'Register Doctor in Roster')}
              </Text>
              <TouchableOpacity onPress={() => setIsDoctorModalOpen(false)}>
                <Icon name="close" size={16} color={colors.white} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={{ paddingBottom: 28 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.doctorFullName', 'Doctor Full Name *')}</Text>
                <TextInput
                  value={doctorForm.name}
                  onChangeText={(t) => setDoctorForm({ ...doctorForm, name: t })}
                  placeholder="e.g. Dr. Ankur Deshwali"
                  placeholderTextColor="#64748B"
                  style={styles.formInput}
                />
              </View>

              <View style={styles.splitRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.specialization', 'Specialization *')}</Text>
                  <TextInput
                    value={doctorForm.specialization}
                    onChangeText={(t) => setDoctorForm({ ...doctorForm, specialization: t })}
                    placeholder="e.g. Pediatric Surgeon"
                    placeholderTextColor="#64748B"
                    style={styles.formInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.regNumber', 'Reg Number *')}</Text>
                  <TextInput
                    value={doctorForm.regNumber}
                    onChangeText={(t) => setDoctorForm({ ...doctorForm, regNumber: t })}
                    placeholder="e.g. MP-18824"
                    placeholderTextColor="#64748B"
                    style={styles.formInput}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.qualifications', 'Qualifications')}</Text>
                <TextInput
                  value={doctorForm.qualification}
                  onChangeText={(t) => setDoctorForm({ ...doctorForm, qualification: t })}
                  placeholder="MBBS | MS | MCh"
                  placeholderTextColor="#64748B"
                  style={styles.formInput}
                />
              </View>

              <View style={styles.splitRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.inClinicFee', 'In-Clinic Fee (₹) *')}</Text>
                  <TextInput
                    value={doctorForm.consultationFeeClinic}
                    onChangeText={(t) =>
                      setDoctorForm({ ...doctorForm, consultationFeeClinic: t })
                    }
                    placeholder="300"
                    placeholderTextColor="#64748B"
                    keyboardType="numeric"
                    style={styles.formInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.videoConsultFee', 'Video Consult Fee (₹) *')}</Text>
                  <TextInput
                    value={doctorForm.consultationFeeOnline}
                    onChangeText={(t) =>
                      setDoctorForm({ ...doctorForm, consultationFeeOnline: t })
                    }
                    placeholder="500"
                    placeholderTextColor="#64748B"
                    keyboardType="numeric"
                    style={styles.formInput}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.experienceYears', 'Experience (Years)')}</Text>
                <TextInput
                  value={doctorForm.experienceYears}
                  onChangeText={(t) => setDoctorForm({ ...doctorForm, experienceYears: t })}
                  placeholder="8"
                  placeholderTextColor="#64748B"
                  keyboardType="numeric"
                  style={styles.formInput}
                />
              </View>

              <Button
                title={editingDoctor ? t('admin.editDoctorProfile', 'Save Doctor Profile') : t('admin.addNewDoctor', 'Add Doctor to Roster')}
                onPress={handleSaveDoctor}
                variant="primary"
                size="md"
                style={{ marginTop: 10, marginBottom: 12 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ======================================================= */}
      {/* 3. ADD / EDIT DESK STAFF MODAL */}
      {/* ======================================================= */}
      <Modal
        visible={isStaffModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsStaffModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingStaff ? t('admin.editStaffMember', 'Edit Desk Staff') : t('admin.registerNewStaff', 'Register Desk Operator')}
              </Text>
              <TouchableOpacity onPress={() => setIsStaffModalOpen(false)}>
                <Icon name="close" size={16} color={colors.white} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={{ paddingBottom: 28 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.staffFullName', 'Staff Full Name *')}</Text>
                <TextInput
                  value={staffForm.name}
                  onChangeText={(t) => setStaffForm({ ...staffForm, name: t })}
                  placeholder="e.g. Ayan"
                  placeholderTextColor="#64748B"
                  style={styles.formInput}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.loginEmailAddress', 'Login Email Address *')}</Text>
                <TextInput
                  value={staffForm.email}
                  onChangeText={(t) => setStaffForm({ ...staffForm, email: t })}
                  placeholder="e.g. ayan.08m@outlook.com"
                  placeholderTextColor="#64748B"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.formInput}
                />
              </View>

              <View style={styles.splitRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.phoneNumber', 'Phone Number *')}</Text>
                  <TextInput
                    value={staffForm.phone}
                    onChangeText={(t) => setStaffForm({ ...staffForm, phone: t })}
                    placeholder="8109493290"
                    placeholderTextColor="#64748B"
                    keyboardType="phone-pad"
                    style={styles.formInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.roleTitle', 'Role Title')}</Text>
                  <TextInput
                    value={staffForm.roleTitle}
                    onChangeText={(t) => setStaffForm({ ...staffForm, roleTitle: t })}
                    placeholder="Reception Lead"
                    placeholderTextColor="#64748B"
                    style={styles.formInput}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.assignedHospitalCenter', 'Assigned Hospital Center:')}</Text>
                <View style={styles.radioChipRow}>
                  {adminBranches.map((b) => (
                    <TouchableOpacity
                      key={b.id}
                      onPress={() => setStaffForm({ ...staffForm, clinicId: b.id })}
                      style={[
                        styles.radioChip,
                        staffForm.clinicId === b.id && styles.radioChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.radioChipText,
                          staffForm.clinicId === b.id && styles.radioChipTextActive,
                        ]}
                      >
                        {b.shortName}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <Button
                title={editingStaff ? t('admin.editStaffMember', 'Update Staff Member') : t('admin.registerStaff', 'Register Operator')}
                onPress={handleSaveStaff}
                variant="primary"
                size="md"
                loading={isStaffSubmitting}
                disabled={isStaffSubmitting}
                style={{ marginTop: 10, marginBottom: 12 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ======================================================= */}
      {/* 4. ADD / EDIT CARE SERVICE MODAL */}
      {/* ======================================================= */}
      <Modal
        visible={isServiceModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsServiceModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingService ? t('admin.editServiceModal', 'Edit Service') : t('admin.addServiceModal', 'Add Test / Care Service')}
              </Text>
              <TouchableOpacity onPress={() => setIsServiceModalOpen(false)}>
                <Icon name="close" size={16} color={colors.white} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={{ paddingBottom: 28 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.serviceTestName', 'Service / Test Name *')}</Text>
                <TextInput
                  value={serviceForm.name}
                  onChangeText={(t) => setServiceForm({ ...serviceForm, name: t })}
                  placeholder="e.g. Complete Blood Count (CBC)"
                  placeholderTextColor="#64748B"
                  style={styles.formInput}
                />
              </View>

              <View style={styles.splitRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.price', 'Price (₹) *')}</Text>
                  <TextInput
                    value={serviceForm.price}
                    onChangeText={(t) => setServiceForm({ ...serviceForm, price: t })}
                    placeholder="300"
                    placeholderTextColor="#64748B"
                    keyboardType="numeric"
                    style={styles.formInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>{t('admin.turnaroundTime', 'Turnaround Time')}</Text>
                  <TextInput
                    value={serviceForm.turnaroundTime}
                    onChangeText={(t) =>
                      setServiceForm({ ...serviceForm, turnaroundTime: t })
                    }
                    placeholder="2 Hours"
                    placeholderTextColor="#64748B"
                    style={styles.formInput}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.category', 'Category:')}</Text>
                <View style={styles.radioChipRow}>
                  {(['DIAGNOSTICS', 'PHARMACY', 'LABORATORY'] as const).map(
                    (cat) => (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => setServiceForm({ ...serviceForm, category: cat })}
                        style={[
                          styles.radioChip,
                          serviceForm.category === cat && styles.radioChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.radioChipText,
                            serviceForm.category === cat && styles.radioChipTextActive,
                          ]}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    )
                  )}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>{t('admin.description', 'Description')}</Text>
                <TextInput
                  value={serviceForm.description}
                  onChangeText={(t) =>
                    setServiceForm({ ...serviceForm, description: t })
                  }
                  placeholder="Service description and diagnostic details..."
                  placeholderTextColor="#64748B"
                  multiline
                  numberOfLines={3}
                  style={[styles.formInput, { height: 60, textAlignVertical: 'top' }]}
                />
              </View>

              <Button
                title={editingService ? t('admin.editService', 'Save Service Changes') : t('admin.addNewService', 'Add to Catalog')}
                onPress={handleSaveService}
                variant="primary"
                size="md"
                style={{ marginTop: 10, marginBottom: 12 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  // Top Admin Tab Navigation Bar
  topAdminTabBar: {
    backgroundColor: '#072A4A',
    borderBottomWidth: 1,
    borderBottomColor: '#0F4C81',
  },
  topAdminTabScroll: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  adminNavTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  adminNavTabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  adminNavTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#94A3B8',
  },
  adminNavTabTextActive: {
    color: colors.white,
    fontWeight: '800',
  },

  contentContainer: {
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingTop: 10,
    paddingBottom: 28,
  },
  tabContent: {
    gap: 8,
  },

  // KPI Grid
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    padding: 10,
  },
  kpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 8.5,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    letterSpacing: 0.4,
  },
  kpiValue: {
    fontSize: 19,
    fontWeight: typography.weights.extraBold,
    marginVertical: 2,
  },
  kpiBreakdownRow: {
    flexDirection: 'row',
    gap: 4,
  },
  kpiSubText: {
    fontSize: 9,
    color: colors.textMuted,
  },

  // Appointment Analytics Card
  aptSummaryCard: {
    backgroundColor: '#FFFFFF',
    marginTop: 2,
    marginBottom: 4,
    padding: 12,
  },
  aptSummaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  aptSummaryTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0369A1',
    letterSpacing: 0.5,
  },
  aptSummarySub: {
    fontSize: 9,
    color: colors.textMuted,
    marginTop: 1,
  },
  aptTotalBadge: {
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 6,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  aptTotalBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0369A1',
  },
  aptSummaryGrid: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  aptSummaryItem: {
    alignItems: 'center',
    flex: 1,
  },
  aptSummaryNum: {
    fontSize: 16,
    fontWeight: '800',
  },
  aptSummaryLbl: {
    fontSize: 8.5,
    color: colors.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },

  // Section Headers
  sectionHeader: {
    marginTop: 6,
    marginBottom: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: typography.sizes.sm + 1,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  sectionSub: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    marginTop: 1,
  },
  titleRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewAllLink: {
    fontSize: typography.sizes.xxs + 0.5,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },

  // Quick Action Buttons
  quickActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickActionBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: spacing.borderRadiusSm,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  quickActionIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickActionBtnTitle: {
    fontSize: 11,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  quickActionBtnSub: {
    fontSize: 8.5,
    color: colors.textMuted,
    marginTop: 1,
  },

  // Branch Summary Cards
  branchSummaryCard: {
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  branchCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 10,
  },
  branchIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  branchBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  branchNameText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text,
    flex: 1,
    marginRight: 6,
  },
  branchAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  branchAddressText: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    flex: 1,
  },
  branchStatsGrid: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  branchStatCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIconLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 2,
  },
  branchStatLabel: {
    fontSize: 8.5,
    fontWeight: typography.weights.medium,
    color: colors.textMuted,
  },
  branchStatValue: {
    fontSize: typography.sizes.xs + 1,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  branchStatDivider: {
    width: 1,
    height: 20,
    backgroundColor: colors.border,
  },

  // Branches Tab Cards
  adminBranchCard: {
    marginBottom: 8,
  },
  branchCardHeader: {
    marginBottom: 6,
  },
  branchTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  branchCardTitle: {
    fontSize: typography.sizes.sm + 1,
    fontWeight: typography.weights.bold,
    color: colors.text,
    flex: 1,
    marginRight: 6,
  },
  branchAddressFull: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
    lineHeight: 14,
  },
  branchMetaRow: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
  },
  branchHoursBox: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 6,
    padding: 6,
    marginVertical: 4,
  },
  hoursLabel: {
    fontSize: 8,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
  },
  hoursText: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
    fontWeight: typography.weights.medium,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },

  // Search Bar
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: spacing.borderRadiusSm,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 6,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.sizes.xs,
    color: colors.text,
    paddingVertical: 3,
  },

  // Doctor Roster Cards
  docRosterCard: {
    marginBottom: 8,
  },
  docHeaderRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  docInfoCol: {
    flex: 1,
  },
  docNameTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docNameText: {
    fontSize: typography.sizes.sm + 0.5,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  docSpecText: {
    fontSize: typography.sizes.xs,
    color: colors.secondaryDark,
    fontWeight: typography.weights.medium,
  },
  docQualText: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
  },
  docRegText: {
    fontSize: 9,
    color: colors.primary,
    fontWeight: typography.weights.bold,
    marginTop: 1,
  },
  docFeesRow: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: 6,
  },
  feeBadgeBox: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 6,
    padding: 5,
    alignItems: 'center',
  },
  feeBadgeLbl: {
    fontSize: 8,
    color: colors.textMuted,
  },
  feeBadgeVal: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.primary,
    marginTop: 1,
  },
  docBranchList: {
    marginTop: 2,
    marginBottom: 4,
  },
  docBranchLbl: {
    fontSize: 8.5,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    marginBottom: 3,
  },
  docBranchChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  docBranchChip: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  docBranchChipText: {
    fontSize: 9,
    color: colors.primary,
    fontWeight: typography.weights.bold,
  },

  // Staff Management Mobile Cards
  staffMobileCard: {
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
    padding: 12,
  },
  staffCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  staffAvatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffAvatarInitial: {
    fontSize: 16,
    fontWeight: '800',
    color: '#9A3412',
  },
  staffMobileName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 3,
  },
  staffBranchPill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 6,
    paddingVertical: 2,
    paddingHorizontal: 7,
    alignSelf: 'flex-start',
  },
  staffBranchPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.4,
  },
  staffActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  staffEditBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffDeleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffInfoBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    gap: 6,
  },
  staffInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 6,
  },
  staffInfoLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.4,
  },
  staffInfoValue: {
    fontSize: 11.5,
    color: '#475569',
    fontWeight: '500',
    maxWidth: '65%',
    textAlign: 'right',
  },
  emptyCard: {
    paddingVertical: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTableText: {
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: '500',
  },

  // Care Services Cards
  categoryScroll: {
    gap: 6,
    marginBottom: 8,
  },
  categoryPill: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryPillText: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
    fontWeight: typography.weights.medium,
  },
  categoryPillTextActive: {
    color: colors.white,
    fontWeight: typography.weights.bold,
  },
  serviceCard: {
    marginBottom: 8,
  },
  serviceTopRow: {
    marginBottom: 4,
  },
  serviceTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  serviceName: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text,
    flex: 1,
  },
  servicePrice: {
    fontSize: typography.sizes.sm + 1,
    fontWeight: typography.weights.extraBold,
    color: colors.secondaryDark,
  },
  serviceBadgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  serviceDesc: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    lineHeight: 14,
    marginVertical: 4,
  },

  // Revenue Audit Cards
  revenueBannerCard: {
    backgroundColor: '#FAF5FF',
    borderColor: '#DDD6FE',
    marginBottom: 8,
  },
  revBannerGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 6,
  },
  revBannerItem: {
    alignItems: 'center',
  },
  revBannerLbl: {
    fontSize: 8,
    fontWeight: typography.weights.bold,
    color: '#6D28D9',
  },
  revBannerVal: {
    fontSize: 16,
    fontWeight: typography.weights.extraBold,
    color: '#6D28D9',
    marginTop: 2,
  },
  revDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E9D5FF',
  },
  revRecordCard: {
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#FFFFFF',
  },
  revRecordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  paymentIdBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  revIdText: {
    fontSize: 9.5,
    fontFamily: 'monospace',
    fontWeight: '700',
    color: '#0F4C81',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  methodPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  methodPillText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#475569',
  },
  revPatientText: {
    fontSize: typography.sizes.sm + 0.5,
    fontWeight: typography.weights.bold,
    color: '#0F172A',
    textTransform: 'capitalize',
    marginTop: 2,
  },
  revPhoneText: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  revAmountText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F4C81',
    marginBottom: 4,
  },
  pendingYellowBadge: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1.2,
    borderColor: '#FCD34D',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingYellowBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.5,
  },
  paidGreenBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1.2,
    borderColor: '#6EE7B7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paidGreenBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.5,
  },
  revRecordDetails: {
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    padding: 8,
    marginTop: 4,
  },
  revDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  revSubText: {
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  revDateText: {
    fontSize: 8.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  boldText: {
    fontWeight: typography.weights.bold,
    color: '#0F172A',
  },

  // EMR Log Status Badges (Color-Coded)
  emrStatusPillPending: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1.2,
    borderColor: '#FCD34D',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emrStatusTextPending: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.5,
  },
  emrStatusPillConfirmed: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1.2,
    borderColor: '#6EE7B7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emrStatusTextConfirmed: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.5,
  },
  emrStatusPillRescheduled: {
    backgroundColor: '#FAF5FF',
    borderWidth: 1.2,
    borderColor: '#DDD6FE',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emrStatusTextRescheduled: {
    fontSize: 10,
    fontWeight: '800',
    color: '#7C3AED',
    letterSpacing: 0.5,
  },
  emrStatusPillCompleted: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1.2,
    borderColor: '#7DD3FC',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emrStatusTextCompleted: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: 0.5,
  },
  emrStatusPillCancelled: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1.2,
    borderColor: '#FECACA',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emrStatusTextCancelled: {
    fontSize: 10,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.5,
  },

  // EMR Log Cards
  emrFilterScroll: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
    paddingHorizontal: 2,
    marginBottom: 8,
  },
  emrFilterPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emrFilterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  emrFilterPillText: {
    fontSize: typography.sizes.xxs + 0.5,
    color: colors.textMuted,
    fontWeight: typography.weights.medium,
  },
  emrFilterPillTextActive: {
    color: colors.white,
    fontWeight: typography.weights.bold,
  },
  emrCard: {
    marginBottom: 6,
  },
  emrTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  tokenPill: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#93C5FD',
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  tokenPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  emrPatientName: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  emrPatientMeta: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
  },
  emrDetailsGrid: {
    gap: 1,
    marginTop: 2,
  },
  emrDetailLine: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
  },
  emrBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 3,
  },
  emrDateLine: {
    fontSize: 8.5,
    color: colors.textMuted,
  },
  emrFeeText: {
    fontSize: typography.sizes.xxs,
    fontWeight: typography.weights.bold,
    color: colors.secondaryDark,
  },

  // Modals Styling
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: spacing.borderRadiusMd,
    borderTopRightRadius: spacing.borderRadiusMd,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalHeader: {
    backgroundColor: '#072A4A',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: typography.sizes.sm + 1,
    fontWeight: typography.weights.bold,
    color: colors.white,
  },
  modalScroll: {
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  formGroup: {
    marginBottom: 8,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: typography.sizes.xxs,
    fontWeight: typography.weights.bold,
    color: colors.textSecondary,
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  formInput: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: spacing.borderRadiusSm,
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontSize: typography.sizes.xs,
    color: colors.text,
  },
  radioChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  radioChip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  radioChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  radioChipText: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
  },
  radioChipTextActive: {
    color: colors.white,
    fontWeight: typography.weights.bold,
  },
});
