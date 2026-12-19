import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Platform,
} from 'react-native';
import { apiClient } from '../../services/apiClient';
import { colors } from '../../theme/colors';
import { useTranslation } from '../../i18n';

export const GlobalLoadingIndicator: React.FC = () => {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [activeCount, setActiveCount] = useState<number>(0);
  const [lastMethod, setLastMethod] = useState<string>('GET');
  const [lastEndpoint, setLastEndpoint] = useState<string>('');

  const opacityAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-30)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribe = apiClient.onLoadingChange((loading, count, endpoint, method) => {
      setActiveCount(count);
      if (endpoint) setLastEndpoint(endpoint);
      if (method) setLastMethod(method);

      if (loading) {
        // Debounce slightly to avoid flicker on instant cached responses
        if (!timerRef.current) {
          timerRef.current = setTimeout(() => {
            setIsVisible(true);
            Animated.parallel([
              Animated.timing(opacityAnim, {
                toValue: 1,
                duration: 200,
                useNativeDriver: true,
              }),
              Animated.spring(slideAnim, {
                toValue: 0,
                friction: 8,
                tension: 40,
                useNativeDriver: true,
              }),
            ]).start();
          }, 150);
        }
      } else {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        Animated.parallel([
          Animated.timing(opacityAnim, {
            toValue: 0,
            duration: 250,
            useNativeDriver: true,
          }),
          Animated.timing(slideAnim, {
            toValue: -30,
            duration: 250,
            useNativeDriver: true,
          }),
        ]).start(() => {
          setIsVisible(false);
        });
      }
    });

    return () => {
      unsubscribe();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [opacityAnim, slideAnim]);

  if (!isVisible) return null;

  const isMutation = lastMethod === 'POST' || lastMethod === 'PUT' || lastMethod === 'PATCH' || lastMethod === 'DELETE';

  const getStatusText = () => {
    if (isMutation) {
      if (lastEndpoint.includes('login') || lastEndpoint.includes('otp')) return t('loading.authenticating', 'Authenticating...');
      if (lastEndpoint.includes('appointment')) return t('loading.processingAppointment', 'Processing appointment...');
      if (lastEndpoint.includes('prescription')) return t('loading.savingPrescription', 'Saving prescription...');
      return t('loading.savingUpdates', 'Saving updates...');
    }
    if (lastEndpoint.includes('queue')) return t('loading.syncingQueue', 'Syncing OPD queue...');
    if (lastEndpoint.includes('appointment')) return t('loading.loadingAppointments', 'Loading appointments...');
    if (lastEndpoint.includes('doctor')) return t('loading.loadingDoctors', 'Loading doctors...');
    if (lastEndpoint.includes('branch')) return t('loading.loadingClinics', 'Loading clinics...');
    return activeCount > 1 ? `${t('loading.syncing', 'Syncing...')} (${activeCount})` : t('loading.loadingData', 'Loading latest data...');
  };

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.floatingContainer,
        {
          opacity: opacityAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={[styles.pillBadge, isMutation && styles.mutationPill]}>
        <ActivityIndicator
          size="small"
          color={isMutation ? '#FFFFFF' : '#FFFFFF'}
          style={styles.spinner}
        />
        <Text style={styles.loadingText}>{getStatusText()}</Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 52 : 56,
    left: 0,
    right: 0,
    zIndex: 99999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 76, 129, 0.95)', // Sevasadan deep primary with backdrop blur feeling
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  mutationPill: {
    backgroundColor: 'rgba(16, 185, 129, 0.95)', // Emerald for successful write actions
  },
  spinner: {
    marginRight: 8,
    transform: [{ scale: 0.85 }],
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
