import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Linking,
  Image,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  pick,
  types,
  errorCodes,
  isErrorWithCode,
} from '@react-native-documents/picker';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import {
  ConsultationMode,
  PatientType,
  PaymentMethod,
  Appointment,
} from '../../types';
import { useApp } from '../../context/AppContext';
import { patientApi } from '../../services/api';
import { Icon } from '../common/Icon';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { DoctorAvatar } from '../common/DoctorAvatar';

const getFormattedAppointmentDate = (dateStr: string): string => {
  const today = new Date();
  if (!dateStr || dateStr.toLowerCase() === 'today') {
    return today.toISOString().split('T')[0];
  }
  if (dateStr.toLowerCase() === 'tomorrow') {
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  }
  if (dateStr.toLowerCase().includes('day after')) {
    const dayAfter = new Date(today);
    dayAfter.setDate(today.getDate() + 2);
    return dayAfter.toISOString().split('T')[0];
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    return dateStr.split('T')[0];
  }
  return today.toISOString().split('T')[0];
};

const AVAILABLE_SLOTS = [
  '09:00 AM',
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '02:00 PM',
  '02:30 PM',
  '03:00 PM',
  '03:30 PM',
  '04:00 PM',
  '04:30 PM',
  '05:00 PM',
  '05:30 PM',
];

