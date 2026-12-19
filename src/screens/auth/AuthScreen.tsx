import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Linking,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Modal,
} from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { Icon, IconName } from '../../components/common/Icon';
import { HospitalLogo } from '../../components/common/HospitalLogo';
import { authApi } from '../../services/api';
import {
  PhoneAuthConfirmation,
  sendPhoneOtp,
  confirmPhoneOtp,
  subscribeToFirebaseAutoVerify,
  signOutFirebase,
} from '../../services/firebasePhoneAuth';
import { useTranslation } from '../../i18n';

const DR_ANKUR_PHOTO = require('../../images/Dr_Ankur-BFB1qY0S.webp');
const PATIENT_NAME_REGEX = /^[\p{L}\s.-]+$/u;

export interface AuthScreenProps {
  onBackToAbout?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onBackToAbout }) => {
  const {
    login,
    loginPatientWithFirebaseToken,
    registerPatientWithFirebaseToken,
  } = useApp();
  const { t, toggleLanguage, isHindi } = useTranslation();

  const [selectedRole, setSelectedRole] = useState<UserRole>('PATIENT');
  const [patientTab, setPatientTab] = useState<'LOGIN' | 'REGISTER'>('REGISTER');

  // Loading states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState<boolean>(false);

  // Staff/Doctor/Admin Forgot & Reset Password modal
  const [isForgotModalOpen, setIsForgotModalOpen] = useState<boolean>(false);
  const [forgotStep, setForgotStep] = useState<'EMAIL' | 'RESET'>('EMAIL');
  const [forgotEmail, setForgotEmail] = useState<string>('');
  const [resetToken, setResetToken] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [isForgotSubmitting, setIsForgotSubmitting] = useState<boolean>(false);

  // Patient Firebase Phone OTP state
  const [loginPhone, setLoginPhone] = useState<string>('');
  const [regName, setRegName] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');

  const [otpConfirmation, setOtpConfirmation] = useState<PhoneAuthConfirmation | null>(null);
  const [otpCode, setOtpCode] = useState<string>('');
  const [otpPhoneSentTo, setOtpPhoneSentTo] = useState<string>('');
  const [resendSeconds, setResendSeconds] = useState<number>(0);

  const autoVerifyUnsubRef = useRef<(() => void) | null>(null);
  const autoVerifiedHandledRef = useRef<boolean>(false);

  // Staff / Doctor / Admin inputs
  const [staffEmail, setStaffEmail] = useState<string>('');
  const [staffPassword, setStaffPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Resend countdown timer
  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setTimeout(() => {
      setResendSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  // Cleanup auto-verify listener on unmount
  useEffect(() => {
    return () => {
      if (autoVerifyUnsubRef.current) {
        autoVerifyUnsubRef.current();
        autoVerifyUnsubRef.current = null;
      }
    };
  }, []);

  const resetOtpFlow = () => {
    if (autoVerifyUnsubRef.current) {
      autoVerifyUnsubRef.current();
      autoVerifyUnsubRef.current = null;
    }
    autoVerifiedHandledRef.current = false;
    setOtpConfirmation(null);
    setOtpCode('');
    setOtpPhoneSentTo('');
    setResendSeconds(0);
    signOutFirebase().catch(() => {});
  };

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    setPatientTab('REGISTER');
    setLoginPhone('');
    setRegName('');
    setRegPhone('');
    resetOtpFlow();
  };

  const handlePatientTabChange = (tab: 'LOGIN' | 'REGISTER') => {
    setPatientTab(tab);
    resetOtpFlow();
  };

  const completeBackendOtpAuth = async (
    mode: 'LOGIN' | 'REGISTER',
    cleanPhone: string,
    idToken: string,
    nameForRegister?: string
  ) => {
    if (mode === 'REGISTER') {
      const cleanName = (nameForRegister || regName).trim();
      const res = await registerPatientWithFirebaseToken(cleanName, cleanPhone, idToken);
      if (res?.success) {
        resetOtpFlow();
        Alert.alert(
          t('auth.accountCreatedSuccess', 'Account Created! 🎉'),
          isHindi
            ? `जनसेवा आरोग्यम में आपका स्वागत है, ${cleanName}!`
            : `Welcome to Janseva Arogyam, ${cleanName}! Your mobile number is verified.`
        );
      }
    } else {
      const ok = await loginPatientWithFirebaseToken(cleanPhone, idToken);
      if (ok) {
        resetOtpFlow();
      }
    }
  };

  /**
   * Step 1: Check Backend Eligibility & Send Firebase Phone OTP
   */
  const handleSendPatientOtp = async () => {
    const mode = patientTab;
    const rawPhone = mode === 'REGISTER' ? regPhone : loginPhone;
    const cleanPhone = rawPhone.replace(/\D/g, '').slice(-10);

    if (mode === 'REGISTER') {
      const trimmedName = regName.trim();
      if (trimmedName.length < 4 || trimmedName.length > 100) {
        Alert.alert(
          t('auth.missingName', 'Invalid Name'),
          t('auth.nameLengthMsg', 'Full name must be between 4 and 100 characters.')
        );
        return;
      }
      if (!PATIENT_NAME_REGEX.test(trimmedName)) {
        Alert.alert(
          t('auth.missingName', 'Invalid Name'),
          t('auth.nameCharsMsg', 'Full name may only contain letters, spaces, dots, and hyphens.')
        );
        return;
      }
    }

    if (!cleanPhone || cleanPhone.length !== 10) {
      Alert.alert(
        t('auth.invalidMobile', 'Invalid Mobile Number'),
        t('auth.invalidMobileMsg', 'Please enter a valid 10-digit mobile number.')
      );
      return;
    }

    setIsLoading(true);
    try {
      // 1. Pre-OTP eligibility check on backend
      await authApi.checkPatientEligibility(cleanPhone, mode);

      // 2. Send 6-digit SMS OTP via Firebase Phone Auth
      const confirmation = await sendPhoneOtp(cleanPhone);

      setOtpConfirmation(confirmation);
      setOtpPhoneSentTo(cleanPhone);
      setOtpCode('');
      setResendSeconds(30);
      autoVerifiedHandledRef.current = false;

      // Subscribe to Android instant/auto SMS verification
      if (autoVerifyUnsubRef.current) {
        autoVerifyUnsubRef.current();
      }
      const capturedName = regName.trim();
      autoVerifyUnsubRef.current = subscribeToFirebaseAutoVerify(cleanPhone, async (idToken) => {
        if (autoVerifiedHandledRef.current) return;
        autoVerifiedHandledRef.current = true;
        setIsVerifyingOtp(true);
        try {
          await completeBackendOtpAuth(mode, cleanPhone, idToken, capturedName);
        } finally {
          setIsVerifyingOtp(false);
        }
      });
    } catch (err: any) {
      const status = err?.statusCode;
      const msg = err?.message || 'Unable to send OTP. Please try again.';

      if (mode === 'LOGIN' && status === 404) {
        Alert.alert(
          t('auth.accountNotFound', 'Account Not Found'),
          msg,
          [
            { text: t('common.cancel', 'Cancel'), style: 'cancel' },
            {
              text: t('auth.createAccount', 'Create Account'),
              onPress: () => {
                setRegPhone(cleanPhone);
                handlePatientTabChange('REGISTER');
              },
            },
          ]
        );
      } else if (mode === 'REGISTER' && status === 409) {
        Alert.alert(
          t('auth.alreadyRegistered', 'Already Registered'),
          msg,
          [
            { text: t('common.cancel', 'Cancel'), style: 'cancel' },
            {
              text: t('auth.login', 'Login'),
              onPress: () => {
                setLoginPhone(cleanPhone);
                handlePatientTabChange('LOGIN');
              },
            },
          ]
        );
      } else {
        Alert.alert(t('auth.otpSendFailed', 'OTP Failed'), msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Step 2: Confirm 6-Digit Firebase OTP & Exchange ID Token with Backend
   */
  const handleVerifyPatientOtp = async () => {
    if (!otpConfirmation) {
      Alert.alert('Session Expired', 'Please request a new OTP.');
      return;
    }

    const cleanOtp = otpCode.replace(/\D/g, '').trim();
    if (cleanOtp.length !== 6) {
      Alert.alert(
        t('auth.invalidOtp', 'Invalid OTP'),
        t('auth.invalidOtpMsg', 'Please enter the 6-digit OTP sent to your mobile number.')
      );
      return;
    }

    setIsVerifyingOtp(true);
    autoVerifiedHandledRef.current = true;
    try {
      const { idToken } = await confirmPhoneOtp(otpConfirmation, cleanOtp);
      await completeBackendOtpAuth(patientTab, otpPhoneSentTo, idToken, regName.trim());
    } catch (err: any) {
      autoVerifiedHandledRef.current = false;
      Alert.alert(
        t('auth.otpVerifyFailed', 'Verification Failed'),
        err?.message || 'Unable to verify OTP. Please try again.'
      );
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  /**
   * Sign In for Doctor, Desk Staff, and Admin (Email + Password)
   */
  const handleStaffLogin = async () => {
    const email = staffEmail.trim();
    const password = staffPassword.trim();

    if (!email) {
      Alert.alert(t('auth.missingEmail', 'Missing Email'), t('auth.missingEmailMsg', 'Please enter your official registered email address.'));
      return;
    }
    if (!password) {
      Alert.alert(t('auth.missingPassword', 'Missing Password'), t('auth.missingPasswordMsg', 'Please enter your account password.'));
      return;
    }

    setIsLoading(true);
    try {
      await login(email, password, selectedRole);
    } catch (err: any) {
      Alert.alert(t('auth.loginError', 'Login Error'), err.message || 'Unable to sign in. Please verify credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCallHelpline = () => {
    const helpline = '18007382723';
    Linking.openURL(`tel:${helpline}`).catch(() => {
      Alert.alert(
        t('auth.emergencyHelplineTitle', '24x7 Emergency Helpline'),
        t('auth.emergencyHelplineMsg', 'Call Toll-Free: 1800-7382-723 or +91 98260 11223')
      );
    });
  };

  const rolesConfig: {
    role: UserRole;
    label: string;
    icon: IconName;
  }[] = [
    {
      role: 'PATIENT',
      label: t('auth.patient', 'Patient'),
      icon: 'user',
    },
    {
      role: 'DOCTOR',
      label: t('auth.doctor', 'Doctor'),
      icon: 'stethoscope',
    },
    {
      role: 'FRONT_DESK',
      label: t('auth.frontDesk', 'Front Desk'),
      icon: 'token',
    },
    {
      role: 'ADMIN',
      label: t('auth.admin', 'Admin'),
      icon: 'shield',
    },
  ];

  const currentRoleMeta = rolesConfig.find((r) => r.role === selectedRole) || rolesConfig[0];

  return (
    <KeyboardAvoidingView
      style={styles.keyboardRoot}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Floating Security Pill + Language Toggle */}
        <View style={styles.topSecurityRow}>
          <View style={styles.securityBadge}>
            <View style={styles.pulseDot} />
            <Text style={styles.securityText}>{t('auth.portalSecurity', 'JANSEVA SECURE PORTAL')}</Text>
          </View>
          <TouchableOpacity
            style={styles.authLangToggleBtn}
            onPress={toggleLanguage}
            activeOpacity={0.8}
            accessibilityLabel="Switch language"
          >
            <Icon name="globe" size={11} color={colors.white} />
            <Text style={styles.authLangToggleText}>{isHindi ? 'English' : 'हिन्दी'}</Text>
          </TouchableOpacity>
        </View>

        {/* Brand Banner Hero */}
        <View style={styles.brandHero}>
          <View style={styles.logoGlowWrapper}>
            <HospitalLogo size={46} badgeBg="#FFFFFF" color={colors.primary} style={styles.logoBadge} />
          </View>
          <Text style={styles.brandName}>{t('common.appName', 'JANSEVA AROGYAM')}</Text>
          <Text style={styles.brandTag}>
            {t('auth.brandTag', 'SPECIALIST OPD HOSPITAL & CLINICAL NETWORK')}
          </Text>
          <View style={styles.branchCapsule}>
            <Icon name="hospital" size={11} color="#BAE6FD" />
            <Text style={styles.branchesSubtitle}>
              {t('auth.branchesSubtitle', 'Rajgarh • Sarangpur • Shujalpur (MP)')}
            </Text>
          </View>
        </View>

        {/* Doctor & Hospital Profile Link Banner */}
        {onBackToAbout && (
          <TouchableOpacity
            style={styles.aboutDoctorBanner}
            onPress={onBackToAbout}
            activeOpacity={0.88}
            accessibilityLabel="View Dr. Ankur Deshwali & Hospital Profile"
          >
            <View style={styles.doctorThumbContainer}>
              <Image
                source={DR_ANKUR_PHOTO}
                style={styles.doctorThumbPhoto}
                resizeMode="cover"
              />
              <View style={styles.thumbVerifiedDot} />
            </View>
            <View style={styles.aboutBannerTextWrap}>
              <View style={styles.aboutBannerTopRow}>
                <Text style={styles.aboutBannerTitle}>
                  {isHindi ? 'डॉ. अंकुर देशवाली' : 'Dr. Ankur Deshwali'}
                </Text>
                <View style={styles.aboutSurgeonPill}>
                  <Text style={styles.aboutSurgeonPillText}>
                    {isHindi ? 'मुख्य सर्जन' : 'Chief Surgeon'}
                  </Text>
                </View>
              </View>
              <Text style={styles.aboutBannerSub} numberOfLines={1}>
                {isHindi
                  ? 'बाल रोग एवं नवजात शिशु सर्जरी • परिचय देखें'
                  : 'Pediatric & Neonatal Surgeon • About Doctor & Hospital'}
              </Text>
            </View>
            <View style={styles.aboutBannerArrow}>
              <Icon name="chevron-right" size={14} color={colors.primary} />
            </View>
          </TouchableOpacity>
        )}

        {/* Main Authentication Card */}
        <View style={styles.authCard}>
          {/* Header Title with Active Role Indicator */}
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderTop}>
              <View style={[styles.roleIndicatorIcon, { backgroundColor: '#EFF6FF' }]}>
                <Icon name={currentRoleMeta.icon} size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>
                  {selectedRole === 'PATIENT'
                    ? t('auth.patientSignIn', 'Patient Sign In')
                    : selectedRole === 'DOCTOR'
                    ? t('auth.doctorPortal', 'Doctor Portal')
                    : selectedRole === 'FRONT_DESK'
                    ? t('auth.frontDeskPortal', 'Front Desk Portal')
                    : t('auth.adminManagement', 'Admin Management')}
                </Text>
                <Text style={styles.cardSubtitle}>
                  {selectedRole === 'PATIENT'
                    ? t('auth.patientSubtitle', 'Access OPD tokens, visits, and prescriptions')
                    : t('auth.staffSubtitle', 'Sign in with your verified hospital credentials')}
                </Text>
              </View>
            </View>
          </View>

          {/* Segmented Role Selector */}
          <View style={styles.roleSelectionWrap}>
            <Text style={styles.formSectionLabel}>{t('auth.chooseRole', 'CHOOSE YOUR ROLE')}</Text>
            <View style={styles.roleChipsRow}>
              {rolesConfig.map((item) => {
                const isSelected = selectedRole === item.role;
                return (
                  <TouchableOpacity
                    key={item.role}
                    onPress={() => handleRoleChange(item.role)}
                    style={[
                      styles.roleChip,
                      isSelected && styles.roleChipActive,
                    ]}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.roleChipIconWrap, isSelected && styles.roleChipIconWrapActive]}>
                      <Icon
                        name={item.icon}
                        size={12}
                        color={isSelected ? colors.white : '#64748B'}
                      />
                    </View>
                    <Text
                      style={[
                        styles.roleChipText,
                        isSelected && styles.roleChipTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* PATIENT ROLE: FIREBASE PHONE OTP LOGIN & REGISTRATION */}
          {selectedRole === 'PATIENT' ? (
            <View style={styles.formContainer}>
              {/* Dual Sub-Tabs: Create Account | Login */}
              <View style={styles.patientSubTabsRow}>
                <TouchableOpacity
                  style={[
                    styles.patientSubTabBtn,
                    patientTab === 'REGISTER' && styles.patientSubTabBtnActive,
                  ]}
                  onPress={() => handlePatientTabChange('REGISTER')}
                  activeOpacity={0.8}
                >
                  <Icon
                    name="user-check"
                    size={13}
                    color={patientTab === 'REGISTER' ? colors.primary : '#64748B'}
                  />
                  <Text
                    style={[
                      styles.patientSubTabBtnText,
                      patientTab === 'REGISTER' && styles.patientSubTabBtnTextActive,
                    ]}
                  >
                    {t('auth.createAccount', 'Create Account')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.patientSubTabBtn,
                    patientTab === 'LOGIN' && styles.patientSubTabBtnActive,
                  ]}
                  onPress={() => handlePatientTabChange('LOGIN')}
                  activeOpacity={0.8}
                >
                  <Icon
                    name="arrow-right"
                    size={13}
                    color={patientTab === 'LOGIN' ? colors.primary : '#64748B'}
                  />
                  <Text
                    style={[
                      styles.patientSubTabBtnText,
                      patientTab === 'LOGIN' && styles.patientSubTabBtnTextActive,
                    ]}
                  >
                    {t('auth.login', 'Login')}
                  </Text>
                </TouchableOpacity>
              </View>

              {otpConfirmation ? (
                /* STEP 2: VERIFY 6-DIGIT FIREBASE SMS OTP */
                <>
                  <View style={styles.otpSentBanner}>
                    <View style={styles.bannerEmailRow}>
                      <Icon name="shield-check" size={14} color={colors.primary} />
                      <Text style={styles.sentEmailText} numberOfLines={1}>
                        {isHindi
                          ? `OTP भेजा गया: +91 ${otpPhoneSentTo}`
                          : `OTP sent to +91 ${otpPhoneSentTo}`}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.changeEmailBtn}
                      onPress={resetOtpFlow}
                      disabled={isVerifyingOtp}
                    >
                      <Text style={styles.changeEmailText}>
                        {t('auth.change', 'Change')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {patientTab === 'REGISTER' && regName.trim() ? (
                    <View style={styles.defaultMpinBanner}>
                      <View style={styles.defaultMpinLeft}>
                        <Icon name="user" size={13} color="#059669" />
                        <Text style={styles.defaultMpinTitle}>
                          {isHindi ? `नाम: ${regName.trim()}` : `Registering: ${regName.trim()}`}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.inputGroup}>
                    <View style={styles.passHeader}>
                      <Text style={styles.inputLabel}>
                        {t('auth.enterOtpLabel', '6-DIGIT SMS OTP *')}
                      </Text>
                      <TouchableOpacity
                        onPress={handleSendPatientOtp}
                        disabled={resendSeconds > 0 || isLoading || isVerifyingOtp}
                      >
                        <Text
                          style={[
                            styles.resendOtpText,
                            resendSeconds > 0 && { color: '#94A3B8' },
                          ]}
                        >
                          {resendSeconds > 0
                            ? `${t('auth.resendIn', 'Resend in')} ${resendSeconds}s`
                            : t('auth.resendOtp', 'Resend OTP')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.inputWrapper}>
                      <Icon name="key" size={15} color="#64748B" style={styles.inputLeftIcon} />
                      <TextInput
                        value={otpCode}
                        onChangeText={(val) => setOtpCode(val.replace(/\D/g, '').slice(0, 6))}
                        placeholder="• • • • • •"
                        keyboardType="number-pad"
                        maxLength={6}
                        textContentType="oneTimeCode"
                        autoComplete="sms-otp"
                        style={[styles.textInput, styles.otpInput]}
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                    <Text style={styles.fieldHint}>
                      {isHindi
                        ? 'आपके मोबाइल नंबर पर भेजा गया 6 अंकों का SMS OTP दर्ज करें।'
                        : 'Enter the 6-digit verification code sent via SMS.'}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[
                      patientTab === 'REGISTER' ? styles.registerSubmitBtn : styles.primarySubmitBtn,
                      (isVerifyingOtp || otpCode.replace(/\D/g, '').length !== 6) && styles.btnDisabled,
                    ]}
                    onPress={handleVerifyPatientOtp}
                    disabled={isVerifyingOtp}
                    activeOpacity={0.85}
                  >
                    {isVerifyingOtp ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <>
                        <Icon name="check-circle" size={15} color={colors.white} />
                        <Text style={styles.primarySubmitBtnText}>
                          {patientTab === 'REGISTER'
                            ? t('auth.verifyAndRegister', 'Verify OTP & Create Account')
                            : t('auth.verifyAndLogin', 'Verify OTP & Log In')}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              ) : patientTab === 'REGISTER' ? (
                /* STEP 1A: CREATE ACCOUNT WITH MOBILE OTP */
                <>
                  {/* Full Name */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>{t('auth.fullName', 'FULL NAME *')}</Text>
                    <View style={styles.inputWrapper}>
                      <Icon name="user" size={15} color="#64748B" style={styles.inputLeftIcon} />
                      <TextInput
                        value={regName}
                        onChangeText={setRegName}
                        placeholder={t('auth.namePlaceholder', 'e.g. Radheshyam Sharma')}
                        autoCapitalize="words"
                        style={styles.textInput}
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                  </View>

                  {/* Mobile Number */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>{t('auth.mobileNumber', 'MOBILE NUMBER *')}</Text>
                    <View style={styles.phoneInputRow}>
                      <View style={styles.prefixPill}>
                        <Icon name="phone" size={13} color="#64748B" />
                        <Text style={styles.prefixText}>+91</Text>
                      </View>
                      <TextInput
                        value={regPhone}
                        onChangeText={(v) => setRegPhone(v.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        keyboardType="phone-pad"
                        maxLength={10}
                        style={styles.phoneTextInput}
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                    <Text style={styles.fieldHint}>{t('auth.mobileNumberHint', '10-digit mobile number for SMS OTP')}</Text>
                  </View>

                  <TouchableOpacity
                    style={[styles.registerSubmitBtn, isLoading && styles.btnDisabled]}
                    onPress={handleSendPatientOtp}
                    disabled={isLoading}
                    activeOpacity={0.85}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <>
                        <Text style={styles.registerSubmitBtnText}>
                          {t('auth.sendOtpRegister', 'Send OTP & Verify')}
                        </Text>
                        <Icon name="arrow-right" size={15} color={colors.white} />
                      </>
                    )}
                  </TouchableOpacity>
                </>
              ) : (
                /* STEP 1B: LOG IN WITH MOBILE OTP */
                <>
                  {/* Mobile Number Input */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>{t('auth.mobileNumber', 'MOBILE NUMBER *')}</Text>
                    <View style={styles.phoneInputRow}>
                      <View style={styles.prefixPill}>
                        <Icon name="phone" size={13} color="#64748B" />
                        <Text style={styles.prefixText}>+91</Text>
                      </View>
                      <TextInput
                        value={loginPhone}
                        onChangeText={(v) => setLoginPhone(v.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        keyboardType="phone-pad"
                        maxLength={10}
                        style={styles.phoneTextInput}
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                    <Text style={styles.fieldHint}>
                      {t('auth.otpLoginHint', 'We will send a 6-digit verification code via SMS.')}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[styles.primarySubmitBtn, isLoading && styles.btnDisabled]}
                    onPress={handleSendPatientOtp}
                    disabled={isLoading}
                    activeOpacity={0.85}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <>
                        <Text style={styles.primarySubmitBtnText}>
                          {t('auth.sendOtpLogin', 'Send OTP to Log In')}
                        </Text>
                        <Icon name="arrow-right" size={15} color={colors.white} />
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </View>
          ) : (
            /* STAFF / DOCTOR / ADMIN: EMAIL + PASSWORD FLOW */
            <View style={styles.formContainer}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  {selectedRole === 'DOCTOR'
                    ? t('auth.doctorOfficialEmail', 'DOCTOR OFFICIAL EMAIL')
                    : selectedRole === 'FRONT_DESK'
                    ? t('auth.staffOfficialEmail', 'STAFF OFFICIAL EMAIL')
                    : t('auth.adminEmail', 'ADMIN EMAIL')}
                </Text>
                <View style={styles.inputWrapper}>
                  <Icon name="file-text" size={16} color="#64748B" style={styles.inputLeftIcon} />
                  <TextInput
                    value={staffEmail}
                    onChangeText={setStaffEmail}
                    placeholder={
                      selectedRole === 'DOCTOR'
                        ? 'doctor@jansevaarogyam.com'
                        : selectedRole === 'FRONT_DESK'
                        ? 'desk@jansevaarogyam.com'
                        : 'admin@jansevaarogyam.com'
                    }
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={styles.textInput}
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.passHeader}>
                  <Text style={styles.inputLabel}>{t('auth.accountPassword', 'ACCOUNT PASSWORD')}</Text>
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.showPassText}>
                      {showPassword ? t('auth.hide', 'Hide') : t('auth.show', 'Show')}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.inputWrapper}>
                  <Icon name="shield" size={16} color="#64748B" style={styles.inputLeftIcon} />
                  <TextInput
                    value={staffPassword}
                    onChangeText={setStaffPassword}
                    placeholder={t('auth.enterPassword', 'Enter password')}
                    secureTextEntry={!showPassword}
                    style={styles.textInput}
                    placeholderTextColor="#94A3B8"
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon
                      name={showPassword ? 'eye-off' : 'eye'}
                      size={16}
                      color="#64748B"
                    />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    setForgotEmail(staffEmail || '');
                    setResetToken('');
                    setNewPassword('');
                    setConfirmPassword('');
                    setForgotStep('EMAIL');
                    setIsForgotModalOpen(true);
                  }}
                  style={styles.forgotPwdLink}
                  activeOpacity={0.75}
                >
                  <Text style={styles.forgotPwdLinkText}>Forgot Password? Reset via Email</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[
                  styles.primarySubmitBtn,
                  isLoading && styles.btnDisabled,
                ]}
                onPress={handleStaffLogin}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <>
                    <Icon name={currentRoleMeta.icon} size={16} color={colors.white} />
                    <Text style={styles.primarySubmitBtnText}>
                      {t('auth.signInAs', 'Sign In as')} {currentRoleMeta.label}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* 24x7 Emergency Help Banner */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleCallHelpline}
          accessibilityRole="button"
          accessibilityLabel="Call 24x7 Medical Emergency Helpline 1800-7382-723"
          style={styles.footerHelpline}
        >
          <View style={styles.helplineIconWrap}>
            <Icon name="phone" size={14} color={colors.white} />
          </View>
          <View style={styles.helplineTextCol}>
            <Text style={styles.helplineTitle}>{t('auth.emergencyBanner', '24x7 Emergency Helpline')}</Text>
            <Text style={styles.helplineSub}>
              {t('auth.emergencyBannerSub', 'Toll-Free: 1800-7382-723 • Tap to Call')}
            </Text>
          </View>
          <View style={styles.helplineArrowCircle}>
            <Icon name="chevron-right" size={13} color={colors.white} />
          </View>
        </TouchableOpacity>

        {/* Security & Accreditation Footer */}
        <View style={styles.bottomTrustSection}>
          <View style={styles.trustPill}>
            <Icon name="shield-check" size={12} color="#38BDF8" />
            <Text style={styles.trustPillText}>{t('auth.dataEncryption', '256-Bit Encrypted Healthcare Data')}</Text>
          </View>
          <Text style={styles.copyrightText}>
            © 2026 Janseva Arogyam Hospital. All rights reserved.
          </Text>
        </View>
      </ScrollView>

      {/* Forgot / Reset Password Modal (Doctor, Staff & Admin) */}
      <Modal
        visible={isForgotModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsForgotModalOpen(false)}
      >
        <View style={styles.forgotOverlay}>
          <View style={styles.forgotCard}>
            <View style={styles.forgotHeader}>
              <Text style={styles.forgotTitle}>
                {forgotStep === 'EMAIL' ? 'Reset Portal Password' : 'Enter Reset Token'}
              </Text>
              <TouchableOpacity
                onPress={() => setIsForgotModalOpen(false)}
                disabled={isForgotSubmitting}
              >
                <Icon name="close" size={16} color="#64748B" />
              </TouchableOpacity>
            </View>

            {forgotStep === 'EMAIL' ? (
              <>
                <Text style={styles.forgotDesc}>
                  Enter your registered {currentRoleMeta.label} email. We will send a password reset token to your inbox.
                </Text>
                <TextInput
                  value={forgotEmail}
                  onChangeText={setForgotEmail}
                  placeholder="Registered email address"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={styles.forgotInput}
                />
                <TouchableOpacity
                  style={[styles.primarySubmitBtn, isForgotSubmitting && styles.btnDisabled]}
                  disabled={isForgotSubmitting}
                  onPress={async () => {
                    if (!forgotEmail.trim() || !forgotEmail.includes('@')) {
                      Alert.alert('Invalid Email', 'Please enter a valid email address.');
                      return;
                    }
                    setIsForgotSubmitting(true);
                    try {
                      const mappedRole =
                        selectedRole === 'FRONT_DESK'
                          ? 'STAFF'
                          : (selectedRole as 'ADMIN' | 'DOCTOR' | 'STAFF');
                      await authApi.forgotPassword(forgotEmail.trim(), mappedRole);
                      setForgotStep('RESET');
                      Alert.alert(
                        'Reset Link Sent',
                        'If your email is registered, check your inbox for the reset token.'
                      );
                    } catch (err: any) {
                      Alert.alert('Request Failed', err?.message || 'Unable to send reset request.');
                    } finally {
                      setIsForgotSubmitting(false);
                    }
                  }}
                >
                  <Text style={styles.primarySubmitBtnText}>
                    {isForgotSubmitting ? 'Sending...' : 'Send Reset Token'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setForgotStep('RESET')}
                  style={{ marginTop: 10, alignItems: 'center' }}
                >
                  <Text style={styles.forgotPwdLinkText}>Already have a reset token?</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.forgotDesc}>
                  Paste the reset token from your email and choose a new password (min 8 chars).
                </Text>
                <TextInput
                  value={resetToken}
                  onChangeText={setResetToken}
                  placeholder="Reset token"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  style={styles.forgotInput}
                />
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="New password (min 8 characters)"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry
                  style={styles.forgotInput}
                />
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Confirm new password"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry
                  style={styles.forgotInput}
                />
                <TouchableOpacity
                  style={[styles.primarySubmitBtn, isForgotSubmitting && styles.btnDisabled]}
                  disabled={isForgotSubmitting}
                  onPress={async () => {
                    if (!resetToken.trim()) {
                      Alert.alert('Missing Token', 'Please enter your email reset token.');
                      return;
                    }
                    if (newPassword.length < 8 || newPassword !== confirmPassword) {
                      Alert.alert('Invalid Password', 'Passwords must match and be at least 8 characters.');
                      return;
                    }
                    setIsForgotSubmitting(true);
                    try {
                      await authApi.resetPassword(resetToken.trim(), newPassword, confirmPassword);
                      setIsForgotModalOpen(false);
                      Alert.alert('Password Updated', 'You can now sign in with your new password.');
                    } catch (err: any) {
                      Alert.alert('Reset Failed', err?.message || 'Reset token invalid or expired.');
                    } finally {
                      setIsForgotSubmitting(false);
                    }
                  }}
                >
                  <Text style={styles.primarySubmitBtnText}>
                    {isForgotSubmitting ? 'Updating...' : 'Update Password'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardRoot: {
    flex: 1,
    backgroundColor: colors.primary, // Classic Sevasadan Blue #0F4C81
  },
  container: {
    flex: 1,
    backgroundColor: colors.primary,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 36,
  },
  topSecurityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(10, 54, 92, 0.8)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    gap: 6,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38BDF8',
  },
  securityText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#BAE6FD',
    letterSpacing: 0.6,
  },
  versionText: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.55)',
    fontWeight: '500',
  },
  authLangToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  authLangToggleText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  brandHero: {
    alignItems: 'center',
    marginBottom: 16,
  },
  logoGlowWrapper: {
    padding: 3,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    marginBottom: 8,
  },
  logoBadge: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  brandName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1.2,
  },
  brandTag: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#38BDF8',
    letterSpacing: 0.6,
    marginTop: 2,
    textAlign: 'center',
  },
  branchCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginTop: 6,
    gap: 5,
  },
  branchesSubtitle: {
    fontSize: 10,
    color: '#E0F2FE',
    fontWeight: '500',
  },
  aboutDoctorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    gap: 10,
  },
  doctorThumbContainer: {
    position: 'relative',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: '#E0F2FE',
  },
  doctorThumbPhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  thumbVerifiedDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  aboutBannerTextWrap: {
    flex: 1,
  },
  aboutBannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aboutBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  aboutSurgeonPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  aboutSurgeonPillText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.primary,
  },
  aboutBannerSub: {
    fontSize: 10.5,
    color: '#475569',
    marginTop: 1,
  },
  aboutBannerArrow: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  authCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
  },
  cardHeader: {
    marginBottom: 14,
  },
  cardHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roleIndicatorIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  roleSelectionWrap: {
    marginBottom: 14,
  },
  formSectionLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  roleChipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  roleChip: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 3,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 4,
    overflow: 'hidden',
  },
  roleChipActive: {
    borderColor: colors.primary, // #0F4C81
    backgroundColor: '#EFF6FF',
  },
  roleChipIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  roleChipIconWrapActive: {
    backgroundColor: colors.primary, // #0F4C81
    borderRadius: 12,
  },
  roleChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
  },
  roleChipTextActive: {
    color: colors.primary, // #0F4C81
    fontWeight: '700',
  },
  formContainer: {
    gap: 12,
  },
  inputGroup: {
    gap: 4,
  },
  inputLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  inputLeftIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
  },
  otpInput: {
    letterSpacing: 6,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  eyeBtn: {
    padding: 4,
  },
  fieldHint: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 14,
  },
  passHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  showPassText: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: '700',
  },
  resendOtpText: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: '700',
  },
  otpSentBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  bannerEmailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 8,
  },
  sentEmailText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primaryDark,
    flex: 1,
  },
  changeEmailBtn: {
    backgroundColor: '#DBEAFE',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  changeEmailText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  primarySubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary, // #0F4C81
    paddingVertical: 11,
    borderRadius: 10,
    marginTop: 4,
    gap: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  primarySubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  /* Patient MPIN Subtabs */
  patientSubTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 12,
  },
  patientSubTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
  },
  patientSubTabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  patientSubTabBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  patientSubTabBtnTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  /* Default MPIN Notice Banner */
  defaultMpinBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  defaultMpinLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  defaultMpinTitle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#065F46',
  },
  defaultMpinBadge: {
    backgroundColor: '#6EE7B7',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  defaultMpinBadgeCode: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#064E3B',
    letterSpacing: 1,
  },
  /* Phone Input with +91 Box */
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  prefixPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 44,
  },
  prefixText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  phoneTextInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '500',
  },
  /* Register Button (Mint / Emerald) */
  registerSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981', // Emerald Mint from screenshots
    paddingVertical: 11,
    borderRadius: 10,
    marginTop: 4,
    gap: 8,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  registerSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  footerHelpline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primaryDark, // #0A365C
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  helplineIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  helplineTextCol: {
    flex: 1,
  },
  helplineTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  helplineSub: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.75)',
    marginTop: 1,
  },
  helplineNumHighlight: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  helplineArrowCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomTrustSection: {
    alignItems: 'center',
    marginTop: 14,
    gap: 4,
  },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  trustPillText: {
    fontSize: 9.5,
    color: '#BAE6FD',
    fontWeight: '500',
  },
  copyrightText: {
    fontSize: 9.5,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  forgotPwdLink: {
    alignSelf: 'flex-end',
    marginTop: 6,
  },
  forgotPwdLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  forgotOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  forgotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
  },
  forgotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  forgotTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  forgotDesc: {
    fontSize: 12.5,
    color: '#64748B',
    marginBottom: 12,
    lineHeight: 18,
  },
  forgotInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    marginBottom: 10,
  },
});
