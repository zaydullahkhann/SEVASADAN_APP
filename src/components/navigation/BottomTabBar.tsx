import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { Icon, IconName } from '../common/Icon';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n';

export const BottomTabBar: React.FC = () => {
  const {
    activeRole,
    activeTab,
    setActiveTab,
  } = useApp();

  const { t } = useTranslation();

  // In ADMIN role, there is NO footer tab bar; drawer sidebar navigation is used instead!
  if (activeRole === 'ADMIN') {
    return null;
  }

  type TabConfig = {
    key: 'home' | 'appointments' | 'prescriptions' | 'care_services' | 'clinics' | 'articles' | 'profile';
    label: string;
    icon: IconName;
  };

  const getTabsForRole = (): TabConfig[] => {
    switch (activeRole) {
      case 'DOCTOR':
        return [
          { key: 'home', label: t('nav.liveQueue', 'Live Queue'), icon: 'stethoscope' },
          { key: 'appointments', label: t('nav.pastConsulted', 'Past Consulted'), icon: 'user-check' },
          { key: 'articles', label: t('nav.articles', 'Articles'), icon: 'file-text' },
          { key: 'profile', label: t('nav.profile', 'Profile'), icon: 'doctor' },
        ];
      case 'FRONT_DESK':
        return [
          { key: 'home', label: t('nav.liveOpdQueue', 'Live OPD Queue'), icon: 'token' },
          { key: 'clinics', label: t('nav.doctorChambers', 'Doctor Chambers'), icon: 'stethoscope' },
          { key: 'profile', label: t('nav.profile', 'Profile'), icon: 'user' },
        ];
      case 'PATIENT':
      default:
        return [
          { key: 'home', label: t('nav.home', 'Home'), icon: 'home' },
          { key: 'appointments', label: t('nav.appointments', 'Appointments'), icon: 'calendar' },
          { key: 'prescriptions', label: t('nav.prescriptions', 'Prescription'), icon: 'prescription' },
          { key: 'care_services', label: t('nav.careServices', 'Care Service'), icon: 'activity' },
          { key: 'profile', label: t('nav.profile', 'Profile'), icon: 'user' },
        ];
    }
  };

  const tabs = getTabsForRole();

  return (
    <View style={styles.container}>
      <View style={styles.tabRow}>
        {tabs.map((tab) => {
          const isActive =
            activeTab === tab.key ||
            (tab.key === 'care_services' && (activeTab === 'lab' || activeTab === 'pharmacy'));
          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.7}
              onPress={() => setActiveTab(tab.key)}
              style={styles.tabItem}
            >
              <View style={styles.iconWrapper}>
                <Icon
                  name={tab.icon}
                  size={18}
                  color={isActive ? colors.primary : colors.textMuted}
                />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: isActive ? colors.primary : colors.textMuted,
                    fontWeight: isActive
                      ? typography.weights.bold
                      : typography.weights.medium,
                  },
                ]}
              >
                {tab.label}
              </Text>
              {isActive && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
    paddingBottom: 8,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 8,
  },
  tabRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingVertical: 2,
    position: 'relative',
  },
  iconWrapper: {
    position: 'relative',
    padding: 2,
  },
  tabLabel: {
    fontSize: typography.sizes.xxs,
    marginTop: 3,
    letterSpacing: -0.1,
  },
  activeIndicator: {
    position: 'absolute',
    top: -6,
    width: 24,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
});
