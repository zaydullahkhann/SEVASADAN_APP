import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  Share,
  RefreshControl,
  ActivityIndicator,
  Image,
  Modal,
  TextInput,
} from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useApp } from '../context/AppContext';
import { Icon } from '../components/common/Icon';
import { DoctorAvatar } from '../components/common/DoctorAvatar';
import { Badge } from '../components/common/Badge';
import { CompactCard } from '../components/common/CompactCard';
import { Button } from '../components/common/Button';
import { referralApi, patientApi } from '../services/api';
import { LanguageSettingsCard } from '../components/common/LanguageSettingsCard';
import { DoctorAwardsGrid } from '../components/common/DoctorAwardsGrid';
import { useTranslation } from '../i18n';

export const ProfileScreen: React.FC = () => {
  const {
    authUser,
    activeRole,
    activeDoctorId,
    doctors,
    setDoctorDuty,
    activeDeskBranchId,
    adminBranches,
    queueStatuses,
    deskRegisters,
    currentUserPhone,
    appointments,
    prescriptions,
    openWalkInModal,
    openBookingModal,
    logout,
    openAboutDoctorModal,
    isRefreshing,
    refreshAll,
    updateAuthUserProfile,
  } = useApp();

  const { t } = useTranslation();

  const currentDoctor =
    doctors.find((d) => d.id === activeDoctorId) || doctors[0] || {
      id: activeDoctorId || 'doc-1',
      name: authUser?.name || 'Dr. Syed',
      title: 'Specialist Consultant',
      qualification: 'MBBS, MD',
      specialization: 'General Specialist',
      regNumber: 'MPMC-2026-9981',
      bio: 'Consultant Specialist at Janseva Arogyam Healthcare Network.',
      experienceYears: 10,
      rating: 4.9,
      totalReviews: 85,
      consultationFeeClinic: 400,
      consultationFeeOnline: 500,
      clinicsCovered: ['sarangpur', 'rajgarh'],
      awards: ['Specialist Board Certified'],
      languages: ['Hindi', 'English'],
      opdSchedule: 'Mon-Sat: 09:00 AM - 05:00 PM',
      isHeadSurgeon: false,
      dutyStatus: 'AVAILABLE' as const,
      isActive: true,
    };

  const [referralData, setReferralData] = useState<{
    referralCode: string;
    successfulReferrals: number;
    walletBalance: number;
    activeCoupons: number;
    coupons: Array<{ code: string; discountPercent?: number; isUsed?: boolean }>;
  }>({
    referralCode: authUser?.referralCode || `SEVA-PATIENT-${authUser?.phone ? authUser.phone.slice(-2) : '97'}`,
    successfulReferrals: 0,
    walletBalance: authUser?.walletBalance ?? 0,
    activeCoupons: 0,
    coupons: [],
  });

  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [editName, setEditName] = useState(authUser?.name || '');
  const [editPhone, setEditPhone] = useState(authUser?.phone || '');
  const [editAge, setEditAge] = useState(authUser?.age ? String(authUser.age) : '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (activeRole !== 'PATIENT') return;
    referralApi
      .getDashboard()
      .then((res) => {
        if (res) {
          setReferralData({
            referralCode:
              res.referralCode ||
              authUser?.referralCode ||
              `SEVA-PATIENT-${authUser?.phone ? authUser.phone.slice(-2) : '97'}`,
            successfulReferrals: res.successfulReferrals ?? 0,
            walletBalance: res.walletBalance ?? 0,
            activeCoupons: res.activeCoupons ?? 0,
            coupons: Array.isArray(res.coupons) ? res.coupons : [],
          });
        }
      })
      .catch(() => {});
  }, [activeRole, authUser?.id, authUser?.phone, authUser?.referralCode, authUser?.walletBalance]);

  const openEditProfile = () => {
    setEditName(authUser?.name || '');
    setEditPhone(authUser?.phone || '');
    setEditAge(authUser?.age ? String(authUser.age) : '');
    setIsEditProfileOpen(true);
  };

  const handleSaveProfile = async () => {
    const trimmedName = editName.trim();
    const cleanPhone = editPhone.replace(/\D/g, '').slice(-10);
    const parsedAge = editAge.trim() ? parseInt(editAge.trim(), 10) : undefined;
    if (trimmedName.length < 2) {
      Alert.alert('Invalid Name', 'Please enter at least 2 characters for your full name.');
      return;
    }
    if (cleanPhone && cleanPhone.length !== 10) {
      Alert.alert('Invalid Mobile', 'Mobile number must be 10 digits.');
      return;
    }
    if (parsedAge !== undefined && (isNaN(parsedAge) || parsedAge < 1 || parsedAge > 120)) {
      Alert.alert('Invalid Age', 'Age must be between 1 and 120.');
      return;
    }
    setIsSavingProfile(true);
    try {
      const res = await patientApi.updateProfile({
        name: trimmedName,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        ...(parsedAge !== undefined ? { age: parsedAge } : {}),
      });
      const updated = (res as any)?.user || (res as any)?.data?.user;
      await updateAuthUserProfile({
        name: updated?.name || trimmedName,
        phone: updated?.phone || cleanPhone || authUser?.phone,
        age: typeof updated?.age === 'number' ? updated.age : parsedAge,
      });
      setIsEditProfileOpen(false);
      Alert.alert('Profile Updated', 'Your patient profile has been updated.');
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Unable to update profile right now.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleCopyReferralCode = () => {
    Alert.alert(
      t('profile.referralCopiedTitle', 'Referral Code Copied! 📋'),
      `${t('profile.referralCode', 'Your Referral Code')}: ${referralData.referralCode}\n\n${t('profile.referralCopiedMsg', 'Your unique patient referral code has been copied to clipboard.')}`
    );
  };

  const handleCopyInviteLink = () => {
    const inviteLink = `https://jansevaarogyam.com/invite/${referralData.referralCode}`;
    Share.share({
      message: `Join me on Janseva Arogyam! Use my referral code ${referralData.referralCode} to get instant discounts on doctor consultations & lab tests: ${inviteLink}`,
    }).catch(() => {
      Alert.alert(t('profile.inviteCopiedTitle', 'Invite Link Copied! 🔗'), inviteLink);
    });
  };

  const userAppointments = appointments.filter(
    (a) => a.patientPhone === currentUserPhone
  );
  const userPrescriptions = prescriptions.filter(
    (p) => p.patientPhone === currentUserPhone
  );

  const docAppointments = appointments.filter(
    (a) =>
      a.doctorId === activeDoctorId ||
      a.doctorName.toLowerCase().includes('ankur')
  );
  const docPrescriptions = prescriptions.filter(
    (p) =>
      p.doctorId === activeDoctorId ||
      p.doctorName.toLowerCase().includes('ankur')
  );

  const deskRegister = deskRegisters[activeDeskBranchId || 'sarangpur'];
  const deskQueue = queueStatuses[activeDeskBranchId || 'sarangpur'];

  const handleSignOut = () => {
    Alert.alert(t('profile.signOutTitle', 'Sign Out'), t('profile.signOutConfirm', 'Are you sure you want to sign out?'), [
      { text: t('common.cancel', 'Cancel'), style: 'cancel' },
      { text: t('common.signOut', 'Sign Out'), style: 'destructive', onPress: logout },
    ]);
  };

  // 1. DOCTOR PROFILE VIEW (SIMPLIFIED)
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
        {/* Doctor Main Profile Card */}
        <CompactCard style={styles.profileCard}>
          <View style={styles.profileRow}>
            <DoctorAvatar gender="male" size={60} isHeadSurgeon={true} />
            <View style={styles.profileDetails}>
              <View style={styles.nameRow}>
                <Text style={styles.patientName}>{currentDoctor.name || 'Dr. Syed'}</Text>
                <Badge label={t('profile.consultant', 'Consultant')} variant="primary" size="sm" />
              </View>
              <Text style={styles.docSpecialtyText}>
                {currentDoctor.specialization || 'Consultant Specialist'}
              </Text>
              <Text style={styles.docMetaText}>
                {currentDoctor.qualification || 'MBBS, MD'} • Reg #MPMC-2026-9981
              </Text>
              <Text style={[styles.docMetaText, { color: colors.primary, marginTop: 2 }]}>
                alisamad9571@gmail.com
              </Text>
            </View>
          </View>
        </CompactCard>

        {/* OPD Schedule & Centers */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('profile.opdScheduleDetails', 'OPD Schedule & Consultation Details')}</Text>
        </View>

        <CompactCard style={styles.infoCard}>
          <View style={styles.detailList}>
            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="clock" size={14} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>{t('profile.inClinicOpdHours', 'In-Clinic OPD Hours')}</Text>
                <Text style={styles.detailValue}>{t('profile.monSatHours', 'Mon – Sat: 09:00 AM – 02:00 PM')}</Text>
              </View>
            </View>

            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="video" size={14} color="#0F766E" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>{t('profile.telemedicineVideoOpd', 'Telemedicine Video OPD')}</Text>
                <Text style={styles.detailValue}>{t('profile.dailyVideoHours', 'Daily: 06:00 PM – 08:30 PM')}</Text>
              </View>
            </View>

            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="hospital" size={14} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>{t('profile.networkBranches', 'Hospital Network Branches')}</Text>
                <Text style={styles.detailValue}>Sarangpur, Shujalpur & Rajgarh</Text>
              </View>
            </View>

            <View style={[styles.detailItemRow, { borderBottomWidth: 0 }]}>
              <View style={styles.detailIconBox}>
                <Icon name="receipt" size={14} color="#D97706" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>{t('profile.consultationFee', 'Consultation Fee')}</Text>
                <Text style={styles.detailValue}>₹400 (In-Clinic) • ₹500 (Video OPD)</Text>
              </View>
            </View>
          </View>
        </CompactCard>

        {/* About Dr. Ankur Deshwali & Janseva Arogyam Hospital Card */}
      <TouchableOpacity
        style={styles.aboutDoctorProfileCard}
        onPress={openAboutDoctorModal}
        activeOpacity={0.88}
      >
        <View style={styles.aboutDoctorRow}>
          <View style={styles.aboutDoctorThumbBox}>
            <Image
              source={require('../images/Dr_Ankur-BFB1qY0S.webp')}
              style={styles.aboutDoctorThumb}
              resizeMode="cover"
            />
            <View style={styles.aboutDoctorCheckDot}>
              <Icon name="check" size={10} color="#FFFFFF" />
            </View>
          </View>
          <View style={styles.aboutDoctorInfoCol}>
            <View style={styles.aboutDoctorTitleRow}>
              <Text style={styles.aboutDoctorName}>Dr. Ankur Deshwali</Text>
              <Badge label="Chief Surgeon" variant="primary" size="sm" />
            </View>
            <Text style={styles.aboutDoctorRoleText}>
              Founder • MBBS, MS, MCh (Pediatric Surgery)
            </Text>
            <Text style={styles.aboutDoctorSubText}>
              Class-I Gazetted • 3× MPPSC • Tap to read story & mission ›
            </Text>
          </View>
        </View>

        {/* 2-2 Grid of Key Honors */}
        <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' }}>
          <DoctorAwardsGrid showSectionTitle={false} />
        </View>
      </TouchableOpacity>

      {/* App Settings & Language Switcher */}
        <LanguageSettingsCard style={{ marginTop: 14 }} />

        {/* Sign Out Button */}
        <Button
          title={t('profile.signOutDoctor', 'Sign Out Doctor Account')}
          onPress={handleSignOut}
          variant="outline"
          size="md"
          icon="log-out"
          fullWidth
          style={{ marginTop: 14, borderColor: colors.danger }}
          textStyle={{ color: colors.danger }}
        />

        <View style={styles.versionFooter}>
          <Text style={styles.versionText}>
            JANSEVA AROGYAM Doctor Portal • {currentDoctor.name || 'Dr. Syed'}
          </Text>
        </View>
      </ScrollView>
    );
  }

  // 2. FRONT DESK PROFILE VIEW (DYNAMIC)
  if (activeRole === 'FRONT_DESK') {
    const currentBranch =
      adminBranches.find((b) => b.id === activeDeskBranchId) ||
      adminBranches[0] || {
        id: 'sarangpur',
        name: 'Sarangpur Main Hospital',
        shortName: 'Sarangpur Branch',
      };
    const currentBranchName = currentBranch.shortName || currentBranch.name || 'Sarangpur Main Desk';
    const staffIdDisplay = authUser?.id
      ? authUser.id.startsWith('staff-')
        ? authUser.id.toUpperCase()
        : `STF-${authUser.id.slice(-4).toUpperCase()}`
      : 'FD-7041';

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
        <CompactCard style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={styles.deskAvatarCircle}>
              <Icon name="token" size={24} color={colors.primary} />
            </View>
            <View style={styles.profileDetails}>
              <View style={styles.nameRow}>
                <Text style={styles.patientName}>
                  {authUser?.name || 'Ayan (Reception Desk)'}
                </Text>
                <Badge label={t('profile.frontDesk', 'Front Desk')} variant="accent" size="sm" />
              </View>
              <Text style={styles.docSpecialtyText}>
                {(authUser as any)?.roleTitle || 'OPD Reception & Token Counter'}
              </Text>
              <Text style={styles.docMetaText}>
                Staff ID: {staffIdDisplay} • {currentBranchName}
              </Text>
              <Text style={[styles.docMetaText, { color: colors.primary, marginTop: 2 }]}>
                {authUser?.email || 'staff@jansevaarogyam.com'}
              </Text>
            </View>
          </View>

          <View style={styles.statsBar}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {deskQueue?.totalIssuedToday ?? (appointments.length || 28)}
              </Text>
              <Text style={styles.statLabel}>{t('profile.tokensIssued', 'Tokens Issued')}</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: colors.secondaryDark }]}>
                ₹{deskRegister?.cashCollected ?? 6400}
              </Text>
              <Text style={styles.statLabel}>{t('profile.cashCollected', 'Cash Collected')}</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{t('common.active', 'Active')}</Text>
              <Text style={styles.statLabel}>{t('profile.counter', 'Counter')} 1</Text>
            </View>
          </View>
        </CompactCard>

        {/* Shift & Counter Details */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('profile.shiftDetails', 'Shift & Counter Details')}</Text>
        </View>

        <CompactCard style={styles.infoCard}>
          <View style={styles.detailList}>
            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="clock" size={14} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>{t('profile.receptionShiftHours', 'Reception Shift Hours')}</Text>
                <Text style={styles.detailValue}>{t('profile.generalOpdShift', 'General OPD Shift: 08:30 AM – 05:00 PM')}</Text>
              </View>
            </View>

            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="hospital" size={14} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>{t('profile.assignedBranchCenter', 'Assigned Branch Center')}</Text>
                <Text style={styles.detailValue}>
                  {currentBranch.name || 'Sarangpur Main Branch'} • Counter 01
                </Text>
              </View>
            </View>

            {authUser?.phone ? (
              <View style={styles.detailItemRow}>
                <View style={styles.detailIconBox}>
                  <Icon name="phone" size={14} color="#2563EB" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.detailLabel}>{t('profile.registeredPhone', 'Registered Phone Number')}</Text>
                  <Text style={styles.detailValue}>+91 {authUser.phone}</Text>
                </View>
              </View>
            ) : null}

            <View style={[styles.detailItemRow, { borderBottomWidth: 0 }]}>
              <View style={styles.detailIconBox}>
                <Icon name="user-check" size={14} color="#D97706" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>{t('profile.portalAccessRole', 'Portal Access Role')}</Text>
                <Text style={styles.detailValue}>
                  {activeRole === 'FRONT_DESK'
                    ? 'Front Desk Staff Operator & Cashier'
                    : 'OPD Reception & Token Manager'}
                </Text>
              </View>
            </View>
          </View>
        </CompactCard>

        {/* About Dr. Ankur Deshwali & Janseva Arogyam Hospital Card */}
      <TouchableOpacity
        style={styles.aboutDoctorProfileCard}
        onPress={openAboutDoctorModal}
        activeOpacity={0.88}
      >
        <View style={styles.aboutDoctorRow}>
          <View style={styles.aboutDoctorThumbBox}>
            <Image
              source={require('../images/Dr_Ankur-BFB1qY0S.webp')}
              style={styles.aboutDoctorThumb}
              resizeMode="cover"
            />
            <View style={styles.aboutDoctorCheckDot}>
              <Icon name="check" size={10} color="#FFFFFF" />
            </View>
          </View>
          <View style={styles.aboutDoctorInfoCol}>
            <View style={styles.aboutDoctorTitleRow}>
              <Text style={styles.aboutDoctorName}>Dr. Ankur Deshwali</Text>
              <Badge label="Chief Surgeon" variant="primary" size="sm" />
            </View>
            <Text style={styles.aboutDoctorRoleText}>
              Founder • MBBS, MS, MCh (Pediatric Surgery)
            </Text>
            <Text style={styles.aboutDoctorSubText}>
              Class-I Gazetted • 3× MPPSC • Tap to read story & mission ›
            </Text>
          </View>
        </View>

        {/* 2-2 Grid of Key Honors */}
        <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' }}>
          <DoctorAwardsGrid showSectionTitle={false} />
        </View>
      </TouchableOpacity>

      {/* App Settings & Language Switcher */}
        <LanguageSettingsCard style={{ marginTop: 14 }} />

        {/* Logout */}
        <Button
          title={t('profile.signOutStaff', 'Sign Out Front Desk Account')}
          onPress={handleSignOut}
          variant="outline"
          size="md"
          icon="log-out"
          fullWidth
          style={{ marginTop: 14, borderColor: colors.danger }}
          textStyle={{ color: colors.danger }}
        />

        <View style={styles.versionFooter}>
          <Text style={styles.versionText}>
            JANSEVA AROGYAM Front Desk Portal • {authUser?.name || 'Staff Reception'}
          </Text>
        </View>
      </ScrollView>
    );
  }

  // 3. ADMIN PROFILE VIEW
  if (activeRole === 'ADMIN') {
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
        <CompactCard style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={[styles.deskAvatarCircle, { backgroundColor: '#EDE9FE' }]}>
              <Icon name="shield-check" size={24} color="#5B21B6" />
            </View>
            <View style={styles.profileDetails}>
              <View style={styles.nameRow}>
                <Text style={styles.patientName}>{authUser?.name || 'Hospital Administration'}</Text>
                <Badge label={t('profile.superAdmin', 'Super Admin')} variant="primary" size="sm" />
              </View>
              <Text style={styles.docSpecialtyText}>
                Executive Medical Network Controller
              </Text>
              <Text style={styles.docMetaText}>
                JANSEVA AROGYAM Network • {adminBranches.length || 4} Branches Active
              </Text>
              <Text style={[styles.docMetaText, { color: colors.primary, marginTop: 2 }]}>
                {authUser?.email || 'jansevaarogyam@gmail.com'}
              </Text>
            </View>
          </View>

          <View style={styles.statsBar}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>4</Text>
              <Text style={styles.statLabel}>{t('profile.centers', 'Centers')}</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{doctors.length}</Text>
              <Text style={styles.statLabel}>{t('profile.doctors', 'Doctors')}</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{appointments.length}</Text>
              <Text style={styles.statLabel}>{t('profile.totalOpds', 'Total OPDs')}</Text>
            </View>
          </View>
        </CompactCard>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('profile.hospitalCompliance', 'Hospital Compliance & Systems')}</Text>
          <Text style={styles.sectionSub}>{t('profile.complianceSub', 'Network architecture and tele-OPD infrastructure')}</Text>
        </View>

        <CompactCard style={styles.infoCard}>
          <Text style={styles.infoTitle}>SEVASADAN Super Specialty Network</Text>
          <Text style={styles.infoDesc}>
            Centralized hospital administration for Sarangpur, Shujalpur, Rajgarh, and Biaora OPD branches. Telemedicine integration secured via LiveKit WebRTC Cloud.
          </Text>
          <View style={styles.accreditRow}>
            <Badge label={t('profile.nmcCertified', 'NMC Certified')} variant="success" size="sm" />
            <Badge label={t('profile.isoCertified', 'ISO 9001:2015')} variant="accent" size="sm" />
            <Badge label={t('profile.teleOpdCertified', 'LiveKit Cloud Tele-OPD')} variant="primary" size="sm" />
          </View>
        </CompactCard>

        {/* About Dr. Ankur Deshwali & Janseva Arogyam Hospital Card */}
      <TouchableOpacity
        style={styles.aboutDoctorProfileCard}
        onPress={openAboutDoctorModal}
        activeOpacity={0.88}
      >
        <View style={styles.aboutDoctorRow}>
          <View style={styles.aboutDoctorThumbBox}>
            <Image
              source={require('../images/Dr_Ankur-BFB1qY0S.webp')}
              style={styles.aboutDoctorThumb}
              resizeMode="cover"
            />
            <View style={styles.aboutDoctorCheckDot}>
              <Icon name="check" size={10} color="#FFFFFF" />
            </View>
          </View>
          <View style={styles.aboutDoctorInfoCol}>
            <View style={styles.aboutDoctorTitleRow}>
              <Text style={styles.aboutDoctorName}>Dr. Ankur Deshwali</Text>
              <Badge label="Chief Surgeon" variant="primary" size="sm" />
            </View>
            <Text style={styles.aboutDoctorRoleText}>
              Founder • MBBS, MS, MCh (Pediatric Surgery)
            </Text>
            <Text style={styles.aboutDoctorSubText}>
              Class-I Gazetted • 3× MPPSC • Tap to read story & mission ›
            </Text>
          </View>
        </View>

        {/* 2-2 Grid of Key Honors */}
        <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' }}>
          <DoctorAwardsGrid showSectionTitle={false} />
        </View>
      </TouchableOpacity>

      {/* App Settings & Language Switcher */}
        <LanguageSettingsCard style={{ marginTop: 14 }} />

        {/* Logout */}
        <Button
          title={t('profile.signOutAdmin', 'Sign Out Admin Account')}
          onPress={handleSignOut}
          variant="outline"
          size="md"
          icon="log-out"
          fullWidth
          style={{ marginTop: 14, borderColor: colors.danger }}
          textStyle={{ color: colors.danger }}
        />

        <View style={styles.versionFooter}>
          <Text style={styles.versionText}>
            SEVASADAN Executive Administration Panel
          </Text>
        </View>
      </ScrollView>
    );
  }

  // 4. PATIENT PROFILE VIEW (Default)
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
      {/* Patient Profile Card */}
      <CompactCard style={styles.profileCard}>
        <View style={styles.profileRow}>
          <View style={styles.patientAvatarBox}>
            <Icon name="user" size={24} color={colors.primary} />
          </View>
          <View style={styles.profileDetails}>
            <View style={styles.nameRow}>
              <Text style={styles.patientName}>{authUser?.name || 'Patient'}</Text>
              <Badge label={authUser?.patientId || t('profile.uhidActive', 'UHID Active')} variant="success" size="sm" />
            </View>
            {authUser?.phone ? (
              <Text style={styles.patientPhone}>+91 {authUser.phone}</Text>
            ) : null}
            {authUser?.age ? (
              <Text style={styles.patientMeta}>Age: {authUser.age} yrs</Text>
            ) : null}
            {authUser?.email ? (
              <Text style={styles.patientMeta}>{authUser.email}</Text>
            ) : null}
          </View>
          <TouchableOpacity
            onPress={openEditProfile}
            style={styles.editProfileBtn}
            activeOpacity={0.8}
          >
            <Icon name="edit" size={13} color={colors.primary} />
            <Text style={styles.editProfileBtnText}>Edit</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statsBar}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{userAppointments.length}</Text>
            <Text style={styles.statLabel}>{t('profile.visits', 'Visits')}</Text>
          </View>
          <View style={styles.statSep} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{userPrescriptions.length}</Text>
            <Text style={styles.statLabel}>{t('profile.prescriptions', 'Prescriptions')}</Text>
          </View>
          <View style={styles.statSep} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{t('common.active', 'Active')}</Text>
            <Text style={styles.statLabel}>{t('profile.uhidProfile', 'UHID Profile')}</Text>
          </View>
        </View>
      </CompactCard>

      {/* Refer & Earn Feature Section */}
      <View style={styles.refMainCard}>
        {/* Top Header Row */}
        <View style={styles.refCardHeaderRow}>
          <View style={styles.refGiftIconWrap}>
            <Icon name="gift" size={20} color="#0D9488" />
          </View>
          <View style={styles.refCardHeaderTextWrap}>
            <Text style={styles.refCardTitle}>{t('profile.referralCardTitle', 'Your Referral Code')}</Text>
            <Text style={styles.refCardSub}>{t('profile.referralCardSub', 'Share code with patients, friends & family')}</Text>
          </View>
        </View>

        {/* Code Container */}
        <View style={styles.refCodeBox}>
          <Text style={styles.refCodeText}>{referralData.referralCode}</Text>
          <TouchableOpacity
            style={styles.refCopyCodeBtn}
            onPress={handleCopyReferralCode}
            activeOpacity={0.8}
          >
            <Icon name="copy" size={13} color="#0F172A" />
            <Text style={styles.refCopyCodeBtnText}>{t('profile.copyCode', 'Copy Code')}</Text>
          </TouchableOpacity>
        </View>

        {/* Copy Invite Link Full Width Button */}
        <TouchableOpacity
          style={styles.refInviteLinkBtn}
          onPress={handleCopyInviteLink}
          activeOpacity={0.85}
        >
          <Icon name="share" size={14} color={colors.white} />
          <Text style={styles.refInviteLinkBtnText}>{t('profile.copyInviteLink', 'Copy Invite Link')}</Text>
        </TouchableOpacity>
      </View>

      {/* 2. Three Colored Stat Cards */}
      <View style={styles.refStatsGrid}>
        {/* Referrals Card */}
        <View style={[styles.refStatCard, styles.refStatCardGreen]}>
          <View style={[styles.refStatIconWrap, styles.refStatIconGreen]}>
            <Icon name="users" size={16} color="#059669" />
          </View>
          <Text style={styles.refStatLabel}>{t('profile.referrals', 'REFERRALS')}</Text>
          <Text style={styles.refStatVal}>{referralData.successfulReferrals}</Text>
        </View>

        {/* Wallet Balance Card */}
        <View style={[styles.refStatCard, styles.refStatCardYellow]}>
          <View style={[styles.refStatIconWrap, styles.refStatIconYellow]}>
            <Icon name="token" size={16} color="#D97706" />
          </View>
          <Text style={styles.refStatLabel}>{t('profile.walletBalance', 'WALLET BALANCE')}</Text>
          <Text style={styles.refStatVal}>₹{referralData.walletBalance}</Text>
        </View>

        {/* Active Coupons Card */}
        <View style={[styles.refStatCard, styles.refStatCardBlue]}>
          <View style={[styles.refStatIconWrap, styles.refStatIconBlue]}>
            <Icon name="gift" size={16} color="#0284C7" />
          </View>
          <Text style={styles.refStatLabel}>{t('profile.activeCoupons', 'ACTIVE COUPONS')}</Text>
          <Text style={styles.refStatVal}>{referralData.activeCoupons}</Text>
        </View>
      </View>

      {referralData.coupons.filter((c) => !c.isUsed).length > 0 && (
        <CompactCard style={styles.couponListCard}>
          <Text style={styles.couponListTitle}>Your Active Discount Coupons</Text>
          <View style={styles.couponRow}>
            {referralData.coupons
              .filter((c) => !c.isUsed)
              .map((c) => (
                <TouchableOpacity
                  key={c.code}
                  style={styles.couponPill}
                  onPress={() =>
                    Alert.alert('Coupon Code', `Use code ${c.code} during consultation or care-service checkout.`)
                  }
                >
                  <Text style={styles.couponPillCode}>{c.code}</Text>
                  {c.discountPercent ? (
                    <Text style={styles.couponPillSub}>{c.discountPercent}% OFF</Text>
                  ) : null}
                </TouchableOpacity>
              ))}
          </View>
        </CompactCard>
      )}

      {/* 3. "HOW IT WORKS" Section */}
      <View style={styles.refHowItWorksCard}>
        <Text style={styles.refHowTag}>{t('profile.howItWorks', 'HOW IT WORKS')}</Text>
        <Text style={styles.refHowTitle}>{t('profile.howItWorksTitle', '3 Simple Steps to Earn Rewards')}</Text>
        <Text style={styles.refHowSubtitle}>
          {t('profile.howItWorksSub', 'Helping your loved ones access quality healthcare gets rewarded instantly.')}
        </Text>

        <View style={styles.refStepsList}>
          {/* Step 01 */}
          <View style={styles.refStepCard}>
            <Text style={styles.refStepNum}>01</Text>
            <Text style={styles.refStepTitle}>{t('profile.step1Title', 'Share Your Code')}</Text>
            <Text style={styles.refStepDesc}>
              {t('profile.step1Desc', 'Send your unique referral code or invite link to friends & family.')}
            </Text>
          </View>

          {/* Step 02 */}
          <View style={styles.refStepCard}>
            <Text style={styles.refStepNum}>02</Text>
            <Text style={styles.refStepTitle}>{t('profile.step2Title', 'Friend Books Consultation')}</Text>
            <Text style={styles.refStepDesc}>
              {t('profile.step2Desc', 'They book an OPD token or online video consultation at any branch.')}
            </Text>
          </View>

          {/* Step 03 */}
          <View style={styles.refStepCard}>
            <Text style={styles.refStepNum}>03</Text>
            <Text style={styles.refStepTitle}>{t('profile.step3Title', 'Earn Cash & Discount Rewards')}</Text>
            <Text style={styles.refStepDesc}>
              {t('profile.step3Desc', 'Instant wallet cashback & care coupons credited directly to your profile.')}
            </Text>
          </View>
        </View>
      </View>

      {/* About Dr. Ankur Deshwali & Janseva Arogyam Hospital Card */}
      <TouchableOpacity
        style={styles.aboutDoctorProfileCard}
        onPress={openAboutDoctorModal}
        activeOpacity={0.88}
      >
        <View style={styles.aboutDoctorRow}>
          <View style={styles.aboutDoctorThumbBox}>
            <Image
              source={require('../images/Dr_Ankur-BFB1qY0S.webp')}
              style={styles.aboutDoctorThumb}
              resizeMode="cover"
            />
            <View style={styles.aboutDoctorCheckDot}>
              <Icon name="check" size={10} color="#FFFFFF" />
            </View>
          </View>
          <View style={styles.aboutDoctorInfoCol}>
            <View style={styles.aboutDoctorTitleRow}>
              <Text style={styles.aboutDoctorName}>Dr. Ankur Deshwali</Text>
              <Badge label="Chief Surgeon" variant="primary" size="sm" />
            </View>
            <Text style={styles.aboutDoctorRoleText}>
              Founder • MBBS, MS, MCh (Pediatric Surgery)
            </Text>
            <Text style={styles.aboutDoctorSubText}>
              Class-I Gazetted • 3× MPPSC • Tap to read story & mission ›
            </Text>
          </View>
        </View>

        {/* 2-2 Grid of Key Honors */}
        <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' }}>
          <DoctorAwardsGrid showSectionTitle={false} />
        </View>
      </TouchableOpacity>

      {/* App Settings & Language Switcher */}
      <LanguageSettingsCard style={{ marginTop: 14 }} />

      {/* Edit Profile Modal */}
      <Modal
        visible={isEditProfileOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsEditProfileOpen(false)}
      >
        <View style={styles.editModalBackdrop}>
          <View style={styles.editModalBox}>
            <Text style={styles.editModalTitle}>Edit Patient Profile</Text>
            <Text style={styles.editFieldLabel}>Full Name *</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              style={styles.editInput}
              placeholder="Enter full name"
              placeholderTextColor="#64748B"
            />
            <Text style={styles.editFieldLabel}>Mobile Number (10 digits)</Text>
            <TextInput
              value={editPhone}
              onChangeText={setEditPhone}
              style={styles.editInput}
              keyboardType="phone-pad"
              maxLength={10}
              placeholder="10-digit mobile"
              placeholderTextColor="#64748B"
            />
            <Text style={styles.editFieldLabel}>Age (Years)</Text>
            <TextInput
              value={editAge}
              onChangeText={setEditAge}
              style={styles.editInput}
              keyboardType="numeric"
              maxLength={3}
              placeholder="e.g. 28"
              placeholderTextColor="#64748B"
            />
            <View style={styles.editModalActions}>
              <Button
                title="Cancel"
                onPress={() => setIsEditProfileOpen(false)}
                variant="outline"
                size="sm"
                style={{ flex: 1 }}
              />
              <Button
                title={isSavingProfile ? 'Saving...' : 'Save Changes'}
                onPress={handleSaveProfile}
                disabled={isSavingProfile}
                size="sm"
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Logout Action Button */}
      <Button
        title={t('profile.signOutPatient', 'Sign Out of Account')}
        onPress={handleSignOut}
        variant="outline"
        size="md"
        icon="log-out"
        fullWidth
        style={{ marginTop: 14, borderColor: colors.danger }}
        textStyle={{ color: colors.danger }}
      />

      <View style={styles.versionFooter}>
        <Text style={styles.versionText}>{t('profile.appVersion', 'SEVASADAN Mobile App v2.0.0 (Build 42)')}</Text>
        <Text style={styles.copyText}>{t('profile.copyright', '© 2026 Sevasadan Super Specialty OPD')}</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F9FC',
  },
  contentContainer: {
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingTop: 10,
    paddingBottom: 28,
  },
  profileCard: {
    marginBottom: 10,
    backgroundColor: colors.white,
    borderColor: '#E2E8F0',
    borderWidth: 1,
  },
  aboutDoctorProfileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginTop: 14,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    elevation: 2,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  aboutDoctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  aboutDoctorThumbBox: {
    position: 'relative',
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: '#E0F2FE',
  },
  aboutDoctorThumb: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  aboutDoctorCheckDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#10B981',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  aboutDoctorInfoCol: {
    flex: 1,
  },
  aboutDoctorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  aboutDoctorName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  aboutDoctorRoleText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 2,
  },
  aboutDoctorSubText: {
    fontSize: 10,
    color: '#64748B',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  patientAvatarBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  deskAvatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  profileDetails: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  patientName: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  docSpecialtyText: {
    fontSize: typography.sizes.xs,
    color: colors.primary,
    fontWeight: typography.weights.bold,
    marginTop: 1,
  },
  docMetaText: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    marginTop: 2,
  },
  patientPhone: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    fontWeight: typography.weights.medium,
    marginTop: 1,
  },
  patientMeta: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    marginTop: 1,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#F8FAFC',
    borderRadius: spacing.borderRadiusSm,
    paddingVertical: 8,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statItem: {
    alignItems: 'center',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statNumber: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  statLabel: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    marginTop: 2,
  },
  statSep: {
    width: 1,
    height: 20,
    backgroundColor: colors.border,
  },
  sectionHeader: {
    marginTop: 10,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  sectionSub: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    marginTop: 1,
  },
  dutyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  dutyStatusSub: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    marginTop: 3,
  },
  dutyToggleBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  dutyBtnActive: {
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#10B981',
  },
  dutyBtnInactive: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  dutyToggleText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  deskCard: {
    marginBottom: 10,
    backgroundColor: colors.white,
    borderColor: '#E2E8F0',
    borderWidth: 1,
  },
  deskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deskIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deskInfo: {
    flex: 1,
  },
  deskTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  deskDesc: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  patientSwitcherGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  switchCard: {
    width: '48.5%',
    backgroundColor: colors.white,
    borderRadius: spacing.borderRadiusSm,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  switchCardActive: {
    borderColor: colors.primary,
    backgroundColor: '#F0F9FF',
  },
  switchTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  switchName: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  switchNameActive: {
    color: colors.primary,
  },
  switchSub: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
  },
  infoCard: {
    marginBottom: 10,
    backgroundColor: colors.white,
    borderColor: '#E2E8F0',
    borderWidth: 1,
  },
  infoTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginBottom: 4,
  },
  infoDesc: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  accreditRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  detailList: {
    paddingVertical: 2,
  },
  detailItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailIconBox: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 9.5,
    color: '#64748B',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 11.5,
    color: '#0F172A',
    fontWeight: '700',
    marginTop: 1,
  },
  versionFooter: {
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 20,
  },
  versionText: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
  },
  copyText: {
    fontSize: typography.sizes.xxs,
    color: colors.textLight,
    marginTop: 2,
  },

  // Refer & Earn Styles
  refMainCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  refCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  refGiftIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  refCardHeaderTextWrap: {
    flex: 1,
  },
  refCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  refCardSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  refCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  refCodeText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.5,
  },
  refCopyCodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  refCopyCodeBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  refInviteLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 12,
  },
  refInviteLinkBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.white,
  },
  refStatsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  refStatCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  refStatCardGreen: {
    backgroundColor: '#F0FDF4',
    borderColor: '#DCFCE7',
  },
  refStatCardYellow: {
    backgroundColor: '#FEFCE8',
    borderColor: '#FEF08A',
  },
  refStatCardBlue: {
    backgroundColor: '#F0F9FF',
    borderColor: '#E0F2FE',
  },
  refStatIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  refStatIconGreen: {
    backgroundColor: '#DCFCE7',
  },
  refStatIconYellow: {
    backgroundColor: '#FEF08A',
  },
  refStatIconBlue: {
    backgroundColor: '#E0F2FE',
  },
  refStatLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  refStatVal: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
  },
  refHowItWorksCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  refHowTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0284C7',
    letterSpacing: 0.8,
    textAlign: 'center',
    marginBottom: 4,
  },
  refHowTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 4,
  },
  refHowSubtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 17,
    marginBottom: 16,
  },
  refStepsList: {
    gap: 10,
  },
  refStepCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 12,
    padding: 14,
  },
  refStepNum: {
    fontSize: 22,
    fontWeight: '900',
    color: '#38BDF8',
    marginBottom: 2,
  },
  refStepTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  refStepDesc: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  editProfileBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  couponListCard: {
    marginBottom: 14,
    padding: 12,
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  couponListTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
    marginBottom: 8,
  },
  couponRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  couponPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#7DD3FC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  couponPillCode: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  couponPillSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  editModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  editModalBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 18,
  },
  editModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  editFieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
    marginTop: 8,
  },
  editInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  editModalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
});
