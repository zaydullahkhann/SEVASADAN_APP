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
import { referralApi } from '../services/api';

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
    isRefreshing,
    refreshAll,
  } = useApp();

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
    totalReferrals: number;
    totalEarnings: number;
    pendingRewards: number;
  }>({
    referralCode: `SEVA-PATIENT-${authUser?.phone ? authUser.phone.slice(-2) : '97'}`,
    totalReferrals: 0,
    totalEarnings: 0,
    pendingRewards: 0,
  });

  useEffect(() => {
    referralApi
      .getDashboard()
      .then((res) => {
        if (res) {
          setReferralData({
            referralCode: res.referralCode || `SEVA-PATIENT-${authUser?.phone ? authUser.phone.slice(-2) : '97'}`,
            totalReferrals: res.totalReferrals ?? 0,
            totalEarnings: res.totalEarnings ?? 0,
            pendingRewards: res.pendingRewards ?? 0,
          });
        }
      })
      .catch(() => {});
  }, [authUser]);

  const handleCopyReferralCode = () => {
    Alert.alert(
      'Referral Code Copied! 📋',
      `Your code: ${referralData.referralCode}\n\nCopied to clipboard. Share with your friends & family!`
    );
  };

  const handleCopyInviteLink = () => {
    const inviteLink = `https://jansevaarogyam.com/invite/${referralData.referralCode}`;
    Share.share({
      message: `Join me on Janseva Arogyam! Use my referral code ${referralData.referralCode} to get instant discounts on doctor consultations & lab tests: ${inviteLink}`,
    }).catch(() => {
      Alert.alert('Invite Link Copied! 🔗', inviteLink);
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
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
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
                <Badge label="Consultant" variant="primary" size="sm" />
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
          <Text style={styles.sectionTitle}>OPD Schedule & Consultation Details</Text>
        </View>

        <CompactCard style={styles.infoCard}>
          <View style={styles.detailList}>
            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="clock" size={14} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>In-Clinic OPD Hours</Text>
                <Text style={styles.detailValue}>Mon – Sat: 09:00 AM – 02:00 PM</Text>
              </View>
            </View>

            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="video" size={14} color="#0F766E" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>Telemedicine Video OPD</Text>
                <Text style={styles.detailValue}>Daily: 06:00 PM – 08:30 PM</Text>
              </View>
            </View>

            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="hospital" size={14} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>Hospital Network Branches</Text>
                <Text style={styles.detailValue}>Sarangpur, Shujalpur & Rajgarh</Text>
              </View>
            </View>

            <View style={[styles.detailItemRow, { borderBottomWidth: 0 }]}>
              <View style={styles.detailIconBox}>
                <Icon name="receipt" size={14} color="#D97706" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>Consultation Fee</Text>
                <Text style={styles.detailValue}>₹400 (In-Clinic) • ₹500 (Video OPD)</Text>
              </View>
            </View>
          </View>
        </CompactCard>

        {/* Sign Out Button */}
        <Button
          title="Sign Out Doctor Account"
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
                <Badge label="Front Desk" variant="accent" size="sm" />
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
              <Text style={styles.statLabel}>Tokens Issued</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: colors.secondaryDark }]}>
                ₹{deskRegister?.cashCollected ?? 6400}
              </Text>
              <Text style={styles.statLabel}>Cash Collected</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>Active</Text>
              <Text style={styles.statLabel}>Counter 1</Text>
            </View>
          </View>
        </CompactCard>

        {/* Shift & Counter Details */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Shift & Counter Details</Text>
        </View>

        <CompactCard style={styles.infoCard}>
          <View style={styles.detailList}>
            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="clock" size={14} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>Reception Shift Hours</Text>
                <Text style={styles.detailValue}>General OPD Shift: 08:30 AM – 05:00 PM</Text>
              </View>
            </View>

            <View style={styles.detailItemRow}>
              <View style={styles.detailIconBox}>
                <Icon name="hospital" size={14} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>Assigned Branch Center</Text>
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
                  <Text style={styles.detailLabel}>Registered Phone Number</Text>
                  <Text style={styles.detailValue}>+91 {authUser.phone}</Text>
                </View>
              </View>
            ) : null}

            <View style={[styles.detailItemRow, { borderBottomWidth: 0 }]}>
              <View style={styles.detailIconBox}>
                <Icon name="user-check" size={14} color="#D97706" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>Portal Access Role</Text>
                <Text style={styles.detailValue}>
                  {activeRole === 'FRONT_DESK'
                    ? 'Front Desk Staff Operator & Cashier'
                    : 'OPD Reception & Token Manager'}
                </Text>
              </View>
            </View>
          </View>
        </CompactCard>

        {/* Logout */}
        <Button
          title="Sign Out Front Desk Account"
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
                <Badge label="Super Admin" variant="primary" size="sm" />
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
              <Text style={styles.statLabel}>Centers</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{doctors.length}</Text>
              <Text style={styles.statLabel}>Doctors</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{appointments.length}</Text>
              <Text style={styles.statLabel}>Total OPDs</Text>
            </View>
          </View>
        </CompactCard>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Hospital Compliance & Systems</Text>
          <Text style={styles.sectionSub}>Network architecture and tele-OPD infrastructure</Text>
        </View>

        <CompactCard style={styles.infoCard}>
          <Text style={styles.infoTitle}>SEVASADAN Super Specialty Network</Text>
          <Text style={styles.infoDesc}>
            Centralized hospital administration for Sarangpur, Shujalpur, Rajgarh, and Biaora OPD branches. Telemedicine integration secured via LiveKit WebRTC Cloud.
          </Text>
          <View style={styles.accreditRow}>
            <Badge label="NMC Certified" variant="success" size="sm" />
            <Badge label="ISO 9001:2015" variant="accent" size="sm" />
            <Badge label="LiveKit Cloud Tele-OPD" variant="primary" size="sm" />
          </View>
        </CompactCard>

        {/* Logout */}
        <Button
          title="Sign Out Admin Account"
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
              <Badge label="UHID Active" variant="success" size="sm" />
            </View>
            {authUser?.phone ? (
              <Text style={styles.patientPhone}>+91 {authUser.phone}</Text>
            ) : null}
            {authUser?.email ? (
              <Text style={styles.patientMeta}>{authUser.email}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.statsBar}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{userAppointments.length}</Text>
            <Text style={styles.statLabel}>Visits</Text>
          </View>
          <View style={styles.statSep} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{userPrescriptions.length}</Text>
            <Text style={styles.statLabel}>Prescriptions</Text>
          </View>
          <View style={styles.statSep} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>Active</Text>
            <Text style={styles.statLabel}>UHID Profile</Text>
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
            <Text style={styles.refCardTitle}>Your Referral Code</Text>
            <Text style={styles.refCardSub}>Share code with patients, friends & family</Text>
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
            <Text style={styles.refCopyCodeBtnText}>Copy Code</Text>
          </TouchableOpacity>
        </View>

        {/* Copy Invite Link Full Width Button */}
        <TouchableOpacity
          style={styles.refInviteLinkBtn}
          onPress={handleCopyInviteLink}
          activeOpacity={0.85}
        >
          <Icon name="share" size={14} color={colors.white} />
          <Text style={styles.refInviteLinkBtnText}>Copy Invite Link</Text>
        </TouchableOpacity>
      </View>

      {/* 2. Three Colored Stat Cards */}
      <View style={styles.refStatsGrid}>
        {/* Referrals Card */}
        <View style={[styles.refStatCard, styles.refStatCardGreen]}>
          <View style={[styles.refStatIconWrap, styles.refStatIconGreen]}>
            <Icon name="users" size={16} color="#059669" />
          </View>
          <Text style={styles.refStatLabel}>REFERRALS</Text>
          <Text style={styles.refStatVal}>{referralData.totalReferrals}</Text>
        </View>

        {/* Wallet Balance Card */}
        <View style={[styles.refStatCard, styles.refStatCardYellow]}>
          <View style={[styles.refStatIconWrap, styles.refStatIconYellow]}>
            <Icon name="token" size={16} color="#D97706" />
          </View>
          <Text style={styles.refStatLabel}>WALLET BALANCE</Text>
          <Text style={styles.refStatVal}>₹{referralData.totalEarnings}</Text>
        </View>

        {/* Active Coupons Card */}
        <View style={[styles.refStatCard, styles.refStatCardBlue]}>
          <View style={[styles.refStatIconWrap, styles.refStatIconBlue]}>
            <Icon name="gift" size={16} color="#0284C7" />
          </View>
          <Text style={styles.refStatLabel}>ACTIVE COUPONS</Text>
          <Text style={styles.refStatVal}>{referralData.pendingRewards}</Text>
        </View>
      </View>

      {/* 3. "HOW IT WORKS" Section */}
      <View style={styles.refHowItWorksCard}>
        <Text style={styles.refHowTag}>HOW IT WORKS</Text>
        <Text style={styles.refHowTitle}>3 Simple Steps to Earn Rewards</Text>
        <Text style={styles.refHowSubtitle}>
          Helping your loved ones access quality healthcare gets rewarded instantly.
        </Text>

        <View style={styles.refStepsList}>
          {/* Step 01 */}
          <View style={styles.refStepCard}>
            <Text style={styles.refStepNum}>01</Text>
            <Text style={styles.refStepTitle}>Share Your Code</Text>
            <Text style={styles.refStepDesc}>
              Send your unique referral code or invite link to friends & family.
            </Text>
          </View>

          {/* Step 02 */}
          <View style={styles.refStepCard}>
            <Text style={styles.refStepNum}>02</Text>
            <Text style={styles.refStepTitle}>Friend Books Consultation</Text>
            <Text style={styles.refStepDesc}>
              They book an OPD token or online video consultation at any branch.
            </Text>
          </View>

          {/* Step 03 */}
          <View style={styles.refStepCard}>
            <Text style={styles.refStepNum}>03</Text>
            <Text style={styles.refStepTitle}>Earn Cash & Discount Rewards</Text>
            <Text style={styles.refStepDesc}>
              Instant wallet cashback & care coupons credited directly to your profile.
            </Text>
          </View>
        </View>
      </View>

      {/* Logout Action Button */}
      <Button
        title="Sign Out of Account"
        onPress={handleSignOut}
        variant="outline"
        size="md"
        icon="log-out"
        fullWidth
        style={{ marginTop: 14, borderColor: colors.danger }}
        textStyle={{ color: colors.danger }}
      />

      <View style={styles.versionFooter}>
        <Text style={styles.versionText}>SEVASADAN Mobile App v2.0.0 (Build 42)</Text>
        <Text style={styles.copyText}>© 2026 Sevasadan Super Specialty OPD</Text>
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
});
