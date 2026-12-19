import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { Icon, IconName } from './Icon';
import { useTranslation } from '../../i18n';

export interface DoctorAwardCardData {
  id: string;
  titleEn: string;
  titleHi: string;
  subEn: string;
  subHi: string;
  icon: IconName;
  iconColor: string;
  bgColor: string;
  borderColor: string;
}

// Exactly the 4 items from adminData.ts:L105-L109
// Row 1: Left (3x MPPSC) | Right (Class-I)
// Row 2: Left (Former Asst. Prof) | Right (Best Surgical Research Paper)
export const AWARDS_ROW_1: [DoctorAwardCardData, DoctorAwardCardData] = [
  {
    id: 'mppsc',
    titleEn: '3× MPPSC Selected',
    titleHi: '3× MPPSC चयनित',
    subEn: 'State Merit Surgeon',
    subHi: 'राज्य सुपर स्पेशलिस्ट',
    icon: 'star',
    iconColor: '#0284C7',
    bgColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  {
    id: 'gazetted',
    titleEn: 'Class-I Gazetted',
    titleHi: 'क्लास-I राजपत्रित',
    subEn: 'Surgical Specialist MP',
    subHi: 'विशेषज्ञ, म.प्र. शासन',
    icon: 'shield',
    iconColor: '#D97706',
    bgColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
];

export const AWARDS_ROW_2: [DoctorAwardCardData, DoctorAwardCardData] = [
  {
    id: 'asst_prof',
    titleEn: 'Former Asst. Prof.',
    titleHi: 'पूर्व सहायक प्राध्यापक',
    subEn: 'MGM Medical College',
    subHi: 'एमजीएम मेडिकल इंदौर',
    icon: 'activity',
    iconColor: '#059669',
    bgColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  {
    id: 'research',
    titleEn: 'Best Surgical Paper',
    titleHi: 'सर्वश्रेष्ठ शोध सम्मान',
    subEn: 'State Research Award',
    subHi: 'राज्य सर्जिकल अवार्ड',
    icon: 'heart',
    iconColor: '#7C3AED',
    bgColor: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
];

interface DoctorAwardsGridProps {
  style?: ViewStyle;
  showSectionTitle?: boolean;
}

export const DoctorAwardsGrid: React.FC<DoctorAwardsGridProps> = ({
  style,
  showSectionTitle = false,
}) => {
  const { isHindi } = useTranslation();

  const renderCard = (item: DoctorAwardCardData) => (
    <View
      key={item.id}
      style={[
        styles.gridCell,
        {
          borderColor: item.borderColor,
        },
      ]}
    >
      <View style={[styles.iconWrapper, { backgroundColor: item.bgColor }]}>
        <Icon name={item.icon} size={15} color={item.iconColor} />
      </View>

      <View style={styles.textColumn}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {isHindi ? item.titleHi : item.titleEn}
        </Text>
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          {isHindi ? item.subHi : item.subEn}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, style]}>
      {showSectionTitle && (
        <View style={styles.headerRow}>
          <Icon name="star" size={13} color="#D97706" />
          <Text style={styles.sectionTitle}>
            {isHindi ? 'विशेष उपलब्धियां एवं सम्मान (2×2 ग्रिड)' : 'Key Honors & Recognitions (2×2 Grid)'}
          </Text>
        </View>
      )}

      {/* Row 1: Left (3x MPPSC) & Right (Class-I) */}
      <View style={styles.gridRow}>
        {renderCard(AWARDS_ROW_1[0])}
        {renderCard(AWARDS_ROW_1[1])}
      </View>

      {/* Row 2: Left (Former Asst. Prof) & Right (Best Surgical Paper) */}
      <View style={styles.gridRow}>
        {renderCard(AWARDS_ROW_2[0])}
        {renderCard(AWARDS_ROW_2[1])}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: 0.2,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    marginBottom: 8,
    width: '100%',
  },
  gridCell: {
    flex: 1, // Guarantees exact 50% split in the row, impossible to wrap into a column
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 1.2,
    gap: 7,
    elevation: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    minHeight: 48,
  },
  iconWrapper: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textColumn: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 1,
  },
  cardSubtitle: {
    fontSize: 8.5,
    fontWeight: '500',
    color: '#64748B',
    lineHeight: 11,
  },
});