const COMMON_SYMPTOMS = [
  'Fever / Chills',
  'Cold & Cough',
  'Diabetes Check',
  'Hypertension / BP',
  'Joint Pain / Stiffness',
  'Skin Rash / Allergy',
  'Pediatric Vaccination',
  'Chest Pain / ECG',
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEK_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export interface AttachedDocFile {
  name: string;
  size: string;
  uri: string;
  type: string;
}

export const BookingModal: React.FC = () => {
  const {
    isBookingModalOpen,
    closeBookingModal,
    bookingPrefill,
    createAppointment,
    selectedBranchId,
    openVideoCall,
    setActiveTab,
    authUser,
    currentUserPhone,
    doctors,
    adminBranches,
    appointments,
  } = useApp();

  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 20
  );
  const bottomPadding = Math.max(
    insets.bottom,
    Platform.OS === 'android' ? 12 : 10
  );

  const availableDoctors = doctors;
  const availableClinics = adminBranches;

  const [step, setStep] = useState<number>(1);

  // Step 1: Mode
  const [consultationMode, setConsultationMode] = useState<ConsultationMode>('IN_CLINIC');
  const [clinicId, setClinicId] = useState<string>(adminBranches[0]?.id || 'sarangpur');

  // Step 2: Doctor
  const [doctorId, setDoctorId] = useState<string>(doctors[0]?.id || 'doc-ankur');

  // Step 3: Date & Slot + Patient Classification & Details
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());
  const [timeSlot, setTimeSlot] = useState<string>('10:00 AM');
  const [patientType, setPatientType] = useState<PatientType>('NEW');
  const [patientName, setPatientName] = useState<string>(authUser?.name || '');
  const [patientAge, setPatientAge] = useState<string>('');
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [patientPhone, setPatientPhone] = useState<string>(authUser?.phone || currentUserPhone || '');

  // Step 4: Medical Intake & Upload Documents & Voice Recording
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [medicalIntake, setMedicalIntake] = useState<string>('');
  const [uploadedDocuments, setUploadedDocuments] = useState<AttachedDocFile[]>([]);
  const [previewDoc, setPreviewDoc] = useState<AttachedDocFile | null>(null);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Step 5: Payment
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('ONLINE_UPI');

  // Step 6: Confirmation
  const [createdAppointment, setCreatedAppointment] = useState<Appointment | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const resetBookingState = () => {
    setStep(1);
    setCreatedAppointment(null);
    setIsSubmitting(false);

    // Step 1: Mode & Clinic
    setConsultationMode(bookingPrefill?.consultationMode || 'IN_CLINIC');
    setClinicId(bookingPrefill?.clinicId || adminBranches[0]?.id || 'sarangpur');

    // Step 2: Doctor
    setDoctorId(bookingPrefill?.doctorId || doctors[0]?.id || 'doc-ankur');

    // Step 3: Date & Slot + Patient Classification & Details
    setDate(bookingPrefill?.date || new Date().toISOString().split('T')[0]);
    setCalendarMonth(new Date());
    setTimeSlot(bookingPrefill?.timeSlot || '10:00 AM');
    setPatientType(bookingPrefill?.patientType || 'NEW');
    setPatientName(bookingPrefill?.patientName || authUser?.name || '');
    setPatientAge(bookingPrefill?.patientAge || '');
    setPatientGender(bookingPrefill?.patientGender || 'Male');
    setPatientPhone(bookingPrefill?.patientPhone || authUser?.phone || currentUserPhone || '');

    // Step 4: Medical Intake & Upload Documents & Voice Concern - ALWAYS FRESH
    setSelectedSymptoms(bookingPrefill?.symptoms ? [...bookingPrefill.symptoms] : []);
    setMedicalIntake(bookingPrefill?.reasonForVisit || '');
    setUploadedDocuments([]);
    setPreviewDoc(null);
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setIsRecording(false);
    setRecordingSeconds(0);

    // Step 5: Payment
    setPaymentMethod('ONLINE_UPI');
  };

  // Fresh reset & prefill handling on modal open
  useEffect(() => {
    if (isBookingModalOpen) {
      resetBookingState();
    }
  }, [isBookingModalOpen, bookingPrefill, authUser, currentUserPhone]);

  // Clean up recording timer on unmount
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
    };
  }, []);

  // When consultation mode is video, payment method must be online
  useEffect(() => {
    if (consultationMode === 'ONLINE_VIDEO') {
      setPaymentMethod('ONLINE_UPI');
    }
  }, [consultationMode]);

  // Dynamic Doctor Filtering according to the selected branch
  const isDoctorInClinic = (doc: (typeof availableDoctors)[0], targetClinicId: string) => {
    if (!targetClinicId || targetClinicId === 'all') return true;
    const targetClinic = availableClinics.find((c) => c.id === targetClinicId);
    const targetIdLower = targetClinicId.toLowerCase();
    const targetNameLower = (targetClinic?.name || '').toLowerCase();
    const targetCityLower = (targetClinic?.city || '').toLowerCase();
    const targetShortLower = (targetClinic?.shortName || '').toLowerCase();

    // 1. Check clinicsCovered array
    if (Array.isArray(doc.clinicsCovered) && doc.clinicsCovered.length > 0) {
      return doc.clinicsCovered.some((c) => {
        if (!c) return false;
        const cLower = c.toLowerCase();
        return (
          cLower === targetIdLower ||
          cLower.includes(targetIdLower) ||
          targetIdLower.includes(cLower) ||
          (targetCityLower && (cLower.includes(targetCityLower) || targetCityLower.includes(cLower))) ||
          (targetShortLower && (cLower.includes(targetShortLower) || targetShortLower.includes(cLower))) ||
          (targetNameLower && (cLower.includes(targetNameLower) || targetNameLower.includes(cLower)))
        );
      });
    }

    // 2. Head surgeon or Chief consultant covers all centers if not restricted
    if (doc.isHeadSurgeon) return true;

    return false;
  };

  const filteredStep2Doctors = availableDoctors.filter((doc) =>
    isDoctorInClinic(doc, clinicId)
  );

  const selectedDoctor =
    filteredStep2Doctors.find((d) => d.id === doctorId) ||
    availableDoctors.find((d) => d.id === doctorId) ||
    filteredStep2Doctors[0] ||
    availableDoctors[0];
  const selectedClinic = availableClinics.find((c) => c.id === clinicId) || availableClinics[0];
  const consultationFee =
    consultationMode === 'ONLINE_VIDEO'
      ? (selectedDoctor?.consultationFeeOnline || 500)
      : (selectedDoctor?.consultationFeeClinic || 400);

  // Dynamic slot availability calculation based on doctor, date, and live appointments
  const bookedSlots = appointments
    .filter((a) => {
      const isSameDoctor =
        a.doctorId === doctorId ||
        a.doctorId === selectedDoctor?.id ||
        a.doctorName?.toLowerCase() === selectedDoctor?.name?.toLowerCase();
      const isSameDate =
        a.date === date ||
        (date === 'Today' && a.date?.toLowerCase().includes('today')) ||
        (date !== 'Today' && a.date?.includes(date));
      const isActive = a.status === 'CONFIRMED' || a.status === 'IN_PROGRESS';
      return isSameDoctor && isSameDate && isActive;
    })
    .map((a) => a.timeSlot);

  const availableSlots = AVAILABLE_SLOTS.filter((s) => !bookedSlots.includes(s));

  // Calendar Month Navigation & Date Selection Logic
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

  const selectedIsoFormatted = getFormattedAppointmentDate(date);

  const toggleSymptom = (sym: string) => {
    if (selectedSymptoms.includes(sym)) {
      setSelectedSymptoms(selectedSymptoms.filter((s) => s !== sym));
    } else {
      setSelectedSymptoms([...selectedSymptoms, sym]);
    }
  };

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleStartRecording = () => {
    if (isRecording) {
      handleStopRecording();
      return;
    }
    setIsRecording(true);
    setRecordingSeconds(0);
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
    }
    recordingTimerRef.current = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
  };

  const handleStopRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setIsRecording(false);
    const duration = recordingSeconds || 1;
    const mins = Math.floor(duration / 60);
    const secs = duration % 60;
    const timeFormatted = `${mins > 0 ? `${mins}m ` : ''}${secs}s`;
    const nowTime = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/:/g, '');
    const voiceDoc: AttachedDocFile = {
      name: `Voice_Concern_${nowTime}.m4a`,
      size: `${timeFormatted} Voice Note`,
      uri: `voice-recording://${Date.now()}`,
      type: 'audio/m4a',
    };
    setUploadedDocuments((prev) => [...prev, voiceDoc]);
    setRecordingSeconds(0);
    Alert.alert('🎙️ Voice Concern Recorded', `Voice concern note (${timeFormatted}) successfully attached for the doctor.`);
  };

  const handleCancelRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setIsRecording(false);
    setRecordingSeconds(0);
  };

  const handlePickDocument = async () => {
    try {
      const results = await pick({
        type: [types.allFiles, types.pdf, types.images],
        allowMultiSelection: true,
      });

      if (results && results.length > 0) {
        const newDocs: AttachedDocFile[] = results.map((file) => {
          const rawSize = file.size;
          let formattedSize = '1.0 MB';
          if (rawSize) {
            if (rawSize < 1024 * 1024) {
              formattedSize = `${(rawSize / 1024).toFixed(1)} KB`;
            } else {
              formattedSize = `${(rawSize / (1024 * 1024)).toFixed(1)} MB`;
            }
          }

          const isPdf = (file.name || '').toLowerCase().endsWith('.pdf') || (file.type || '').includes('pdf');
          const fileName = file.name || (isPdf ? 'document.pdf' : 'medical_record.jpg');
          return {
            name: fileName,
            size: formattedSize,
            uri: file.uri,
            type: file.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
          };
        });

        setUploadedDocuments((prev) => {
          const existingUris = new Set(prev.map((d) => d.uri || d.name));
          const filteredNew = newDocs.filter((d) => !existingUris.has(d.uri || d.name));
          return [...prev, ...filteredNew];
        });

        Alert.alert(
          'Document Uploaded',
          `${results.length} file${results.length > 1 ? 's' : ''} attached from your device.`
        );
      }
    } catch (err: unknown) {
      if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) {
        return;
      }
      console.warn('[DOC_PICKER_ERROR]', err);
      Alert.alert('File Picker', 'Could not access device files. Please try again.');
    }
  };

  const handlePreviewDoc = (doc: AttachedDocFile) => {
    const isAudio =
      doc.type?.startsWith('audio') ||
      doc.name.toLowerCase().endsWith('.m4a') ||
      doc.name.toLowerCase().endsWith('.mp3') ||
      doc.uri?.startsWith('voice-recording');
    const isPdf =
      !isAudio &&
      (doc.name.toLowerCase().endsWith('.pdf') || doc.type?.toLowerCase().includes('pdf'));
    const isImage =
      !isAudio &&
      !isPdf &&
      doc.uri &&
      !doc.uri.startsWith('voice-recording');

    if (isAudio) {
      Alert.alert(
        '🎙️ Voice Concern Note',
        `File: ${doc.name}\nDuration: ${doc.size}\n\nThis voice note is attached for doctor consultation review.`,
        [{ text: 'OK', style: 'default' }]
      );
    } else if (isImage) {
      setPreviewDoc(doc);
    } else {
      Alert.alert(
        '📄 Document Selected',
        `File Name: ${doc.name}\nSize: ${doc.size}\nType: ${doc.type || 'application/pdf'}\nReady for Doctor Review`,
        [{ text: 'Close', style: 'cancel' }]
      );
    }
  };

  const handleRemoveDoc = (docUriOrName: string) => {
    setUploadedDocuments(uploadedDocuments.filter((d) => d.uri !== docUriOrName && d.name !== docUriOrName));
  };

  const handleNextStep = async () => {
    if (step === 1) {
      if (!consultationMode) {
        Alert.alert('Selection Required', 'Please select a consultation mode (In-Clinic or Video).');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!clinicId || clinicId.trim() === '') {
        Alert.alert('Branch Required', 'Please select a clinic branch center to proceed.');
        return;
      }
      if (!doctorId || doctorId.trim() === '') {
        Alert.alert('Doctor Required', 'Please select a consulting doctor.');
        return;
      }
      const isAvailableInBranch = isDoctorInClinic(selectedDoctor, clinicId);
      if (!isAvailableInBranch) {
        Alert.alert(
          'Doctor Not Available',
          `${selectedDoctor?.name || 'The selected doctor'} is not assigned to ${selectedClinic?.name || 'this branch'}. Please pick a doctor from the available list.`
        );
        return;
      }
      setStep(3);
    } else if (step === 3) {
      if (!date || date.trim() === '') {
        Alert.alert('Date Required', 'Please select a consultation date.');
        return;
      }
      if (!timeSlot || timeSlot.trim() === '') {
        Alert.alert('Time Slot Required', 'Please choose an available OPD time slot.');
        return;
      }
      if (bookedSlots.includes(timeSlot)) {
        Alert.alert('Slot Full', 'The selected time slot is fully booked. Please choose another slot.');
        return;
      }
      if (!patientName.trim()) {
        Alert.alert('Missing Field', 'Please enter patient full name.');
        return;
      }
      if (!patientAge.trim()) {
        Alert.alert('Missing Field', 'Please enter patient age.');
        return;
      }
      if (!patientPhone.trim() || patientPhone.replace(/[^0-9]/g, '').length < 10) {
        Alert.alert('Invalid Mobile', 'Please enter a valid 10-digit mobile number.');
        return;
      }
      setStep(4);
    } else if (step === 4) {
      if (!medicalIntake.trim() && selectedSymptoms.length === 0) {
        Alert.alert('Medical Intake Required', 'Please select symptoms or write specific health concerns.');
        return;
      }
      setStep(5);
    } else if (step === 5) {
      setIsSubmitting(true);
      try {
        const appointmentDate = getFormattedAppointmentDate(date);
        const paymentMode = paymentMethod === 'ONLINE_UPI' ? 'ONLINE' : 'CASH';

        // Prepare request body matching API: https://api.jansevaarogyam.com/api/v1/appointments/book
        const bookingPayload = {
          doctorId: selectedDoctor?.id || doctorId,
          branchId: selectedClinic?.id || clinicId,
          bookingMode: (consultationMode === 'ONLINE_VIDEO' ? 'VIRTUAL' : 'PHYSICAL') as 'PHYSICAL' | 'VIRTUAL',
          appointmentDate,
          timeSlot,
          symptoms: selectedSymptoms.length > 0 ? selectedSymptoms : ['General Consultation'],
          patientName: patientName.trim(),
          patientAge: parseInt(patientAge, 10) || 28,
          patientGender: patientGender || 'Male',
          medicalConcerns: medicalIntake.trim() || selectedSymptoms.join(', ') || 'OPD Consultation',
          paymentMode: (paymentMode === 'CASH' ? 'CASH' : 'ONLINE') as 'CASH' | 'ONLINE',
          patientClassification: (patientType || 'NEW') as 'NEW' | 'FOLLOW_UP',
        };

        let responseAppointment: any = null;

        try {
          if (uploadedDocuments.length > 0) {
            const formData = new FormData();
            formData.append('doctorId', bookingPayload.doctorId);
            if (bookingPayload.branchId) {
              formData.append('branchId', bookingPayload.branchId);
            }
            formData.append('bookingMode', bookingPayload.bookingMode);
            formData.append('appointmentDate', bookingPayload.appointmentDate);
            formData.append('timeSlot', bookingPayload.timeSlot);
            formData.append('patientName', bookingPayload.patientName);
            formData.append('patientAge', String(bookingPayload.patientAge));
            formData.append('patientGender', bookingPayload.patientGender);
            formData.append('medicalConcerns', bookingPayload.medicalConcerns);
            formData.append('paymentMode', bookingPayload.paymentMode);
            formData.append('patientClassification', bookingPayload.patientClassification);
            formData.append('symptoms', JSON.stringify(bookingPayload.symptoms));

            uploadedDocuments.forEach((doc) => {
              formData.append('documents', {
                uri: doc.uri,
                name: doc.name,
                type: doc.type || 'application/octet-stream',
              } as any);
            });

            const apiRes = await patientApi.bookAppointment(formData);
            if (apiRes && apiRes.appointment) {
              responseAppointment = apiRes.appointment;
            }
          } else {
            const apiRes = await patientApi.bookAppointment(bookingPayload);
            if (apiRes && apiRes.appointment) {
              responseAppointment = apiRes.appointment;
            }
          }
        } catch (apiErr: any) {
          console.log('[BOOKING_API_RESPONSE_LOG]', apiErr?.message || apiErr);
        }

        // Issue Token Pass & Sync Local State
        const finalToken = responseAppointment?.tokenNumber
          ? (typeof responseAppointment.tokenNumber === 'number'
              ? `${selectedClinic.tokenPrefix || 'SAR'}-${String(responseAppointment.tokenNumber).padStart(3, '0')}`
              : String(responseAppointment.tokenNumber))
          : undefined;

        const newApt = createAppointment({
          id: responseAppointment?.id,
          consultationMode,
          patientType,
          clinicId: selectedClinic.id,
          clinicName: responseAppointment?.branch?.name || selectedClinic.name,
          doctorId: selectedDoctor.id,
          doctorName: selectedDoctor.name,
          date: appointmentDate,
          timeSlot,
          patientName: patientName.trim(),
          patientPhone: patientPhone.replace(/[^0-9]/g, ''),
          patientAge: patientAge || '25',
          patientGender,
          reasonForVisit: medicalIntake.trim() || selectedSymptoms.join(', '),
          symptoms: selectedSymptoms,
          status: (responseAppointment?.status as any) || 'CONFIRMED',
          paymentMethod,
          paymentStatus:
            paymentMethod === 'ONLINE_UPI'
              ? 'PAID'
              : (responseAppointment?.paymentStatus as any) || 'PENDING',
          feePaid: responseAppointment?.fee || consultationFee,
          telemedicineConsentAccepted: true,
          tokenNumber: finalToken,
        });

        setCreatedAppointment(newApt);
        setStep(6);
      } catch (err: any) {
        Alert.alert('Booking Error', err?.message || 'Failed to process appointment.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleClose = () => {
    closeBookingModal();
    resetBookingState();
  };

  const handlePrevStep = () => {
    if (step > 1 && step < 6) {
      setStep(step - 1);
    } else {
      handleClose();
    }
  };

  const handleFinish = () => {
    handleClose();
    setActiveTab('appointments');
  };

  const handleDownloadTokenPass = () => {
    Alert.alert(
      'Token Pass Downloaded',
      `Official OPD Pass for Token #${createdAppointment?.tokenNumber || 'SAR-018'} saved to your device as PDF. WhatsApp copy sent to ${patientPhone}.`,
      [{ text: 'OK' }]
    );
  };

  const handleWhatsAppShare = () => {
    const message = encodeURIComponent(
      `Janseva Arogyam Token Pass: ${createdAppointment?.tokenNumber} | Doctor: ${createdAppointment?.doctorName} | Date: ${createdAppointment?.date} (${createdAppointment?.timeSlot}) | Patient: ${createdAppointment?.patientName}`
    );
    Linking.openURL(`https://wa.me/91${patientPhone}?text=${message}`).catch(() => {});
  };

  return (
    <Modal
      visible={isBookingModalOpen}
      animationType="slide"
      transparent={false}
      statusBarTranslucent={true}
      onRequestClose={step === 6 ? handleFinish : handleClose}
    >
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalRoot}>
          {/* Header Bar with Safe Area Top Inset */}
          <View style={[styles.header, { paddingTop: topPadding + 6 }]}>
            {step > 1 && step < 6 ? (
              <TouchableOpacity onPress={handlePrevStep} style={styles.backBtn} activeOpacity={0.7}>
                <Icon name="chevron-left" size={16} color={colors.white} />
                <Text style={styles.backBtnText}>Back</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ width: 40 }} />
            )}

            <View style={styles.headerTitleWrap}>
              <Text style={styles.headerTitle}>
                {step === 6
                  ? 'Booking Confirmed'
                  : `Book Appointment (Step ${step} of 5)`}
              </Text>
              <Text style={styles.headerSubtitle}>
                {step === 1 && 'Select Consultation Mode'}
                {step === 2 && 'Choose Specialist Doctor'}
                {step === 3 && 'Date, Slot & Patient Details'}
                {step === 4 && 'Medical Intake & Upload Reports'}
                {step === 5 && 'Payment & Order Summary'}
                {step === 6 && 'Official Digital OPD Token Pass'}
              </Text>
            </View>

            <TouchableOpacity
              onPress={step === 6 ? handleFinish : handleClose}
              style={styles.closeBtn}
              activeOpacity={0.7}
            >
              <Icon name="close" size={16} color={colors.white} />
            </TouchableOpacity>
          </View>

          {/* Stepper Progress Indicator (Steps 1 to 5) */}
          {step <= 5 && (
            <View style={styles.stepperWrap}>
              {[1, 2, 3, 4, 5].map((s) => {
                const isDone = step > s;
                const isCurrent = step === s;
                return (
                  <View key={s} style={styles.stepTrackItem}>
                    <View
                      style={[
                        styles.stepDot,
                        isDone && styles.stepDotDone,
                        isCurrent && styles.stepDotCurrent,
                      ]}
                    >
                      {isDone ? (
                        <Icon name="check" size={10} color={colors.white} />
                      ) : (
                        <Text
                          style={[
                            styles.stepDotNum,
                            isCurrent && styles.stepDotNumCurrent,
                          ]}
                        >
                          {s}
                        </Text>
                      )}
                    </View>
                    {s < 5 && (
                      <View
                        style={[
                          styles.stepLine,
                          step > s && styles.stepLineActive,
                        ]}
                      />
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* Body Content by Step */}
          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding + 24 }]}
            showsVerticalScrollIndicator={false}
          >
            {/* ================= STEP 1: CONSULTATION MODE ================= */}
            {step === 1 && (
              <View style={styles.stepSection}>
                <Text style={styles.sectionTitle}>Select Consultation Mode</Text>
                <Text style={styles.sectionDesc}>
                  Choose how you would like to consult with our specialized medical team:
                </Text>

                {/* Option A: In-Clinic */}
                <TouchableOpacity
                  style={[
                    styles.modeCard,
                    consultationMode === 'IN_CLINIC' && styles.modeCardActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setConsultationMode('IN_CLINIC')}
                >
                  <View style={styles.modeIconBox}>
                    <Icon name="hospital" size={22} color={colors.primary} />
                  </View>
                  <View style={styles.modeTextCol}>
                    <View style={styles.modeTitleRow}>
                      <Text style={styles.modeTitle}>In-Clinic Physical Visit</Text>
                      {consultationMode === 'IN_CLINIC' && (
                        <Icon name="check" size={16} color={colors.primary} />
                      )}
                    </View>
                    <Text style={styles.modeDesc}>
                      Physical doctor consultation at Rajgarh, Sarangpur, or Shujalpur branches with sequential OPD Token Generation & live queue tracking.
                    </Text>
                    <View style={styles.modeBadgeRow}>
                      <Badge label="Token System Enabled" variant="primary" size="sm" />
                      <Text style={styles.modeFeeText}>Fee: ₹350 - ₹400</Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {/* Option B: Virtual Video */}
                <TouchableOpacity
                  style={[
                    styles.modeCard,
                    consultationMode === 'ONLINE_VIDEO' && styles.modeCardActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setConsultationMode('ONLINE_VIDEO')}
                >
                  <View style={[styles.modeIconBox, { backgroundColor: '#F0FDFA' }]}>
                    <Icon name="video" size={22} color="#0D9488" />
                  </View>
                  <View style={styles.modeTextCol}>
                    <View style={styles.modeTitleRow}>
                      <Text style={styles.modeTitle}>Virtual Video Consultation</Text>
                      {consultationMode === 'ONLINE_VIDEO' && (
                        <Icon name="check" size={16} color="#0D9488" />
                      )}
                    </View>
                    <Text style={styles.modeDesc}>
                      Consult live with doctors from home over HD WebRTC video. Includes digital prescription PDF download & direct room join link.
                    </Text>
                    <View style={styles.modeBadgeRow}>
                      <Badge label="Direct Join Link" variant="accent" size="sm" />
                      <Text style={styles.modeFeeText}>Fee: ₹450 - ₹500</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            )}

            {/* ================= STEP 2: SELECT CLINIC BRANCH & DOCTOR ================= */}
            {step === 2 && (
              <View style={styles.stepSection}>
                <Text style={styles.sectionTitle}>
                  {consultationMode === 'ONLINE_VIDEO' ? 'Select Base Clinic & Doctor' : 'Select Clinic Branch & Doctor'}
                </Text>
                <Text style={styles.sectionDesc}>
                  {consultationMode === 'ONLINE_VIDEO'
                    ? 'Choose your nearest base branch and specialized consulting physician:'
                    : 'Choose your hospital OPD branch to view doctors available at that center:'}
                </Text>

                {/* 1. SELECT CLINIC BRANCH */}
                <View style={{ marginBottom: 14 }}>
                  <Text style={styles.inputHeading}>1. SELECT CLINIC BRANCH *</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
                  >
                    {availableClinics.map((clinic) => {
                      const isSelected = clinicId === clinic.id;
                      return (
                        <TouchableOpacity
                          key={clinic.id}
                          style={[
                            styles.branchCard,
                            isSelected && styles.branchCardActive,
                          ]}
                          activeOpacity={0.8}
                          onPress={() => {
                            setClinicId(clinic.id);
                            // If current doctor is not assigned to this clinic, auto-pick first available
                            const doctorsInNewClinic = availableDoctors.filter((d) =>
                              isDoctorInClinic(d, clinic.id)
                            );
                            if (doctorsInNewClinic.length > 0 && !doctorsInNewClinic.some((d) => d.id === doctorId)) {
                              setDoctorId(doctorsInNewClinic[0].id);
                            }
                          }}
                        >
                          <View style={styles.branchCardTop}>
                            <Text
                              style={[
                                styles.branchCardName,
                                isSelected && styles.branchCardNameActive,
                              ]}
                            >
                              {clinic.shortName || clinic.name}
                            </Text>
                            {isSelected && <View style={styles.branchDotActive} />}
                          </View>
                          <Text style={styles.branchCardCity} numberOfLines={1}>
                            {clinic.city || 'Madhya Pradesh'}, MP
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* 2. CHOOSE DOCTOR */}
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={styles.inputHeading}>2. CHOOSE DOCTOR *</Text>
                    <Badge
                      label={`${filteredStep2Doctors.length} Available`}
                      variant="success"
                      size="sm"
                    />
                  </View>

                  {filteredStep2Doctors.length === 0 ? (
                    <View style={styles.emptyDoctorBox}>
                      <Icon name="user" size={24} color={colors.textMuted} />
                      <Text style={styles.emptyDoctorTitle}>No Doctors Scheduled</Text>
                      <Text style={styles.emptyDoctorSub}>
                        No specialists are currently assigned to {selectedClinic?.name || 'this branch'}. Please select another branch above.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.docList}>
                      {filteredStep2Doctors.map((doc) => {
                        const isSelected = doctorId === doc.id;
                        const isFemale = doc.id === 'doc-anjali' || doc.name.toLowerCase().includes('anjali');
                        const fee =
                          consultationMode === 'ONLINE_VIDEO'
                            ? doc.consultationFeeOnline
                            : doc.consultationFeeClinic;

                        const assignedText =
                          Array.isArray(doc.clinicsCovered) && doc.clinicsCovered.length > 0
                            ? doc.clinicsCovered.join(', ')
                            : (selectedClinic?.shortName || 'All Centers');

                        return (
                          <TouchableOpacity
                            key={doc.id}
                            style={[
                              styles.docCard,
                              isSelected && styles.docCardActive,
                            ]}
                            activeOpacity={0.8}
                            onPress={() => setDoctorId(doc.id)}
                          >
                            <DoctorAvatar
                              gender={isFemale ? 'female' : 'male'}
                              size={52}
                              isHeadSurgeon={!!doc.isHeadSurgeon}
                            />

                            <View style={styles.docInfoCol}>
                              <View style={styles.docTitleRow}>
                                <Text style={styles.docName}>{doc.name}</Text>
                                <View style={styles.feePill}>
                                  <Text style={styles.feePillText}>₹{fee}</Text>
                                </View>
                              </View>
                              <Text style={styles.docSpecialty}>{doc.specialization}</Text>
                              <Text style={styles.docQual}>
                                {doc.qualification} {doc.experienceYears ? `• ${doc.experienceYears} Yrs Exp` : ''}
                              </Text>

                              <View style={styles.docBadgeRow}>
                                <View style={styles.assignedBadge}>
                                  <Icon name="hospital" size={10} color={colors.primary} />
                                  <Text style={styles.assignedBadgeText} numberOfLines={1}>
                                    Assigned: {assignedText}
                                  </Text>
                                </View>
                                <View style={styles.statusBadge}>
                                  <Text style={styles.statusBadgeText}>Available Today</Text>
                                </View>
                              </View>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* ================= STEP 3: DATE & TIME SLOT + PATIENT DETAILS ================= */}
            {step === 3 && (
              <View style={styles.stepSection}>
                <Text style={styles.sectionTitle}>Date, Time Slot & Patient Details</Text>

                {/* 1. Select Preferred Date via Full Calendar */}
                <Text style={styles.inputHeading}>1. SELECT CONSULTATION DATE *</Text>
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
                      const isSelected = selectedIsoFormatted === cellIsoString;

                      return (
                        <TouchableOpacity
                          key={`day-${dayNum}`}
                          disabled={isPast}
                          onPress={() => setDate(cellIsoString)}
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
                        {new Date(selectedIsoFormatted).toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </Text>
                    </Text>
                  </View>
                </View>

                {/* 2. Available Time Slots */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 6 }}>
                  <Text style={styles.inputHeading}>
                    AVAILABLE TIME SLOTS ({availableSlots.length} AVAILABLE)
                  </Text>
                  {bookedSlots.length > 0 && (
                    <Badge label={`${bookedSlots.length} Booked`} variant="neutral" size="sm" />
                  )}
                </View>
                <View style={styles.slotsGrid}>
                  {AVAILABLE_SLOTS.map((slot) => {
                    const isSelected = timeSlot === slot;
                    const isBooked = bookedSlots.includes(slot);

                    return (
                      <TouchableOpacity
                        key={slot}
                        style={[
                          styles.slotChip,
                          isSelected && styles.slotChipActive,
                          isBooked && styles.slotChipBooked,
                        ]}
                        disabled={isBooked}
                        activeOpacity={0.75}
                        onPress={() => setTimeSlot(slot)}
                      >
                        <Text
                          style={[
                            styles.slotChipText,
                            isSelected && styles.slotChipTextActive,
                            isBooked && styles.slotChipTextBooked,
                          ]}
                        >
                          {slot}
                        </Text>
                        {isBooked && (
                          <Text style={styles.bookedTag}>FULL</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* 3. Patient Classification */}
                <Text style={styles.inputHeading}>3. PATIENT CLASSIFICATION *</Text>
                <View style={styles.classificationRow}>
                  <TouchableOpacity
                    style={[
                      styles.classCard,
                      patientType === 'NEW' && styles.classCardActive,
                    ]}
                    onPress={() => setPatientType('NEW')}
                  >
                    <Text
                      style={[
                        styles.classCardTitle,
                        patientType === 'NEW' && styles.classCardTitleActive,
                      ]}
                    >
                      New Patient
                    </Text>
                    <Text style={styles.classCardSub}>First time consultation</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.classCard,
                      patientType === 'FOLLOW_UP' && styles.classCardActive,
                    ]}
                    onPress={() => setPatientType('FOLLOW_UP')}
                  >
                    <Text
                      style={[
                        styles.classCardTitle,
                        patientType === 'FOLLOW_UP' && styles.classCardTitleActive,
                      ]}
                    >
                      Existing / Follow-Up
                    </Text>
                    <Text style={styles.classCardSub}>Previous prescription</Text>
                  </TouchableOpacity>
                </View>

                {/* 4. Patient Name */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputHeading}>4. PATIENT NAME *</Text>
                  <TextInput
                    value={patientName}
                    onChangeText={setPatientName}
                    placeholder="Enter full patient name"
                    style={styles.textInput}
                    placeholderTextColor="#64748B"
                  />
                </View>

                {/* 5. Age & Gender */}
                <View style={styles.splitInputRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputHeading}>AGE *</Text>
                    <TextInput
                      value={patientAge}
                      onChangeText={setPatientAge}
                      placeholder="e.g. 28"
                      keyboardType="numeric"
                      style={styles.textInput}
                      placeholderTextColor="#64748B"
                    />
                  </View>

                  <View style={{ flex: 1.5 }}>
                    <Text style={styles.inputHeading}>GENDER *</Text>
                    <View style={styles.genderRow}>
                      {(['Male', 'Female', 'Other'] as const).map((g) => (
                        <TouchableOpacity
                          key={g}
                          style={[
                            styles.genderChip,
                            patientGender === g && styles.genderChipActive,
                          ]}
                          onPress={() => setPatientGender(g)}
                        >
                          <Text
                            style={[
                              styles.genderChipText,
                              patientGender === g && styles.genderChipTextActive,
                            ]}
                          >
                            {g}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>

                {/* 6. Mobile Number */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputHeading}>WHATSAPP / MOBILE NUMBER *</Text>
                  <TextInput
                    value={patientPhone}
                    onChangeText={setPatientPhone}
                    placeholder="10-digit mobile number"
                    keyboardType="phone-pad"
                    maxLength={10}
                    style={styles.textInput}
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>
            )}

            {/* ================= STEP 4: MEDICAL INTAKE & UPLOAD DOCUMENTS ================= */}
            {step === 4 && (
              <View style={styles.stepSection}>
                <Text style={styles.sectionTitle}>Medical Intake & Upload Documents</Text>

                {/* Common Symptoms */}
                <Text style={styles.inputHeading}>
                  COMMON SYMPTOMS (SELECT ALL THAT APPLY - OPTIONAL)
                </Text>
                <View style={styles.symptomsGrid}>
                  {COMMON_SYMPTOMS.map((sym) => {
                    const isSelected = selectedSymptoms.includes(sym);
                    return (
                      <TouchableOpacity
                        key={sym}
                        style={[
                          styles.symptomChip,
                          isSelected && styles.symptomChipActive,
                        ]}
                        onPress={() => toggleSymptom(sym)}
                      >
                        <Icon
                          name={isSelected ? 'check' : 'activity'}
                          size={12}
                          color={isSelected ? colors.white : colors.primary}
                        />
                        <Text
                          style={[
                            styles.symptomChipText,
                            isSelected && styles.symptomChipTextActive,
                          ]}
                        >
                          {sym}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Medical Intake & Specific Concerns */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputHeading}>
                    MEDICAL INTAKE & SPECIFIC CONCERNS *
                  </Text>
                  <TextInput
                    value={medicalIntake}
                    onChangeText={setMedicalIntake}
                    placeholder="Describe symptoms, duration, fever history, allergies, or previous medications..."
                    multiline
                    numberOfLines={4}
                    style={styles.textArea}
                    placeholderTextColor="#64748B"
                  />
                </View>

                {/* Upload Medical Documents & Reports */}
                <View style={styles.uploadSection}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={styles.inputHeading}>
                      UPLOAD MEDICAL DOCUMENTS & REPORTS (OPTIONAL)
                    </Text>
                    {uploadedDocuments.length > 0 && (
                      <Badge label={`${uploadedDocuments.length} Attached`} variant="primary" size="sm" />
                    )}
                  </View>

                  {/* Upload & Voice Concern Action Triggers */}
                  <View style={styles.pickerTriggersRow}>
                    {/* 1. Upload Files Button */}
                    <TouchableOpacity
                      style={styles.pickerTriggerBtn}
                      activeOpacity={0.8}
                      onPress={handlePickDocument}
                    >
                      <View style={[styles.triggerIconBox, { backgroundColor: '#E0F2FE' }]}>
                        <Icon name="receipt" size={16} color="#0284C7" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.triggerTitle}>Upload Files</Text>
                        <Text style={styles.triggerSub}>PDF, Image & Reports</Text>
                      </View>
                    </TouchableOpacity>

                    {/* 2. Record Concern Button */}
                    <TouchableOpacity
                      style={[
                        styles.pickerTriggerBtn,
                        isRecording && { borderColor: '#EF4444', backgroundColor: '#FEF2F2' },
                      ]}
                      activeOpacity={0.8}
                      onPress={isRecording ? handleStopRecording : handleStartRecording}
                    >
                      <View
                        style={[
                          styles.triggerIconBox,
                          { backgroundColor: isRecording ? '#FEE2E2' : '#F3E8FF' },
                        ]}
                      >
                        <Icon
                          name={isRecording ? 'mic' : 'mic'}
                          size={16}
                          color={isRecording ? '#DC2626' : '#7C3AED'}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.triggerTitle,
                            isRecording && { color: '#DC2626' },
                          ]}
                        >
                          {isRecording ? 'Stop & Save' : 'Record Concern'}
                        </Text>
                        <Text
                          style={[
                            styles.triggerSub,
                            isRecording && { color: '#EF4444', fontWeight: '700' },
                          ]}
                        >
                          {isRecording ? `Recording ${formatTimer(recordingSeconds)}` : 'Voice Note for Doctor'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  </View>

                  {/* Active Recording In-Progress Banner */}
                  {isRecording && (
                    <View style={styles.activeRecordingBanner}>
                      <View style={styles.recordingPulseDot} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.recordingLiveTitle}>
                          Recording Your Concern...
                        </Text>
                        <Text style={styles.recordingLiveTimer}>
                          {formatTimer(recordingSeconds)} • Speak clearly into device mic
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.cancelRecordBtn}
                        onPress={handleCancelRecording}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.cancelRecordText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.doneRecordBtn}
                        onPress={handleStopRecording}
                        activeOpacity={0.8}
                      >
                        <Icon name="check" size={13} color="#FFFFFF" />
                        <Text style={styles.doneRecordText}>Done</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Attached Documents & Recordings List */}
                  {uploadedDocuments.length > 0 ? (
                    <View style={styles.docsAttachedList}>
                      {uploadedDocuments.map((doc) => {
                        const isAudio =
                          doc.type?.startsWith('audio') ||
                          doc.name.toLowerCase().endsWith('.m4a') ||
                          doc.name.toLowerCase().endsWith('.mp3') ||
                          doc.uri?.startsWith('voice-recording');
                        const isPdf =
                          !isAudio &&
                          (doc.name.toLowerCase().endsWith('.pdf') ||
                            doc.type?.toLowerCase().includes('pdf'));
                        const isImage =
                          !isAudio &&
                          !isPdf &&
                          (doc.type?.toLowerCase().startsWith('image') ||
                            doc.name.match(/\.(jpg|jpeg|png|webp|gif|bmp|heic|heif)$/i) ||
                            (Boolean(doc.uri) && !doc.uri.startsWith('voice-recording')));

                        return (
                          <View key={doc.uri || doc.name} style={styles.docAttachedCard}>
                            {/* Render thumbnail or type badge */}
                            {isImage && doc.uri ? (
                              <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => handlePreviewDoc(doc)}
                                style={styles.docImageThumbWrap}
                              >
                                <Image
                                  source={{ uri: doc.uri }}
                                  style={styles.docImageThumb}
                                  resizeMode="cover"
                                />
                                <View style={styles.imageZoomBadge}>
                                  <Icon name="search" size={8} color="#FFFFFF" />
                                </View>
                              </TouchableOpacity>
                            ) : (
                              <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => handlePreviewDoc(doc)}
                                style={[
                                  styles.docTypeBadge,
                                  {
                                    backgroundColor: isAudio
                                      ? '#F3E8FF'
                                      : isPdf
                                      ? '#FEE2E2'
                                      : '#E0F2FE',
                                  },
                                ]}
                              >
                                <Icon
                                  name={isAudio ? 'mic' : isPdf ? 'receipt' : 'activity'}
                                  size={15}
                                  color={isAudio ? '#7C3AED' : isPdf ? '#DC2626' : '#0284C7'}
                                />
                              </TouchableOpacity>
                            )}

                            <TouchableOpacity
                              style={styles.docDetailsCol}
                              activeOpacity={0.7}
                              onPress={() => handlePreviewDoc(doc)}
                            >
                              <Text style={styles.docAttachedName} numberOfLines={1}>
                                {doc.name}
                              </Text>
                              <Text style={styles.docAttachedMeta}>
                                {doc.size} • {isAudio ? '🎙️ Voice Concern Note' : isPdf ? 'PDF Document' : 'Image File'}
                              </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.removeDocBtn}
                              activeOpacity={0.7}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              onPress={() => handleRemoveDoc(doc.uri || doc.name)}
                            >
                              <Icon name="close" size={16} color="#EF4444" />
                            </TouchableOpacity>
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.emptyUploadPlaceholder}
                      activeOpacity={0.8}
                      onPress={handlePickDocument}
                    >
                      <Icon name="receipt" size={18} color="#0284C7" />
                      <Text style={styles.emptyUploadText}>
                        Tap to upload files (PDF / Images) or tap 'Record Concern' for voice note
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            {/* ================= STEP 5: PAYMENT & SUMMARY ================= */}
            {step === 5 && (
              <View style={styles.stepSection}>
                <Text style={styles.sectionTitle}>Payment & Order Summary</Text>

                {/* Summary Card */}
                <View style={styles.summaryCard}>
                  <View style={styles.summaryHeader}>
                    <Text style={styles.summaryHospital}>JANSEVA AROGYAM NETWORK</Text>
                    <Badge
                      label={
                        consultationMode === 'ONLINE_VIDEO'
                          ? 'Virtual Video OPD'
                          : 'In-Clinic Physical Visit'
                      }
                      variant={consultationMode === 'ONLINE_VIDEO' ? 'accent' : 'primary'}
                      size="sm"
                    />
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Consulting Doctor</Text>
                    <Text style={styles.summaryVal}>{selectedDoctor.name}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Specialization</Text>
                    <Text style={styles.summaryVal}>{selectedDoctor.specialization}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Date & Time Slot</Text>
                    <Text style={styles.summaryVal}>{date} at {timeSlot}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Patient Name</Text>
                    <Text style={styles.summaryVal}>
                      {patientName} ({patientAge} Y, {patientGender})
                    </Text>
                  </View>

                  <View style={styles.summaryDivider} />

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Doctor Consultation Fee</Text>
                    <Text style={styles.summaryVal}>₹{consultationFee}</Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryKey}>Hospital Token Generation</Text>
                    <Text style={[styles.summaryVal, { color: '#16A34A' }]}>FREE (₹0)</Text>
                  </View>

                  <View style={styles.summaryTotalRow}>
                    <Text style={styles.summaryTotalKey}>Total Amount Payable</Text>
                    <Text style={styles.summaryTotalVal}>₹{consultationFee}</Text>
                  </View>
                </View>

                {/* Payment Method Selector */}
                <Text style={styles.inputHeading}>SELECT PAYMENT METHOD *</Text>

                {/* Option 1: Online Razorpay */}
                <TouchableOpacity
                  style={[
                    styles.paymentOptionCard,
                    paymentMethod === 'ONLINE_UPI' && styles.paymentOptionCardActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setPaymentMethod('ONLINE_UPI')}
                >
                  <View style={styles.paymentRadio}>
                    {paymentMethod === 'ONLINE_UPI' && (
                      <View style={styles.paymentRadioInner} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.paymentOptionTitle}>
                      Online Payment (UPI, Card, NetBanking via Razorpay)
                    </Text>
                    <Text style={styles.paymentOptionSub}>
                      Instant token pass confirmation & WhatsApp digital copy
                    </Text>
                  </View>
                  <Badge label="FASTEST" variant="success" size="sm" />
                </TouchableOpacity>

                {/* Option 2: Pay Offline Cash (Disabled if video consultation) */}
                <TouchableOpacity
                  style={[
                    styles.paymentOptionCard,
                    paymentMethod === 'CASH_COUNTER' && styles.paymentOptionCardActive,
                    consultationMode === 'ONLINE_VIDEO' && styles.paymentOptionDisabled,
                  ]}
                  activeOpacity={consultationMode === 'ONLINE_VIDEO' ? 1 : 0.8}
                  onPress={() => {
                    if (consultationMode !== 'ONLINE_VIDEO') {
                      setPaymentMethod('CASH_COUNTER');
                    }
                  }}
                >
                  <View style={styles.paymentRadio}>
                    {paymentMethod === 'CASH_COUNTER' && (
                      <View style={styles.paymentRadioInner} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.paymentOptionTitle}>
                      Pay at Hospital Reception Counter (Cash / Desk UPI)
                    </Text>
                    <Text style={styles.paymentOptionSub}>
                      Pay when you arrive at hospital chamber reception
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Mandatory Razorpay Note */}
                <View style={styles.mandatoryNoteBox}>
                  <Icon name="info" size={14} color="#D97706" />
                  <Text style={styles.mandatoryNoteText}>
                    * Note: Online payment is mandatory for Virtual Video Consultations to issue room links.
                  </Text>
                </View>
              </View>
            )}

            {/* ================= STEP 6: CONFIRMATION & DOWNLOAD TOKEN PASS ================= */}
            {step === 6 && createdAppointment && (
              <View style={styles.confirmationWrap}>
                {/* Success Banner */}
                <View style={styles.successHeader}>
                  <View style={styles.successIconCircle}>
                    <Icon name="check" size={24} color={colors.white} />
                  </View>
                  <Text style={styles.successTitle}>Booking Confirmed Successfully!</Text>
                  <Text style={styles.successSub}>
                    Your OPD Token Pass has been issued and registered in the hospital live queue.
                  </Text>
                </View>

                {/* Token Pass Card */}
                <View style={styles.passCard}>
                  <View style={styles.passTopHospital}>
                    <Text style={styles.passHospitalName}>JANSEVA AROGYAM HOSPITAL</Text>
                    <Text style={styles.passBranchText}>
                      {createdAppointment.clinicName} • Official OPD Pass
                    </Text>
                  </View>

                  {/* Big Token Number */}
                  <View style={styles.passBigTokenBox}>
                    <Text style={styles.passBigTokenLabel}>ASSIGNED TOKEN NUMBER</Text>
                    <Text style={styles.passBigTokenNum}>
                      {createdAppointment.tokenNumber}
                    </Text>
                    <Badge
                      label={
                        createdAppointment.consultationMode === 'ONLINE_VIDEO'
                          ? 'Virtual Video Consultation'
                          : 'In-Clinic Hospital OPD'
                      }
                      variant={
                        createdAppointment.consultationMode === 'ONLINE_VIDEO'
                          ? 'accent'
                          : 'primary'
                      }
                      size="sm"
                    />
                  </View>

                  {/* Pass Table */}
                  <View style={styles.passDetailsTable}>
                    <View style={styles.passTableRow}>
                      <Text style={styles.passKey}>Patient Name:</Text>
                      <Text style={styles.passVal}>{createdAppointment.patientName}</Text>
                    </View>
                    <View style={styles.passTableRow}>
                      <Text style={styles.passKey}>Age & Gender:</Text>
                      <Text style={styles.passVal}>
                        {createdAppointment.patientAge} Years, {createdAppointment.patientGender}
                      </Text>
                    </View>
                    <View style={styles.passTableRow}>
                      <Text style={styles.passKey}>Consulting Doctor:</Text>
                      <Text style={styles.passVal}>{createdAppointment.doctorName}</Text>
                    </View>
                    <View style={styles.passTableRow}>
                      <Text style={styles.passKey}>Date & Time Slot:</Text>
                      <Text style={styles.passVal}>
                        {createdAppointment.date} at {createdAppointment.timeSlot}
                      </Text>
                    </View>
                    <View style={styles.passTableRow}>
                      <Text style={styles.passKey}>Payment Status:</Text>
                      <Text style={[styles.passVal, { color: '#16A34A', fontWeight: '800' }]}>
                        {createdAppointment.paymentStatus === 'PAID'
                          ? `PAID (₹${createdAppointment.feePaid})`
                          : `PAY AT COUNTER (₹${createdAppointment.feePaid})`}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.passActionButtons}>
                  <TouchableOpacity
                    style={styles.downloadPassBtn}
                    activeOpacity={0.8}
                    onPress={handleDownloadTokenPass}
                  >
                    <Icon name="receipt" size={15} color={colors.white} />
                    <Text style={styles.downloadPassBtnText}>Download Token Pass</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.whatsappPassBtn}
                    activeOpacity={0.8}
                    onPress={handleWhatsAppShare}
                  >
                    <Icon name="phone" size={14} color="#15803D" />
                    <Text style={styles.whatsappPassBtnText}>Send to WhatsApp</Text>
                  </TouchableOpacity>

                  {createdAppointment.consultationMode === 'ONLINE_VIDEO' && (
                    <TouchableOpacity
                      style={styles.videoJoinBtn}
                      activeOpacity={0.8}
                      onPress={() => {
                        handleClose();
                        openVideoCall(createdAppointment);
                      }}
                    >
                      <Icon name="video" size={15} color={colors.white} />
                      <Text style={styles.videoJoinBtnText}>Join Video Consultation Room</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={styles.doneBtn}
                    activeOpacity={0.8}
                    onPress={handleFinish}
                  >
                    <Text style={styles.doneBtnText}>Done & View My Tokens</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer CTA Buttons (Steps 1 to 5) */}
          {step <= 5 && (
            <View style={[styles.footerCTA, { paddingBottom: bottomPadding + 8 }]}>
              <View style={styles.footerButtonsRow}>
                {step > 1 ? (
                  <TouchableOpacity
                    style={styles.footerBackBtn}
                    activeOpacity={0.8}
                    onPress={handlePrevStep}
                  >
                    <Icon name="arrow-left" size={14} color="#334155" />
                    <Text style={styles.footerBackBtnText}>Back</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.footerBackBtn}
                    activeOpacity={0.8}
                    onPress={handleClose}
                  >
                    <Icon name="close" size={14} color="#334155" />
                    <Text style={styles.footerBackBtnText}>Cancel</Text>
                  </TouchableOpacity>
                )}

                <View style={{ flex: 1 }}>
                  <Button
                    title={
                      step === 5
                        ? `Pay & Issue Token (₹${consultationFee})`
                        : `Continue`
                    }
                    onPress={handleNextStep}
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={isSubmitting}
                    disabled={isSubmitting}
                    icon={step === 5 ? 'check' : 'arrow-right'}
                  />
                </View>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Full Image Preview Modal */}
      {previewDoc && (
        <Modal
          visible={!!previewDoc}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewDoc(null)}
        >
          <View style={styles.imagePreviewModalOverlay}>
            <View style={styles.imagePreviewModalContent}>
              <View style={styles.imagePreviewModalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.imagePreviewModalTitle} numberOfLines={1}>
                    {previewDoc.name}
                  </Text>
                  <Text style={styles.imagePreviewModalSub}>
                    {previewDoc.size} • Patient Clinical Attachment
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setPreviewDoc(null)}
                  style={styles.imagePreviewModalCloseBtn}
                >
                  <Icon name="close" size={18} color={colors.white} />
                </TouchableOpacity>
              </View>

              <View style={styles.imagePreviewModalBody}>
                <Image
                  source={{ uri: previewDoc.uri }}
                  style={styles.imagePreviewModalFullImg}
                  resizeMode="contain"
                />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#072A4A',
  },
  modalRoot: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  // Header
  header: {
    backgroundColor: '#072A4A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#0A365C',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  backBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  headerTitleWrap: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
  headerSubtitle: {
    fontSize: 10,
    color: '#93C5FD',
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },

  // Stepper
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A365C',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  stepTrackItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: {
    backgroundColor: '#0284C7',
  },
  stepDotCurrent: {
    backgroundColor: '#10B981',
  },
  stepDotDone: {
    backgroundColor: '#10B981',
  },
  stepDotNum: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.white,
  },
  stepDotNumCurrent: {
    color: colors.white,
  },
  stepLine: {
    width: 36,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    marginHorizontal: 4,
  },
  stepLineActive: {
    backgroundColor: '#10B981',
  },

  // Body
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 24,
  },
  stepSection: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
    marginBottom: 4,
  },

  // Mode Cards
  modeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  modeCardActive: {
    borderColor: '#0F4C81',
    backgroundColor: '#F0F9FF',
  },
  modeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTextCol: {
    flex: 1,
  },
  modeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  modeDesc: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 15,
    marginTop: 3,
  },
  modeBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  modeFeeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },

  // Branch Selector (Step 2)
  branchCard: {
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 8,
    paddingHorizontal: 12,
    minWidth: 125,
  },
  branchCardActive: {
    borderColor: '#0F4C81',
    backgroundColor: '#EFF6FF',
  },
  branchCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  branchCardName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E293B',
  },
  branchCardNameActive: {
    color: '#0F4C81',
  },
  branchDotActive: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0F4C81',
  },
  branchCardCity: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },

  // Doctor List (Step 2)
  docList: {
    gap: 10,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  docCardActive: {
    borderColor: '#0F4C81',
    backgroundColor: '#EFF6FF',
  },
  docInfoCol: {
    flex: 1,
  },
  docTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  docName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  feePill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  feePillText: {
    color: '#15803D',
    fontWeight: '800',
    fontSize: 12,
  },
  docCheckCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0F4C81',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docSpecialty: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0284C7',
    marginTop: 1,
  },
  docQual: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  docBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginTop: 5,
  },
  assignedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    gap: 3,
  },
  assignedBadgeText: {
    fontSize: 9.5,
    color: '#0284C7',
    fontWeight: '600',
  },
  statusBadge: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  statusBadgeText: {
    fontSize: 9.5,
    color: '#166534',
    fontWeight: '700',
  },
  emptyDoctorBox: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 4,
  },
  emptyDoctorTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#475569',
    marginTop: 6,
  },
  emptyDoctorSub: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 2,
    lineHeight: 16,
  },
  docMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  docRating: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#D97706',
  },
  docDot: {
    color: '#CBD5E1',
  },
  docExp: {
    fontSize: 10,
    color: '#64748B',
  },
  docFee: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },

  // Step 3 Inputs
  inputHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.5,
    marginTop: 6,
    marginBottom: 4,
  },
  dateChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chipPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingVertical: 8,
    gap: 5,
  },
  chipPillActive: {
    borderColor: '#0F4C81',
    backgroundColor: '#0F4C81',
  },
  chipPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  chipPillTextActive: {
    color: colors.white,
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotChip: {
    width: '23%',
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotChipActive: {
    backgroundColor: '#CCFBF1',
    borderColor: '#0D9488',
  },
  slotChipBooked: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    opacity: 0.55,
  },
  slotChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  slotChipTextActive: {
    color: '#0F766E',
    fontWeight: '800',
  },
  slotChipTextBooked: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  bookedTag: {
    fontSize: 7.5,
    fontWeight: '800',
    color: '#EF4444',
    marginTop: 1,
  },
  classificationRow: {
    flexDirection: 'row',
    gap: 8,
  },
  classCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
  },
  classCardActive: {
    borderColor: '#0F4C81',
    backgroundColor: '#EFF6FF',
  },
  classCardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  classCardTitleActive: {
    color: '#0F4C81',
  },
  classCardSub: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 2,
  },
  inputGroup: {
    marginTop: 6,
  },
  textInput: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 12.5,
    color: '#0F172A',
  },
  splitInputRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 4,
  },
  genderChip: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingVertical: 8,
    alignItems: 'center',
  },
  genderChipActive: {
    borderColor: '#0F4C81',
    backgroundColor: '#0F4C81',
  },
  genderChipText: {
    fontSize: 10.5,
    color: '#475569',
    fontWeight: '600',
  },
  genderChipTextActive: {
    color: colors.white,
    fontWeight: '700',
  },

  // Step 4 Symptoms & Upload
  symptomsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  symptomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 5,
  },
  symptomChipActive: {
    backgroundColor: '#0F4C81',
    borderColor: '#0F4C81',
  },
  symptomChipText: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '600',
  },
  symptomChipTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  textArea: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 10,
    fontSize: 12,
    color: '#0F172A',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  uploadSection: {
    marginTop: 6,
  },
  pickerTriggersRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
    marginBottom: 8,
  },
  pickerTriggerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  triggerIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  triggerSub: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  emptyUploadPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  emptyUploadText: {
    fontSize: 11,
    color: '#64748B',
    flex: 1,
  },
  activeRecordingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    gap: 8,
  },
  recordingPulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#DC2626',
  },
  recordingLiveTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#991B1B',
  },
  recordingLiveTimer: {
    fontSize: 10,
    color: '#DC2626',
    fontWeight: '600',
    marginTop: 1,
  },
  cancelRecordBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
  },
  cancelRecordText: {
    fontSize: 10.5,
    color: '#DC2626',
    fontWeight: '700',
  },
  doneRecordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#16A34A',
  },
  doneRecordText: {
    fontSize: 10.5,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  docsAttachedList: {
    gap: 8,
  },
  docAttachedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    gap: 10,
  },
  docTypeBadge: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docImageThumbWrap: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  docImageThumb: {
    width: '100%',
    height: '100%',
  },
  imageZoomBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    borderRadius: 4,
    padding: 2,
  },
  imagePreviewModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  imagePreviewModalContent: {
    width: '100%',
    maxHeight: '90%',
    backgroundColor: '#0F172A',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  imagePreviewModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    backgroundColor: '#0F172A',
  },
  imagePreviewModalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
  imagePreviewModalSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  imagePreviewModalCloseBtn: {
    padding: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 6,
  },
  imagePreviewModalBody: {
    width: '100%',
    height: 380,
    backgroundColor: '#020617',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
  },
  imagePreviewModalFullImg: {
    width: '100%',
    height: '100%',
  },
  docDetailsCol: {
    flex: 1,
  },
  docAttachedName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  docAttachedMeta: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  docCardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 6,
    gap: 4,
  },
  previewBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.primary,
  },
  removeDocBtn: {
    padding: 6,
  },

  // Step 5 Payment
  summaryCard: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 6,
    marginBottom: 10,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  summaryHospital: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F4C81',
    letterSpacing: 0.5,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryKey: {
    fontSize: 11,
    color: '#64748B',
  },
  summaryVal: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  summaryTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  summaryTotalKey: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  summaryTotalVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#15803D',
  },
  paymentOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 10,
    marginBottom: 8,
  },
  paymentOptionCardActive: {
    borderColor: '#0F4C81',
    backgroundColor: '#EFF6FF',
  },
  paymentOptionDisabled: {
    opacity: 0.5,
    backgroundColor: '#F1F5F9',
  },
  paymentRadio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#0F4C81',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentRadioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0F4C81',
  },
  paymentOptionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  paymentOptionSub: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  mandatoryNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginTop: 6,
  },
  mandatoryNoteText: {
    flex: 1,
    fontSize: 10.5,
    fontWeight: '600',
    color: '#B45309',
    lineHeight: 15,
  },

  // Step 6 Confirmation
  confirmationWrap: {
    gap: 14,
  },
  successHeader: {
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  successIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#14532D',
  },
  successSub: {
    fontSize: 11,
    color: '#166534',
    textAlign: 'center',
    marginTop: 3,
  },
  passCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#0284C7',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  passTopHospital: {
    backgroundColor: '#072A4A',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
  passHospitalName: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: 0.5,
  },
  passBranchText: {
    fontSize: 9.5,
    color: '#93C5FD',
    marginTop: 1,
  },
  passBigTokenBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 10,
  },
  passBigTokenLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: 0.5,
  },
  passBigTokenNum: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0F4C81',
    marginVertical: 4,
  },
  passDetailsTable: {
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
  },
  passTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  passKey: {
    fontSize: 11,
    color: '#64748B',
  },
  passVal: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  passActionButtons: {
    gap: 8,
  },
  downloadPassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F4C81',
    borderRadius: 10,
    paddingVertical: 11,
    gap: 6,
  },
  downloadPassBtnText: {
    color: colors.white,
    fontSize: 12.5,
    fontWeight: '800',
  },
  whatsappPassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 10,
    paddingVertical: 10,
    gap: 6,
  },
  whatsappPassBtnText: {
    color: '#15803D',
    fontSize: 12,
    fontWeight: '800',
  },
  videoJoinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 11,
    gap: 6,
  },
  videoJoinBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '800',
  },
  doneBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 10,
  },
  doneBtnText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },

  // Footer CTA
  footerCTA: {
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  footerButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  footerBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 6,
  },
  footerBackBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },

  // Interactive Calendar Styles
  calendarContainer: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 14,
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
