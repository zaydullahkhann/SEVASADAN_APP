import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Linking,
  Alert,
  Dimensions,
} from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { Icon, IconName } from '../components/common/Icon';
import { HospitalLogo } from '../components/common/HospitalLogo';
import { DoctorAwardsGrid } from '../components/common/DoctorAwardsGrid';
import { useTranslation } from '../i18n';
import { useApp } from '../context/AppContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DR_ANKUR_PHOTO = require('../images/Dr_Ankur-BFB1qY0S.webp');

export interface AboutDoctorScreenProps {
  onProceedToAuth?: () => void;
  onClose?: () => void;
  showCloseButton?: boolean;
}

export const AboutDoctorScreen: React.FC<AboutDoctorScreenProps> = ({
  onProceedToAuth,
  onClose,
  showCloseButton = false,
}) => {
  const { toggleLanguage, isHindi } = useTranslation();
  const { openBookingModal } = useApp();
  const [activeSpecialtyIndex, setActiveSpecialtyIndex] = useState<number | null>(0);

  const handleCallHelpline = () => {
    Linking.openURL('tel:18007382723').catch(() => {
      Alert.alert(
        isHindi ? '24x7 आपातकालीन हेल्पलाइन' : '24x7 Emergency Helpline',
        'Toll-Free: 1800-7382-723\nDirect: +91 98260 11223'
      );
    });
  };

  const handleCallBranch = (phone: string, branchName: string) => {
    Alert.alert(
      `${isHindi ? 'कॉल करें' : 'Call'} ${branchName}`,
      `${isHindi ? 'डायल करें' : 'Dial'}: ${phone}?`,
      [
        { text: isHindi ? 'रद्द करें' : 'Cancel', style: 'cancel' },
        {
          text: isHindi ? 'अभी कॉल करें' : 'Call Now',
          onPress: () => Linking.openURL(`tel:${phone.replace(/\D/g, '')}`).catch(() => {}),
        },
      ]
    );
  };

  const superSpecialties = [
    {
      id: 'neonatal',
      icon: 'heart' as IconName,
      title: isHindi ? 'नवजात शिशु सर्जरी' : 'Neonatal & Newborn Surgery',
      subtitle: isHindi
        ? 'जन्मजात विकृतियों एवं नवजात शिशुओं की जटिल सर्जरी'
        : 'Congenital Birth Anomalies & Critical Newborn Surgeries',
      description: isHindi
        ? 'जन्म के तुरंत बाद होने वाली जटिल विकृतियों जैसे आहार नली, आंतों में रुकावट और डायफ्राम की सर्जरी।'
        : 'Surgical corrections for life-threatening birth defects in premature and newborn infants with state-of-the-art neonatal ICU support.',
      conditions: [
        isHindi ? 'आहार नली विकृति (TEF/EA)' : 'Tracheoesophageal Fistula (TEF)',
        isHindi ? 'एनोरेक्टल विकृति (ARM)' : 'Anorectal Malformations (ARM)',
        isHindi ? 'डायफ्रामेटिक हर्निया (CDH)' : 'Diaphragmatic Hernia (CDH)',
        isHindi ? 'आंतों की रुकावट (Intestinal Atresia)' : 'Intestinal Atresia & Malrotation',
        isHindi ? 'उदर भित्ति दोष (Omphalocele)' : 'Abdominal Wall Defects',
      ],
    },
    {
      id: 'laparoscopy',
      icon: 'zap' as IconName,
      title: isHindi ? 'दूरबीन द्वारा बाल रोग सर्जरी' : 'Pediatric Minimally Invasive Laparoscopy',
      subtitle: isHindi
        ? 'बिना बड़े चीरे के, दर्द रहित और त्वरित रिकवरी'
        : 'Micro-Incision Keyhole Surgery with Rapid Painless Recovery',
      description: isHindi
        ? 'आधुनिक लेप्रोस्कोपिक दूरबीन तकनीक से बच्चों की सर्जरी, जिससे बच्चे जल्दी ठीक होकर स्कूल जा सकते हैं।'
        : 'Advanced keyhole surgical techniques specifically tailored for infants and children, ensuring minimal tissue trauma and zero stitch scars.',
      conditions: [
        isHindi ? 'दूरबीन द्वारा अपेंडिक्स सर्जरी' : 'Laparoscopic Appendectomy',
        isHindi ? 'बच्चों का हर्निया / हाइड्रोसील' : 'Pediatric Inguinal Herniotomy',
        isHindi ? 'पेट में अनडिसेंडेड टेस्टिस' : 'Laparoscopic Orchidopexy',
        isHindi ? 'एब्डोमिनल सिस्ट और गांठें' : 'Mesenteric & Ovarian Cysts',
        isHindi ? 'डायग्नोस्टिक लेप्रोस्कोपी' : 'Diagnostic Laparoscopy',
      ],
    },
    {
      id: 'urology',
      icon: 'activity' as IconName,
      title: isHindi ? 'बाल मूत्र रोग विशेषज्ञता' : 'Pediatric Urology & Reconstructive Care',
      subtitle: isHindi
        ? 'किडनी, पेशाब की नली एवं जननांग विकारों का उपचार'
        : 'Advanced Kidney, Urinary Tract & Genital Reconstruction',
      description: isHindi
        ? 'शिशुओं और बच्चों में पेशाब संबंधी जन्मजात समस्याओं की सूक्ष्म एवं सफल प्लास्टिक रिकंस्ट्रक्टिव सर्जरी।'
        : 'Precision surgical reconstruction for congenital urinary blockages and genital defects with excellent cosmetic and functional outcomes.',
      conditions: [
        isHindi ? 'हाइपोस्पेडियास पुनर्निर्माण' : 'Hypospadias Repair (Single & Staged)',
        isHindi ? 'पीयूजे रुकावट पाइलोप्लास्टी' : 'Pyeloplasty for PUJ Obstruction',
        isHindi ? 'किडनी में सूजन (हाइड्रोनेफ्रोसिस)' : 'Hydronephrosis Management',
        isHindi ? 'वेसिको-यूरेटरल रिफ्लक्स (VUR)' : 'Vesicoureteral Reflux (VUR)',
        isHindi ? 'पोस्टीरियर यूरेथ्रल वाल्व (PUV)' : 'Posterior Urethral Valve (PUV)',
      ],
    },
    {
      id: 'general',
      icon: 'shield' as IconName,
      title: isHindi ? 'जनरल एवं इमरजेंसी सर्जरी' : 'General & Emergency Laparoscopic Surgery',
      subtitle: isHindi
        ? 'वयस्कों एवं बच्चों की आपातकालीन सर्जरी'
        : 'Comprehensive General & Acute Surgical Trauma Care',
      description: isHindi
        ? '24 घंटे आकस्मिक दुर्घटना, पेट के तीव्र दर्द और गंभीर सर्जिकल बीमारियों का तुरंत उपचार।'
        : '24/7 surgical emergency management for acute abdominal pain, trauma resuscitation, gallbladder stones, and complex hernias.',
      conditions: [
        isHindi ? 'पित्त की थैली की पथरी (लेप्रोस्कोपिक)' : 'Laparoscopic Cholecystectomy',
        isHindi ? 'जटिल हर्निया रिपेयर (जाल प्रत्यारोपण)' : 'Mesh Hernioplasty (Inguinal/Umbilical)',
        isHindi ? 'तीव्र आंत्र रुकावट व ट्रॉमा' : 'Acute Abdomen & Trauma Laparotomy',
        isHindi ? 'थायराइड, गांठ व घाव उपचार' : 'Thyroid, Lumps & Soft Tissue Surgery',
      ],
    },
    {
      id: 'antenatal',
      icon: 'user' as IconName,
      title: isHindi ? 'गर्भावस्था पूर्व सोनोग्राफी परामर्श' : 'Antenatal & Fetal Anomaly Counseling',
      subtitle: isHindi
        ? 'गर्भस्थ शिशु की विकृति पर विशेषज्ञ मार्गदर्शन'
        : 'Expert Surgical Planning for Fetal Anomalies on Ultrasound',
      description: isHindi
        ? 'गर्भावस्था की सोनोग्राफी में यदि शिशु में कोई सर्जिकल समस्या दिखे, तो जन्म पूर्व एवं तुरंत बाद के उपचार की सही योजना।'
        : 'Guiding expectant parents when anomalies are detected on fetal ultrasound, planning safe delivery and immediate post-birth interventions.',
      conditions: [
        isHindi ? 'फेटल हाइड्रोनेफ्रोसिस (किडनी सूजन)' : 'Antenatal Hydronephrosis Guidance',
        isHindi ? 'गर्भस्थ शिशु में सिस्ट व गांठ' : 'Fetal Cysts & Masses',
        isHindi ? 'डायफ्रामेटिक हर्निया पूर्व योजना' : 'CDH Delivery & Surgery Planning',
        isHindi ? 'आंत्र विकृति परामर्श' : 'Bowel Anomaly Assessment',
      ],
    },
  ];

  const networkFacilities = [
    {
      icon: 'shield-check' as IconName,
      title: isHindi ? 'NABH मान्यता प्राप्त मानक' : 'NABH-Accredited Standards',
      desc: isHindi
        ? 'मरीजों की सुरक्षा, स्वच्छता और अंतरराष्ट्रीय स्तर के संक्रमण नियंत्रण प्रोटोकॉल।'
        : 'Stringent clinical safety, sterile hygiene, and national patient safety compliance.',
    },
    {
      icon: 'hospital' as IconName,
      title: isHindi ? 'मॉड्यूलर क्लीन-एयर ऑपरेशन थिएटर' : 'Modular HEPA Clean-Air OTs',
      desc: isHindi
        ? 'पॉजिटिव प्रेशर HEPA एयर फिल्ट्रेशन और आधुनिक लेप्रोस्कोपी टॉवर।'
        : 'Positive pressure air-handling units and advanced HD laparoscopic camera systems.',
    },
    {
      icon: 'zap' as IconName,
      title: isHindi ? '24x7 नवजात व बाल गहन चिकित्सा (NICU)' : '24x7 Neonatal & Pediatric ICU',
      desc: isHindi
        ? 'आधुनिक वार्मर, फोटोथेरेपी, वेंटिलेटर बैकअप और समर्पित क्रिटिकल केयर स्टाफ।'
        : 'State-of-the-art warmers, multi-parameter monitors, and neonatal ventilator life-support.',
    },
    {
      icon: 'video' as IconName,
      title: isHindi ? 'डिजिटल टेली-ओपीडी एवं वीडियो परामर्श' : 'Tele-OPD & Digital Prescriptions',
      desc: isHindi
        ? 'घर बैठे मोबाइल से विशेषज्ञ वीडियो परामर्श और तुरंत डिजिटल पर्चा डाउनलोड।'
        : 'High-definition video consultations with instant verified digital prescription access.',
    },
    {
      icon: 'activity' as IconName,
      title: isHindi ? 'हाई-टेक पैथोलॉजी लैब' : 'In-House Pathology Laboratory',
      desc: isHindi
        ? 'पूर्ण कम्प्यूटरीकृत ब्लड टेस्ट, बायोकेमिस्ट्री और त्वरित डिजिटल रिपोर्ट।'
        : 'Fully automated computerized diagnostics with doorstep WhatsApp reports.',
    },
    {
      icon: 'prescription' as IconName,
      title: isHindi ? '24 घंटे अधिकृत मेडिकल स्टोर' : '24x7 In-House Pharmacy',
      desc: isHindi
        ? 'शिशु रोग विशेष सिरप, शुद्ध दवाइयां और सर्जिकल सर्जिकल उपकरण।'
        : 'Genuine pediatric medicines, neonatal syrups, and emergency medical supplies.',
    },
  ];

  const branches = [
    {
      name: isHindi ? 'सारंगपुर शाखा (मुख्य सर्जिकल केंद्र)' : 'Sarangpur Branch (Main Surgical Center)',
      address: isHindi
        ? 'पहली मंजिल, शासकीय विभाग, सिविल अस्पताल सारंगपुर, जिला राजगढ़ (म.प्र.) - 465661'
        : 'Pehli Manzil, Shaskiya Vibhag, Civil Hospital Sarangpur, Dist. Rajgarh (MP) - 465661',
      phone: '+91 96852 09578',
      hours: isHindi ? 'सोमवार - शनिवार: सुबह 08:00 से शाम 08:00' : 'Mon - Sat: 08:00 AM – 08:00 PM',
      badge: isHindi ? 'सिविल अस्पताल परिसर' : 'Civil Hospital Campus',
    },
    {
      name: isHindi ? 'राजगढ़ मल्टी-स्पेशलिटी अस्पताल' : 'Rajgarh Multi-Specialty Hospital',
      address: isHindi
        ? 'श्री कृष्ण मेडिकल स्टोर, खिलचीपुर नाका, हॉस्पिटल रोड, राजगढ़ (म.प्र.) - 465661'
        : 'Shree Krishna Medical Store, Khilchipur Naka, Hospital Road, Rajgarh (MP) - 465661',
      phone: '+91 85168 64268',
      hours: isHindi ? 'सोमवार - शनिवार: सुबह 09:00 से रात 09:00' : 'Mon - Sat: 09:00 AM – 09:00 PM',
      badge: isHindi ? '24 घंटे इमरजेंसी' : '24x7 Emergency Hub',
    },
    {
      name: isHindi ? 'शुजालपुर टेली-ओपीडी केंद्र' : 'Shujalpur Tele-OPD Center',
      address: isHindi
        ? 'बंधन मेडिकल स्टोर, दुर्गा मंदिर के पास, शुजालपुर मंडी (म.प्र.) - 465333'
        : 'Bandan Medical Store, Near Durga Mandir, Shujalpur Mandi (MP) - 465333',
      phone: '+91 91116 00845',
      hours: isHindi ? 'सोमवार - शनिवार: सुबह 08:00 से शाम 08:00' : 'Mon - Sat: 08:00 AM – 08:00 PM',
      badge: isHindi ? 'टेली-ओपीडी केंद्र' : 'Tele-OPD Center',
    },
  ];

  return (
    <View style={styles.rootContainer}>
      {/* Top Fixed App Bar */}
      <View style={styles.topHeader}>
        <View style={styles.brandGroup}>
          <HospitalLogo size={36} badgeBg="#FFFFFF" color={colors.primary} />
          <View style={styles.brandTitleCol}>
            <Text style={styles.brandTitleText}>JANSEVA AROGYAM</Text>
            <Text style={styles.brandSubtitleText}>
              {isHindi ? 'विशेषज्ञ ओपीडी एवं सर्जिकल अस्पताल नेटवर्क' : 'NABH SPECIALIST HOSPITAL NETWORK'}
            </Text>
          </View>
        </View>

        <View style={styles.headerRightActions}>
          {/* Language Toggle */}
          <TouchableOpacity
            style={styles.langTogglePill}
            onPress={toggleLanguage}
            activeOpacity={0.8}
            accessibilityLabel="Toggle Language"
          >
            <Icon name="globe" size={12} color="#FFFFFF" />
            <Text style={styles.langToggleText}>{isHindi ? 'English' : 'हिन्दी'}</Text>
          </TouchableOpacity>

          {/* If rendered before login, show Sign In button */}
          {onProceedToAuth && (
            <TouchableOpacity
              style={styles.headerSignInBtn}
              onPress={onProceedToAuth}
              activeOpacity={0.85}
            >
              <Icon name="user" size={13} color={colors.primary} />
              <Text style={styles.headerSignInBtnText}>{isHindi ? 'लॉगिन' : 'Sign In'}</Text>
            </TouchableOpacity>
          )}

          {/* Close button if inside modal */}
          {showCloseButton && onClose && (
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.8}>
              <Icon name="close" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HERO SECTION: DR. ANKUR DESHWALI PROFILE CARD */}
        <View style={styles.heroCard}>
          {/* Top verified badge row */}
          <View style={styles.heroTopMeta}>
            <View style={styles.nabhPill}>
              <Icon name="shield-check" size={12} color="#38BDF8" />
              <Text style={styles.nabhPillText}>
                {isHindi ? 'NABH मान्यता प्राप्त नेटवर्क' : 'NABH-ACCREDITED NETWORK'}
              </Text>
            </View>
            <View style={styles.regNumberPill}>
              <Text style={styles.regNumberText}>MPMC Reg: MP-18824</Text>
            </View>
          </View>

          {/* Doctor Portrait & Identity */}
          <View style={styles.doctorPortraitRow}>
            <View style={styles.photoContainer}>
              <Image
                source={DR_ANKUR_PHOTO}
                style={styles.doctorImage}
                resizeMode="cover"
              />
              <View style={styles.photoVerifiedBadge}>
                <Icon name="check" size={12} color="#FFFFFF" />
              </View>
            </View>

            <View style={styles.doctorIdentityCol}>
              <Text style={styles.doctorName}>Dr. Ankur Deshwali</Text>
              <Text style={styles.doctorHindiName}>डॉ. अंकुर देशवाली</Text>

              <Text style={styles.doctorRole}>
                {isHindi
                  ? 'संस्थापक एवं मुख्य बाल रोग व नवजात शिशु सर्जन'
                  : 'Founder & Chief Pediatric Surgeon'}
              </Text>

              <View style={styles.qualificationBadge}>
                <Text style={styles.qualificationText}>
                  MBBS • MS (General Surgery) • MCh (Pediatric Surgery)
                </Text>
              </View>
            </View>
          </View>

          {/* 4 Key Honors from adminData.ts in 2x2 Grid (Left: 3x MPPSC / Former Asst; Right: Class-I / Best Surgical) */}
          <DoctorAwardsGrid style={{ marginBottom: 12, marginTop: 4 }} />

          {/* Key Clinical Metrics Bar */}
          <View style={styles.doctorMetricsBar}>
            <View style={styles.doctorMetricItem}>
              <Text style={styles.metricBig}>14+</Text>
              <Text style={styles.metricLabel}>{isHindi ? 'वर्षों का अनुभव' : 'Yrs Experience'}</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.doctorMetricItem}>
              <View style={styles.ratingRow}>
                <Icon name="star" size={11} color="#D97706" />
                <Text style={styles.metricBig}>4.98</Text>
              </View>
              <Text style={styles.metricLabel}>{isHindi ? '680+ समीक्षाएं' : '680+ Reviews'}</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.doctorMetricItem}>
              <Text style={styles.metricBig}>3</Text>
              <Text style={styles.metricLabel}>{isHindi ? 'अस्पताल शाखाएं' : 'Hospital Branches'}</Text>
            </View>
          </View>

          {/* Quick Doctor CTA Buttons */}
          <View style={styles.heroActionRow}>
            {onProceedToAuth ? (
              <TouchableOpacity
                style={styles.heroPrimaryBtn}
                onPress={onProceedToAuth}
                activeOpacity={0.85}
              >
                <Icon name="user" size={15} color="#FFFFFF" />
                <Text style={styles.heroPrimaryBtnText}>
                  {isHindi ? 'मरीज व स्टाफ पोर्टल लॉगिन करें' : 'Sign In to Hospital Portal'}
                </Text>
                <Icon name="arrow-right" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.heroPrimaryBtn}
                onPress={() => {
                  if (onClose) onClose();
                  openBookingModal({ doctorId: 'doc-ankur' });
                }}
                activeOpacity={0.85}
              >
                <Icon name="token" size={15} color="#FFFFFF" />
                <Text style={styles.heroPrimaryBtnText}>
                  {isHindi ? 'डॉ. अंकुर से परामर्श बुक करें' : 'Book Consultation with Dr. Ankur'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.heroCallBtn}
              onPress={handleCallHelpline}
              activeOpacity={0.85}
            >
              <Icon name="phone" size={15} color={colors.primary} />
              <Text style={styles.heroCallBtnText}>
                {isHindi ? '24x7 आपातकालीन' : '24x7 Helpline'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* FOUNDER'S VISION & MESSAGE */}
        <View style={styles.quoteCard}>
          <View style={styles.quoteHeaderRow}>
            <View style={styles.quoteIconBadge}>
              <Icon name="file-text" size={16} color={colors.secondary} />
            </View>
            <Text style={styles.quoteHeaderTitle}>
              {isHindi ? 'संस्थापक का संदेश एवं संकल्प' : "Founder's Vision & Commitment"}
            </Text>
          </View>

          <Text style={styles.quoteBody}>
            {isHindi
              ? '"जनसेवा आरोग्यम की स्थापना इस संकल्प के साथ की गई कि उन्नत सुपर-स्पेशलिटी सर्जरी और नवजात शिशु गहन चिकित्सा केवल बड़े महानगरों तक सीमित न रहे। सारंगपुर, राजगढ़, शुजालपुर और आसपास के ग्रामीण अंचलों के परिवारों को किसी भी गंभीर शिशु बीमारी या सर्जरी के लिए 150 से 200 किमी इंदौर या भोपाल न जाना पड़े। अपने ही शहर में आधुनिकतम तकनीक, विशेषज्ञ हाथ और सेवा भाव से सुलभ उपचार उपलब्ध कराना हमारा मिशन है।"'
              : '"Janseva Arogyam was established with a singular conviction: advanced super-specialty surgery and high-quality neonatal pediatric healthcare should never remain a privilege restricted to metro cities. Families across Sarangpur, Rajgarh, Shujalpur, and neighboring regions must receive world-class surgical care, laparoscopic procedures, and neonatal urology right at their doorstep, without the delay and distress of traveling hundreds of kilometers in emergencies."'}
          </Text>

          <View style={styles.quoteSignatureRow}>
            <View style={styles.signatureDash} />
            <Text style={styles.signatureText}>
              Dr. Ankur Deshwali (MBBS, MS, MCh Pediatric Surgery)
            </Text>
          </View>
        </View>

        {/* 5 SUPER-SPECIALTY SURGICAL DOMAINS */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionBadge}>
              <Icon name="activity" size={12} color={colors.primary} />
              <Text style={styles.sectionBadgeText}>
                {isHindi ? 'विशेषज्ञ चिकित्सा क्षेत्र' : 'SUPER-SPECIALTY CLINICAL EXCELLENCE'}
              </Text>
            </View>
            <Text style={styles.sectionTitle}>
              {isHindi ? 'विशिष्ट सर्जिकल सेवाएं एवं उपचार' : 'Advanced Surgical Specialties'}
            </Text>
            <Text style={styles.sectionSubtitle}>
              {isHindi
                ? 'नवजात शिशुओं, बच्चों एवं वयस्कों की आधुनिकतम दूरबीन व ओपन सर्जरी'
                : 'Pioneering surgical solutions for newborns, children, and adult emergencies'}
            </Text>
          </View>

          {superSpecialties.map((item, idx) => {
            const isExpanded = activeSpecialtyIndex === idx;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.specialtyCard, isExpanded && styles.specialtyCardActive]}
                onPress={() => setActiveSpecialtyIndex(isExpanded ? null : idx)}
                activeOpacity={0.85}
              >
                <View style={styles.specialtyCardHeader}>
                  <View style={[styles.specialtyIconBox, isExpanded && styles.specialtyIconBoxActive]}>
                    <Icon
                      name={item.icon}
                      size={18}
                      color={isExpanded ? '#FFFFFF' : colors.primary}
                    />
                  </View>
                  <View style={styles.specialtyHeaderCol}>
                    <Text style={styles.specialtyTitleText}>{item.title}</Text>
                    <Text style={styles.specialtySubtitleText}>{item.subtitle}</Text>
                  </View>
                  <Icon
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color="#64748B"
                  />
                </View>

                {isExpanded && (
                  <View style={styles.specialtyExpandedContent}>
                    <Text style={styles.specialtyDescText}>{item.description}</Text>

                    <Text style={styles.conditionsLabel}>
                      {isHindi ? 'उपचारित प्रमुख समस्याएं:' : 'Key Conditions Treated:'}
                    </Text>

                    <View style={styles.conditionsTagsWrap}>
                      {item.conditions.map((cond, cIdx) => (
                        <View key={cIdx} style={styles.conditionTag}>
                          <Icon name="check" size={10} color="#059669" />
                          <Text style={styles.conditionTagText}>{cond}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* JANSEVA AROGYAM HOSPITAL FACILITIES */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionBadge}>
              <Icon name="hospital" size={12} color={colors.secondary} />
              <Text style={[styles.sectionBadgeText, { color: colors.secondaryDark }]}>
                {isHindi ? 'अस्पताल नेटवर्क सुविधाएं' : 'HOSPITAL INFRASTRUCTURE'}
              </Text>
            </View>
            <Text style={styles.sectionTitle}>
              {isHindi ? 'विश्वस्तरीय चिकित्सा सुविधाएं' : 'World-Class Clinical Infrastructure'}
            </Text>
            <Text style={styles.sectionSubtitle}>
              {isHindi
                ? 'गुणवत्ता, स्वच्छता और मरीजों के विश्वास का आधुनिक केंद्र'
                : 'Built with state-of-the-art sterile protocols and 24x7 patient support'}
            </Text>
          </View>

          <View style={styles.facilitiesGrid}>
            {networkFacilities.map((fac, idx) => (
              <View key={idx} style={styles.facilityCard}>
                <View style={styles.facilityIconCircle}>
                  <Icon name={fac.icon} size={18} color={colors.primary} />
                </View>
                <Text style={styles.facilityTitle}>{fac.title}</Text>
                <Text style={styles.facilityDesc}>{fac.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* HOSPITAL NETWORK BRANCHES */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionBadge}>
              <Icon name="location" size={12} color={colors.primary} />
              <Text style={styles.sectionBadgeText}>
                {isHindi ? 'अस्पताल शाखाएं' : 'OUR HOSPITAL BRANCHES'}
              </Text>
            </View>
            <Text style={styles.sectionTitle}>
              {isHindi ? 'शाखाएं एवं परामर्श समय' : 'Hospital Network & OPD Hours'}
            </Text>
            <Text style={styles.sectionSubtitle}>
              {isHindi
                ? 'राजगढ़, सारंगपुर एवं शुजालपुर में सुलभ चिकित्सा सेवाएं'
                : 'Serving patients across 3 strategic branches in Madhya Pradesh'}
            </Text>
          </View>

          {branches.map((b, idx) => (
            <View key={idx} style={styles.branchCard}>
              <View style={styles.branchHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.branchName}>{b.name}</Text>
                  <View style={styles.branchTagPill}>
                    <Icon name="hospital" size={10} color={colors.primary} />
                    <Text style={styles.branchTagText}>{b.badge}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.branchAddressRow}>
                <Icon name="location" size={13} color="#64748B" style={{ marginTop: 2 }} />
                <Text style={styles.branchAddressText}>{b.address}</Text>
              </View>

              <View style={styles.branchHoursRow}>
                <Icon name="calendar" size={13} color="#059669" />
                <Text style={styles.branchHoursText}>{b.hours}</Text>
              </View>

              <View style={styles.branchActionRow}>
                <TouchableOpacity
                  style={styles.branchCallBtn}
                  onPress={() => handleCallBranch(b.phone, b.name)}
                  activeOpacity={0.8}
                >
                  <Icon name="phone" size={13} color="#FFFFFF" />
                  <Text style={styles.branchCallBtnText}>
                    {isHindi ? 'शाखा को कॉल करें' : 'Call Branch'}: {b.phone}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>

        {/* 24x7 EMERGENCY BANNER */}
        <TouchableOpacity
          style={styles.emergencyBanner}
          onPress={handleCallHelpline}
          activeOpacity={0.85}
        >
          <View style={styles.emergencyIconWrap}>
            <Icon name="phone" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.emergencyTextCol}>
            <Text style={styles.emergencyTitle}>
              {isHindi ? '24 घंटे मेडिकल इमरजेंसी हेल्पलाइन' : '24x7 Emergency Helpline'}
            </Text>
            <Text style={styles.emergencyPhone}>1800-7382-723 • +91 98260 11223</Text>
            <Text style={styles.emergencySub}>
              {isHindi ? 'एम्बुलेंस एवं आईसीयू सहायता के लिए तुरंत कॉल करें' : 'Tap to dial toll-free helpline'}
            </Text>
          </View>
          <View style={styles.emergencyArrow}>
            <Icon name="chevron-right" size={16} color="#FFFFFF" />
          </View>
        </TouchableOpacity>

        {/* Footer Note */}
        <View style={styles.footerNoteWrap}>
          <Text style={styles.footerHospitalName}>JANSEVA AROGYAM HOSPITAL</Text>
          <Text style={styles.footerLegal}>
            {isHindi
              ? 'जनसेवा आरोग्यम हेल्थकेयर नेटवर्क • डॉ. अंकुर देशवाली • सर्वाधिकार सुरक्षित © 2026'
              : 'Janseva Arogyam Healthcare Network • Dr. Ankur Deshwali • All Rights Reserved © 2026'}
          </Text>
        </View>

        {/* Extra bottom padding so floating action bar doesn't obscure content */}
        <View style={{ height: onProceedToAuth ? 80 : 20 }} />
      </ScrollView>

      {/* FLOATING BOTTOM CTA (Visible when rendered before login) */}
      {onProceedToAuth && (
        <View style={styles.floatingBottomBar}>
          <TouchableOpacity
            style={styles.proceedLoginMainBtn}
            onPress={onProceedToAuth}
            activeOpacity={0.88}
          >
            <View style={styles.proceedBtnLeft}>
              <Icon name="user" size={16} color="#FFFFFF" />
              <Text style={styles.proceedBtnText}>
                {isHindi ? 'पोर्टल लॉगिन / नया खाता बनाएं' : 'Proceed to Sign In / Register'}
              </Text>
            </View>
            <Icon name="arrow-right" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.primary,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  brandTitleCol: {
    flex: 1,
  },
  brandTitleText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
  brandSubtitleText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#BAE6FD',
    letterSpacing: 0.4,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  langToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerSignInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    elevation: 2,
  },
  headerSignInBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 3,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    marginBottom: 16,
  },
  heroTopMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  nabhPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0F9FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  nabhPillText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.4,
  },
  regNumberPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  regNumberText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#475569',
  },
  doctorPortraitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  photoContainer: {
    position: 'relative',
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: colors.primary,
    elevation: 4,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    backgroundColor: '#E0F2FE',
  },
  doctorImage: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  photoVerifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#059669',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  doctorIdentityCol: {
    flex: 1,
  },
  doctorName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 1,
  },
  doctorHindiName: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.secondaryDark,
    marginBottom: 4,
  },
  doctorRole: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 6,
  },
  qualificationBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  qualificationText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1E40AF',
    lineHeight: 14,
  },
  credentialsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  credChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: (SCREEN_WIDTH - 64 - 8) / 2,
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  credIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  credTextCol: {
    flex: 1,
  },
  credTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0F172A',
  },
  credSub: {
    fontSize: 8.5,
    fontWeight: '500',
    color: '#64748B',
  },
  doctorMetricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  doctorMetricItem: {
    alignItems: 'center',
    flex: 1,
  },
  metricBig: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 1,
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: '#64748B',
  },
  metricDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#E2E8F0',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  heroActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  heroPrimaryBtn: {
    flex: 1.6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    elevation: 2,
  },
  heroPrimaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroCallBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F0F9FF',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  heroCallBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  quoteCard: {
    backgroundColor: '#FEFCE8',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FEF08A',
    marginBottom: 20,
    elevation: 1,
  },
  quoteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  quoteIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FEF9C3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quoteHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#854D0E',
    letterSpacing: 0.3,
  },
  quoteBody: {
    fontSize: 12,
    color: '#713F12',
    lineHeight: 18,
    fontStyle: 'italic',
    marginBottom: 10,
  },
  quoteSignatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  signatureDash: {
    width: 16,
    height: 2,
    backgroundColor: '#CA8A04',
  },
  signatureText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#854D0E',
  },
  sectionWrap: {
    marginBottom: 22,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 4,
  },
  sectionBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  sectionSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
  },
  specialtyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    elevation: 1,
  },
  specialtyCardActive: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  specialtyCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  specialtyIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  specialtyIconBoxActive: {
    backgroundColor: colors.primary,
  },
  specialtyHeaderCol: {
    flex: 1,
  },
  specialtyTitleText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  specialtySubtitleText: {
    fontSize: 11,
    color: '#64748B',
  },
  specialtyExpandedContent: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  specialtyDescText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 18,
    marginBottom: 10,
  },
  conditionsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  conditionsTagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  conditionTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  conditionTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#166534',
  },
  facilitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  facilityCard: {
    width: (SCREEN_WIDTH - 32 - 10) / 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  facilityIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  facilityTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  facilityDesc: {
    fontSize: 10.5,
    color: '#64748B',
    lineHeight: 15,
  },
  branchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
    elevation: 1,
  },
  branchHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  branchName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  branchTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#F0F9FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  branchTagText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.primary,
  },
  branchAddressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 6,
  },
  branchAddressText: {
    flex: 1,
    fontSize: 11,
    color: '#475569',
    lineHeight: 16,
  },
  branchHoursRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  branchHoursText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
  },
  branchActionRow: {
    flexDirection: 'row',
  },
  branchCallBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 8,
    borderRadius: 8,
  },
  branchCallBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emergencyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#DC2626',
    borderRadius: 14,
    padding: 14,
    elevation: 3,
    marginBottom: 16,
  },
  emergencyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emergencyTextCol: {
    flex: 1,
  },
  emergencyTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  emergencyPhone: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FEF08A',
    marginBottom: 1,
  },
  emergencySub: {
    fontSize: 9.5,
    color: '#FEE2E2',
  },
  emergencyArrow: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerNoteWrap: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  footerHospitalName: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  footerLegal: {
    fontSize: 9.5,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 14,
  },
  floatingBottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  proceedLoginMainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 12,
    elevation: 2,
  },
  proceedBtnLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  proceedBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
});
