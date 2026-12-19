import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Alert,
  Modal,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useApp } from '../context/AppContext';
import { SPECIALTIES } from '../data/specialties';
import { Icon, IconName } from '../components/common/Icon';
import { DoctorAvatar } from '../components/common/DoctorAvatar';
import { CompactCard } from '../components/common/CompactCard';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { DoctorAwardsGrid } from '../components/common/DoctorAwardsGrid';
import { useTranslation } from '../i18n';

export const HomeScreen: React.FC = () => {
  const {
    doctors,
    adminBranches,
    selectedBranchId,
    openBookingModal,
    openAboutDoctorModal,
    queueStatuses,
    setActiveTab,
    appointments,
    openVideoCall,
    isRefreshing,
    isSyncing,
    isLoading,
    refreshAll,
  } = useApp();

  const { t, isHindi } = useTranslation();

  const availableDoctors = doctors;
  const availableClinics = adminBranches;

  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('all');
  const [profileModalDoctor, setProfileModalDoctor] = useState<(typeof availableDoctors)[0] | null>(null);

  // Filter clinics
  const activeClinic =
    selectedBranchId !== 'all'
      ? availableClinics.find((c) => c.id === selectedBranchId)
      : null;

  const currentQueue = activeClinic
    ? queueStatuses[activeClinic.id]
    : (queueStatuses.sarangpur || Object.values(queueStatuses)[0]);

  const patientsAhead = 0;

  // Filter doctors
  const filteredDoctors = availableDoctors.filter((doc) => {
    const matchesBranch =
      selectedBranchId === 'all' || (doc.clinicsCovered && doc.clinicsCovered.includes(selectedBranchId));
    let matchesSpecialty = true;
    if (selectedSpecialty === 'pediatric') {
      matchesSpecialty = doc.id === 'doc-ankur' || doc.specialization.toLowerCase().includes('pediatric');
    } else if (selectedSpecialty === 'general_medicine') {
      matchesSpecialty = doc.id === 'doc-rajesh' || doc.specialization.toLowerCase().includes('medicine') || doc.specialization.toLowerCase().includes('general');
    } else if (selectedSpecialty === 'gynaecology') {
      matchesSpecialty = doc.id === 'doc-anjali' || doc.specialization.toLowerCase().includes('gynaec');
    } else if (selectedSpecialty === 'orthopedics') {
      matchesSpecialty = doc.id === 'doc-vikram' || doc.specialization.toLowerCase().includes('ortho');
    }
    return matchesBranch && matchesSpecialty;
  });

  const handleEmergencyCall = () => {
    Linking.openURL('tel:18007382723').catch(() => {
      Alert.alert(
        t('auth.emergencyHelplineTitle', '24x7 Emergency Helpline'),
        t('auth.emergencyHelplineMsg', 'Call Toll-Free: 1800-7382-723 or +91 98260 11223')
      );
    });
  };

  const handleCallClinic = (phone: string, branchName: string) => {
    Alert.alert(`${t('common.call', 'Call')} ${branchName}`, `${t('common.call', 'Dial')} ${phone}?`, [
      { text: t('common.cancel', 'Cancel'), style: 'cancel' },
      {
        text: t('common.callNow', 'Call Now'),
        onPress: () =>
          Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => {}),
      },
    ]);
  };

  const handleDirectionsClinic = (clinic: (typeof availableClinics)[0]) => {
    const query = `${clinic.name}, ${clinic.city}, Madhya Pradesh`;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      query
    )}`;
    Linking.openURL(url).catch(() => {
      Alert.alert(t('common.directions', 'Directions'), clinic.address);
    });
  };

  const getSpecialtyIcon = (specId: string): IconName => {
    switch (specId) {
      case 'pediatric':
        return 'baby';
      case 'general_medicine':
        return 'stethoscope';
      case 'gynaecology':
        return 'heart';
      case 'orthopedics':
        return 'bone';
      default:
        return 'activity';
    }
  };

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
      {/* 1. Welcoming Hero Banner */}
      <View style={styles.heroBanner}>
        <View style={styles.heroTextWrap}>
          <View style={styles.heroTitleRow}>
            <Text style={styles.heroGreeting}>{t('home.welcome', 'Welcome to SEVASADAN')}</Text>
            <View style={styles.onlineBadge}>
              <Icon name="zap" size={10} color="#16A34A" />
              <Text style={styles.onlineBadgeText}>{t('home.opdActive', 'OPD Active')}</Text>
            </View>
          </View>
          <Text style={styles.heroSubtitle}>
            {t('home.heroSubtitle', 'Fast OPD tokens & superspecialist consultations across 4 hospital branches')}
          </Text>
        </View>
      </View>

      {/* Featured Chief Surgeon Profile Banner */}
      <TouchableOpacity
        style={styles.featuredDoctorBanner}
        onPress={openAboutDoctorModal}
        activeOpacity={0.88}
        accessibilityLabel="About Dr. Ankur Deshwali & Janseva Arogyam"
      >
        <View style={styles.featuredDocImgWrapper}>
          <Image
            source={require('../images/Dr_Ankur-BFB1qY0S.webp')}
            style={styles.featuredDocImg}
            resizeMode="cover"
          />
          <View style={styles.featuredDocCheck}>
            <Icon name="check" size={10} color="#FFFFFF" />
          </View>
        </View>
        <View style={styles.featuredDocInfo}>
          <View style={styles.featuredBadgeRow}>
            <View style={styles.featuredSurgeonBadge}>
              <Icon name="shield-check" size={10} color={colors.primary} />
              <Text style={styles.featuredSurgeonBadgeText}>FOUNDER & CHIEF SURGEON</Text>
            </View>
            <View style={styles.featuredMppscBadge}>
              <Text style={styles.featuredMppscText}>3× MPPSC</Text>
            </View>
          </View>
          <Text style={styles.featuredDocName}>Dr. Ankur Deshwali</Text>
          <Text style={styles.featuredDocSpecialty} numberOfLines={1}>
            Pediatric, Neonatal & Laparoscopic Surgeon (MCh)
          </Text>
          <View style={styles.featuredDocActionRow}>
            <Text style={styles.featuredDocAction}>
              About Doctor & Hospital Mission
            </Text>
            <Icon name="arrow-right" size={12} color={colors.primary} />
          </View>
        </View>
      </TouchableOpacity>

      {/* 2. Primary Consultation Action Cards (Simplified 2-Card Layout) */}
      <View style={styles.actionGrid}>
        {/* In-Clinic Visit */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => openBookingModal({ consultationMode: 'IN_CLINIC' })}
          style={[styles.actionCard, styles.inClinicCard]}
        >
          <View style={[styles.actionIconBadge, { backgroundColor: colors.primary }]}>
            <Icon name="hospital" size={22} color={colors.white} />
          </View>
          <View style={styles.actionCardContent}>
            <Text style={styles.actionTitle}>{t('home.bookHospitalVisit', 'Book Hospital Visit')}</Text>
            <Text style={styles.actionDesc}>{t('home.bookHospitalDesc', 'Get OPD Token for Doctor Chamber')}</Text>
          </View>
          <View style={styles.actionButtonPill}>
            <Text style={styles.actionButtonText}>{t('home.getToken', 'Get Token')}</Text>
            <Icon name="arrow-right" size={12} color={colors.primary} />
          </View>
        </TouchableOpacity>

        {/* Video Consult (Coming Soon Guard) */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            Alert.alert(
              'Video Consultation Coming Soon',
              'Telemedicine video calls are being upgraded and will be available soon. You can book an instant In-Hospital OPD token now.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Book Hospital Visit',
                  onPress: () => openBookingModal({ consultationMode: 'IN_CLINIC' }),
                },
              ]
            );
          }}
          style={[styles.actionCard, styles.videoCard]}
        >
          <View style={[styles.actionIconBadge, { backgroundColor: colors.secondary }]}>
            <Icon name="video" size={22} color={colors.white} />
          </View>
          <View style={styles.actionCardContent}>
            <Text style={styles.actionTitle}>{t('home.videoConsultation', 'Video Consultation')}</Text>
            <Text style={styles.actionDesc}>{t('home.videoConsultDesc', 'Coming Soon • Upgrade in Progress')}</Text>
          </View>
          <View style={[styles.actionButtonPill, { backgroundColor: '#FEF3C7' }]}>
            <Text style={[styles.actionButtonText, { color: '#B45309' }]}>Coming Soon</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* 4. Specialties Filter */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('home.specialistDoctors', 'Specialist Doctors')}</Text>
        <Text style={styles.sectionSubtitle}>
          {filteredDoctors.length} {t('home.specialistsAvailable', 'specialists available')}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.specialtiesScroll}
      >
        {SPECIALTIES.map((spec) => {
          const isSelected = selectedSpecialty === spec.id;
          const iconName = getSpecialtyIcon(spec.id);
          return (
            <TouchableOpacity
              key={spec.id}
              activeOpacity={0.7}
              onPress={() => setSelectedSpecialty(spec.id)}
              style={[
                styles.specialtyChip,
                isSelected && styles.specialtyChipSelected,
              ]}
            >
              <Icon
                name={iconName}
                size={14}
                color={isSelected ? colors.white : colors.textSecondary}
              />
              <Text
                style={[
                  styles.specialtyName,
                  isSelected && styles.specialtyNameSelected,
                ]}
              >
                {t(`specialties.${spec.id}`, spec.name)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* 5. Doctor List Cards */}
      {(isSyncing || isLoading) && filteredDoctors.length === 0 ? (
        <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 36 }}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={{ marginTop: 12, fontSize: 13, fontWeight: '700', color: colors.text }}>{t('home.loadingDoctors', 'Loading Available Doctors...')}</Text>
          <Text style={{ marginTop: 4, fontSize: 11, color: colors.textMuted }}>{t('home.fetchingDoctors', 'Fetching specialist doctors & OPD roster')}</Text>
        </View>
      ) : filteredDoctors.length === 0 ? (
        <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 36 }}>
          <Icon name="stethoscope" size={32} color={colors.textLight} />
          <Text style={{ marginTop: 12, fontSize: 13, fontWeight: '700', color: colors.text }}>{t('home.noDoctors', 'No Doctors Found')}</Text>
        </View>
      ) : (
        filteredDoctors.map((doc) => {
        const isFemale = doc.id === 'doc-anjali';
        return (
          <CompactCard key={doc.id} style={styles.doctorCard}>
            <View style={styles.doctorCardRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setProfileModalDoctor(doc)}
              >
                <DoctorAvatar
                  gender={isFemale ? 'female' : 'male'}
                  size={54}
                  isHeadSurgeon={!!doc.isHeadSurgeon}
                />
              </TouchableOpacity>
              <View style={styles.doctorCardInfo}>
                <View style={styles.doctorNameRow}>
                  <Text style={styles.doctorName}>{doc.name}</Text>
                  {doc.isHeadSurgeon && (
                    <View style={styles.chiefBadge}>
                      <Text style={styles.chiefBadgeText}>{t('home.chief', 'Chief')}</Text>
                    </View>
                  )}
                </View>
                <View style={styles.doctorMetaRow}>
                  <Text style={styles.doctorExp}>{doc.experienceYears}+ {t('home.yearsExp', 'Yrs Experience')}</Text>
                  <Text style={styles.metaDot}>•</Text>
                  <Text style={styles.doctorFee}>₹{doc.consultationFeeClinic} {t('home.opdFee', 'OPD')}</Text>
                </View>
              </View>
            </View>

            <View style={styles.doctorActionRow}>
              <Button
                title={t('home.bookBtn', 'Book')}
                onPress={() =>
                  openBookingModal({
                    doctorId: doc.id,
                  })
                }
                variant="primary"
                size="sm"
                icon="token"
                style={{ flex: 1 }}
              />
              <Button
                title={t('home.doctorDetails', 'Doctor Details')}
                onPress={() => setProfileModalDoctor(doc)}
                variant="outline"
                size="sm"
                icon="info"
                style={{ flex: 1.1 }}
              />
            </View>
          </CompactCard>
        );
      }))}

      {/* 6. Hospital Branches Section */}
      <View style={[styles.sectionHeader, { marginTop: 14 }]}>
        <Text style={styles.sectionTitle}>{t('home.hospitalBranches', 'Hospital Branches')}</Text>
        <TouchableOpacity
          onPress={() => setActiveTab('clinics')}
          activeOpacity={0.75}
        >
          <Text style={styles.sectionActionLink}>{t('home.viewAllBranches', 'View All ›')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.branchesCarousel}
      >
        {availableClinics.map((clinic) => {
          return (
            <View key={clinic.id} style={styles.branchCardSlide}>
              <View style={styles.branchCardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.branchSlideName}>{clinic.name}</Text>
                  <Text style={styles.branchSlideCity}>
                    {clinic.city}
                  </Text>
                </View>
                {clinic.rating ? (
                  <View style={styles.branchRatingBadge}>
                    <Icon name="star" size={11} color={colors.warning} />
                    <Text style={styles.branchRatingText}>{clinic.rating}</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.branchMetaRow}>
                <Icon name="location" size={12} color={colors.primary} />
                <Text style={styles.branchAddressText} numberOfLines={1}>
                  {clinic.address}
                </Text>
              </View>

              {clinic.operatingHours ? (
                <View style={styles.branchMetaRow}>
                  <Icon name="clock" size={12} color={colors.secondaryDark} />
                  <Text style={styles.branchHoursText} numberOfLines={1}>
                    {clinic.operatingHours}
                  </Text>
                </View>
              ) : null}

              <View style={styles.branchActionRow}>
                <TouchableOpacity
                  style={styles.branchSmallBtn}
                  onPress={() => handleCallClinic(clinic.phone, clinic.name)}
                  activeOpacity={0.75}
                >
                  <Icon name="phone" size={12} color={colors.primary} />
                  <Text style={styles.branchSmallBtnText}>{t('home.callClinic', 'Call')}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.branchSmallBtn}
                  onPress={() => handleDirectionsClinic(clinic)}
                  activeOpacity={0.75}
                >
                  <Icon name="location" size={12} color={colors.primary} />
                  <Text style={styles.branchSmallBtnText}>{t('home.mapDirections', 'Map')}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.branchSmallBtn, styles.branchBookBtn]}
                  onPress={() =>
                    openBookingModal({
                      clinicId: clinic.id,
                      consultationMode: 'IN_CLINIC',
                    })
                  }
                  activeOpacity={0.8}
                >
                  <Icon name="token" size={12} color={colors.white} />
                  <Text style={[styles.branchSmallBtnText, { color: colors.white }]}>
                    {t('home.bookBtn', 'Book')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* 8. Emergency Helpline Banner */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handleEmergencyCall}
        style={styles.emergencyCard}
      >
        <View style={styles.emergencyIconWrap}>
          <Icon name="phone" size={18} color={colors.white} />
        </View>
        <View style={styles.emergencyTextWrap}>
          <Text style={styles.emergencyTitle}>{t('home.emergencyCardTitle', '24x7 Emergency & Trauma Care')}</Text>
          <Text style={styles.emergencySub}>{t('home.emergencyCardSub', 'Toll Free: 1800-7382-723 (Tap to Call)')}</Text>
        </View>
      </TouchableOpacity>

      {/* Doctor Credentials Details Modal */}
      {profileModalDoctor && (
        <Modal
          visible={!!profileModalDoctor}
          animationType="slide"
          transparent
          onRequestClose={() => setProfileModalDoctor(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <Icon name="stethoscope" size={18} color={colors.primary} />
                  <Text style={styles.modalTitle}>{t('home.doctorDetails', 'Doctor Details')}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setProfileModalDoctor(null)}
                  style={styles.modalCloseBtn}
                >
                  <Icon name="close" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                <View style={styles.modalDocTop}>
                  <DoctorAvatar
                    gender={profileModalDoctor.id === 'doc-anjali' ? 'female' : 'male'}
                    size={60}
                    isHeadSurgeon={!!profileModalDoctor.isHeadSurgeon}
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.modalDocName}>{profileModalDoctor.name}</Text>
                    <Text style={styles.modalDocSpecialty}>
                      {profileModalDoctor.specialization}
                    </Text>
                    <Text style={styles.modalDocQual}>
                      {profileModalDoctor.qualification}
                    </Text>
                    <Text style={styles.modalDocReg}>
                      {t('common.registration', 'Registration')}: {profileModalDoctor.regNumber}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalSection}>
                  <Text style={styles.modalSectionHeading}>{t('home.aboutDoctor', 'About Doctor')}</Text>
                  <Text style={styles.modalSectionBody}>{profileModalDoctor.bio}</Text>
                </View>

                {/* 2-2 Awards Grid for Chief Surgeon Dr. Ankur Deshwali */}
                {(profileModalDoctor.id === 'doc-ankur' || profileModalDoctor.isHeadSurgeon) && (
                  <View style={{ marginBottom: 14 }}>
                    <DoctorAwardsGrid showSectionTitle={true} />

                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: '#EFF6FF',
                        padding: 10,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: '#BAE6FD',
                        marginTop: 10,
                      }}
                      onPress={() => {
                        setProfileModalDoctor(null);
                        openAboutDoctorModal();
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <Icon name="shield-check" size={14} color={colors.primary} />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                          {isHindi
                            ? 'विस्तृत जीवन परिचय एवं अस्पताल मिशन पढ़ें'
                            : 'Read Full Doctor Story & Hospital Mission'}
                        </Text>
                      </View>
                      <Icon name="chevron-right" size={13} color={colors.primary} />
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.modalSection}>
                  <Text style={styles.modalSectionHeading}>{t('home.chamberSchedule', 'OPD Chamber Schedule')}</Text>
                  <View style={styles.scheduleRow}>
                    <Icon name="clock" size={14} color={colors.primary} />
                    <Text style={styles.scheduleDetailText}>
                      {profileModalDoctor.opdSchedule}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalSection}>
                  <Text style={styles.modalSectionHeading}>{t('home.consultationFees', 'Consultation Fees')}</Text>
                  <View style={styles.feeGrid}>
                    <View style={styles.feeItem}>
                      <Text style={styles.feeItemLabel}>{t('home.inClinicOpd', 'In-Clinic OPD Visit')}</Text>
                      <Text style={styles.feeItemValue}>
                        ₹{profileModalDoctor.consultationFeeClinic}
                      </Text>
                    </View>
                    <View style={styles.feeItem}>
                      <Text style={styles.feeItemLabel}>{t('home.videoConsultFee', 'Video Consultation')}</Text>
                      <Text style={styles.feeItemValue}>
                        ₹{profileModalDoctor.consultationFeeOnline}
                      </Text>
                    </View>
                  </View>
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <Button
                  title={t('home.bookAppointment', 'Book Appointment')}
                  onPress={() => {
                    const docId = profileModalDoctor.id;
                    setProfileModalDoctor(null);
                    openBookingModal({
                      doctorId: docId,
                    });
                  }}
                  variant="primary"
                  size="md"
                  icon="token"
                  fullWidth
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
    backgroundColor: colors.background,
  },
  contentContainer: {
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingTop: 12,
    paddingBottom: 28,
  },
  heroBanner: {
    backgroundColor: colors.primaryLight,
    borderRadius: spacing.borderRadiusMd,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  heroTextWrap: {
    gap: 2,
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  onlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  onlineBadgeText: {
    fontSize: 9.5,
    fontWeight: typography.weights.bold,
    color: '#15803D',
  },
  heroGreeting: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  heroSubtitle: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  activeTokenCard: {
    backgroundColor: colors.white,
    borderRadius: spacing.borderRadiusMd,
    borderWidth: 1.5,
    borderColor: colors.primary,
    padding: 12,
    marginBottom: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  activeTokenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSecondary,
  },
  activeTokenHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulsingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pulsingDotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16A34A',
  },
  activeTokenHeaderTitle: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  activeTokenBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  tokenNumberBox: {
    backgroundColor: colors.primaryLight,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  tokenNumberLabel: {
    fontSize: 8.5,
    fontWeight: typography.weights.bold,
    color: colors.primary,
    letterSpacing: 0.5,
  },
  tokenNumberValue: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.extraBold,
    color: colors.primary,
    marginTop: 1,
  },
  activeTokenDetails: {
    flex: 1,
  },
  activeTokenDoctor: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  activeTokenClinic: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    marginTop: 1,
  },
  queueStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  queueStatusText: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
  },
  activeTokenActions: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceSecondary,
  },
  passActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surfaceSecondary,
    paddingVertical: 7,
    borderRadius: 6,
  },
  passActionBtnPrimary: {
    backgroundColor: colors.accent,
  },
  passActionBtnSecondary: {
    backgroundColor: colors.secondaryLight,
  },
  passActionBtnText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semiBold,
    color: colors.primary,
  },
  featuredDoctorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    elevation: 2,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    gap: 12,
  },
  featuredDocImgWrapper: {
    position: 'relative',
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: '#E0F2FE',
  },
  featuredDocImg: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  featuredDocCheck: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#10B981',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  featuredDocInfo: {
    flex: 1,
  },
  featuredBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  featuredSurgeonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0F9FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  featuredSurgeonBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.4,
  },
  featuredMppscBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  featuredMppscText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#D97706',
  },
  featuredDocName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 1,
  },
  featuredDocSpecialty: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 4,
  },
  featuredDocActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  featuredDocAction: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.primary,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  actionCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: spacing.borderRadiusMd,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'space-between',
    minHeight: 125,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  inClinicCard: {
    borderColor: '#BFDBFE',
  },
  videoCard: {
    borderColor: '#99F6E4',
  },
  actionIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionCardContent: {
    marginBottom: 8,
  },
  actionTitle: {
    fontSize: typography.sizes.sm + 0.5,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  actionDesc: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    marginTop: 2,
  },
  actionButtonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primaryLight,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  actionButtonText: {
    fontSize: typography.sizes.xxs,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  liveQueueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    borderRadius: spacing.borderRadiusMd,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 3,
    elevation: 1,
  },
  liveQueueLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  liveIndicator: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.secondary,
  },
  liveQueueTitle: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semiBold,
    color: colors.textSecondary,
  },
  liveQueueSub: {
    fontSize: typography.sizes.xs,
    color: colors.text,
    marginTop: 1,
  },
  liveQueueHighlight: {
    fontWeight: typography.weights.extraBold,
    color: colors.primary,
  },
  liveQueueAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.surfaceSecondary,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  liveQueueLink: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semiBold,
    color: colors.primary,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  sectionSubtitle: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
  },
  specialtiesScroll: {
    gap: 8,
    marginBottom: 12,
  },
  specialtyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  specialtyChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  specialtyName: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    fontWeight: typography.weights.medium,
  },
  specialtyNameSelected: {
    color: colors.white,
    fontWeight: typography.weights.bold,
  },
  doctorCard: {
    backgroundColor: colors.white,
    borderRadius: spacing.borderRadiusMd,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  doctorCardRow: {
    flexDirection: 'row',
    gap: 12,
  },
  doctorCardInfo: {
    flex: 1,
  },
  doctorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  doctorName: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  chiefBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  chiefBadgeText: {
    fontSize: typography.sizes.xxs - 1,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  doctorSpecialty: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    marginTop: 1,
  },
  doctorQual: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    marginTop: 1,
  },
  doctorMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.warningLight,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  ratingText: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: '#92400E',
  },
  metaDot: {
    fontSize: 10,
    color: colors.textLight,
  },
  doctorExp: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
  },
  doctorFee: {
    fontSize: typography.sizes.xxs,
    fontWeight: typography.weights.bold,
    color: colors.secondaryDark,
  },
  doctorActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceSecondary,
  },
  doctorInfoBtn: {
    width: 34,
    height: 34,
    borderRadius: 6,
    backgroundColor: colors.surfaceSecondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionActionLink: {
    fontSize: typography.sizes.xs,
    color: colors.primary,
    fontWeight: typography.weights.bold,
  },
  carePromoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: spacing.borderRadiusMd,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginBottom: 10,
    shadowColor: colors.shadow,
    shadowOpacity: 0.04,
    elevation: 1,
  },
  carePromoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  carePromoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  carePromoBadgeText: {
    fontSize: 9.5,
    fontWeight: typography.weights.bold,
    color: '#B45309',
  },
  carePromoTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginBottom: 2,
  },
  carePromoSub: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
    lineHeight: 15,
    marginBottom: 8,
  },
  careTagsRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  careTagItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  careTagText: {
    fontSize: 10,
    fontWeight: typography.weights.semiBold,
    color: colors.text,
  },
  branchesCarousel: {
    gap: 10,
    paddingBottom: 4,
    marginBottom: 12,
  },
  branchCardSlide: {
    width: 255,
    backgroundColor: '#FFFFFF',
    borderRadius: spacing.borderRadiusMd,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: colors.shadow,
    shadowOpacity: 0.05,
    elevation: 2,
  },
  branchCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  branchSlideName: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  branchSlideCity: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  branchRatingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  branchRatingText: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  branchMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 4,
  },
  branchAddressText: {
    fontSize: 10.5,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 14,
  },
  branchHoursText: {
    fontSize: 10,
    color: colors.textMuted,
    flex: 1,
  },
  branchQueuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  branchStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16A34A',
  },
  branchQueueStatusText: {
    fontSize: 9.5,
    fontWeight: typography.weights.semiBold,
    color: '#15803D',
  },
  branchActionRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  branchSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 5,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
    flex: 1,
  },
  branchSmallBtnText: {
    fontSize: 10.5,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  branchBookBtn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    flex: 1.4,
  },
  emergencyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.danger,
    borderRadius: spacing.borderRadiusMd,
    padding: 12,
    gap: 12,
  },
  emergencyIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emergencyTextWrap: {
    flex: 1,
  },
  emergencyTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.white,
  },
  emergencySub: {
    fontSize: typography.sizes.xs,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 1,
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
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  modalDocTop: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    padding: 12,
    borderRadius: spacing.borderRadiusMd,
    marginBottom: 14,
  },
  modalDocName: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  modalDocSpecialty: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    marginTop: 1,
  },
  modalDocQual: {
    fontSize: typography.sizes.xxs,
    color: colors.primary,
    fontWeight: typography.weights.medium,
    marginTop: 2,
  },
  modalDocReg: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
    marginTop: 2,
  },
  modalSection: {
    marginBottom: 14,
  },
  modalSectionHeading: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  modalSectionBody: {
    fontSize: typography.sizes.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    padding: 10,
    borderRadius: 8,
  },
  scheduleDetailText: {
    fontSize: typography.sizes.xs,
    color: colors.primary,
    fontWeight: typography.weights.medium,
  },
  feeGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  feeItem: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    padding: 10,
    borderRadius: 8,
  },
  feeItemLabel: {
    fontSize: typography.sizes.xxs,
    color: colors.textMuted,
  },
  feeItemValue: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginTop: 2,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  passHospitalBox: {
    backgroundColor: colors.primaryLight,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  passHospitalTitle: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.primary,
    letterSpacing: 0.5,
  },
  passHospitalSub: {
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  passTokenDisplayBox: {
    backgroundColor: colors.surfaceSecondary,
    padding: 14,
    borderRadius: spacing.borderRadiusMd,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  passTokenLabel: {
    fontSize: typography.sizes.xxs,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  passTokenBigText: {
    fontSize: 32,
    fontWeight: typography.weights.extraBold,
    color: colors.primary,
    marginVertical: 4,
  },
  passTable: {
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  passTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSecondary,
  },
  passTableKey: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
  },
  passTableVal: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  passInstructionBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  passInstructionText: {
    flex: 1,
    fontSize: typography.sizes.xxs,
    color: colors.textSecondary,
    lineHeight: 15,
  },
});

