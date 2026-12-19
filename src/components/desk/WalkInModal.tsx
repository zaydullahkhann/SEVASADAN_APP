import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n';
import { CLINICS } from '../../data/clinics';
import { DOCTORS } from '../../data/doctors';
import { Icon } from '../common/Icon';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { staffApi } from '../../services/api';

const getWalkInOpdSlot = (): string => {
  const now = new Date();
  let totalMinutes = now.getHours() * 60 + now.getMinutes();
  if (totalMinutes < 6 * 60 || totalMinutes > 23 * 60) {
    return '10:00 AM';
  }
  let hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours < 10 ? `0${hours}` : `${hours}`}:${minutes < 10 ? `0${minutes}` : `${minutes}`} ${meridiem}`;
};

const getTodayIsoDate = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const WalkInModal: React.FC = () => {
  const { t } = useTranslation();
  const {
    isWalkInModalOpen,
    closeWalkInModal,
    createAppointment,
    queueStatuses,
    adminBranches,
    doctors,
    lookupPatientByPhone,
  } = useApp();

  const availableClinics = adminBranches && adminBranches.length > 0 ? adminBranches : CLINICS;
  const availableDoctors = doctors && doctors.length > 0 ? doctors : DOCTORS;

  const [clinicId, setClinicId] = useState<string>(availableClinics[0]?.id || 'sarangpur');
  const [doctorId, setDoctorId] = useState<string>(availableDoctors[0]?.id || 'doc-ankur');
  const [phone, setPhone] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [age, setAge] = useState<string>('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [reason, setReason] = useState<string>('Walk-in General Checkup');
  const [cashCollected, setCashCollected] = useState<boolean>(true);
  const [walkInPaymentMode, setWalkInPaymentMode] = useState<'CASH' | 'QR'>('CASH');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const selectedClinic = availableClinics.find((c) => c.id === clinicId) || availableClinics[0];
  const selectedDoctor = availableDoctors.find((d) => d.id === doctorId) || availableDoctors[0];
  const currentQueue = queueStatuses[clinicId];

  const handlePhoneLookup = (text: string) => {
    setPhone(text);
    const found = lookupPatientByPhone(text);
    if (found) {
      setName(found.name);
      setAge(found.age || '');
      setGender((found.gender as any) || 'Male');
    }
  };

  const handleIssueToken = async () => {
    if (!name.trim()) {
      Alert.alert(t('common.missingField', 'Missing Field'), t('auth.missingNameMsg', 'Please enter your full name.'));
      return;
    }
    if (!phone.trim() || phone.length < 10) {
      Alert.alert(t('common.missingField', 'Missing Field'), t('auth.invalidMobileMsg', 'Please enter a valid 10-digit mobile number.'));
      return;
    }

    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      Alert.alert(t('common.missingField', 'Missing Field'), t('auth.invalidMobileMsg', 'Please enter a valid 10-digit mobile number.'));
      return;
    }

    const todayDate = getTodayIsoDate();
    const slotTime = getWalkInOpdSlot();
    const parsedAge = parseInt(age.replace(/[^0-9]/g, ''), 10);
    const safeAge = Number.isFinite(parsedAge) && parsedAge >= 1 && parsedAge <= 100 ? parsedAge : 25;

    setIsSubmitting(true);
    try {
      const serverRes = await staffApi.bookWalkIn({
        phone: cleanPhone,
        name: name.trim(),
        age: safeAge,
        gender,
        medicalConcerns: reason.trim() || 'Walk-in OPD Consultation',
        doctorId: selectedDoctor.id,
        branchId: selectedClinic.id,
        appointmentDate: todayDate,
        timeSlot: slotTime,
        fee: selectedDoctor.consultationFeeClinic,
        paymentMode: walkInPaymentMode,
      });

      const serverApt = (serverRes as any)?.appointment || (serverRes as any)?.data?.appointment || serverRes;
      const serverTokenStr = serverApt?.tokenNumber
        ? `${selectedClinic.tokenPrefix || 'OPD'}-${String(serverApt.tokenNumber).padStart(3, '0')}`
        : undefined;

      const apt = createAppointment({
        id: serverApt?.id,
        tokenNumber: serverTokenStr,
        consultationMode: 'IN_CLINIC',
        patientType: 'NEW',
        clinicId: selectedClinic.id,
        clinicName: selectedClinic.name,
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.name,
        date: todayDate,
        timeSlot: serverApt?.timeSlot || slotTime,
        patientName: name.trim(),
        patientPhone: cleanPhone,
        patientAge: String(safeAge),
        patientGender: gender,
        reasonForVisit: reason.trim() || 'Walk-in OPD Consultation',
        symptoms: ['Walk-in OPD Entry'],
        status: serverApt?.status || 'CONFIRMED',
        paymentMethod: walkInPaymentMode === 'QR' ? 'QR' : 'CASH_COUNTER',
        paymentStatus: walkInPaymentMode === 'QR' ? 'VERIFIED' : (cashCollected ? 'VERIFIED' : 'PENDING'),
        feePaid: selectedDoctor.consultationFeeClinic,
        telemedicineConsentAccepted: true,
        isWalkIn: true,
      });

      Alert.alert(
        t('walkIn.tokenAllotted', 'Walk-In Token Allotted!'),
        `Token #${apt.tokenNumber} printed for ${apt.patientName}.\nBranch: ${selectedClinic.shortName || selectedClinic.name}\nPosition in Queue: #${apt.tokenIndex}`,
        [{ text: t('common.done', 'OK'), onPress: closeWalkInModal }]
      );
    } catch (err: any) {
      Alert.alert(t('common.status', 'Error'), err?.message || 'Failed to issue walk-in token.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={isWalkInModalOpen}
      animationType="fade"
      transparent={true}
      onRequestClose={closeWalkInModal}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.deskIconBox}>
                <Icon name="token" size={16} color={colors.white} />
              </View>
              <View>
                <Text style={styles.headerTitle}>{t('walkIn.modalTitle', 'Walk-In Token Desk')}</Text>
                <Text style={styles.headerSubtitle}>
                  {t('walkIn.modalSub', 'Reception & OPD Counter Quick Entry')}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={closeWalkInModal} style={styles.closeBtn}>
              <Icon name="close" size={14} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={{ paddingBottom: 16 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Live Queue Banner */}
            <View style={styles.queueBanner}>
              <View style={styles.queueItem}>
                <Text style={styles.queueLabel}>{t('desk.inConsultation', 'Current Serving')}</Text>
                <Text style={styles.queueVal}>
                  {currentQueue?.currentServingToken || 'SAR-001'}
                </Text>
              </View>
              <View style={styles.queueDivider} />
              <View style={styles.queueItem}>
                <Text style={styles.queueLabel}>{t('walkIn.nextAvailable', 'Next Available')}</Text>
                <Text style={styles.queueValNext}>
                  {selectedClinic.tokenPrefix}-
                  {String((currentQueue?.totalIssuedToday || 1) + 1).padStart(3, '0')}
                </Text>
              </View>
            </View>

            {/* Branch Selector */}
            <Text style={styles.fieldLabel}>{t('walkIn.selectBranch', 'Select Clinic Counter')}</Text>
            <View style={styles.chipsRow}>
              {availableClinics.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => setClinicId(c.id)}
                  style={[
                    styles.chip,
                    clinicId === c.id && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      clinicId === c.id && styles.chipTextActive,
                    ]}
                  >
                    {c.shortName || c.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Doctor Selector */}
            <Text style={[styles.fieldLabel, { marginTop: 10 }]}>{t('walkIn.selectDoctor', 'Assigning Doctor')}</Text>
            <View style={styles.chipsRow}>
              {availableDoctors.map((d) => (
                <TouchableOpacity
                  key={d.id}
                  onPress={() => setDoctorId(d.id)}
                  style={[
                    styles.chip,
                    doctorId === d.id && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      doctorId === d.id && styles.chipTextActive,
                    ]}
                  >
                    {d.name.split(' ')[1] || d.name} (₹{d.consultationFeeClinic})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Patient Lookup by Phone */}
            <Text style={[styles.fieldLabel, { marginTop: 10 }]}>
              {t('walkIn.patientLookup', 'Patient Mobile (Auto-Lookup) *')}
            </Text>
            <TextInput
              value={phone}
              onChangeText={handlePhoneLookup}
              placeholder={t('booking.patientPhoneInput', 'Enter 10-digit mobile')}
              keyboardType="phone-pad"
              maxLength={10}
              style={styles.input}
              placeholderTextColor="#64748B"
            />

            {/* Patient Name */}
            <Text style={[styles.fieldLabel, { marginTop: 8 }]}>{t('walkIn.patientName', 'Patient Name *')}</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('booking.patientNameInput', 'e.g. Ramesh Kumar')}
              style={styles.input}
              placeholderTextColor="#64748B"
            />

            {/* Age & Gender */}
            <View style={styles.splitRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>{t('walkIn.patientAge', 'Age')}</Text>
                <TextInput
                  value={age}
                  onChangeText={setAge}
                  placeholder={t('common.years', 'Age')}
                  keyboardType="numeric"
                  style={styles.input}
                  placeholderTextColor="#64748B"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>{t('walkIn.patientGender', 'Gender')}</Text>
                <View style={styles.genderRow}>
                  {(['Male', 'Female'] as const).map((g) => (
                    <TouchableOpacity
                      key={g}
                      onPress={() => setGender(g)}
                      style={[
                        styles.genderBtn,
                        gender === g && styles.genderBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.genderBtnText,
                          gender === g && styles.genderBtnTextActive,
                        ]}
                      >
                        {g === 'Male' ? t('common.male', 'Male') : t('common.female', 'Female')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {/* Visit Reason */}
            <Text style={[styles.fieldLabel, { marginTop: 8 }]}>{t('walkIn.reasonForVisit', 'Reason for Visit')}</Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder={t('booking.reasonInput', 'e.g. Fever, wound dressing, child health check')}
              style={styles.input}
              placeholderTextColor="#64748B"
            />

            {/* Payment Mode at Desk */}
            <Text style={[styles.fieldLabel, { marginTop: 10 }]}>
              {t('walkIn.paymentMode', 'Payment Mode at Counter')}
            </Text>
            <View style={styles.chipsRow}>
              {(['CASH', 'QR'] as const).map((pm) => (
                <TouchableOpacity
                  key={pm}
                  onPress={() => {
                    setWalkInPaymentMode(pm);
                    if (pm === 'QR') setCashCollected(true);
                  }}
                  style={[styles.chip, walkInPaymentMode === pm && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      walkInPaymentMode === pm && styles.chipTextActive,
                    ]}
                  >
                    {pm === 'CASH' ? 'Cash at Counter' : 'Desk QR / UPI'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Cash Collection Check */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setCashCollected(!cashCollected)}
              style={styles.cashToggleRow}
            >
              <View style={[styles.checkbox, cashCollected && styles.checkboxActive]}>
                {cashCollected && <Icon name="check" size={11} color={colors.white} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cashTitle}>
                  {walkInPaymentMode === 'QR'
                    ? 'QR / UPI Fee Verified at Desk'
                    : t('walkIn.cashCollectedCheckbox', 'Cash Fee Collected at Counter')}{' '}
                  (₹{selectedDoctor.consultationFeeClinic})
                </Text>
                <Text style={styles.cashSub}>
                  {t('walkIn.recordTx', 'Record transaction & issue printed slip')}
                </Text>
              </View>
              <Badge
                label={cashCollected ? t('common.paid', 'PAID') : t('common.pending', 'DUE')}
                variant={cashCollected ? 'success' : 'danger'}
                size="sm"
              />
            </TouchableOpacity>
          </ScrollView>

          {/* Footer Actions */}
          <View style={styles.footer}>
            <Button
              title={t('common.cancel', 'Cancel')}
              onPress={closeWalkInModal}
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              style={{ flex: 1 }}
            />
            <Button
              title={isSubmitting ? t('common.loading', 'Generating...') : t('walkIn.issueTokenBtn', 'Generate Token Now')}
              onPress={handleIssueToken}
              variant="secondary"
              size="sm"
              icon="token"
              loading={isSubmitting}
              disabled={isSubmitting}
              style={{ flex: 1.5 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    padding: spacing.screenPaddingHorizontal,
  },
  container: {
    backgroundColor: colors.white,
    borderRadius: spacing.borderRadiusMd,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    backgroundColor: colors.primaryDark,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deskIconBox: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: typography.sizes.sm + 1,
    fontWeight: typography.weights.bold,
    color: colors.white,
  },
  headerSubtitle: {
    fontSize: typography.sizes.xxs,
    color: colors.primaryLight,
  },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: {
    padding: 10,
  },
  queueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: spacing.borderRadiusSm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  queueItem: {
    flex: 1,
    alignItems: 'center',
  },
  queueLabel: {
    fontSize: 8.5,
    color: colors.textMuted,
    fontWeight: typography.weights.bold,
    textTransform: 'uppercase',
  },
  queueVal: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  queueValNext: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.secondaryDark,
  },
  queueDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.border,
  },
  fieldLabel: {
    fontSize: typography.sizes.xxs,
    fontWeight: typography.weights.bold,
    color: colors.textSecondary,
    marginBottom: 3,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  chip: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: spacing.borderRadiusSm,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: typography.sizes.xxs + 0.5,
    color: colors.textSecondary,
    fontWeight: typography.weights.medium,
  },
  chipTextActive: {
    color: colors.white,
    fontWeight: typography.weights.bold,
  },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: spacing.borderRadiusSm,
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontSize: typography.sizes.xs + 0.5,
    color: colors.text,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 4,
  },
  genderBtn: {
    flex: 1,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: spacing.borderRadiusSm,
    alignItems: 'center',
  },
  genderBtnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  genderBtnText: {
    fontSize: typography.sizes.xxs + 1,
    color: colors.textSecondary,
  },
  genderBtnTextActive: {
    color: colors.primary,
    fontWeight: typography.weights.bold,
  },
  cashToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: spacing.borderRadiusSm,
    padding: 8,
    marginTop: 10,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.secondaryDark,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: {
    backgroundColor: colors.secondary,
  },
  cashTitle: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  cashSub: {
    fontSize: 9,
    color: colors.textMuted,
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    padding: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.white,
  },
});
