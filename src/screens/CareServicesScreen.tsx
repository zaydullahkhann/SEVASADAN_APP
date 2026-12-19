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
import {
  QrPaymentSection,
  QrScreenshotFile,
  isValidUtr12,
} from '../components/common/QrPaymentSection';
import { patientApi } from '../services/api';
import { useTranslation } from '../i18n';

type CategoryFilter = 'ALL' | 'PHARMACY' | 'DIAGNOSTICS' | 'LABORATORY';

export const CareServicesScreen: React.FC = () => {
  const { t } = useTranslation();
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
  const [servicePaymentMode, setServicePaymentMode] = useState<'QR' | 'CASH'>('QR');
  const [serviceUtr, setServiceUtr] = useState<string>('');
  const [serviceScreenshot, setServiceScreenshot] = useState<QrScreenshotFile | null>(null);
  const [serviceCouponCode, setServiceCouponCode] = useState<string>('');
  const [serviceUseWallet, setServiceUseWallet] = useState<boolean>(false);

  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState<boolean>(false);
  const [ordersList, setOrdersList] = useState<any[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(false);

  const handleOpenOrders = async () => {
    setIsOrdersModalOpen(true);
    setIsLoadingOrders(true);
    try {
      const res = await patientApi.getCareServiceOrders();
      const raw = (res as any)?.orders || (res as any)?.data?.orders || [];
      setOrdersList(Array.isArray(raw) ? raw : []);
    } catch {
      setOrdersList([]);
    } finally {
      setIsLoadingOrders(false);
    }
  };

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
    setServicePaymentMode('QR');
    setServiceUtr('');
    setServiceScreenshot(null);
    setServiceCouponCode('');
    setServiceUseWallet(false);
    setIsBookingModalOpen(true);
  };

  const handleConfirmPayment = async () => {
    if (!selectedService) return;

    if (servicePaymentMode === 'QR') {
      const cleanUtr = serviceUtr.replace(/\D/g, '').trim();
      if (!isValidUtr12(cleanUtr)) {
        Alert.alert('Invalid UTR', 'Please enter the exact 12-digit UPI UTR reference number.');
        return;
      }
      if (!serviceScreenshot) {
        Alert.alert('Screenshot Required', 'Please upload your UPI QR payment screenshot.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      let res: any = null;
      if (servicePaymentMode === 'QR') {
        const formData = new FormData();
        formData.append('paymentMode', 'QR');
        formData.append('utrNumber', serviceUtr.replace(/\D/g, '').trim());
        if (serviceCouponCode.trim()) {
          formData.append('couponCode', serviceCouponCode.trim().toUpperCase());
        }
        if (serviceUseWallet) {
          formData.append('useWalletBalance', 'true');
        }
        if (serviceScreenshot) {
          formData.append('paymentScreenshot', {
            uri: serviceScreenshot.uri,
            name: serviceScreenshot.name,
            type: serviceScreenshot.type || 'image/jpeg',
          } as any);
        }
        res = await patientApi.createCareServiceOrder(selectedService.id, formData);
      } else {
        res = await patientApi.createCareServiceOrder(selectedService.id, {
          paymentMode: 'CASH',
          ...(serviceCouponCode.trim()
            ? { couponCode: serviceCouponCode.trim().toUpperCase() }
            : {}),
          useWalletBalance: serviceUseWallet,
        });
      }

      const orderRef = res?.order?.id ? `ORD-${String(res.order.id).slice(0, 6).toUpperCase()}` : `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
      setIsBookingModalOpen(false);
      Alert.alert(
        servicePaymentMode === 'QR'
          ? 'Payment Proof Submitted! 🎉'
          : t('careServices.bookingConfirmed', 'Booking Confirmed! 🎉'),
        servicePaymentMode === 'QR'
          ? `Thank you, ${authUser?.name || 'Valued Patient'}!\n\nService: ${selectedService.name}\nAmount: ₹${selectedService.price}\nUTR: ${serviceUtr}\nReference: ${orderRef}\n\nYour UPI payment proof has been submitted and is awaiting verification.`
          : `Thank you, ${authUser?.name || 'Valued Patient'}!\n\nService: ${selectedService.name}\nAmount Payable at Counter: ₹${selectedService.price}\nReference: ${orderRef}\n\n${t('careServices.bookingConfirmedMsg', 'Our healthcare coordinator will reach out to you shortly.')}`,
        [{ text: t('common.greatThanks', 'Great, Thanks!') }]
      );
    } catch (e: any) {
      Alert.alert(
        t('careServices.bookingError', 'Booking Error'),
        e?.message || t('careServices.bookingErrorMsg', 'Unable to complete booking at this moment. Please try again.')
      );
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
        return t('careServices.pharmacy', 'PHARMACY');
      case 'LABORATORY':
        return t('careServices.laboratory', 'LABORATORY');
      case 'DIAGNOSTICS':
      default:
        return t('careServices.diagnostic', 'DIAGNOSTIC');
    }
  };

  const getCategoryTheme = (category: string) => {
    switch (category) {
      case 'PHARMACY':
        return {
          iconBg: '#ECFDF5',
          iconColor: '#059669',
          badgeBg: '#F0FDF4',
          badgeBorder: '#BBF7D0',
          badgeText: '#15803D',
        };
      case 'LABORATORY':
        return {
          iconBg: '#EEF2FF',
          iconColor: '#4F46E5',
          badgeBg: '#EEF2FF',
          badgeBorder: '#C7D2FE',
          badgeText: '#4338CA',
        };
      case 'DIAGNOSTICS':
      default:
        return {
          iconBg: '#F0F9FF',
          iconColor: '#0284C7',
          badgeBg: '#F0F9FF',
          badgeBorder: '#BAE6FD',
          badgeText: '#0369A1',
        };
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
          <View style={styles.headerTopRow}>
            <View style={styles.browseBadge}>
              <Text style={styles.browseBadgeText}>{t('careServices.browseServices', 'BROWSE SERVICES')}</Text>
            </View>
            <TouchableOpacity
              style={styles.myOrdersBtn}
              onPress={handleOpenOrders}
              activeOpacity={0.85}
            >
              <Icon name="receipt" size={13} color={colors.primary} />
              <Text style={styles.myOrdersBtnText}>My Orders</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.headerTitle}>{t('careServices.headerTitle', 'Transparent Pricing. One-Click Booking.')}</Text>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Icon name="search" size={16} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            placeholder={t('careServices.searchPlaceholder', 'Search lab tests, diagnostics, pharmacy packages...')}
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
              {t('common.all', 'All')} ({getCategoryCount('ALL')})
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
              {t('careServices.pharmacy', 'Pharmacy')} ({getCategoryCount('PHARMACY')})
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
              {t('careServices.diagnostics', 'Diagnostics')} ({getCategoryCount('DIAGNOSTICS')})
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
              {t('careServices.laboratory', 'Laboratory')} ({getCategoryCount('LABORATORY')})
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Services Cards List */}
        <View style={styles.cardsList}>
          {filteredServices.length === 0 ? (
            <View style={styles.emptyStateBox}>
              <Icon name="search" size={28} color="#94A3B8" />
              <Text style={styles.emptyStateTitle}>{t('careServices.noServices', 'No services found')}</Text>
              <Text style={styles.emptyStateSub}>
                {t('careServices.adjustQuery', 'Try adjusting your search query or selecting a different category.')}
              </Text>
              <TouchableOpacity
                style={styles.resetBtn}
                onPress={() => {
                  setSearchQuery('');
                  setActiveCategory('ALL');
                }}
              >
                <Text style={styles.resetBtnText}>{t('appointments.clearFilters', 'Clear Filters')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredServices.map((service) => {
              const iconName = getCategoryIcon(service.category);
              const categoryLabel = getCategoryLabel(service.category);
              const theme = getCategoryTheme(service.category);

              return (
                <TouchableOpacity
                  key={service.id}
                  style={styles.serviceCard}
                  onPress={() => handleOpenBooking(service)}
                  activeOpacity={0.75}
                >
                  {/* Card Main Row: Icon + Details */}
                  <View style={styles.cardMainRow}>
                    <View style={[styles.cardIconWrap, { backgroundColor: theme.iconBg }]}>
                      <Icon name={iconName} size={18} color={theme.iconColor} />
                    </View>

                    <View style={styles.cardCenterCol}>
                      <View style={styles.cardTopMetaRow}>
                        <Text style={styles.serviceTitle} numberOfLines={1}>
                          {service.name}
                        </Text>
                        <View
                          style={[
                            styles.categoryBadge,
                            { backgroundColor: theme.badgeBg, borderColor: theme.badgeBorder },
                          ]}
                        >
                          <Text style={[styles.categoryBadgeText, { color: theme.badgeText }]}>
                            {categoryLabel}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.serviceDescription} numberOfLines={2}>
                        {service.description}
                      </Text>

                      {/* Meta chips: Turnaround & Home Collection */}
                      <View style={styles.metaChipsRow}>
                        {service.turnaroundTime ? (
                          <View style={styles.metaChip}>
                            <Icon name="clock" size={10} color="#64748B" />
                            <Text style={styles.metaChipText}>{service.turnaroundTime}</Text>
                          </View>
                        ) : null}
                        {service.homeCollectionAvailable ? (
                          <View style={[styles.metaChip, styles.metaChipHighlight]}>
                            <Icon name="check" size={10} color="#059669" />
                            <Text style={styles.metaChipTextHighlight}>{t('careServices.homeCollection', 'Home Collection Available')}</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  {/* Card Footer: Price & Select Service Button */}
                  <View style={styles.cardFooterRow}>
                    <View style={styles.priceContainer}>
                      <Text style={styles.priceCurrency}>₹</Text>
                      <Text style={styles.priceValue}>{service.price}</Text>
                      <Text style={styles.priceTaxLabel}>{t('careServices.inclTaxes', 'incl. taxes')}</Text>
                    </View>

                    <View style={styles.selectServiceBtn}>
                      <Text style={styles.selectServiceBtnText}>{t('careServices.bookService', 'Select Service')}</Text>
                      <Icon name="arrow-right" size={11} color={colors.white} />
                    </View>
                  </View>
                </TouchableOpacity>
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
            <View style={[styles.modalCard, { maxHeight: '90%', paddingHorizontal: 14 }]}>
              <ScrollView
                style={{ width: '100%' }}
                contentContainerStyle={{ alignItems: 'center', paddingBottom: 8 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {/* Top Centered Icon */}
                <View style={styles.modalIconWrap}>
                  <Icon
                    name={getCategoryIcon(selectedService.category)}
                    size={24}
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
                <Text style={[styles.modalServiceSubtitle, { marginBottom: 12 }]}>
                  {t('careServices.proceedToBook', 'Select payment mode to book this care service')}
                </Text>

                {/* Total Payable Amount Box */}
                <View style={[styles.modalAmountBox, { marginBottom: 12 }]}>
                  <Text style={styles.modalAmountLabel}>{t('careServices.totalPayable', 'Total Amount Payable')}:</Text>
                  <Text style={styles.modalAmountVal}>₹{selectedService.price}</Text>
                </View>

                {/* Payment Mode Selector: UPI QR vs Cash */}
                <View style={styles.modeSelectorRow}>
                  <TouchableOpacity
                    style={[
                      styles.modePillBtn,
                      servicePaymentMode === 'QR' && styles.modePillBtnActive,
                    ]}
                    onPress={() => setServicePaymentMode('QR')}
                    activeOpacity={0.8}
                  >
                    <Icon
                      name="shield-check"
                      size={13}
                      color={servicePaymentMode === 'QR' ? colors.white : colors.primary}
                    />
                    <Text
                      style={[
                        styles.modePillText,
                        servicePaymentMode === 'QR' && styles.modePillTextActive,
                      ]}
                    >
                      UPI QR Code
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.modePillBtn,
                      servicePaymentMode === 'CASH' && styles.modePillBtnActive,
                    ]}
                    onPress={() => setServicePaymentMode('CASH')}
                    activeOpacity={0.8}
                  >
                    <Icon
                      name="hospital"
                      size={13}
                      color={servicePaymentMode === 'CASH' ? colors.white : colors.primary}
                    />
                    <Text
                      style={[
                        styles.modePillText,
                        servicePaymentMode === 'CASH' && styles.modePillTextActive,
                      ]}
                    >
                      Pay at Counter
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Coupon & Wallet Balance */}
                <View style={styles.srvCouponBox}>
                  <TextInput
                    value={serviceCouponCode}
                    onChangeText={setServiceCouponCode}
                    placeholder="Optional coupon code (e.g. SEVA10)"
                    placeholderTextColor="#64748B"
                    autoCapitalize="characters"
                    style={styles.srvCouponInput}
                  />
                  <TouchableOpacity
                    style={styles.srvWalletRow}
                    onPress={() => setServiceUseWallet(!serviceUseWallet)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.srvWalletCheck, serviceUseWallet && styles.srvWalletCheckActive]}>
                      {serviceUseWallet && <Icon name="check" size={10} color="#FFFFFF" />}
                    </View>
                    <Text style={styles.srvWalletText}>
                      Apply Wallet Balance
                      {typeof authUser?.walletBalance === 'number'
                        ? ` (₹${authUser.walletBalance})`
                        : ''}
                    </Text>
                  </TouchableOpacity>
                </View>

                {servicePaymentMode === 'QR' ? (
                  <View style={{ width: '100%' }}>
                    <QrPaymentSection
                      amount={selectedService.price}
                      utrNumber={serviceUtr}
                      onChangeUtr={setServiceUtr}
                      screenshot={serviceScreenshot}
                      onChangeScreenshot={setServiceScreenshot}
                    />
                  </View>
                ) : (
                  <View style={styles.cashNoticeBox}>
                    <Icon name="info" size={14} color="#0369A1" />
                    <Text style={styles.cashNoticeText}>
                      Pay ₹{selectedService.price} directly at the hospital diagnostics / pharmacy counter on arrival.
                    </Text>
                  </View>
                )}
              </ScrollView>

              {/* Modal Buttons */}
              <View style={[styles.modalActionsRow, { paddingTop: 8 }]}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setIsBookingModalOpen(false)}
                  activeOpacity={0.8}
                  disabled={isSubmitting}
                >
                  <Text style={styles.modalCancelBtnText}>{t('common.cancel', 'Cancel')}</Text>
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
                    <Text style={styles.modalPayBtnText}>
                      {servicePaymentMode === 'QR'
                        ? `Submit Proof (₹${selectedService.price})`
                        : `Confirm Cash (₹${selectedService.price})`}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
      {/* My Care Service Orders Modal */}
      <Modal
        visible={isOrdersModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsOrdersModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { alignItems: 'stretch', maxHeight: '80%' }]}>
            <View style={styles.ordersModalHeader}>
              <Text style={styles.ordersModalTitle}>My Care Service Orders</Text>
              <TouchableOpacity onPress={() => setIsOrdersModalOpen(false)}>
                <Icon name="close" size={16} color="#475569" />
              </TouchableOpacity>
            </View>
            {isLoadingOrders ? (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 24 }} />
            ) : ordersList.length === 0 ? (
              <Text style={styles.ordersEmptyText}>
                You have not placed any lab, diagnostic, or pharmacy orders yet.
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                {ordersList.map((ord: any) => (
                  <View key={ord.id} style={styles.orderItemCard}>
                    <View style={styles.orderItemTop}>
                      <Text style={styles.orderItemName} numberOfLines={1}>
                        {ord.service?.name || 'Healthcare Service'}
                      </Text>
                      <Text style={styles.orderItemAmount}>₹{ord.amount ?? ord.service?.price ?? 0}</Text>
                    </View>
                    <Text style={styles.orderItemMeta}>
                      Status: {ord.status || 'PENDING'} • Payment: {ord.paymentStatus || ord.paymentMode || 'CASH'}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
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
    gap: 10,
  },
  serviceCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1.5,
  },
  cardMainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  cardIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCenterCol: {
    flex: 1,
    marginLeft: 11,
  },
  cardTopMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  serviceTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    letterSpacing: -0.2,
  },
  categoryBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  categoryBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  serviceDescription: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 3,
  },
  metaChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  metaChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
  },
  metaChipHighlight: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  metaChipTextHighlight: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 9,
    marginTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  priceCurrency: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0D9488',
  },
  priceValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  priceTaxLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: '#94A3B8',
    marginLeft: 3,
  },
  selectServiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0D9488',
    borderRadius: 8,
    paddingVertical: 6.5,
    paddingHorizontal: 12,
  },
  selectServiceBtnText: {
    fontSize: 11.5,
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
  modeSelectorRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  modePillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    backgroundColor: '#F0F9FF',
  },
  modePillBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  modePillTextActive: {
    color: colors.white,
  },
  cashNoticeBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  cashNoticeText: {
    flex: 1,
    fontSize: 11.5,
    color: '#0C4A6E',
    lineHeight: 16,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  myOrdersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  myOrdersBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  srvCouponBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  srvCouponInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12.5,
    color: '#0F172A',
    marginBottom: 8,
  },
  srvWalletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  srvWalletCheck: {
    width: 17,
    height: 17,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  srvWalletCheckActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  srvWalletText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  ordersModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  ordersModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  ordersEmptyText: {
    textAlign: 'center',
    color: '#64748B',
    fontSize: 13,
    paddingVertical: 20,
  },
  orderItemCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  orderItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  orderItemName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  orderItemAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#059669',
  },
  orderItemMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 4,
  },
});
