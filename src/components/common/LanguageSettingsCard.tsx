import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';
import { useTranslation, LanguageCode } from '../../i18n';
import { Icon } from './Icon';

interface LanguageSettingsCardProps {
  style?: any;
}

export const LanguageSettingsCard: React.FC<LanguageSettingsCardProps> = ({ style }) => {
  const { language, setLanguage, t, isHindi } = useTranslation();

  const handleSelectLanguage = (lang: LanguageCode) => {
    if (lang !== language) {
      setLanguage(lang);
    }
  };

  return (
    <View style={[styles.container, style]}>
      <View style={styles.headerRow}>
        <View style={styles.iconCircle}>
          <Icon name="globe" size={16} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('settings.language', 'App Language')}</Text>
          <Text style={styles.subtitle}>
            {isHindi
              ? 'ऐप की भाषा चुनें (Choose App Language)'
              : 'Choose preferred interface language'}
          </Text>
        </View>
      </View>

      <View style={styles.optionsRow}>
        {/* English Option */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleSelectLanguage('en')}
          style={[
            styles.langOptionBtn,
            language === 'en' && styles.langOptionBtnActive,
          ]}
        >
          <View style={styles.langLeft}>
            <View
              style={[
                styles.radioCircle,
                language === 'en' && styles.radioCircleActive,
              ]}
            >
              {language === 'en' && <View style={styles.radioDot} />}
            </View>
            <View>
              <Text
                style={[
                  styles.langLabel,
                  language === 'en' && styles.langLabelActive,
                ]}
              >
                English
              </Text>
              <Text style={styles.langSubLabel}>{t('common.default', 'Default')}</Text>
            </View>
          </View>
          {language === 'en' && (
            <View style={styles.activeCheckBadge}>
              <Icon name="check" size={12} color="#059669" />
              <Text style={styles.activeBadgeText}>{t('common.active', 'Active')}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Hindi Option */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => handleSelectLanguage('hi')}
          style={[
            styles.langOptionBtn,
            language === 'hi' && styles.langOptionBtnActive,
          ]}
        >
          <View style={styles.langLeft}>
            <View
              style={[
                styles.radioCircle,
                language === 'hi' && styles.radioCircleActive,
              ]}
            >
              {language === 'hi' && <View style={styles.radioDot} />}
            </View>
            <View>
              <Text
                style={[
                  styles.langLabel,
                  language === 'hi' && styles.langLabelActive,
                ]}
              >
                हिन्दी (Hindi)
              </Text>
              <Text style={styles.langSubLabel}>भाषा बदलें</Text>
            </View>
          </View>
          {language === 'hi' && (
            <View style={styles.activeCheckBadge}>
              <Icon name="check" size={12} color="#059669" />
              <Text style={styles.activeBadgeText}>{t('common.active', 'सक्रिय')}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  optionsRow: {
    gap: 8,
  },
  langOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  langOptionBtnActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#10B981',
  },
  langLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioCircleActive: {
    borderColor: '#10B981',
  },
  radioDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#10B981',
  },
  langLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  langLabelActive: {
    color: '#065F46',
    fontWeight: '700',
  },
  langSubLabel: {
    fontSize: 10.5,
    color: '#94A3B8',
  },
  activeCheckBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  activeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
});
