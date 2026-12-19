import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  Image,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { colors } from '../../theme/colors';
import { PendingPaymentRecord } from '../../types';
import { paymentApi } from '../../services/api';
import { apiClient } from '../../services/apiClient';
import { Icon } from './Icon';

interface PendingQrPaymentsPanelProps {
  branchId?: string;
  onPaymentUpdated?: () => void;
}

export const PendingQrPaymentsPanel: React.FC<PendingQrPaymentsPanelProps> = ({
  branchId,
  onPaymentUpdated,
}) => {
  const [payments, setPayments] = useState<PendingPaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);

  // Screenshot preview modal
  const [screenshotModalUrl, setScreenshotModalUrl] = useState<string | null>(null);
  const [screenshotTitle, setScreenshotTitle] = useState<string>('');
  const [isFetchingScreenshot, setIsFetchingScreenshot] = useState(false);

  // Reject reason modal
  const [rejectTarget, setRejectTarget] = useState<PendingPaymentRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadPendingPayments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await paymentApi.getPendingPayments(branchId);
      const list = Array.isArray(res?.payments) ? res.payments : [];
      setPayments(list);
    } catch {
      // Silently keep current state if offline/unauthorized
    } finally {
      setIsLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    loadPendingPayments();
  }, [loadPendingPayments]);

  const handleViewScreenshot = async (payment: PendingPaymentRecord) => {
    setIsFetchingScreenshot(true);
    try {
      const res = await paymentApi.getPaymentScreenshot(payment.id);
      if (res?.screenshotUrl) {
        setScreenshotTitle(
          `UTR: ${payment.utrNumber} • ₹${payment.amount}`
        );
        setScreenshotModalUrl(res.screenshotUrl);
      } else {
        Alert.alert('Not Available', 'Payment screenshot URL was not returned by server.');
      }
    } catch (err: any) {
      Alert.alert('Screenshot Error', err?.message || 'Unable to load payment screenshot.');
    } finally {
      setIsFetchingScreenshot(false);
    }
  };

  const handleVerify = (payment: PendingPaymentRecord) => {
    const patientName =
      payment.appointment?.patient?.name ||
      payment.serviceOrder?.patient?.name ||
      'Patient';

    Alert.alert(
      'Verify UPI QR Payment?',
      `Confirm ₹${payment.amount} from ${patientName}?\nUTR: ${payment.utrNumber}\n\nThis will confirm the booking and issue an OPD token.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Verify & Confirm',
          onPress: async () => {
            setBusyPaymentId(payment.id);
            try {
              const res = await paymentApi.verifyPayment(payment.id);
              const token = res?.appointment?.tokenNumber;
              Alert.alert(
                'Payment Verified ✓',
                token
                  ? `Payment verified and Token #${token} assigned.`
                  : 'Payment verified and order confirmed.'
              );
              await loadPendingPayments();
              onPaymentUpdated?.();
            } catch (err: any) {
              Alert.alert('Verification Failed', err?.message || 'Could not verify payment.');
            } finally {
              setBusyPaymentId(null);
            }
          },
        },
      ]
    );
  };

  const handleSubmitReject = async () => {
    if (!rejectTarget) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 5) {
      Alert.alert('Reason Required', 'Please enter a clear rejection reason (at least 5 characters).');
      return;
    }

    setBusyPaymentId(rejectTarget.id);
    try {
      await paymentApi.rejectPayment(rejectTarget.id, trimmed);
      setRejectTarget(null);
      setRejectReason('');
      Alert.alert('Payment Rejected', 'The patient has been notified to re-upload valid payment proof.');
      await loadPendingPayments();
      onPaymentUpdated?.();
    } catch (err: any) {
      Alert.alert('Rejection Failed', err?.message || 'Unable to reject payment.');
    } finally {
      setBusyPaymentId(null);
    }
  };

  if (!isLoading && payments.length === 0) {
    return null;
  }

  const token = apiClient.getToken();

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.alertBadge}>
            <Icon name="shield-check" size={14} color="#D97706" />
          </View>
          <View>
            <Text style={styles.title}>
              Pending QR Payment Proofs ({payments.length})
            </Text>
            <Text style={styles.subtitle}>
              Verify 12-digit UTR & screenshot to confirm OPD token
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={loadPendingPayments}
          style={styles.refreshBtn}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Icon name="refresh" size={14} color={colors.primary} />
          )}
        </TouchableOpacity>
      </View>

      {payments.map((item) => {
        const patientName =
          item.appointment?.patient?.name ||
          item.serviceOrder?.patient?.name ||
          'Patient';
        const patientPhone =
          item.appointment?.patient?.phone ||
          item.serviceOrder?.patient?.phone ||
          '';
        const contextLabel = item.appointment
          ? `${item.appointment.doctor?.name || 'Doctor'} • ${item.appointment.timeSlot}`
          : item.serviceOrder?.service?.name || 'Care Service Order';
        const isBusy = busyPaymentId === item.id;

        return (
          <View key={item.id} style={styles.card}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.patientName}>{patientName}</Text>
                <Text style={styles.contextText}>
                  {contextLabel}
                  {patientPhone ? ` • ${patientPhone}` : ''}
                </Text>
              </View>
              <View style={styles.amountBadge}>
                <Text style={styles.amountText}>₹{item.amount}</Text>
              </View>
            </View>

            <View style={styles.utrRow}>
              <Icon name="receipt" size={13} color={colors.primary} />
              <Text style={styles.utrLabel}>UTR Ref:</Text>
              <Text style={styles.utrValue}>{item.utrNumber}</Text>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.viewShotBtn}
                onPress={() => handleViewScreenshot(item)}
                disabled={isFetchingScreenshot || isBusy}
              >
                <Icon name="eye" size={13} color={colors.primary} />
                <Text style={styles.viewShotBtnText}>Screenshot</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.rejectBtn}
                onPress={() => {
                  setRejectTarget(item);
                  setRejectReason('');
                }}
                disabled={isBusy}
              >
                <Icon name="close" size={13} color="#DC2626" />
                <Text style={styles.rejectBtnText}>Reject</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.verifyBtn}
                onPress={() => handleVerify(item)}
                disabled={isBusy}
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <>
                    <Icon name="check" size={13} color={colors.white} />
                    <Text style={styles.verifyBtnText}>Verify</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        );
      })}

      {/* Screenshot Preview Modal */}
      {screenshotModalUrl && (
        <Modal
          visible={!!screenshotModalUrl}
          transparent
          animationType="fade"
          onRequestClose={() => setScreenshotModalUrl(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.screenshotModalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{screenshotTitle}</Text>
                <TouchableOpacity
                  onPress={() => setScreenshotModalUrl(null)}
                  style={styles.closeBtn}
                >
                  <Icon name="close" size={16} color={colors.white} />
                </TouchableOpacity>
              </View>
              <Image
                source={{
                  uri: screenshotModalUrl,
                  headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                }}
                style={styles.screenshotImage}
                resizeMode="contain"
              />
            </View>
          </View>
        </Modal>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <Modal
          visible={!!rejectTarget}
          transparent
          animationType="fade"
          onRequestClose={() => setRejectTarget(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.rejectModalCard}>
              <Text style={styles.rejectModalTitle}>Reject Payment Proof</Text>
              <Text style={styles.rejectModalSub}>
                UTR: {rejectTarget.utrNumber} • ₹{rejectTarget.amount}
              </Text>
              <TextInput
                value={rejectReason}
                onChangeText={setRejectReason}
                placeholder="Reason (e.g. UTR mismatch or blurry screenshot)"
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                style={styles.rejectInput}
              />
              <View style={styles.rejectModalActions}>
                <TouchableOpacity
                  style={styles.cancelModalBtn}
                  onPress={() => setRejectTarget(null)}
                >
                  <Text style={styles.cancelModalBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmRejectBtn}
                  onPress={handleSubmitReject}
                >
                  <Text style={styles.confirmRejectBtnText}>Confirm Reject</Text>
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
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 12,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  alertBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  subtitle: {
    fontSize: 10,
    color: '#B45309',
  },
  refreshBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 8,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  patientName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  contextText: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },
  amountBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  amountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#047857',
  },
  utrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    marginBottom: 8,
  },
  utrLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
  },
  utrValue: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.8,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  viewShotBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 7,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  viewShotBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  rejectBtn: {
    flex: 0.8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 7,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  rejectBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  verifyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 7,
    backgroundColor: '#059669',
  },
  verifyBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  screenshotModalCard: {
    width: '100%',
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  screenshotImage: {
    width: '100%',
    height: 400,
    borderRadius: 8,
  },
  rejectModalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
  },
  rejectModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  rejectModalSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginBottom: 10,
  },
  rejectInput: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 74,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  rejectModalActions: {
    flexDirection: 'row',
    gap: 8,
  },
  cancelModalBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelModalBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  confirmRejectBtn: {
    flex: 1.2,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#DC2626',
    alignItems: 'center',
  },
  confirmRejectBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
