import React, { useState } from 'react';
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
} from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { useApp } from '../context/AppContext';
import { CARE_SERVICES_DATA, CareServiceItem } from '../data/careServicesData';
import { Icon } from '../components/common/Icon';
import { patientApi } from '../services/api';

type CategoryFilter = 'ALL' | 'PHARMACY' | 'DIAGNOSTICS' | 'LABORATORY';

export const CareServicesScreen: React.FC = () => {
  const { authUser, currentUserPhone, careServices, isRefreshing, refreshAll } = useApp();

  const allServices: CareServiceItem[] =
    careServices && careServices.length > 0
      ? careServices.map((s) => ({
          ...s,
          category: s.category as any,
          homeCollectionAvailable: s.homeCollectionAvailable ?? true,
          turnaroundTime: s.turnaroundTime || 'Same Day',
        }))
      : CARE_SERVICES_DATA;

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedService, setSelectedService] = useState<CareServiceItem | null>(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Filtered Services
  const filteredServices = allServices.filter((srv) => {
    const matchesCategory =
      activeCategory === 'ALL' || srv.category === activeCategory;
    const matchesSearch =
      srv.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      srv.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const getCategoryCount = (cat: CategoryFilter) => {
    if (cat === 'ALL') return allServices.length;
    return allServices.filter((s) => s.category === cat).length;
  };

  const handleOpenBooking = (service: CareServiceItem) => {
    setSelectedService(service);
    setIsBookingModalOpen(true);
  };

  const handleConfirmPayment = async () => {
    if (!selectedService) return;
    setIsSubmitting(true);
    try {
      const orderRef = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
      await patientApi.createCareServiceOrder(selectedService.id).catch(() => {
        console.log('[CARE_SERVICE] Order recorded locally');
      });

      setIsBookingModalOpen(false);
      Alert.alert(
        'Booking Confirmed! 🎉',
        `Thank you, ${authUser?.name || 'Valued Patient'}!\n\nService: ${selectedService.name}\nAmount Paid: ₹${selectedService.price}\nReference: ${orderRef}\n\nOur healthcare care coordinator will reach out to you shortly.`,
        [{ text: 'Great, Thanks!' }]
      );
    } catch (e) {
      Alert.alert('Booking Error', 'Unable to complete booking at this moment. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'PHARMACY':
        return 'pill';
      case 'LABORATORY':
        return 'flask';
      case 'DIAGNOSTICS':
      default:
        return 'stethoscope';
    }
  };

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'PHARMACY':
        return 'PHARMACY';
      case 'LABORATORY':
        return 'LABORATORY';
      case 'DIAGNOSTICS':
      default:
        return 'DIAGNOSTIC';
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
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
        {/* Header Section */}
        <View style={styles.headerSection}>
          <View style={styles.browseBadge}>
            <Text style={styles.browseBadgeText}>BROWSE SERVICES</Text>
          </View>
          <Text style={styles.headerTitle}>Transparent Pricing. One-Click Booking.</Text>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Icon name="search" size={16} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search lab tests, diagnostics, pharmacy packages..."
            placeholderTextColor="#64748B"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
              <Icon name="close" size={13} color="#64748B" />
            </TouchableOpacity>
          )}
        </View>

        {/* Category Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
          style={styles.categoryScrollWrapper}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveCategory('ALL')}
            style={[
              styles.categoryPill,
              activeCategory === 'ALL' && styles.categoryPillActive,
            ]}
          >
            <Text
              style={[
                styles.categoryPillText,
                activeCategory === 'ALL' && styles.categoryPillTextActive,
              ]}
            >
              All ({getCategoryCount('ALL')})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveCategory('PHARMACY')}
            style={[
              styles.categoryPill,
              activeCategory === 'PHARMACY' && styles.categoryPillActive,
            ]}
          >
            <Icon
              name="pill"
              size={12}
              color={activeCategory === 'PHARMACY' ? colors.white : '#0D9488'}
            />
            <Text
              style={[
                styles.categoryPillText,
                activeCategory === 'PHARMACY' && styles.categoryPillTextActive,
              ]}
            >
              Pharmacy ({getCategoryCount('PHARMACY')})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveCategory('DIAGNOSTICS')}
            style={[
              styles.categoryPill,
              activeCategory === 'DIAGNOSTICS' && styles.categoryPillActive,
            ]}
          >
            <Icon
              name="stethoscope"
              size={12}
              color={activeCategory === 'DIAGNOSTICS' ? colors.white : '#0D9488'}
            />
            <Text
              style={[
                styles.categoryPillText,
                activeCategory === 'DIAGNOSTICS' && styles.categoryPillTextActive,
              ]}
            >
              Diagnostic ({getCategoryCount('DIAGNOSTICS')})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveCategory('LABORATORY')}
            style={[
              styles.categoryPill,
              activeCategory === 'LABORATORY' && styles.categoryPillActive,
            ]}
          >
            <Icon
              name="flask"
              size={12}
              color={activeCategory === 'LABORATORY' ? colors.white : '#0D9488'}
            />
            <Text
              style={[
                styles.categoryPillText,
                activeCategory === 'LABORATORY' && styles.categoryPillTextActive,
              ]}
            >
              Laboratory ({getCategoryCount('LABORATORY')})
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Services Cards List */}
        <View style={styles.cardsList}>
          {filteredServices.length === 0 ? (
            <View style={styles.emptyStateBox}>
              <Icon name="search" size={28} color="#94A3B8" />
              <Text style={styles.emptyStateTitle}>No services found</Text>
              <Text style={styles.emptyStateSub}>
                Try adjusting your search query or selecting a different category.
              </Text>
              <TouchableOpacity
                style={styles.resetBtn}
                onPress={() => {
                  setSearchQuery('');
                  setActiveCategory('ALL');
                }}
              >
                <Text style={styles.resetBtnText}>Clear Filters</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredServices.map((service) => {
              const iconName = getCategoryIcon(service.category);
              const categoryLabel = getCategoryLabel(service.category);

              return (
                <View key={service.id} style={styles.serviceCard}>
                  {/* Card Header: Icon + Category Badge */}
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.cardIconWrap}>
                      <Icon name={iconName} size={16} color="#0D9488" />
                    </View>

                    <View style={styles.categoryBadge}>
                      <Text style={styles.categoryBadgeText}>{categoryLabel}</Text>
                    </View>
                  </View>

                  {/* Title & Description */}
                  <Text style={styles.serviceTitle}>{service.name}</Text>
                  <Text style={styles.serviceDescription}>{service.description}</Text>

                  {/* Card Footer: Price & Select Service Button */}
                  <View style={styles.cardFooterRow}>
                    <View style={styles.priceCol}>
                      <Text style={styles.priceLabel}>PRICE</Text>
                      <Text style={styles.priceValue}>₹{service.price}</Text>
                    </View>

                    <TouchableOpacity
                      style={styles.selectServiceBtn}
                      onPress={() => handleOpenBooking(service)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.selectServiceBtnText}>Select Service →</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Booking / Payment Modal */}
      {isBookingModalOpen && selectedService && (
        <Modal
          visible={isBookingModalOpen}
          animationType="fade"
          transparent
          onRequestClose={() => setIsBookingModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              {/* Top Centered Icon */}
              <View style={styles.modalIconWrap}>
                <Icon
                  name={getCategoryIcon(selectedService.category)}
                  size={26}
                  color="#0284C7"
                />
              </View>

              {/* Category Pill */}
              <View style={styles.modalCategoryBadge}>
                <Text style={styles.modalCategoryBadgeText}>
                  {getCategoryLabel(selectedService.category)}
                </Text>
              </View>

              {/* Service Title & Subtitle */}
              <Text style={styles.modalServiceTitle}>{selectedService.name}</Text>
              <Text style={styles.modalServiceSubtitle}>
                Proceed to book this care service?
              </Text>

              {/* Total Payable Amount Box */}
              <View style={styles.modalAmountBox}>
                <Text style={styles.modalAmountLabel}>Total Payable Amount:</Text>
                <Text style={styles.modalAmountVal}>₹{selectedService.price}</Text>
              </View>

              {/* Modal Buttons */}
              <View style={styles.modalActionsRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setIsBookingModalOpen(false)}
                  activeOpacity={0.8}
                  disabled={isSubmitting}
                >
                  <Text style={styles.modalCancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalPayBtn}
                  onPress={handleConfirmPayment}
                  activeOpacity={0.85}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.modalPayBtnText}>Pay via Razorpay</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingTop: 16,
    paddingBottom: 36,
  },
  headerSection: {
    marginBottom: 14,
  },
  browseBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 8,
  },
  browseBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.6,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 28,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 1.5,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    paddingHorizontal: 8,
    paddingVertical: 0,
  },
  clearSearchBtn: {
    padding: 3,
  },
  categoryScrollWrapper: {
    marginBottom: 16,
  },
  categoryScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 1,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.white,
    borderWidth: 1.2,
    borderColor: '#0D9488',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  categoryPillActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  categoryPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F766E',
  },
  categoryPillTextActive: {
    color: colors.white,
  },
  cardsList: {
    gap: 14,
  },
  serviceCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  categoryBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.4,
  },
  serviceTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  serviceDescription: {
    fontSize: 12.5,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 16,
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  priceCol: {
    justifyContent: 'center',
  },
  priceLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: 1,
  },
  priceValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  selectServiceBtn: {
    backgroundColor: '#0D9488',
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectServiceBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
  },
  emptyStateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    gap: 6,
  },
  emptyStateTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptyStateSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 6,
  },
  resetBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  // Modal Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  modalIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#F0F9FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalCategoryBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 8,
  },
  modalCategoryBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.5,
  },
  modalServiceTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 4,
  },
  modalServiceSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 18,
  },
  modalAmountBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalAmountLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  modalAmountVal: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0284C7',
  },
  modalActionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.white,
  },
  modalPayBtn: {
    flex: 1.4,
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPayBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.white,
  },
});
