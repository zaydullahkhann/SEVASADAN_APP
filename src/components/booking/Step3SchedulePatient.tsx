import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
} from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { PatientType } from '../../types';
import { TIME_SLOTS } from '../../data/specialties';
import { useApp } from '../../context/AppContext';
import { Icon } from '../common/Icon';
import { Badge } from '../common/Badge';
import { useTranslation } from '../../i18n';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEK_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface Step3Props {
  selectedDate: string;
  selectedTimeSlot: string;
  patientType: PatientType;
  patientName: string;
  patientPhone: string;
  patientAge: string;
  patientGender: 'Male' | 'Female' | 'Other';
  onUpdate: (field: string, value: any) => void;
}

export const Step3SchedulePatient: React.FC<Step3Props> = ({
  selectedDate,
  selectedTimeSlot,
  patientType,
  patientName,
  patientPhone,
  patientAge,
  patientGender,
  onUpdate,
}) => {
  const { t } = useTranslation();
  const { appointments } = useApp();
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());

  const currentYear = calendarMonth.getFullYear();
  const currentMonth = calendarMonth.getMonth();

  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);

  const canGoPrevMonth =
    currentYear > todayDate.getFullYear() ||
    (currentYear === todayDate.getFullYear() && currentMonth > todayDate.getMonth());

  const handlePrevMonth = () => {
    if (canGoPrevMonth) {
      setCalendarMonth(new Date(currentYear, currentMonth - 1, 1));
    }
  };

  const handleNextMonth = () => {
    setCalendarMonth(new Date(currentYear, currentMonth + 1, 1));
  };

  const padZero = (n: number) => String(n).padStart(2, '0');

  const getIsoString = (d: string) => {
    if (!d || d === 'Today') return new Date().toISOString().split('T')[0];
    if (d === 'Tomorrow') {
      const t = new Date();
      t.setDate(t.getDate() + 1);
      return t.toISOString().split('T')[0];
    }
    return d.split('T')[0];
  };

  const selectedIso = getIsoString(selectedDate);

  const bookedSlots = appointments
    .filter(
      (a) =>
        (a.date === selectedDate || (selectedDate === 'Today' && a.date?.includes('today')) || a.date?.includes(selectedIso)) &&
        (a.status === 'CONFIRMED' || a.status === 'IN_PROGRESS')
    )
    .map((a) => a.timeSlot);

  const availableSlots = TIME_SLOTS.filter((s) => !bookedSlots.includes(s));

  const handlePhoneChange = (text: string) => {
    onUpdate('patientPhone', text);
  };

  return (
    <View style={styles.container}>
      {/* 1. Date Selection Calendar */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('booking.selectDate', '1. Consultation Date')}</Text>
        <View style={styles.calendarContainer}>
          {/* Month Navigation Header */}
          <View style={styles.calendarHeaderRow}>
            <Text style={styles.calendarMonthText}>
              {MONTH_NAMES[currentMonth]} {currentYear}
            </Text>
            <View style={styles.calendarNavRow}>
              <TouchableOpacity
                onPress={handlePrevMonth}
                disabled={!canGoPrevMonth}
                style={[styles.calendarNavBtn, !canGoPrevMonth && styles.calendarNavBtnDisabled]}
                activeOpacity={0.7}
              >
                <Icon
                  name="chevron-left"
                  size={14}
                  color={canGoPrevMonth ? colors.text : '#CBD5E1'}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleNextMonth}
                style={styles.calendarNavBtn}
                activeOpacity={0.7}
              >
                <Icon name="chevron-right" size={14} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Weekday Names Header */}
          <View style={styles.calendarWeekRow}>
            {WEEK_DAYS.map((wd) => (
              <Text key={wd} style={styles.calendarWeekText}>
                {wd}
              </Text>
            ))}
          </View>

          {/* Calendar Days Grid */}
          <View style={styles.calendarDaysGrid}>
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <View key={`empty-${i}`} style={styles.calendarDayCell} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const cellDate = new Date(currentYear, currentMonth, dayNum);
              cellDate.setHours(0, 0, 0, 0);

              const isPast = cellDate < todayDate;
              const isToday = cellDate.getTime() === todayDate.getTime();
              const cellIsoString = `${currentYear}-${padZero(currentMonth + 1)}-${padZero(dayNum)}`;
              const isSelected = selectedIso === cellIsoString;

              return (
                <TouchableOpacity
                  key={`day-${dayNum}`}
                  disabled={isPast}
                  onPress={() => onUpdate('date', cellIsoString)}
                  activeOpacity={0.7}
                  style={[
                    styles.calendarDayCell,
                    isSelected && styles.calendarDayCellSelected,
                    isToday && !isSelected && styles.calendarDayCellToday,
                  ]}
                >
                  <Text
                    style={[
                      styles.calendarDayText,
                      isPast && styles.calendarDayTextPast,
                      isToday && !isSelected && styles.calendarDayTextToday,
                      isSelected && styles.calendarDayTextSelected,
                    ]}
                  >
                    {dayNum}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Selected Date Indicator Strip */}
          <View style={styles.calendarSelectedStrip}>
            <Icon name="calendar" size={13} color="#0D9488" />
            <Text style={styles.calendarSelectedText}>
              Selected:{' '}
              <Text style={{ fontWeight: '800', color: '#0F172A' }}>
                {new Date(selectedIso).toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </Text>
            </Text>
          </View>
        </View>
      </View>

      {/* 2. Time Slot Selection */}
      <View style={styles.section}>
        <View style={styles.timeHeader}>
          <Text style={styles.sectionTitle}>
            2. Available Time Slots ({availableSlots.length} Available)
          </Text>
          <Text style={styles.slotHint}>
            Selected: <Text style={styles.slotBold}>{selectedTimeSlot}</Text>
          </Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.slotsScroll}
        >
          {TIME_SLOTS.map((slot) => {
            const isSelected = selectedTimeSlot === slot;
            const isBooked = bookedSlots.includes(slot);
            return (
              <TouchableOpacity
                key={slot}
                activeOpacity={0.7}
                disabled={isBooked}
                onPress={() => onUpdate('timeSlot', slot)}
                style={[
                  styles.slotChip,
                  isSelected && styles.slotChipSelected,
                  isBooked && { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0', opacity: 0.5 },
                ]}
              >
                <Text
                  style={[
                    styles.slotText,
                    isSelected && styles.slotTextSelected,
                    isBooked && { color: '#94A3B8', textDecorationLine: 'line-through' },
                  ]}
                >
                  {slot}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 3. Patient Details */}
      <View style={styles.section}>
        <View style={styles.patientTypeRow}>
          <Text style={styles.sectionTitle}>{t('booking.step4Title', '3. Patient Information')}</Text>
          <View style={styles.typeSwitcher}>
            <TouchableOpacity
              onPress={() => onUpdate('patientType', 'NEW')}
              style={[
                styles.typeBtn,
                patientType === 'NEW' && styles.typeBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.typeBtnText,
                  patientType === 'NEW' && styles.typeBtnTextActive,
                ]}
              >
                {t('booking.newPatient', 'New')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onUpdate('patientType', 'EXISTING')}
              style={[
                styles.typeBtn,
                patientType === 'EXISTING' && styles.typeBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.typeBtnText,
                  patientType === 'EXISTING' && styles.typeBtnTextActive,
                ]}
              >
                {t('booking.followUp', 'Existing')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onUpdate('patientType', 'FOLLOW_UP')}
              style={[
                styles.typeBtn,
                patientType === 'FOLLOW_UP' && styles.typeBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.typeBtnText,
                  patientType === 'FOLLOW_UP' && styles.typeBtnTextActive,
                ]}
              >
                {t('booking.followUp', 'Follow-up')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Input Fields */}
        <View style={styles.inputGrid}>
          {/* Mobile Phone */}
          <View style={styles.fieldContainer}>
            <Text style={styles.inputLabel}>{t('booking.patientPhoneInput', 'Mobile Phone Number *')}</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.phonePrefix}>+91</Text>
              <TextInput
                value={patientPhone}
                onChangeText={handlePhoneChange}
                placeholder="10-digit mobile"
                keyboardType="phone-pad"
                maxLength={10}
                style={styles.textInput}
                placeholderTextColor="#64748B"
              />
            </View>
          </View>

          {/* Full Name */}
          <View style={styles.fieldContainer}>
            <Text style={styles.inputLabel}>{t('booking.patientNameInput', 'Patient Full Name *')}</Text>
            <TextInput
              value={patientName}
              onChangeText={(text) => onUpdate('patientName', text)}
              placeholder="e.g. Aarav Sharma"
              style={styles.simpleInput}
              placeholderTextColor="#64748B"
            />
          </View>

          {/* Age and Gender */}
          <View style={styles.splitRow}>
            <View style={[styles.fieldContainer, { flex: 0.8 }]}>
              <Text style={styles.inputLabel}>{t('booking.patientAgeInput', 'Age *')}</Text>
              <TextInput
                value={patientAge}
                onChangeText={(text) => onUpdate('patientAge', text)}
                placeholder="Years / M"
                keyboardType="numeric"
                maxLength={3}
                style={styles.simpleInput}
                placeholderTextColor="#64748B"
              />
            </View>

            <View style={[styles.fieldContainer, { flex: 1.2 }]}>
              <Text style={styles.inputLabel}>{t('booking.patientGenderInput', 'Gender *')}</Text>
              <View style={styles.genderRow}>
                {(['Male', 'Female', 'Other'] as const).map((g) => {
                  const isSelected = patientGender === g;
                  return (
                    <TouchableOpacity
                      key={g}
                      onPress={() => onUpdate('patientGender', g)}
                      style={[
                        styles.genderChip,
                        isSelected && styles.genderChipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.genderText,
                          isSelected && styles.genderTextSelected,
                        ]}
                      >
                        {g}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing.xs,
  },
  section: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: typography.sizes.sm + 1,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  dateCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: spacing.borderRadiusSm + 2,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  dateCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  dateLabel: {
    fontSize: typography.sizes.xs + 0.5,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  dateLabelSelected: {
    color: colors.primary,
  },
  dateSub: {
    fontSize: 9,
    color: colors.textMuted,
    marginTop: 2,
  },
  dateSubSelected: {
    color: colors.primaryDeep,
    fontWeight: typography.weights.medium,
  },
  timeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  slotHint: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
  },
  slotBold: {
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  slotsScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  slotChip: {
    backgroundColor: colors.white,
    borderRadius: spacing.borderRadiusSm,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  slotChipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  slotText: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    fontWeight: typography.weights.medium,
  },
  slotTextSelected: {
    color: colors.white,
    fontWeight: typography.weights.bold,
  },
  patientTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  typeSwitcher: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: spacing.borderRadiusSm,
    padding: 2,
  },
  typeBtn: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  typeBtnActive: {
    backgroundColor: colors.primary,
  },
  typeBtnText: {
    fontSize: typography.sizes.xxs,
    fontWeight: typography.weights.medium,
    color: colors.textSecondary,
  },
  typeBtnTextActive: {
    color: colors.white,
    fontWeight: typography.weights.bold,
  },
  quickFillBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: spacing.borderRadiusSm,
    padding: 6,
    marginBottom: 8,
  },
  quickFillLabel: {
    fontSize: 9,
    color: colors.secondaryDark,
    fontWeight: typography.weights.bold,
    marginBottom: 4,
  },
  quickPatientChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  quickPatientChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: '#86EFAC',
    gap: 4,
  },
  quickPatientChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  quickPatientName: {
    fontSize: typography.sizes.xxs,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  noBorderBadge: {
    backgroundColor: 'transparent',
    paddingVertical: 0,
    paddingHorizontal: 2,
  },
  inputGrid: {
    gap: 8,
  },
  fieldContainer: {
    gap: 3,
  },
  inputLabel: {
    fontSize: typography.sizes.xxs,
    fontWeight: typography.weights.bold,
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: spacing.borderRadiusSm + 2,
    paddingHorizontal: 10,
  },
  phonePrefix: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.textSecondary,
    marginRight: 6,
  },
  textInput: {
    flex: 1,
    paddingVertical: 8,
    fontSize: typography.sizes.sm,
    color: colors.text,
  },
  simpleInput: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: spacing.borderRadiusSm + 2,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: typography.sizes.sm,
    color: colors.text,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 4,
  },
  genderChip: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: spacing.borderRadiusSm,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderChipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  genderText: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    fontWeight: typography.weights.medium,
  },
  genderTextSelected: {
    color: colors.primary,
    fontWeight: typography.weights.bold,
  },

  // Interactive Calendar Styles
  calendarContainer: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 2,
    elevation: 1,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  calendarMonthText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  calendarNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calendarNavBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarNavBtnDisabled: {
    opacity: 0.4,
  },
  calendarWeekRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 6,
  },
  calendarWeekText: {
    width: '14%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  calendarDaysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDayCell: {
    width: '14.28%',
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
  },
  calendarDayCellSelected: {
    backgroundColor: '#0D9488',
    borderRadius: 18,
  },
  calendarDayCellToday: {
    borderWidth: 1.5,
    borderColor: '#0D9488',
    borderRadius: 18,
  },
  calendarDayText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  calendarDayTextPast: {
    color: '#CBD5E1',
    fontWeight: '400',
  },
  calendarDayTextToday: {
    color: '#0D9488',
    fontWeight: '800',
  },
  calendarDayTextSelected: {
    color: colors.white,
    fontWeight: '800',
  },
  calendarSelectedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
  },
  calendarSelectedText: {
    fontSize: 12,
    color: '#059669',
  },
});
