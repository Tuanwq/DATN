import type { AccountType } from '@so-tien/shared/accounts'
import { Banknote, Landmark, PiggyBank, Wallet } from 'lucide-react-native'
import { Image, View, type ImageSourcePropType } from 'react-native'
import { useTheme } from '@/hooks/use-appearance'

export type BankBrandId =
  | 'momo'
  | 'bidv'
  | 'vietinbank'
  | 'techcombank'
  | 'vietcombank'
  | 'mbbank'
  | 'acb'
  | 'vpbank'
  | 'tpbank'
  | 'zalopay'
  | 'agribank'
  | 'sacombank'

const PACKAGE_TO_BRAND: Record<string, BankBrandId> = {
  'com.mservice.momotransfer': 'momo',
  'com.vnpay.bidv': 'bidv',
  'com.vietinbank.ipay': 'vietinbank',
  'vn.com.techcombank.bb.app': 'techcombank',
}

const BRAND_LOGO_SOURCES: Record<BankBrandId, ImageSourcePropType> = {
  momo: require('../../../assets/banks/momo.png') as ImageSourcePropType,
  bidv: require('../../../assets/banks/bidv.png') as ImageSourcePropType,
  vietinbank: require('../../../assets/banks/vietinbank.png') as ImageSourcePropType,
  techcombank: require('../../../assets/banks/techcombank.png') as ImageSourcePropType,
  vietcombank: require('../../../assets/banks/vietcombank.png') as ImageSourcePropType,
  mbbank: require('../../../assets/banks/mbbank.png') as ImageSourcePropType,
  acb: require('../../../assets/banks/acb.png') as ImageSourcePropType,
  vpbank: require('../../../assets/banks/vpbank.png') as ImageSourcePropType,
  tpbank: require('../../../assets/banks/tpbank.png') as ImageSourcePropType,
  zalopay: require('../../../assets/banks/zalopay.png') as ImageSourcePropType,
  agribank: require('../../../assets/banks/agribank.png') as ImageSourcePropType,
  sacombank: require('../../../assets/banks/sacombank.png') as ImageSourcePropType,
}

export function detectBankBrand(input: {
  packageName?: string | null
  name?: string | null
  reference?: string | null
}): BankBrandId | null {
  if (input.packageName && input.packageName in PACKAGE_TO_BRAND) {
    return PACKAGE_TO_BRAND[input.packageName]
  }
  const hay = `${input.name ?? ''} ${input.reference ?? ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  if (/\bmomo\b/.test(hay)) return 'momo'
  if (/\bbidv\b/.test(hay)) return 'bidv'
  if (/vietin|ipay|\bctg\b/.test(hay)) return 'vietinbank'
  if (/techcom|\btcb\b/.test(hay)) return 'techcombank'
  if (/vietcom|\bvcb\b/.test(hay)) return 'vietcombank'
  if (/\bmb\b|mbbank|quan doi/.test(hay)) return 'mbbank'
  if (/\bacb\b|a chau/.test(hay)) return 'acb'
  if (/vpbank|\bvpb\b/.test(hay)) return 'vpbank'
  if (/tpbank|\btpb\b|tien phong/.test(hay)) return 'tpbank'
  if (/zalopay|zalo pay/.test(hay)) return 'zalopay'
  if (/agribank|agri/.test(hay)) return 'agribank'
  if (/sacombank|\bstb\b/.test(hay)) return 'sacombank'
  return null
}

export function BankBrandIcon({
  packageName,
  name,
  reference,
  accountType,
  size = 22,
}: {
  packageName?: string | null
  name?: string | null
  reference?: string | null
  accountType?: AccountType
  size?: number
}) {
  const { colors } = useTheme()
  const brand = detectBankBrand({ packageName, name, reference })
  const radius = Math.round(size * 0.28)

  if (brand) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
          borderWidth: 0.5,
          borderColor: colors.border,
          backgroundColor: '#ffffff',
        }}
        aria-hidden
      >
        <Image
          source={BRAND_LOGO_SOURCES[brand]}
          style={{ width: size, height: size }}
          resizeMode="cover"
          accessible={false}
        />
      </View>
    )
  }

  const iconSize = Math.round(size * 0.6)
  if (accountType === 'CASH') {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: colors['green-tile'],
          alignItems: 'center',
          justifyContent: 'center',
        }}
        aria-hidden
      >
        <Banknote size={iconSize} color={colors['green-ink']} />
      </View>
    )
  }
  if (accountType === 'SAVINGS') {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: colors['amber-tile'],
          alignItems: 'center',
          justifyContent: 'center',
        }}
        aria-hidden
      >
        <PiggyBank size={iconSize} color={colors['amber-ink']} />
      </View>
    )
  }
  if (accountType === 'BANK') {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: colors['blue-tile'],
          alignItems: 'center',
          justifyContent: 'center',
        }}
        aria-hidden
      >
        <Landmark size={iconSize} color={colors['blue-ink']} />
      </View>
    )
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: colors.input,
        alignItems: 'center',
        justifyContent: 'center',
      }}
      aria-hidden
    >
      <Wallet size={iconSize} color={colors['muted-foreground']} />
    </View>
  )
}
