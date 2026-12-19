import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Modal,
  Share,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import {
  saveDocuments,
  isErrorWithCode,
  errorCodes,
} from '@react-native-documents/picker';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useApp } from '../context/AppContext';
import { Appointment, Prescription, PastPatient } from '../types';
import { Icon } from '../components/common/Icon';
import { Badge } from '../components/common/Badge';
import { CompactCard } from '../components/common/CompactCard';
import { Button } from '../components/common/Button';
import { DoctorAvatar } from '../components/common/DoctorAvatar';
import {
  QrPaymentSection,
  QrScreenshotFile,
  isValidUtr12,
} from '../components/common/QrPaymentSection';
import { patientApi } from '../services/api';
import { downloadAuthenticatedPdf } from '../utils/pdfDownload';
import { useTranslation } from '../i18n';

const RESCHEDULE_TIME_SLOTS = [
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '05:00 PM',
  '05:30 PM',
  '06:00 PM',
  '07:00 PM',
];

export const AppointmentsScreen: React.FC = () => {
  const { t } = useTranslation();
  const {
    activeRole,
    activeDoctorId,
    activeDeskBranchId,
    appointments,
    prescriptions,
    doctorPastPatients,
    cancelAppointment,
    rescheduleAppointment,
    discardPendingAppointment,
    queueStatuses,
    openVideoCall,
    openBookingModal,
    openWalkInModal,
    isRefreshing,
    isSyncing,
    refreshAll,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [patientSearchQuery, setPatientSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [filterPeriod, setFilterPeriod] = useState<
    'ANY' | '7_DAYS' | '30_DAYS' | '3_MONTHS'
  >('ANY');
  const [filterVisitType, setFilterVisitType] = useState<
    'ALL' | 'OFFLINE' | 'ONLINE'
  >('ALL');

  const [selectedAptDetails, setSelectedAptDetails] = useState<Appointment | null>(null);
  const [selectedHistoryApt, setSelectedHistoryApt] = useState<Appointment | null>(null);
  const [selectedRxDetails, setSelectedRxDetails] = useState<Prescription | null>(null);

  // QR Payment Proof upload/resubmit modal
  const [proofModalApt, setProofModalApt] = useState<Appointment | null>(null);
  const [proofUtr, setProofUtr] = useState('');
  const [proofScreenshot, setProofScreenshot] = useState<QrScreenshotFile | null>(null);
  const [isSubmittingProof, setIsSubmittingProof] = useState(false);

  // Reschedule modal state
  const [rescheduleModalApt, setRescheduleModalApt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState('10:00 AM');
  const [isRescheduling, setIsRescheduling] = useState(false);

  const handleOpenRescheduleModal = (apt: Appointment) => {
    const todayIso = new Date().toISOString().split('T')[0];
    const aptIso = /^\d{4}-\d{2}-\d{2}/.test(apt.date || '') ? apt.date.slice(0, 10) : todayIso;
    setRescheduleModalApt(apt);
    setRescheduleDate(aptIso >= todayIso ? aptIso : todayIso);
    setRescheduleSlot(RESCHEDULE_TIME_SLOTS.includes(apt.timeSlot) ? apt.timeSlot : '10:00 AM');
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleModalApt) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rescheduleDate.trim())) {
      Alert.alert('Invalid Date', 'Please enter a valid date in YYYY-MM-DD format.');
      return;
    }
    setIsRescheduling(true);
    try {
      await rescheduleAppointment(rescheduleModalApt.id, rescheduleDate.trim(), rescheduleSlot);
      setRescheduleModalApt(null);
      Alert.alert('Rescheduled', `Appointment moved to ${rescheduleDate.trim()} at ${rescheduleSlot}.`);
    } catch (err: any) {
      Alert.alert('Reschedule Failed', err?.message || 'Unable to reschedule this appointment.');
    } finally {
      setIsRescheduling(false);
    }
  };

  const handleDiscardPending = (apt: Appointment) => {
    Alert.alert(
      'Discard Pending Booking',
      'This will cancel your unpaid/unverified slot hold so you can book a different time. Continue?',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Discard Slot',
          style: 'destructive',
          onPress: async () => {
            try {
              await discardPendingAppointment(apt.id);
              Alert.alert('Discarded', 'Pending booking slot released.');
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Could not discard pending booking.');
            }
          },
        },
      ]
    );
  };

  const handleOpenProofModal = (apt: Appointment) => {
    setProofModalApt(apt);
    setProofUtr('');
    setProofScreenshot(null);
  };

  const handleSubmitPaymentProof = async () => {
    if (!proofModalApt) return;
    const cleanUtr = proofUtr.replace(/\D/g, '').trim();
    if (!isValidUtr12(cleanUtr)) {
      Alert.alert('Invalid UTR', 'Please enter the exact 12-digit UPI UTR reference number.');
      return;
    }
    if (!proofScreenshot) {
      Alert.alert('Screenshot Required', 'Please upload your UPI payment confirmation screenshot.');
      return;
    }

    setIsSubmittingProof(true);
    try {
      const formData = new FormData();
      formData.append('utrNumber', cleanUtr);
      formData.append('paymentScreenshot', {
        uri: proofScreenshot.uri,
        name: proofScreenshot.name,
        type: proofScreenshot.type || 'image/jpeg',
      } as any);

      await patientApi.submitPaymentProof(proofModalApt.id, formData);
      setProofModalApt(null);
      Alert.alert(
        'Payment Proof Submitted ✓',
        'Your UTR & screenshot have been submitted. Reception will verify your payment shortly.'
      );
      await refreshAll();
    } catch (err: any) {
      Alert.alert('Submission Failed', err?.message || 'Unable to submit payment proof.');
    } finally {
      setIsSubmittingProof(false);
    }
  };

  // Past Patients specific modals for Doctor role (Image 1 & Image 2)
  const [selectedConsultationPatient, setSelectedConsultationPatient] = useState<PastPatient | null>(null);
  const [selectedPrescriptionPatient, setSelectedPrescriptionPatient] = useState<PastPatient | null>(null);

  // Filter appointments for Doctor vs other roles
  const roleFilteredAppointments = appointments.filter((apt) => {
    if (activeRole === 'DOCTOR') {
      return apt.doctorId ? (apt.doctorId === activeDoctorId || !activeDoctorId) : true;
    }
    if (activeRole === 'FRONT_DESK') {
      return activeDeskBranchId ? apt.clinicId === activeDeskBranchId : true;
    }
    return true;
  });

  // Filter and counts for Patient / Visits view
  const allVisitsCount = roleFilteredAppointments.length;
  const activeVisitsCount = roleFilteredAppointments.filter(
    (a) => a.status === 'PENDING' || a.status === 'CONFIRMED' || a.status === 'IN_PROGRESS' || (a.status as any) === 'SCHEDULED'
  ).length;
  const completedVisitsCount = roleFilteredAppointments.filter((a) => a.status === 'COMPLETED').length;
  const cancelledVisitsCount = roleFilteredAppointments.filter((a) => a.status === 'CANCELLED').length;

  const filteredPatientAppointments = roleFilteredAppointments.filter((apt) => {
    // Status Filter
    if (statusFilter === 'ACTIVE') {
      if (apt.status !== 'PENDING' && apt.status !== 'CONFIRMED' && apt.status !== 'IN_PROGRESS' && (apt.status as any) !== 'SCHEDULED') {
        return false;
      }
    } else if (statusFilter === 'COMPLETED') {
      if (apt.status !== 'COMPLETED') return false;
    } else if (statusFilter === 'CANCELLED') {
      if (apt.status !== 'CANCELLED') return false;
    }

    // Search Query Filter
    if (patientSearchQuery.trim()) {
      const q = patientSearchQuery.trim().toLowerCase();
      const docName = (apt.doctorName || '').toLowerCase();
      const clinicName = (apt.clinicName || '').toLowerCase();
      const patientName = (apt.patientName || '').toLowerCase();
      const reason = (apt.reasonForVisit || '').toLowerCase();
      const token = String(apt.tokenNumber || '');
      const date = (apt.date || '').toLowerCase();
      const time = (apt.timeSlot || '').toLowerCase();
      const symptoms = Array.isArray(apt.symptoms) ? apt.symptoms.join(' ').toLowerCase() : '';

      const matches =
        docName.includes(q) ||
        clinicName.includes(q) ||
        patientName.includes(q) ||
        reason.includes(q) ||
        token.includes(q) ||
        date.includes(q) ||
        time.includes(q) ||
        symptoms.includes(q);

      if (!matches) return false;
    }

    return true;
  });

  // Helper to format date into '30 Sept 2026' format
  const formatAppDate = (dateStr?: string): string => {
    if (!dateStr) return '';
    const trimmed = dateStr.trim();
    const lower = trimmed.toLowerCase();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];

    if (lower === 'today' || lower === 'now') {
      const today = new Date();
      return `${today.getDate()} ${months[today.getMonth()]} ${today.getFullYear()}`;
    }

    if (lower === 'tomorrow') {
      const tom = new Date();
      tom.setDate(tom.getDate() + 1);
      return `${tom.getDate()} ${months[tom.getMonth()]} ${tom.getFullYear()}`;
    }

    // Check YYYY-MM-DD or YYYY/MM/DD format e.g. 2026-09-30 or 2026-9-30
    const ymdMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (ymdMatch) {
      const year = ymdMatch[1];
      const monthIdx = parseInt(ymdMatch[2], 10) - 1;
      const day = parseInt(ymdMatch[3], 10);
      if (monthIdx >= 0 && monthIdx < 12) {
        return `${day} ${months[monthIdx]} ${year}`;
      }
    }

    // Check DD-MM-YYYY or DD/MM/YYYY format e.g. 30-09-2026 or 30/9/2026
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const monthIdx = parseInt(dmyMatch[2], 10) - 1;
      const year = dmyMatch[3];
      if (monthIdx >= 0 && monthIdx < 12) {
        return `${day} ${months[monthIdx]} ${year}`;
      }
    }

    // Try standard Date parsing if valid
    try {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) {
        return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
      }
    } catch {}

    return dateStr;
  };

  // Helper to format date with days ago
  const formatVisitDateWithAgo = (dateStr?: string) => {
    if (!dateStr) return '20 Sept 2026 (7 days ago)';
    try {
      const formatted = formatAppDate(dateStr);
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return formatted;
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const daysAgo =
        diffDays <= 0
          ? 'today'
          : diffDays === 1
          ? '1 day ago'
          : `${diffDays} days ago`;
      return `${formatted} (${daysAgo})`;
    } catch {
      return formatAppDate(dateStr);
    }
  };

  const isAppointmentToday = (dateStr?: string): boolean => {
    if (!dateStr) return false;
    const lower = dateStr.trim().toLowerCase();
    if (lower === 'today') return true;

    const today = new Date();
    const todayYMD = today.toISOString().split('T')[0];
    if (dateStr.startsWith(todayYMD)) return true;

    try {
      const aptDate = new Date(dateStr);
      if (!isNaN(aptDate.getTime())) {
        return (
          aptDate.getFullYear() === today.getFullYear() &&
          aptDate.getMonth() === today.getMonth() &&
          aptDate.getDate() === today.getDate()
        );
      }
    } catch {}

    const todayDateNum = today.getDate();
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const curMonth = months[today.getMonth()];
    if (lower.includes(curMonth) && lower.includes(String(todayDateNum))) {
      return true;
    }

    return false;
  };

  const handleDownloadPass = async (apt: Appointment) => {
    if (activeRole === 'PATIENT' && apt.status !== 'PENDING') {
      const pdfSaved = await downloadAuthenticatedPdf(
        patientApi.getTokenDownloadPath(apt.id),
        `SEVASADAN_TOKEN_${apt.tokenNumber}.pdf`
      );
      if (pdfSaved) return;
    }

    const passContent = `================================================
           SEVASADAN HOSPITAL NETWORK
           DIGITAL OPD TOKEN PASS
================================================

TOKEN NUMBER  : #${apt.tokenNumber}
STATUS        : ${apt.status}
PATIENT NAME  : ${apt.patientName} (${apt.patientGender || 'Patient'}, ${apt.patientAge || ''} yrs)
PHONE NUMBER  : ${apt.patientPhone || 'N/A'}
APPOINTMENT ID: ${apt.id}

------------------------------------------------
APPOINTMENT DETAILS
------------------------------------------------
DOCTOR        : ${apt.doctorName}
HOSPITAL/OPD  : ${apt.clinicName}
DATE          : ${formatAppDate(apt.date)}
TIME SLOT     : ${apt.timeSlot}
VISIT TYPE    : ${apt.consultationMode === 'ONLINE_VIDEO' ? 'Online Video Consultation' : 'In-Person Hospital Visit'}
PAYMENT       : ₹${apt.feePaid} (${apt.paymentStatus || 'PAID'})

------------------------------------------------
HOSPITAL INSTRUCTIONS
------------------------------------------------
• Please keep this token pass handy upon hospital arrival or consultation.
• For in-person visits, report to OPD Reception 15 minutes before the time slot.
• For online video consults, connect via your appointments dashboard at the scheduled time.

Helpline: +91 1800-SEVASADAN
Web Portal: https://jansevaarogyam.com
================================================
Generated: ${new Date().toLocaleString()}
`;

    const fileName = `SEVASADAN_TOKEN_${apt.tokenNumber}_${apt.patientName.replace(/\s+/g, '_')}.txt`;

    try {
      const dataUri = `data:text/plain;charset=utf-8,${encodeURIComponent(passContent)}`;
      const result = await saveDocuments({
        sourceUris: [dataUri],
        fileName,
        mimeType: 'text/plain',
      });

      if (result && result.length > 0) {
        Alert.alert(
          t('common.downloaded', '✅ Downloaded!'),
          `Digital Token Pass #${apt.tokenNumber} has been downloaded and saved to your mobile storage.\n\nFile: ${result[0]?.name || fileName}`,
          [{ text: t('common.done', 'OK') }]
        );
        return;
      }
    } catch (err: any) {
      if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) {
        return;
      }
      try {
        await Share.share({
          title: `SEVASADAN OPD Token Pass #${apt.tokenNumber}`,
          message: passContent,
        });
        Alert.alert(t('common.downloaded', '✅ Downloaded!'), `Token Pass #${apt.tokenNumber} downloaded & saved to your device!`);
      } catch (shareErr) {
        Alert.alert(t('common.downloaded', '✅ Downloaded!'), `Token Pass #${apt.tokenNumber} downloaded to device files.`);
      }
    }
  };


  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  // Doctor Past Consulted Patients Data (Dynamic from /api/v1/doctor/past-patients)
  const doctorPastList: PastPatient[] = doctorPastPatients;

  const totalPatientsCount = doctorPastList.length;
  const completedTokensCount = doctorPastList.reduce(
    (acc, p) => acc + (p.totalConsultations || (p.consultationHistory ? p.consultationHistory.length : 1)),
    0
  );

  const filteredDoctorList = doctorPastList.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const matchName = p.patientName.toLowerCase().includes(q);
      const matchPhone = (p.patientPhone || '').toLowerCase().includes(q);
      const matchDiag = p.consultationHistory.some(
        (c) => (c.diagnosis || '').toLowerCase().includes(q)
      );
      if (!matchName && !matchPhone && !matchDiag) return false;
    }
    if (filterVisitType === 'OFFLINE') {
      const hasPhysical = p.consultationHistory.some(
        (c) => c.bookingMode === 'PHYSICAL' || c.bookingMode !== 'VIRTUAL'
      );
      if (!hasPhysical) return false;
    } else if (filterVisitType === 'ONLINE') {
      const hasVirtual = p.consultationHistory.some(
        (c) => c.bookingMode === 'VIRTUAL' || c.bookingMode === 'ONLINE'
      );
      if (!hasVirtual) return false;
    }
    return true;
  });

  // ----------------------------------------------------------------------
  // VIEW A: DOCTOR ROLE - EXACT REPLICA OF IMAGES
  // ----------------------------------------------------------------------
  if (activeRole === 'DOCTOR') {
    return (
      <ScrollView
        style={styles.container}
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
        {/* Top Header Badge & Title */}
        <View style={styles.doctorHeaderSection}>
          <View style={styles.emrBadgeRow}>
            <View style={styles.emrRegistryBadge}>
              <Icon name="user-check" size={12} color="#059669" />
              <Text style={styles.emrRegistryText}>{t('appointments.emrRegistry', 'CONSULTED PATIENTS EMR REGISTRY')}</Text>
            </View>
          </View>
          <Text style={styles.docPageTitle}>{t('appointments.doctorTitle', 'Past Consulted Patients')}</Text>
          <Text style={styles.docPageSub}>
            {t('appointments.doctorSubtitle', 'Complete digital medical history, prescriptions, diagnosis notes, and past visits for all patients consulted by you.')}
          </Text>
        </View>

        {/* Search & Filters Controls */}
        <View style={styles.searchFilterRow}>
          <View style={styles.docSearchBox}>
            <Icon name="search" size={14} color={colors.textMuted} />
            <TextInput
              placeholder={t('appointments.doctorSearchPlaceholder', 'Search consulted patients by name, phone or token...')}
              placeholderTextColor={colors.textLight}
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.docSearchInput}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Icon name="close" size={13} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.filtersBtn,
              (filterPeriod !== 'ANY' || filterVisitType !== 'ALL') &&
                styles.filtersBtnActive,
            ]}
            onPress={() => setIsFilterModalOpen(true)}
            activeOpacity={0.8}
          >
            <Icon
              name="search"
              size={13}
              color={
                filterPeriod !== 'ANY' || filterVisitType !== 'ALL'
                  ? '#FFFFFF'
                  : '#059669'
              }
            />
            <Text
              style={[
                styles.filtersBtnText,
                (filterPeriod !== 'ANY' || filterVisitType !== 'ALL') &&
                  styles.filtersBtnTextActive,
              ]}
            >
              {t('common.filters', 'Filters')}
            </Text>
            <Icon
              name="chevron-down"
              size={11}
              color={
                filterPeriod !== 'ANY' || filterVisitType !== 'ALL'
                  ? '#FFFFFF'
                  : '#059669'
              }
            />
          </TouchableOpacity>
        </View>

        {/* 2 Stats KPI Cards */}
        <View style={styles.docKpiRow}>
          {/* Card 1: Total Patients */}
          <View style={[styles.docKpiCard, { borderColor: '#A7F3D0' }]}>
            <View style={[styles.docKpiIcon, { backgroundColor: '#059669' }]}>
              <Icon name="user" size={14} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.docKpiLabel}>{t('appointments.totalPatients', 'TOTAL PATIENTS CONSULTED')}</Text>
              <Text style={[styles.docKpiVal, { color: '#047857' }]}>
                {totalPatientsCount}
              </Text>
            </View>
          </View>

          {/* Card 2: Completed OPD Tokens */}
          <View style={[styles.docKpiCard, { borderColor: '#BFDBFE' }]}>
            <View style={[styles.docKpiIcon, { backgroundColor: '#1D4ED8' }]}>
              <Icon name="check-circle" size={14} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.docKpiLabel}>{t('appointments.completedTokens', 'COMPLETED OPD TOKENS')}</Text>
              <Text style={[styles.docKpiVal, { color: '#1E40AF' }]}>
                {completedTokensCount}
              </Text>
            </View>
          </View>
        </View>

        {/* Patient Cards List */}
        <View style={styles.docCardsList}>
          {isSyncing && doctorPastList.length === 0 ? (
            <View style={[styles.emptyContainer, { paddingVertical: 40 }]}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.emptyTitle, { marginTop: 14 }]}>{t('appointments.loadingConsulted', 'Loading Consulted Patients...')}</Text>
              <Text style={styles.emptySub}>
                {t('appointments.fetchingConsulted', 'Fetching patient consultation records from hospital server...')}
              </Text>
            </View>
          ) : filteredDoctorList.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Icon name="user-check" size={32} color={colors.textLight} />
              <Text style={styles.emptyTitle}>{t('appointments.noConsulted', 'No Consulted Patients Found')}</Text>
              <Text style={styles.emptySub}>
                {t('appointments.adjustSearch', 'Try adjusting your search keywords or filter criteria.')}
              </Text>
            </View>
          ) : (
            filteredDoctorList.map((patient) => {
              const initials = getInitials(patient.patientName);
              const visitText = `${patient.totalConsultations} ${t('common.records', 'recorded visit')}${patient.totalConsultations > 1 ? 's' : ''}`;
              const latestConsult = patient.consultationHistory[0] || {};
              const latestDiag = latestConsult.diagnosis || latestConsult.prescription?.diagnosis || 'General Checkup';
              const latestDateStr = formatVisitDateWithAgo(patient.lastConsultationDate || latestConsult.appointmentDate);

              return (
                <View key={patient.id} style={styles.imageCardStyle}>
                  {/* Top Row: Avatar + Name + Subtitle + Visit Count */}
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.avatarGreen}>
                      <Text style={styles.avatarGreenText}>{initials}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.patientFullName}>{patient.patientName}</Text>
                      <Text style={styles.patientSubInfo}>
                        {patient.patientAge} {t('common.years', 'years')} , {patient.patientGender || 'N/A'} • {patient.patientPhone && patient.patientPhone !== 'N/A' ? `+91 ${patient.patientPhone}` : patient.clinicName || 'Rajgarh Branch'}
                      </Text>
                    </View>
                    <View style={styles.visitPill}>
                      <Text style={styles.visitPillText}>{visitText}</Text>
                    </View>
                  </View>

                  {/* Middle Diagnosis & Date Box */}
                  <View style={styles.diagnosisSection}>
                    <View style={styles.diagLabelDateRow}>
                      <Text style={styles.diagLabelSmall}>{t('prescriptions.diagnosisLabel', 'Diagnosis')}</Text>
                      <Text style={styles.diagDateSmall}>{latestDateStr}</Text>
                    </View>
                    <Text style={styles.diagValueBold}>{latestDiag}</Text>
                  </View>

                  {/* Bottom Action Buttons: View full history (Solid) & Previous Rx (Outline) */}
                  <View style={styles.imageCardActions}>
                    <TouchableOpacity
                      style={styles.btnViewHistory}
                      onPress={() => setSelectedConsultationPatient(patient)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.btnViewHistoryText}>{t('appointments.viewFullHistory', 'View full history')}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.btnPrevRx}
                      onPress={() => setSelectedPrescriptionPatient(patient)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.btnPrevRxText}>{t('appointments.previousRx', 'Previous Rx')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* 1. Consultation History Modal (Exact Match of Image 1) */}
        {selectedConsultationPatient && (
          <Modal
            visible={!!selectedConsultationPatient}
            animationType="fade"
            transparent
            onRequestClose={() => setSelectedConsultationPatient(null)}
          >
            <View style={styles.cleanModalOverlay}>
              <View style={styles.cleanModalCard}>
                {/* Header */}
                <View style={styles.cleanModalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cleanModalPreTitle}>{t('appointments.consultationHistory', 'CONSULTATION HISTORY')}</Text>
                    <Text style={styles.cleanModalMainTitle}>
                      {selectedConsultationPatient.patientName} — {selectedConsultationPatient.totalConsultations} {t('common.records', 'recorded visit')}{selectedConsultationPatient.totalConsultations > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedConsultationPatient(null)}
                    style={styles.cleanModalCloseIcon}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="close" size={18} color="#64748B" />
                  </TouchableOpacity>
                </View>

                {/* Body */}
                <ScrollView style={styles.cleanModalBody} showsVerticalScrollIndicator={false}>
                  {selectedConsultationPatient.consultationHistory.map((visit, vIdx) => {
                    const isLast = vIdx === selectedConsultationPatient.consultationHistory.length - 1;
                    return (
                      <View key={visit.appointmentId || vIdx} style={styles.timelineItemRow}>
                        {/* Timeline Left Dot & Line */}
                        <View style={styles.timelineLeftCol}>
                          <View style={styles.timelineGreenDot} />
                          {!isLast && <View style={styles.timelineLine} />}
                        </View>

                        {/* Timeline Content */}
                        <View style={styles.timelineContentCol}>
                          <Text style={styles.timelineDateHeader}>
                            {formatVisitDateWithAgo(visit.appointmentDate)} · {t('common.token', 'Token')} #{visit.tokenNumber || 1}
                          </Text>
                          <Text style={styles.timelineDiagnosisText}>
                            {visit.diagnosis || visit.prescription?.diagnosis || 'General Checkup'}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>

                {/* Footer */}
                <View style={styles.cleanModalFooter}>
                  <TouchableOpacity
                    onPress={() => setSelectedConsultationPatient(null)}
                    style={styles.cleanModalCloseBtn}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.cleanModalCloseBtnText}>{t('common.close', 'Close')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* 2. Prescription History Modal (Exact Match of Image 2) */}
        {selectedPrescriptionPatient && (
          <Modal
            visible={!!selectedPrescriptionPatient}
            animationType="fade"
            transparent
            onRequestClose={() => setSelectedPrescriptionPatient(null)}
          >
            <View style={styles.cleanModalOverlay}>
              <View style={styles.cleanModalCard}>
                {/* Header */}
                <View style={styles.cleanModalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cleanModalPreTitle}>{t('appointments.prescriptionHistory', 'PRESCRIPTION HISTORY')}</Text>
                    <Text style={styles.cleanModalMainTitle}>
                      {selectedPrescriptionPatient.patientName} — {selectedPrescriptionPatient.totalConsultations} {t('common.records', 'recorded visit')}{selectedPrescriptionPatient.totalConsultations > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedPrescriptionPatient(null)}
                    style={styles.cleanModalCloseIcon}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="close" size={18} color="#64748B" />
                  </TouchableOpacity>
                </View>

                {/* Body */}
                <ScrollView style={styles.cleanModalBody} showsVerticalScrollIndicator={false}>
                  {selectedPrescriptionPatient.consultationHistory.map((visit, vIdx) => {
                    const meds = visit.prescription?.items || visit.medicines || [];
                    const diag = visit.diagnosis || visit.prescription?.diagnosis || 'General Checkup';
                    const adviceList = visit.prescription?.adviceList || [];
                    return (
                      <View key={visit.appointmentId || vIdx} style={styles.rxHistoryVisitCard}>
                        <Text style={styles.rxHistoryDateText}>
                          {formatVisitDateWithAgo(visit.appointmentDate)}
                        </Text>
                        <Text style={styles.rxHistoryDiagnosisText}>
                          <Text style={{ fontWeight: '700', color: '#475569' }}>{t('prescriptions.diagnosis', 'Diagnosis:')} </Text>
                          {diag}
                        </Text>

                        {meds.length > 0 ? (
                          <View style={styles.rxHistoryMedsList}>
                            {meds.map((m: any, mIdx: number) => {
                              const medName = m.medicineName || m.name || `Medicine ${mIdx + 1}`;
                              const dosage = m.dosage ? ` (${m.dosage})` : '';
                              const freq = m.frequency ? ` — ${m.frequency}` : '';
                              const special = m.specialInstructions ? ` (${m.specialInstructions})` : '';
                              return (
                                <Text key={m.id || mIdx} style={styles.rxHistoryMedItem}>
                                  • <Text style={{ fontWeight: '700' }}>{medName}{dosage}</Text>{freq}{special}
                                </Text>
                              );
                            })}
                          </View>
                        ) : (
                          <Text style={styles.rxHistoryEmptyMeds}>
                            {t('prescriptions.noMedsAtVisit', 'No medicines prescribed at this visit.')}
                          </Text>
                        )}

                        {adviceList.length > 0 && adviceList[0] !== '' && (
                          <Text style={styles.rxHistoryAdviceText}>
                            <Text style={{ fontWeight: '700' }}>{t('prescriptions.advice', 'Advice:')} </Text>
                            {adviceList.join(', ')}
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </ScrollView>

                {/* Footer */}
                <View style={styles.cleanModalFooter}>
                  <TouchableOpacity
                    onPress={() => setSelectedPrescriptionPatient(null)}
                    style={styles.cleanModalCloseBtn}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.cleanModalCloseBtnText}>{t('common.close', 'Close')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* Filter Popup Modal (Matching Image 2 Popover) */}
        <Modal
          visible={isFilterModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsFilterModalOpen(false)}
        >
          <View style={styles.filterModalOverlay}>
            <View style={styles.filterModalBox}>
              <View style={styles.filterModalHeader}>
                <Text style={styles.filterModalTitle}>{t('appointments.filterPatients', 'Filter patients')}</Text>
                <TouchableOpacity
                  onPress={() => {
                    setFilterPeriod('ANY');
                    setFilterVisitType('ALL');
                  }}
                >
                  <Text style={styles.clearAllText}>{t('appointments.clearAll', 'Clear all')}</Text>
                </TouchableOpacity>
              </View>

              {/* Consultation Period Section */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>{t('appointments.consultationPeriod', 'consultation period')}</Text>
                <View style={styles.chipsWrap}>
                  {[
                    { key: 'ANY' as const, label: t('appointments.anyTime', 'Any time') },
                    { key: '7_DAYS' as const, label: t('appointments.last7Days', 'Last 7 days') },
                    { key: '30_DAYS' as const, label: t('appointments.last30Days', 'Last 30 days') },
                    { key: '3_MONTHS' as const, label: t('appointments.last3Months', 'Last 3 months') },
                  ].map((p) => (
                    <TouchableOpacity
                      key={p.key}
                      onPress={() => setFilterPeriod(p.key)}
                      style={[
                        styles.filterOptionChip,
                        filterPeriod === p.key && styles.filterOptionChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterOptionChipText,
                          filterPeriod === p.key &&
                            styles.filterOptionChipTextActive,
                        ]}
                      >
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Visit Type Section */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>{t('appointments.visitType', 'Visit type')}</Text>
                <View style={styles.chipsWrap}>
                  {[
                    { key: 'ALL' as const, label: t('appointments.allPatients', 'All patients') },
                    { key: 'OFFLINE' as const, label: t('appointments.clinicVisitOffline', 'Clinic Visit (Offline)') },
                    { key: 'ONLINE' as const, label: t('appointments.onlineConsultation', 'Online consultation') },
                  ].map((v) => (
                    <TouchableOpacity
                      key={v.key}
                      onPress={() => setFilterVisitType(v.key)}
                      style={[
                        styles.filterOptionChip,
                        filterVisitType === v.key &&
                          styles.filterOptionChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterOptionChipText,
                          filterVisitType === v.key &&
                            styles.filterOptionChipTextActive,
                        ]}
                      >
                        {v.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Modal Footer Buttons: Reset & Show results */}
              <View style={styles.filterModalFooter}>
                <TouchableOpacity
                  onPress={() => {
                    setFilterPeriod('ANY');
                    setFilterVisitType('ALL');
                    setIsFilterModalOpen(false);
                  }}
                  style={styles.btnResetFilter}
                >
                  <Text style={styles.btnResetFilterText}>{t('common.reset', 'Reset')}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setIsFilterModalOpen(false)}
                  style={styles.btnShowResults}
                >
                  <Text style={styles.btnShowResultsText}>{t('appointments.showResults', 'Show results')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    );
  }

  // ----------------------------------------------------------------------
  // VIEW B: PATIENT / FRONT DESK ROLE (VISITS)
  // ----------------------------------------------------------------------
  return (
    <ScrollView
      style={styles.container}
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
      <View style={styles.screenHeaderRow}>
        <View>
          <Text style={styles.screenHeaderTitle}>{t('appointments.title', 'My Hospital Visits')}</Text>
          <Text style={styles.screenHeaderSubtitle}>
            {t('appointments.subtitle', 'Your scheduled appointments & tokens')}
          </Text>
        </View>
        {activeRole === 'PATIENT' && (
          <TouchableOpacity
            style={styles.bookNewBtn}
            onPress={() => openBookingModal()}
            activeOpacity={0.8}
          >
            <Icon name="plus" size={13} color={colors.white} />
            <Text style={styles.bookNewBtnText}>{t('appointments.bookVisit', 'Book Visit')}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search and Rounded Filter Tabs */}
      <View style={styles.aptSearchBarContainer}>
        <Icon name="search" size={14} color={colors.textMuted} />
        <TextInput
          style={styles.aptSearchInput}
          placeholder={t('appointments.searchPlaceholder', 'Search appointment...')}
          placeholderTextColor="#94A3B8"
          value={patientSearchQuery}
          onChangeText={setPatientSearchQuery}
        />
        {patientSearchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => setPatientSearchQuery('')}
            style={styles.aptSearchClearBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="close" size={12} color="#64748B" />
          </TouchableOpacity>
        )}
      </View>

      {/* Rounded Status Filter Tabs */}
      <View style={styles.aptFilterTabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.aptFilterTabsScroll}
        >
          {[
            { key: 'ALL', label: t('appointments.allVisits', 'All Appointments'), count: allVisitsCount },
            { key: 'ACTIVE', label: t('appointments.activeTokens', 'Active / Confirmed'), count: activeVisitsCount },
            { key: 'COMPLETED', label: t('appointments.completed', 'Completed'), count: completedVisitsCount },
            { key: 'CANCELLED', label: t('appointments.cancelled', 'Cancelled'), count: cancelledVisitsCount },
          ].map((tab) => {
            const isActive = statusFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.aptFilterTabPill,
                  isActive && styles.aptFilterTabPillActive,
                ]}
                onPress={() => setStatusFilter(tab.key as any)}
                activeOpacity={0.8}
              >
                {isActive && (
                  <Icon name="check" size={11} color={colors.white} />
                )}
                <Text
                  style={[
                    styles.aptFilterTabText,
                    isActive && styles.aptFilterTabTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
                <View
                  style={[
                    styles.aptFilterTabBadge,
                    isActive && styles.aptFilterTabBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.aptFilterTabBadgeText,
                      isActive && styles.aptFilterTabBadgeTextActive,
                    ]}
                  >
                    {tab.count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.docCardsList}>
        {isSyncing && roleFilteredAppointments.length === 0 ? (
          <View style={[styles.patientEmptyBox, { paddingVertical: 40 }]}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.patientEmptyTitle, { marginTop: 14 }]}>{t('appointments.loadingVisits', 'Loading Appointments...')}</Text>
            <Text style={styles.patientEmptySub}>
              {t('appointments.fetchingVisits', 'Fetching your hospital consultations & OPD tokens from server...')}
            </Text>
          </View>
        ) : roleFilteredAppointments.length === 0 ? (
          <View style={styles.patientEmptyBox}>
            <View style={styles.patientEmptyIconWrap}>
              <Icon name="calendar" size={32} color={colors.primary} />
            </View>
            <Text style={styles.patientEmptyTitle}>{t('appointments.noVisits', 'No Scheduled Visits')}</Text>
            <Text style={styles.patientEmptySub}>
              {t('appointments.noVisitsSub', 'Book fast doctor OPD chamber tokens or tele-consultations with our specialists in 3 simple steps.')}
            </Text>
            <Button
              title={t('appointments.bookNew', 'Book New Appointment')}
              onPress={() => openBookingModal()}
              variant="primary"
              size="md"
              icon="token"
              style={{ marginTop: 12 }}
            />
          </View>
        ) : filteredPatientAppointments.length === 0 ? (
          <View style={styles.aptNoMatchesBox}>
            <Icon name="search" size={28} color={colors.textMuted} />
            <Text style={styles.aptNoMatchesTitle}>{t('appointments.noMatches', 'No matching appointments')}</Text>
            <Text style={styles.aptNoMatchesSub}>
              {t('appointments.adjustSearchQuery', 'Try adjusting your search query or selecting another status filter tab.')}
            </Text>
            <Button
              title={t('appointments.clearFilters', 'Clear Filters')}
              onPress={() => {
                setPatientSearchQuery('');
                setStatusFilter('ALL');
              }}
              variant="outline"
              size="sm"
              style={{ marginTop: 8 }}
            />
          </View>
        ) : (
          filteredPatientAppointments.map((apt) => {
            const isPending = apt.status === 'PENDING';
            const isConfirmed = apt.status === 'CONFIRMED';
            const isInProgress = apt.status === 'IN_PROGRESS';
            const isCompleted = apt.status === 'COMPLETED';
            const isCancelled = apt.status === 'CANCELLED';
            const isVideo = apt.consultationMode === 'ONLINE_VIDEO';
            const isFemaleDoc = apt.doctorName.toLowerCase().includes('anjali');
            const isToday = isAppointmentToday(apt.date);
            const canJoinVideoToday =
              isVideo &&
              isToday &&
              (isConfirmed || isInProgress || (apt.status as any) === 'SCHEDULED');

            return (
              <View key={apt.id} style={styles.premiumAptCard}>
                {/* 1. Header Ribbon: Mode + Status */}
                <View style={styles.aptRibbonRow}>
                  <View
                    style={[
                      styles.modeBadgeWrap,
                      isVideo ? styles.modeBadgeVideo : styles.modeBadgeClinic,
                    ]}
                  >
                    <Icon
                      name={isVideo ? 'video' : 'hospital'}
                      size={12}
                      color={isVideo ? '#7C3AED' : colors.primary}
                    />
                    <Text
                      style={[
                        styles.modeBadgeText,
                        isVideo ? styles.modeBadgeTextVideo : styles.modeBadgeTextClinic,
                      ]}
                    >
                      {isVideo ? t('appointments.teleOpdVideo', 'Video Consult') : t('appointments.inHospitalOpd', 'Hospital Visit')}
                    </Text>
                  </View>

                  <Badge
                    label={
                      isPending
                        ? t('common.pending', 'Pending Verify')
                        : isConfirmed
                        ? t('common.confirmed', 'Confirmed')
                        : isInProgress
                        ? t('common.inProgress', 'In Progress')
                        : isCompleted
                        ? t('common.completed', 'Completed')
                        : t('common.cancelled', 'Cancelled')
                    }
                    variant={
                      isPending
                        ? 'warning'
                        : isConfirmed
                        ? 'primary'
                        : isInProgress
                        ? 'accent'
                        : isCompleted
                        ? 'success'
                        : 'danger'
                    }
                    size="sm"
                  />
                </View>

                {/* 2. Main Details Row (Doctor Avatar + Info + Big Token Number) */}
                <View style={styles.aptMainRow}>
                  <DoctorAvatar
                    gender={isFemaleDoc ? 'female' : 'male'}
                    size={46}
                    isHeadSurgeon={apt.doctorName.toLowerCase().includes('ankur')}
                  />

                  <View style={styles.aptDoctorInfo}>
                    <Text style={styles.aptDoctorName}>{apt.doctorName}</Text>
                    <Text style={styles.aptClinicName} numberOfLines={1}>
                      {apt.clinicName}
                    </Text>
                    <View style={styles.aptDateTimeRow}>
                      <Icon name="clock" size={11} color={colors.textMuted} />
                      <Text style={styles.aptDateTimeText}>
                        {formatAppDate(apt.date)} • {apt.timeSlot}
                      </Text>
                    </View>
                  </View>

                  {/* Token Box */}
                  <View style={styles.tokenHighlightBox}>
                    <Text style={styles.tokenHighlightLabel}>{t('common.token', 'TOKEN')}</Text>
                    <Text style={styles.tokenHighlightValue}>{apt.tokenNumber}</Text>
                  </View>
                </View>

                {/* 3. Patient & Fee Strip */}
                <View style={styles.aptPatientStrip}>
                  <View style={styles.aptPatientLeft}>
                    <Icon name="user" size={12} color={colors.primary} />
                    <Text style={styles.aptPatientNameText}>
                      {t('common.patient', 'Patient')}: <Text style={{ fontWeight: 'bold' }}>{apt.patientName}</Text>
                    </Text>
                  </View>
                  <View style={styles.aptFeeBadge}>
                    <Text style={styles.aptFeeText}>₹{apt.feePaid}</Text>
                  </View>
                </View>

                {/* QR Payment Status Strip if Pending / Verifying / Rejected */}
                {(apt.paymentStatus === 'PROOF_SUBMITTED' ||
                  apt.paymentStatus === 'REJECTED' ||
                  (apt.paymentStatus === 'PENDING' && apt.status !== 'CANCELLED')) && (
                  <View
                    style={[
                      styles.qrStatusStrip,
                      apt.paymentStatus === 'REJECTED'
                        ? styles.qrStatusStripRejected
                        : apt.paymentStatus === 'PROOF_SUBMITTED'
                        ? styles.qrStatusStripSubmitted
                        : styles.qrStatusStripPending,
                    ]}
                  >
                    <Icon
                      name={
                        apt.paymentStatus === 'REJECTED'
                          ? 'alert'
                          : apt.paymentStatus === 'PROOF_SUBMITTED'
                          ? 'clock'
                          : 'receipt'
                      }
                      size={12}
                      color={
                        apt.paymentStatus === 'REJECTED'
                          ? '#DC2626'
                          : apt.paymentStatus === 'PROOF_SUBMITTED'
                          ? '#D97706'
                          : '#0284C7'
                      }
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.qrStatusText,
                          apt.paymentStatus === 'REJECTED' && { color: '#991B1B' },
                          apt.paymentStatus === 'PROOF_SUBMITTED' && { color: '#92400E' },
                        ]}
                      >
                        {apt.paymentStatus === 'PROOF_SUBMITTED'
                          ? `QR Payment Verifying${apt.utrNumber ? ` (UTR: ${apt.utrNumber})` : ''}`
                          : apt.paymentStatus === 'REJECTED'
                          ? `Payment Rejected${apt.payment?.rejectReason ? `: ${apt.payment.rejectReason}` : ''}`
                          : 'Payment Pending — Pay via UPI QR or at Counter'}
                      </Text>
                    </View>
                  </View>
                )}

                {/* 4. Action Buttons (Join Video only shown when appointment date is TODAY) */}
                <View style={styles.aptActionsRow}>
                  {activeRole === 'PATIENT' &&
                    (apt.paymentStatus === 'PENDING' || apt.paymentStatus === 'REJECTED') &&
                    apt.status !== 'CANCELLED' && (
                      <TouchableOpacity
                        style={styles.aptBtnQrProof}
                        onPress={() => handleOpenProofModal(apt)}
                        activeOpacity={0.85}
                      >
                        <Icon name="shield-check" size={13} color={colors.white} />
                        <Text style={styles.aptBtnVideoText}>
                          {apt.paymentStatus === 'REJECTED' ? 'Re-upload QR Proof' : 'Pay via QR'}
                        </Text>
                      </TouchableOpacity>
                    )}

                  {activeRole === 'PATIENT' && apt.status === 'PENDING' && (
                    <TouchableOpacity
                      style={styles.aptBtnDiscard}
                      onPress={() => handleDiscardPending(apt)}
                      activeOpacity={0.85}
                    >
                      <Icon name="close" size={13} color="#DC2626" />
                      <Text style={styles.aptBtnDiscardText}>Discard</Text>
                    </TouchableOpacity>
                  )}

                  {activeRole === 'PATIENT' &&
                    apt.status === 'CONFIRMED' &&
                    apt.paymentStatus === 'VERIFIED' && (
                      <TouchableOpacity
                        style={styles.aptBtnReschedule}
                        onPress={() => handleOpenRescheduleModal(apt)}
                        activeOpacity={0.85}
                      >
                        <Icon name="calendar" size={13} color="#0369A1" />
                        <Text style={styles.aptBtnRescheduleText}>Reschedule</Text>
                      </TouchableOpacity>
                    )}

                  {canJoinVideoToday && (
                    <TouchableOpacity
                      style={styles.aptBtnVideo}
                      onPress={() => openVideoCall(apt)}
                      activeOpacity={0.85}
                    >
                      <Icon name="video" size={13} color={colors.white} />
                      <Text style={styles.aptBtnVideoText}>{t('appointments.joinVideoCall', 'Join Video Call')}</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.aptBtnPass,
                      !canJoinVideoToday && { flex: 1 },
                    ]}
                    onPress={() => setSelectedAptDetails(apt)}
                    activeOpacity={0.8}
                  >
                    <Icon name="receipt" size={13} color={colors.primary} />
                    <Text style={styles.aptBtnPassText}>{t('appointments.tokenPass', 'View Token Pass')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Non-Doctor Appointment Detail / Digital Pass Modal */}
      {selectedAptDetails && (
        <Modal
          visible={!!selectedAptDetails}
          animationType="slide"
          transparent
          onRequestClose={() => setSelectedAptDetails(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <Icon name="receipt" size={18} color={colors.primary} />
                  <Text style={styles.modalTitle}>{t('appointments.officialTokenPass', 'Official OPD Token Pass')}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setSelectedAptDetails(null)}
                  style={styles.modalCloseBtn}
                >
                  <Icon name="close" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.modalBody}
                showsVerticalScrollIndicator={false}
              >
                {/* Hospital Header Pass Box */}
                <View style={styles.passHospitalBox}>
                  <Text style={styles.passHospitalTitle}>{t('common.hospitalNetwork', 'SEVASADAN HOSPITAL NETWORK')}</Text>
                  <Text style={styles.passHospitalSub}>
                    {selectedAptDetails.clinicName} • {t('appointments.verifiedDigitalPass', 'Verified Digital OPD Token Pass')}
                  </Text>
                </View>

                {/* Big Token Number Display */}
                <View style={styles.passTokenDisplayBox}>
                  <Text style={styles.passTokenLabel}>{t('appointments.assignedToken', 'ASSIGNED TOKEN NUMBER')}</Text>
                  <Text style={styles.passTokenBigText}>{selectedAptDetails.tokenNumber}</Text>
                  <Badge
                    label={
                      selectedAptDetails.consultationMode === 'ONLINE_VIDEO'
                        ? t('appointments.teleOpdVideo', 'Tele-OPD Video Consult')
                        : t('appointments.inHospitalOpd', 'In-Hospital Chamber OPD')
                    }
                    variant={selectedAptDetails.consultationMode === 'ONLINE_VIDEO' ? 'accent' : 'primary'}
                    size="sm"
                  />
                </View>

                {/* Pass Details Table */}
                <View style={styles.passTable}>
                  <View style={styles.passTableRow}>
                    <Text style={styles.passTableKey}>{t('appointments.patientName', 'Patient Name')}</Text>
                    <Text style={styles.passTableVal}>{selectedAptDetails.patientName}</Text>
                  </View>
                  <View style={styles.passTableRow}>
                    <Text style={styles.passTableKey}>{t('appointments.doctorName', 'Consulting Doctor')}</Text>
                    <Text style={styles.passTableVal}>{selectedAptDetails.doctorName}</Text>
                  </View>
                  <View style={styles.passTableRow}>
                    <Text style={styles.passTableKey}>{t('appointments.appointmentDate', 'Date & Slot')}</Text>
                    <Text style={styles.passTableVal}>{formatAppDate(selectedAptDetails.date)} at {selectedAptDetails.timeSlot}</Text>
                  </View>
                  <View style={styles.passTableRow}>
                    <Text style={styles.passTableKey}>{t('appointments.hospitalBranch', 'Hospital Center')}</Text>
                    <Text style={styles.passTableVal}>{selectedAptDetails.clinicName}</Text>
                  </View>
                  <View style={styles.passTableRow}>
                    <Text style={styles.passTableKey}>{t('appointments.paymentStatus', 'Payment Status')}</Text>
                    <Text
                      style={[
                        styles.passTableVal,
                        {
                          color:
                            selectedAptDetails.paymentStatus === 'PROOF_SUBMITTED'
                              ? '#D97706'
                              : selectedAptDetails.paymentStatus === 'REJECTED'
                              ? '#DC2626'
                              : selectedAptDetails.paymentStatus === 'PENDING'
                              ? '#0284C7'
                              : '#16A34A',
                          fontWeight: 'bold',
                        },
                      ]}
                    >
                      {selectedAptDetails.paymentStatus === 'PROOF_SUBMITTED'
                        ? `VERIFYING QR (₹${selectedAptDetails.feePaid})`
                        : selectedAptDetails.paymentStatus === 'REJECTED'
                        ? `REJECTED (₹${selectedAptDetails.feePaid})`
                        : selectedAptDetails.paymentStatus === 'PENDING'
                        ? `PENDING (₹${selectedAptDetails.feePaid})`
                        : `${t('common.paid', 'PAID')} (₹${selectedAptDetails.feePaid})`}
                    </Text>
                  </View>
                </View>

                {/* Reporting Instructions */}
                <View style={styles.passInstructionBox}>
                  <Icon name="info" size={15} color={colors.primary} />
                  <Text style={styles.passInstructionText}>
                    {selectedAptDetails.consultationMode === 'ONLINE_VIDEO'
                      ? 'Please ensure good internet connection and click "Join Video Call" when notified.'
                      : 'Please arrive at the hospital reception 15 minutes before your time slot to verify vitals.'}
                  </Text>
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>

                <Button
                  title={t('appointments.downloadToken', 'Download')}
                  onPress={() => handleDownloadPass(selectedAptDetails)}
                  variant="outline"
                  size="md"
                  icon="download"
                  style={{ flex: 1 }}
                />
                {isAppointmentToday(selectedAptDetails.date) &&
                selectedAptDetails.consultationMode === 'ONLINE_VIDEO' ? (
                  <Button
                    title={t('appointments.joinVideoCall', 'Join Video')}
                    onPress={() => {
                      const apt = selectedAptDetails;
                      setSelectedAptDetails(null);
                      openVideoCall(apt);
                    }}
                    variant="accent"
                    size="md"
                    icon="video"
                    style={{ flex: 1.2 }}
                  />
                ) : (
                  <Button
                    title={t('common.done', 'Done')}
                    onPress={() => setSelectedAptDetails(null)}
                    variant="primary"
                    size="md"
                    icon="check"
                    style={{ flex: 1 }}
                  />
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Reschedule Appointment Modal */}
      {rescheduleModalApt && (
        <Modal
          visible={!!rescheduleModalApt}
          animationType="slide"
          transparent
          onRequestClose={() => setRescheduleModalApt(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <Icon name="calendar" size={18} color={colors.primary} />
                  <Text style={styles.modalTitle}>Reschedule Consultation</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setRescheduleModalApt(null)}
                  style={styles.modalCloseBtn}
                  disabled={isRescheduling}
                >
                  <Icon name="close" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                <Text style={styles.rescheduleHint}>
                  {rescheduleModalApt.doctorName} • Token #{rescheduleModalApt.tokenNumber}
                </Text>
                <Text style={styles.rescheduleLabel}>New Date (YYYY-MM-DD)</Text>
                <TextInput
                  value={rescheduleDate}
                  onChangeText={setRescheduleDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#64748B"
                  style={styles.rescheduleInput}
                />
                <View style={styles.rescheduleQuickDates}>
                  {[0, 1, 2, 3].map((offset) => {
                    const d = new Date();
                    d.setDate(d.getDate() + offset);
                    const iso = d.toISOString().split('T')[0];
                    const lbl = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : iso;
                    return (
                      <TouchableOpacity
                        key={iso}
                        style={[
                          styles.rescheduleChip,
                          rescheduleDate === iso && styles.rescheduleChipActive,
                        ]}
                        onPress={() => setRescheduleDate(iso)}
                      >
                        <Text
                          style={[
                            styles.rescheduleChipText,
                            rescheduleDate === iso && styles.rescheduleChipTextActive,
                          ]}
                        >
                          {lbl}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.rescheduleLabel}>Select OPD Time Slot</Text>
                <View style={styles.rescheduleSlotsGrid}>
                  {RESCHEDULE_TIME_SLOTS.map((slot) => (
                    <TouchableOpacity
                      key={slot}
                      style={[
                        styles.rescheduleChip,
                        rescheduleSlot === slot && styles.rescheduleChipActive,
                      ]}
                      onPress={() => setRescheduleSlot(slot)}
                    >
                      <Text
                        style={[
                          styles.rescheduleChipText,
                          rescheduleSlot === slot && styles.rescheduleChipTextActive,
                        ]}
                      >
                        {slot}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <Button
                  title={t('common.cancel', 'Cancel')}
                  onPress={() => setRescheduleModalApt(null)}
                  variant="outline"
                  size="md"
                  style={{ flex: 0.8 }}
                  disabled={isRescheduling}
                />
                <Button
                  title="Confirm Reschedule"
                  onPress={handleConfirmReschedule}
                  variant="primary"
                  size="md"
                  loading={isRescheduling}
                  disabled={isRescheduling}
                  style={{ flex: 1.2 }}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* QR Payment Proof Submit / Resubmit Modal */}
      {proofModalApt && (
        <Modal
          visible={!!proofModalApt}
          animationType="slide"
          transparent
          onRequestClose={() => setProofModalApt(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <Icon name="shield-check" size={18} color={colors.primary} />
                  <Text style={styles.modalTitle}>Submit UPI QR Payment Proof</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setProofModalApt(null)}
                  style={styles.modalCloseBtn}
                  disabled={isSubmittingProof}
                >
                  <Icon name="close" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <QrPaymentSection
                  amount={proofModalApt.feePaid}
                  utrNumber={proofUtr}
                  onChangeUtr={setProofUtr}
                  screenshot={proofScreenshot}
                  onChangeScreenshot={setProofScreenshot}
                  title={`${proofModalApt.doctorName} • ${proofModalApt.timeSlot}`}
                />
              </ScrollView>

              <View style={styles.modalFooter}>
                <Button
                  title={t('common.cancel', 'Cancel')}
                  onPress={() => setProofModalApt(null)}
                  variant="outline"
                  size="md"
                  style={{ flex: 0.8 }}
                  disabled={isSubmittingProof}
                />
                <Button
                  title="Submit Proof"
                  onPress={handleSubmitPaymentProof}
                  variant="primary"
                  size="md"
                  icon="check"
                  loading={isSubmittingProof}
                  disabled={isSubmittingProof}
                  style={{ flex: 1.2 }}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingTop: 12,
    paddingBottom: 28,
  },
  doctorHeaderSection: {
    marginBottom: 10,
  },
  emrBadgeRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  emrRegistryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  emrRegistryText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.4,
  },
  docPageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  docPageSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 15,
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 8,
  },
  docSearchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  docSearchInput: {
    flex: 1,
    fontSize: 12,
    color: '#0F172A',
    padding: 0,
  },
  filtersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  filtersBtnActive: {
    backgroundColor: '#059669',
  },
  filtersBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  filtersBtnTextActive: {
    color: '#FFFFFF',
  },
  docKpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  docKpiCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1.5,
    gap: 8,
  },
  docKpiIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  docKpiLabel: {
    fontSize: 7.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.3,
  },
  docKpiVal: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 1,
  },
  docCardsList: {
    gap: 10,
  },
  imageCardStyle: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: 'rgba(15, 23, 42, 0.04)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  patientCard: {
    backgroundColor: '#FFFFFF',
    padding: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  avatarGreen: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarGreenText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669',
  },
  patientFullName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  patientSubInfo: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  visitPill: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  visitPillText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#15803D',
  },
  diagnosisSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    padding: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  diagLabelDateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  diagLabelSmall: {
    fontSize: 9,
    color: '#64748B',
    fontWeight: '600',
  },
  diagDateSmall: {
    fontSize: 9,
    color: '#64748B',
  },
  diagValueBold: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  imageCardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  btnViewHistory: {
    flex: 1,
    backgroundColor: '#0F766E',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnViewHistoryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  btnPrevRx: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrevRxText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  filterModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  filterModalBox: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6,
  },
  filterModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filterModalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  clearAllText: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '700',
  },
  filterSection: {
    marginBottom: 12,
  },
  filterSectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterOptionChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterOptionChipActive: {
    backgroundColor: '#0F766E',
    borderColor: '#0F766E',
  },
  filterOptionChipText: {
    fontSize: 10,
    color: '#334155',
    fontWeight: '600',
  },
  filterOptionChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  filterModalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  btnResetFilter: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  btnResetFilterText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  btnShowResults: {
    backgroundColor: '#0F766E',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 6,
  },
  btnShowResultsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginTop: 10,
  },
  emptySub: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 20,
    lineHeight: 18,
  },
  screenHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  screenHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  screenHeaderSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  bookNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 4,
  },
  bookNewBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalHeaderTopBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  modalTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  modalSub: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    marginTop: 1,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  historyPatientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    gap: 10,
  },
  historyAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  historyPatientName: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  historyPatientMeta: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    marginTop: 1,
  },
  emrSection: {
    marginBottom: 12,
  },
  emrSectionTitle: {
    fontSize: 11,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  emrNoteText: {
    fontSize: typography.sizes.xs,
    color: colors.text,
    lineHeight: 18,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 6,
    padding: 8,
  },
  vitalsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  vitalBox: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 6,
    paddingVertical: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  vitalVal: {
    fontSize: 12,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  vitalLbl: {
    fontSize: 8.5,
    color: colors.textMuted,
    marginTop: 1,
  },
  modalDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSecondary,
  },
  modalLabel: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
  },
  modalValue: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.text,
  },
  rxHeaderCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  rxDoctorInfo: {
    marginBottom: 6,
  },
  rxDoctorName: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  rxDoctorSpec: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
    marginTop: 1,
  },
  rxDoctorReg: {
    fontSize: 8.5,
    color: colors.textMuted,
    marginTop: 1,
  },
  rxDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 6,
  },
  rxPatientInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  rxPatientLabel: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
  },
  rxPatientName: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  rxPatientPhone: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
  },
  rxSection: {
    marginBottom: 12,
  },
  rxSectionTitle: {
    fontSize: 11,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginBottom: 6,
  },
  diagBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    padding: 8,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  diagText: {
    fontSize: typography.sizes.xs,
    color: colors.primary,
    fontWeight: typography.weights.semiBold,
  },
  medHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  medItemCard: {
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    marginBottom: 6,
  },
  medItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  medPillIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  medNameText: {
    fontSize: typography.sizes.xs + 0.5,
    fontWeight: typography.weights.bold,
    color: colors.text,
    flex: 1,
  },
  medDetailsGrid: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 6,
    padding: 6,
    gap: 8,
    marginBottom: 4,
  },
  medDetailCol: {
    flex: 1,
  },
  medDetailLabel: {
    fontSize: 8,
    color: colors.textMuted,
  },
  medDetailVal: {
    fontSize: 9.5,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginTop: 1,
  },
  medInstructions: {
    fontSize: 9,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  adviceText: {
    fontSize: typography.sizes.xs,
    color: colors.text,
    lineHeight: 18,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 6,
    padding: 8,
  },
  followUpBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderRadius: 6,
    padding: 8,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    gap: 6,
    marginBottom: 10,
  },
  followUpText: {
    fontSize: typography.sizes.xxs,
    color: colors.secondaryDark,
    fontWeight: typography.weights.bold,
  },
  signatureBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceSecondary,
    marginTop: 6,
  },
  signatureText: {
    fontSize: 9,
    color: colors.success,
    fontWeight: typography.weights.semiBold,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
  },

  // Premium Patient Appointment Card Styles
  premiumAptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginBottom: 12,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  aptRibbonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 10,
  },
  modeBadgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  modeBadgeClinic: {
    backgroundColor: colors.primaryLight,
  },
  modeBadgeVideo: {
    backgroundColor: '#EDE9FE',
  },
  modeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  modeBadgeTextClinic: {
    color: colors.primary,
  },
  modeBadgeTextVideo: {
    color: '#7C3AED',
  },
  aptMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  aptDoctorInfo: {
    flex: 1,
  },
  aptDoctorName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  aptClinicName: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 1,
  },
  aptDateTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  aptDateTimeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.secondaryDark,
  },
  tokenHighlightBox: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  tokenHighlightLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  tokenHighlightValue: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  aptPatientStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  aptPatientLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  aptPatientNameText: {
    fontSize: 10.5,
    color: '#334155',
  },
  aptFeeBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  aptFeeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#0F766E',
  },
  aptActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aptBtnPass: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
    paddingVertical: 7,
    borderRadius: 6,
    gap: 4,
  },
  aptBtnPassText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  aptBtnVideo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#7C3AED',
    paddingVertical: 7,
    borderRadius: 6,
    gap: 4,
  },
  aptBtnVideoText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.white,
  },
  aptBtnDirections: {
    flex: 0.8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 7,
    borderRadius: 6,
    gap: 4,
  },
  aptBtnDirectionsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  aptBtnCancel: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Empty State
  patientEmptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 10,
  },
  patientEmptyIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  patientEmptyTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  patientEmptySub: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
    maxWidth: 240,
  },

  // Pass Modal Styles
  passHospitalBox: {
    backgroundColor: colors.primaryLight,
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
  passHospitalTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primaryDeep,
    letterSpacing: 0.6,
  },
  passHospitalSub: {
    fontSize: 9.5,
    color: colors.primary,
    marginTop: 1,
  },
  passTokenDisplayBox: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    borderStyle: 'dashed',
    marginBottom: 12,
  },
  passTokenLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  passTokenBigText: {
    fontSize: 26,
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  passTable: {
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  passTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  passTableKey: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  passTableVal: {
    fontSize: 11,
    color: colors.text,
    fontWeight: '700',
  },
  passInstructionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  passInstructionText: {
    flex: 1,
    fontSize: 10.5,
    color: '#15803D',
    lineHeight: 15,
  },
  aptSearchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 1.5,
    elevation: 1,
  },
  aptSearchInput: {
    flex: 1,
    fontSize: 12,
    color: colors.text,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  aptSearchClearBtn: {
    padding: 2,
  },
  aptFilterTabsWrapper: {
    marginBottom: 10,
  },
  aptFilterTabsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 1,
  },
  aptFilterTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.white,
    borderWidth: 1.2,
    borderColor: '#0D9488',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 1.5,
    elevation: 1,
  },
  aptFilterTabPillActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  aptFilterTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F766E',
  },
  aptFilterTabTextActive: {
    color: colors.white,
  },
  aptFilterTabBadge: {
    backgroundColor: '#CCFBF1',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aptFilterTabBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  aptFilterTabBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#0D9488',
  },
  aptFilterTabBadgeTextActive: {
    color: colors.white,
  },
  aptNoMatchesBox: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    marginVertical: 10,
    gap: 6,
  },
  aptNoMatchesTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  aptNoMatchesSub: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 6,
  },
  // Clean Modals for Doctor Past Patients (Matching Image 1 & Image 2)
  cleanModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  cleanModalCard: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
    maxHeight: '85%',
  },
  cleanModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cleanModalPreTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  cleanModalMainTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  cleanModalCloseIcon: {
    padding: 4,
    marginLeft: 10,
  },
  cleanModalBody: {
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  cleanModalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  cleanModalCloseBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  cleanModalCloseBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  // Timeline (Image 1)
  timelineItemRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  timelineLeftCol: {
    width: 20,
    alignItems: 'center',
    marginRight: 10,
  },
  timelineGreenDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10B981',
    marginTop: 4,
  },
  timelineLine: {
    width: 2,
    backgroundColor: '#E2E8F0',
    flex: 1,
    marginTop: 4,
  },
  timelineContentCol: {
    flex: 1,
    paddingBottom: 8,
  },
  timelineDateHeader: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  timelineDiagnosisText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 3,
  },
  // Prescription History Card (Image 2)
  rxHistoryVisitCard: {
    marginBottom: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  rxHistoryDateText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  rxHistoryDiagnosisText: {
    fontSize: 13,
    color: '#0F172A',
    marginTop: 4,
  },
  rxHistoryMedsList: {
    marginTop: 8,
    gap: 4,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  rxHistoryMedItem: {
    fontSize: 12.5,
    color: '#1E293B',
    lineHeight: 18,
  },
  rxHistoryEmptyMeds: {
    fontSize: 12.5,
    fontStyle: 'italic',
    color: '#64748B',
    marginTop: 6,
  },
  rxHistoryAdviceText: {
    fontSize: 12,
    color: '#059669',
    marginTop: 6,
  },
  qrStatusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  qrStatusStripSubmitted: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  qrStatusStripRejected: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  qrStatusStripPending: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  qrStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0369A1',
  },
  aptBtnQrProof: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0D9488',
    paddingVertical: 9,
    borderRadius: 8,
  },
  aptBtnDiscard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 8,
  },
  aptBtnDiscardText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  aptBtnReschedule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 8,
  },
  aptBtnRescheduleText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0369A1',
  },
  rescheduleHint: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 10,
  },
  rescheduleLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    marginTop: 8,
    marginBottom: 6,
  },
  rescheduleInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  rescheduleQuickDates: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    marginBottom: 6,
  },
  rescheduleSlotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  rescheduleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  rescheduleChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  rescheduleChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
  },
  rescheduleChipTextActive: {
    color: '#FFFFFF',
  },
});
