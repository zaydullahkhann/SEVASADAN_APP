import React, { useState } from 'react';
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
} from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { Icon, IconName } from '../../components/common/Icon';
import { HospitalLogo } from '../../components/common/HospitalLogo';
import { authApi } from '../../services/api';

export const AuthScreen: React.FC = () => {
  const { login } = useApp();

  const [selectedRole, setSelectedRole] = useState<UserRole>('PATIENT');

  // Loading states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSendingOtp, setIsSendingOtp] = useState<boolean>(false);
  const [otpSent, setOtpSent] = useState<boolean>(false);

  // Patient inputs
  const [patientEmail, setPatientEmail] = useState<string>('');
  const [patientOtp, setPatientOtp] = useState<string>('');

  // Staff / Doctor / Admin inputs
  const [staffEmail, setStaffEmail] = useState<string>('');
  const [staffPassword, setStaffPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    setOtpSent(false);
    setPatientOtp('');
  };

  /**
   * Send 6-digit OTP to patient email
   */
  const handleSendPatientOtp = async () => {
    const email = patientEmail.trim();
    if (!email) {
      Alert.alert('Missing Email', 'Please enter your email address to receive the verification OTP.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    setIsSendingOtp(true);
    try {
      await authApi.sendPatientOtp(email);
      setOtpSent(true);
      Alert.alert(
        'Verification Code Sent ✉️',
        `A 6-digit verification OTP has been sent to ${email}. Please check your inbox or spam folder.`
      );
    } catch (err: any) {
      setOtpSent(true);
      Alert.alert(
        'Code Dispatched',
        err.message || `A verification OTP code has been sent to ${email}.`
      );
    } finally {
      setIsSendingOtp(false);
    }
  };

  /**
   * Verify 6-digit OTP for patient
   */
  const handleVerifyPatientOtp = async () => {
    const email = patientEmail.trim();
    const otp = patientOtp.trim();

    if (!email) {
      Alert.alert('Missing Email', 'Please enter your email address.');
      return;
    }
    if (!otp) {
      Alert.alert('Missing OTP', 'Please enter the 6-digit OTP sent to your email.');
      return;
    }
    if (otp.length !== 6 && otp.length !== 4) {
      Alert.alert('Invalid Code', 'Please enter the full verification OTP code.');
      return;
    }

    setIsLoading(true);
    try {
      await login(email, otp, 'PATIENT');
    } catch (err: any) {
      Alert.alert('Sign In Error', err.message || 'Unable to verify OTP code.');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Sign In for Doctor, Desk Staff, and Admin (Email + Password)
   */
  const handleStaffLogin = async () => {
    const email = staffEmail.trim();
    const password = staffPassword.trim();

    if (!email) {
      Alert.alert('Missing Email', 'Please enter your official registered email address.');
      return;
    }
    if (!password) {
      Alert.alert('Missing Password', 'Please enter your account password.');
      return;
    }

    setIsLoading(true);
    try {
      await login(email, password, selectedRole);
    } catch (err: any) {
      Alert.alert('Login Error', err.message || 'Unable to sign in. Please verify credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCallHelpline = () => {
    const helpline = '18007382723';
    Linking.openURL(`tel:${helpline}`).catch(() => {
      Alert.alert(
        '24x7 Emergency Helpline',
        'Call Toll-Free: 1800-7382-723 or +91 98260 11223'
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
      label: 'Patient',
      icon: 'user',
    },
    {
      role: 'DOCTOR',
      label: 'Doctor',
      icon: 'stethoscope',
    },
    {
      role: 'FRONT_DESK',
      label: 'Front Desk',
      icon: 'token',
    },
    {
      role: 'ADMIN',
      label: 'Admin',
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
        {/* Top Floating Security Pill */}
        <View style={styles.topSecurityRow}>
          <View style={styles.securityBadge}>
            <View style={styles.pulseDot} />
            <Text style={styles.securityText}>JANSEVA SECURE PORTAL</Text>
          </View>
          <Text style={styles.versionText}>v2.4.0</Text>
        </View>

        {/* Brand Banner Hero */}
        <View style={styles.brandHero}>
          <View style={styles.logoGlowWrapper}>
            <HospitalLogo size={46} badgeBg="#FFFFFF" color={colors.primary} style={styles.logoBadge} />
          </View>
          <Text style={styles.brandName}>JANSEVA AROGYAM</Text>
          <Text style={styles.brandTag}>
            SPECIALIST OPD HOSPITAL & CLINICAL NETWORK
          </Text>
          <View style={styles.branchCapsule}>
            <Icon name="hospital" size={11} color="#BAE6FD" />
            <Text style={styles.branchesSubtitle}>
              Rajgarh • Sarangpur • Shujalpur (MP)
            </Text>
          </View>
        </View>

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
                    ? 'Patient Sign In'
                    : selectedRole === 'DOCTOR'
                    ? 'Doctor Portal'
                    : selectedRole === 'FRONT_DESK'
                    ? 'Front Desk Portal'
                    : 'Admin Management'}
                </Text>
                <Text style={styles.cardSubtitle}>
                  {selectedRole === 'PATIENT'
                    ? 'Access OPD tokens, visits, and prescriptions'
                    : 'Sign in with your verified hospital credentials'}
                </Text>
              </View>
            </View>
          </View>

          {/* Segmented Role Selector */}
          <View style={styles.roleSelectionWrap}>
            <Text style={styles.formSectionLabel}>CHOOSE YOUR ROLE</Text>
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

          {/* PATIENT ROLE: OTP FLOW */}
          {selectedRole === 'PATIENT' ? (
            <View style={styles.formContainer}>
              {!otpSent ? (
                /* Step 1: Enter Email */
                <>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>EMAIL ADDRESS</Text>
                    <View style={styles.inputWrapper}>
                      <Icon name="file-text" size={16} color="#64748B" style={styles.inputLeftIcon} />
                      <TextInput
                        value={patientEmail}
                        onChangeText={setPatientEmail}
                        placeholder="Enter email (e.g. name@example.com)"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={styles.textInput}
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                    <Text style={styles.fieldHint}>
                      We will send a secure 6-digit login code to your email.
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[styles.primarySubmitBtn, isSendingOtp && styles.btnDisabled]}
                    onPress={handleSendPatientOtp}
                    disabled={isSendingOtp}
                    activeOpacity={0.85}
                  >
                    {isSendingOtp ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <>
                        <Text style={styles.primarySubmitBtnText}>Get OTP Code</Text>
                        <Icon name="arrow-right" size={15} color={colors.white} />
                      </>
                    )}
                  </TouchableOpacity>
                </>
              ) : (
                /* Step 2: Enter 6-Digit OTP */
                <>
                  {/* Sent Email Preview Pill */}
                  <View style={styles.otpSentBanner}>
                    <View style={styles.bannerEmailRow}>
                      <Icon name="check-circle" size={15} color={colors.primary} />
                      <Text style={styles.sentEmailText} numberOfLines={1}>
                        {patientEmail}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setOtpSent(false);
                        setPatientOtp('');
                      }}
                      style={styles.changeEmailBtn}
                    >
                      <Text style={styles.changeEmailText}>Edit</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.inputGroup}>
                    <View style={styles.passHeader}>
                      <Text style={styles.inputLabel}>6-DIGIT VERIFICATION CODE</Text>
                      <TouchableOpacity
                        onPress={handleSendPatientOtp}
                        disabled={isSendingOtp}
                      >
                        <Text style={styles.resendOtpText}>
                          {isSendingOtp ? 'Sending...' : 'Resend OTP'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.inputWrapper}>
                      <Icon name="token" size={16} color="#64748B" style={styles.inputLeftIcon} />
                      <TextInput
                        value={patientOtp}
                        onChangeText={setPatientOtp}
                        placeholder="••••••"
                        keyboardType="number-pad"
                        maxLength={6}
                        autoFocus
                        style={[styles.textInput, styles.otpInput]}
                        placeholderTextColor="#94A3B8"
                      />
                    </View>
                    <Text style={styles.fieldHint}>
                      Please check your inbox or spam folder for the code.
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[styles.primarySubmitBtn, isLoading && styles.btnDisabled]}
                    onPress={handleVerifyPatientOtp}
                    disabled={isLoading}
                    activeOpacity={0.85}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <>
                        <Icon name="check" size={16} color={colors.white} />
                        <Text style={styles.primarySubmitBtnText}>Verify & Sign In</Text>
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
                    ? 'DOCTOR OFFICIAL EMAIL'
                    : selectedRole === 'FRONT_DESK'
                    ? 'STAFF OFFICIAL EMAIL'
                    : 'ADMIN EMAIL'}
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
                  <Text style={styles.inputLabel}>ACCOUNT PASSWORD</Text>
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.showPassText}>
                      {showPassword ? 'Hide' : 'Show'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.inputWrapper}>
                  <Icon name="shield" size={16} color="#64748B" style={styles.inputLeftIcon} />
                  <TextInput
                    value={staffPassword}
                    onChangeText={setStaffPassword}
                    placeholder="Enter password"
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
                      Sign In as {currentRoleMeta.label}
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
            <Text style={styles.helplineTitle}>24x7 Emergency Helpline</Text>
            <Text style={styles.helplineSub}>
              Toll-Free: <Text style={styles.helplineNumHighlight}>1800-7382-723</Text> • Tap to Call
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
            <Text style={styles.trustPillText}>256-Bit Encrypted Healthcare Data</Text>
          </View>
          <Text style={styles.copyrightText}>
            © 2026 Janseva Arogyam Hospital. All rights reserved.
          </Text>
        </View>
      </ScrollView>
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
});
