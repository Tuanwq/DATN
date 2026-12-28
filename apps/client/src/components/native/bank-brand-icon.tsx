import type { AccountType } from '@so-tien/shared/accounts'
import { Banknote, Landmark, PiggyBank, Wallet } from 'lucide-react-native'
import { View } from 'react-native'
import Svg, { Circle, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg'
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

function BrandMarkSvg({ brand, size }: { brand: BankBrandId; size: number }) {
  switch (brand) {
    case 'momo':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#A50064" />
          <SvgText
            x="14"
            y="12.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.5"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            mo
          </SvgText>
          <SvgText
            x="14"
            y="21.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.5"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            mo
          </SvgText>
        </Svg>
      )

    case 'bidv':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#006B68" />
          <Circle cx="14" cy="9.5" r="2.7" fill="#FFC72C" />
          <Circle cx="18.3" cy="12.6" r="2.7" fill="#FFC72C" />
          <Circle cx="16.6" cy="17.6" r="2.7" fill="#FFC72C" />
          <Circle cx="11.4" cy="17.6" r="2.7" fill="#FFC72C" />
          <Circle cx="9.7" cy="12.6" r="2.7" fill="#FFC72C" />
          <Circle cx="14" cy="14" r="2.2" fill="#006B68" />
        </Svg>
      )

    case 'vietinbank':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#005BAA" />
          <Rect x="4" y="19.5" width="20" height="3.2" rx="1.6" fill="#E31837" />
          <SvgText
            x="14"
            y="16"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            VTB
          </SvgText>
        </Svg>
      )

    case 'techcombank':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#E30613" />
          <Polygon points="10.5,8 16,14 10.5,20 5,14" fill="none" stroke="#FFFFFF" strokeWidth="2.3" />
          <Polygon points="17.5,8 23,14 17.5,20 12,14" fill="none" stroke="#FFFFFF" strokeWidth="2.3" />
        </Svg>
      )

    case 'vietcombank':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#007B40" />
          <Path
            d="M7 9.5L13.2 19.5L21.5 8.5L17.6 8.5L13.3 14.7L10.4 9.5Z"
            fill="#FFFFFF"
          />
        </Svg>
      )

    case 'mbbank':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#141ED2" />
          <Polygon
            points="14,5.5 16.2,11.2 22.3,11.5 17.5,15.3 19.1,21.2 14,17.8 8.9,21.2 10.5,15.3 5.7,11.5 11.8,11.2"
            fill="#FFFFFF"
          />
        </Svg>
      )

    case 'acb':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#0066B3" />
          <SvgText
            x="14"
            y="17.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            ACB
          </SvgText>
        </Svg>
      )

    case 'vpbank':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#00994C" />
          <SvgText
            x="14"
            y="17.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            VPB
          </SvgText>
        </Svg>
      )

    case 'tpbank':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#6F2DA8" />
          <Polygon points="14,6.5 21,14 14,21.5 7,14" fill="none" stroke="#F59E0B" strokeWidth="2.4" />
        </Svg>
      )

    case 'zalopay':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#008FE5" />
          <SvgText
            x="14"
            y="17.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            ZP
          </SvgText>
        </Svg>
      )

    case 'agribank':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#A71D2A" />
          <SvgText
            x="14"
            y="17.5"
            textAnchor="middle"
            fill="#FFD166"
            fontSize="9.5"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            AGR
          </SvgText>
        </Svg>
      )

    case 'sacombank':
      return (
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <Rect width="28" height="28" rx="7" fill="#00529B" />
          <SvgText
            x="14"
            y="17.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            STB
          </SvgText>
        </Svg>
      )
  }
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
  if (brand) {
    return <BrandMarkSvg brand={brand} size={size} />
  }

  const iconSize = Math.round(size * 0.6)
  const radius = Math.round(size * 0.28)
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
