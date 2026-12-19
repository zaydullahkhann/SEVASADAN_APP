import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
} from 'react-native';
import {
  pick,
  types,
  errorCodes,
  isErrorWithCode,
} from '@react-native-documents/picker';
import { colors } from '../../theme/colors';
import { Icon } from './Icon';
import { useTranslation } from '../../i18n';

const HOSPITAL_QR_IMAGE = require('../../images/QRCode.png');

export interface QrScreenshotFile {
  uri: string;
  name: string;
  type: string;
  sizeLabel?: string;
}

interface QrPaymentSectionProps {
  amount: number;
  utrNumber: string;
  onChangeUtr: (val: string) => void;
  screenshot: QrScreenshotFile | null;
  onChangeScreenshot: (file: QrScreenshotFile | null) => void;
  title?: string;
}

export const isValidUtr12 = (utr: string): boolean => /^\d{12}$/.test(utr.trim());

export const QrPaymentSection: React.FC<QrPaymentSectionProps> = ({
  amount,
  utrNumber,
  onChangeUtr,
  screenshot,
  onChangeScreenshot,
  title,
}) => {
  const { isHindi } = useTranslation();
  const [isQrZoomed, setIsQrZoomed] = useState(false);

  const cleanUtr = utrNumber.replace(/\D/g, '').slice(0, 12);
  const utrValid = cleanUtr.length === 12;

  const handlePickScreenshot = async () => {
    try {
      const results = await pick({
        type: [types.images],
        allowMultiSelection: false,
      });

      if (!results || results.length === 0) return;
      const file = results[0];
      const name = file.name || 'payment_screenshot.jpg';
      const mime = (file.type || 'image/jpeg').toLowerCase();

      // Backend accepts jpg, jpeg, png, webp
      const lowerName = name.toLowerCase();
      const allowedExt =
        lowerName.endsWith('.jpg') ||
        lowerName.endsWith('.jpeg') ||
        lowerName.endsWith('.png') ||
        lowerName.endsWith('.webp') ||
        mime === 'image/jpeg' ||
        mime === 'image/png' ||
        mime === 'image/webp';

      if (!allowedExt) {
        Alert.alert(
          'Unsupported Format',
          'Please select a JPG, PNG, or WEBP screenshot of your UPI payment.'
        );
        return;
      }

      const rawSize = file.size || 0;
      const sizeLabel =
        rawSize > 0
          ? rawSize < 1024 * 1024
            ? `${(rawSize / 1024).toFixed(0)} KB`
            : `${(rawSize / (1024 * 1024)).toFixed(1)} MB`
          : 'Image Ready';

      if (rawSize > 5 * 1024 * 1024) {
        Alert.alert('File Too Large', 'Screenshot must be under 5 MB.');
        return;
      }

      onChangeScreenshot({
        uri: file.uri,
        name,
        type: mime.startsWith('image/') ? mime : 'image/jpeg',
        sizeLabel,
      });
    } catch (err: unknown) {
      if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) {
        return;
      }
      Alert.alert('Image Picker', 'Unable to pick screenshot. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header Bar */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.qrBadgeIcon}>
            <Icon name="shield-check" size={14} color={colors.white} />
          </View>
          <View>
            <Text style={styles.headerTitle}>
              {title || (isHindi ? 'UPI QR स्कैन करें और भुगतान करें' : 'Scan UPI QR & Submit Proof')}
            </Text>
            <Text style={styles.headerSub}>
              PhonePe • Google Pay • Paytm • BHIM UPI
            </Text>
          </View>
        </View>
        <View style={styles.amountPill}>
          <Text style={styles.amountPillText}>₹{amount}</Text>
        </View>
      </View>

      {/* QR Code Display Card */}
      <TouchableOpacity
        style={styles.qrCard}
        activeOpacity={0.9}
        onPress={() => setIsQrZoomed(true)}
      >
        <Image
          source={HOSPITAL_QR_IMAGE}
          style={styles.qrImage}
          resizeMode="contain"
        />
        <View style={styles.qrFooterHint}>
          <Icon name="search" size={11} color={colors.primary} />
          <Text style={styles.qrFooterHintText}>
            {isHindi
              ? 'QR बड़ा देखने के लिए टैप करें • ANKUR DESHWALI'
              : 'Tap to enlarge QR • ANKUR DESHWALI'}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Step Instructions */}
      <View style={styles.stepsBox}>
        <Text style={styles.stepLine}>
          1. {isHindi ? `UPI ऐप से ₹${amount} स्कैन कर भुगतान करें` : `Scan & pay ₹${amount} using PhonePe / GPay / Paytm`}
        </Text>
        <Text style={styles.stepLine}>
          2. {isHindi ? '12 अंकों का UTR / Ref नंबर नीचे दर्ज करें' : 'Enter the 12-digit UTR / Transaction Ref No. below'}
        </Text>
        <Text style={styles.stepLine}>
          3. {isHindi ? 'भुगतान का स्क्रीनशॉट अपलोड करें' : 'Upload your payment confirmation screenshot'}
        </Text>
      </View>

      {/* 12-Digit UTR Input */}
      <View style={styles.inputGroup}>
        <View style={styles.labelRow}>
          <Text style={styles.inputLabel}>
            {isHindi ? '12 अंकों का UTR नंबर *' : '12-DIGIT UPI UTR NUMBER *'}
          </Text>
          <View style={[styles.utrCountBadge, utrValid && styles.utrCountBadgeValid]}>
            <Text style={[styles.utrCountText, utrValid && styles.utrCountTextValid]}>
              {cleanUtr.length}/12 {utrValid ? '✓' : 'digits'}
            </Text>
          </View>
        </View>
        <View style={[styles.utrInputBox, utrValid && styles.utrInputBoxValid]}>
          <Icon name="receipt" size={15} color={utrValid ? '#059669' : '#64748B'} />
          <TextInput
            value={cleanUtr}
            onChangeText={(txt) => onChangeUtr(txt.replace(/\D/g, '').slice(0, 12))}
            placeholder="e.g. 412345678901"
            placeholderTextColor="#94A3B8"
            keyboardType="number-pad"
            maxLength={12}
            style={styles.utrInput}
          />
          {cleanUtr.length > 0 && (
            <TouchableOpacity onPress={() => onChangeUtr('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="close" size={14} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Screenshot Upload */}
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>
          {isHindi ? 'भुगतान स्क्रीनशॉट अपलोड करें *' : 'PAYMENT SCREENSHOT *'}
        </Text>

        {screenshot ? (
          <View style={styles.uploadedCard}>
            <Image
              source={{ uri: screenshot.uri }}
              style={styles.uploadedThumb}
              resizeMode="cover"
            />
            <View style={styles.uploadedInfo}>
              <Text style={styles.uploadedName} numberOfLines={1}>
                {screenshot.name}
              </Text>
              <Text style={styles.uploadedMeta}>
                {screenshot.sizeLabel || 'Screenshot attached'} • Ready for verification
              </Text>
              <View style={styles.uploadedActions}>
                <TouchableOpacity onPress={handlePickScreenshot} style={styles.replaceBtn}>
                  <Text style={styles.replaceBtnText}>
                    {isHindi ? 'बदलें' : 'Change'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => onChangeScreenshot(null)} style={styles.removeBtn}>
                  <Text style={styles.removeBtnText}>
                    {isHindi ? 'हटाएं' : 'Remove'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.uploadDropZone}
            activeOpacity={0.8}
            onPress={handlePickScreenshot}
          >
            <View style={styles.uploadIconCircle}>
              <Icon name="plus" size={16} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.uploadZoneTitle}>
                {isHindi ? 'पेमेंट स्क्रीनशॉट चुनें (JPG / PNG)' : 'Tap to Upload Payment Screenshot'}
              </Text>
              <Text style={styles.uploadZoneSub}>
                {isHindi ? 'अधिकतम 5 MB • JPG, PNG या WEBP' : 'Supports JPG, PNG, WEBP (Max 5 MB)'}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      </View>

      {/* Enlarged QR Modal */}
      <Modal
        visible={isQrZoomed}
        transparent
        animationType="fade"
        onRequestClose={() => setIsQrZoomed(false)}
      >
        <View style={styles.zoomOverlay}>
          <View style={styles.zoomCard}>
            <View style={styles.zoomHeader}>
              <Text style={styles.zoomTitle}>Janseva Arogyam UPI QR (₹{amount})</Text>
              <TouchableOpacity onPress={() => setIsQrZoomed(false)} style={styles.zoomCloseBtn}>
                <Icon name="close" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <Image
              source={HOSPITAL_QR_IMAGE}
              style={styles.zoomImage}
              resizeMode="contain"
            />
            <Text style={styles.zoomHint}>
              Scan using PhonePe, Google Pay, Paytm or any UPI app and pay ₹{amount}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    padding: 12,
    marginTop: 8,
    marginBottom: 10,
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
  qrBadgeIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '500',
  },
  amountPill: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  amountPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#047857',
  },
  qrCard: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  qrImage: {
    width: '100%',
    height: 240,
    borderRadius: 8,
  },
  qrFooterHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 8,
  },
  qrFooterHintText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  stepsBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    padding: 9,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    gap: 3,
  },
  stepLine: {
    fontSize: 10.5,
    color: '#1E3A8A',
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 10,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  utrCountBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  utrCountBadgeValid: {
    backgroundColor: '#D1FAE5',
  },
  utrCountText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#475569',
  },
  utrCountTextValid: {
    color: '#047857',
  },
  utrInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    gap: 8,
  },
  utrInputBoxValid: {
    borderColor: '#10B981',
    backgroundColor: '#F0FDF4',
  },
  utrInput: {
    flex: 1,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: 1.5,
  },
  uploadDropZone: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#38BDF8',
    borderRadius: 10,
    padding: 10,
    gap: 10,
  },
  uploadIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadZoneTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  uploadZoneSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  uploadedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#10B981',
    borderRadius: 10,
    padding: 8,
    gap: 10,
  },
  uploadedThumb: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  uploadedInfo: {
    flex: 1,
  },
  uploadedName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  uploadedMeta: {
    fontSize: 10,
    color: '#059669',
    fontWeight: '600',
    marginTop: 1,
  },
  uploadedActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  replaceBtn: {
    paddingVertical: 2,
  },
  replaceBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  removeBtn: {
    paddingVertical: 2,
  },
  removeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EF4444',
  },
  zoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  zoomCard: {
    width: '100%',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  zoomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  zoomTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  zoomCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomImage: {
    width: '100%',
    height: 400,
    borderRadius: 10,
  },
  zoomHint: {
    fontSize: 11.5,
    color: '#CBD5E1',
    textAlign: 'center',
    marginTop: 10,
  },
});
