import type { ReactNode } from 'react'
import { Platform, Pressable, Text, TextInput, View, type PressableProps, type TextInputProps, type TextProps, type ViewProps } from 'react-native'
import type { LucideIcon } from 'lucide-react-native'
import { useTheme } from '@/hooks/use-appearance'

export { AppScrollView } from './scroll-view'

export type Tone = 'green' | 'amber' | 'blue' | 'rose'
export type ButtonVariant = 'outline' | 'primary' | 'ghost' | 'edit' | 'warning' | 'danger' | 'dangerSolid'

const textColors = {
  default: 'text-foreground',
  muted: 'text-muted-foreground',
  positive: 'text-positive',
  warning: 'text-warning',
  danger: 'text-danger',
  info: 'text-info',
  primary: 'text-primary-foreground',
  dangerSolid: 'text-danger-foreground',
  warningSolid: 'text-warning-foreground',
  selected: 'text-nav-ink',
  white: 'text-white',
  balanceDetail: 'text-hero-muted',
}

export function AppText({ className = '', tone = 'default', ...props }: TextProps & { tone?: keyof typeof textColors }) {
  return <Text className={`${textColors[tone]} ${className}`} {...props} />
}

export function MutedText(props: TextProps) {
  return <AppText tone="muted" {...props} />
}

export function Card({ className = '', ...props }: ViewProps) {
  const radius = Platform.OS === 'android' ? 'rounded-[20px]' : 'rounded-[18px]'
  return <View className={`${radius} border border-border bg-card ${className}`} {...props} />
}

export function IconTile({ icon: Icon, tone = 'green' }: { icon: LucideIcon; tone?: Tone }) {
  const { colors } = useTheme()
  return (
    <View
      className="h-9 w-9 shrink-0 items-center justify-center rounded-xl"
      style={{ backgroundColor: colors[`${tone}-tile`] }}
      aria-hidden
    >
      <Icon size={17} color={colors[`${tone}-ink`]} />
    </View>
  )
}

export function Button({
  label, icon: Icon, iconOnly = false, variant = 'outline', size = 'md', className = '', ...props
}: PressableProps & {
  label: string
  icon?: LucideIcon
  iconOnly?: boolean
  variant?: ButtonVariant
  size?: 'md' | 'sm'
}) {
  const { colors } = useTheme()
  const radius = (iconOnly && size === 'sm') || variant === 'ghost' ? 'rounded-xl' : 'rounded-full'
  const sizeClass = size === 'sm'
    ? (iconOnly ? 'h-9 w-9' : 'min-h-9 px-3')
    : (iconOnly ? 'min-h-11 w-11' : 'min-h-11 px-4')
  const variants: Record<ButtonVariant, string> = {
    primary: 'border-primary bg-primary hover:bg-primary-hover',
    edit: 'border-info/40 bg-blue-tile hover:opacity-90',
    warning: 'border-warning/40 bg-amber-tile hover:opacity-90',
    danger: 'border-danger/40 bg-rose-tile hover:opacity-90',
    dangerSolid: 'border-danger bg-danger hover:opacity-90',
    outline: 'border-border bg-card hover:bg-muted',
    ghost: 'border-transparent hover:bg-muted',
  }
  const inks: Record<ButtonVariant, string> = {
    primary: colors['primary-foreground'],
    edit: colors['blue-ink'],
    warning: colors['amber-ink'],
    danger: colors['rose-ink'],
    dangerSolid: colors['danger-foreground'],
    outline: colors.foreground,
    ghost: colors.foreground,
  }
  const textTone: keyof typeof textColors = variant === 'primary'
    ? 'primary'
    : variant === 'dangerSolid'
      ? 'dangerSolid'
      : 'default'
  const tinted = variant === 'edit' || variant === 'warning' || variant === 'danger'

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      {...props}
      className={`flex-row items-center justify-center gap-2 ${sizeClass} ${radius} border active:opacity-75 focus:border-ring ${variants[variant]} ${className}`}
    >
      {Icon && <Icon size={size === 'sm' ? 15 : 17} color={inks[variant]} aria-hidden />}
      {!iconOnly && (
        <AppText
          tone={textTone}
          style={tinted ? { color: inks[variant] } : undefined}
          className={size === 'sm' ? 'text-xs font-semibold' : 'font-semibold'}
        >
          {label}
        </AppText>
      )}
    </Pressable>
  )
}

export function StatusBadge({ label, tone = 'neutral', className = '' }: {
  label: string
  tone?: 'neutral' | Tone
  className?: string
}) {
  const { colors } = useTheme()
  const backgroundColor = tone === 'neutral' ? colors.muted : colors[`${tone}-tile`]
  const color = tone === 'neutral' ? colors['muted-foreground'] : colors[`${tone}-ink`]
  return (
    <View className={`self-start rounded-full px-2.5 py-0.5 ${className}`} style={{ backgroundColor }}>
      <Text className="text-xs font-bold tabular-nums" style={{ color }}>{label}</Text>
    </View>
  )
}

export function ResponsiveGrid({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`-mx-1.5 flex-row flex-wrap ${className}`}>{children}</View>
}

export function GridCell({ columns, span = 1, children, className = '' }: {
  columns: number
  span?: number
  children: ReactNode
  className?: string
}) {
  const widthPercent = `${Math.min(100, (100 / columns) * Math.min(span, columns))}%` as const
  return (
    <View className={`px-1.5 pb-3 ${className}`} style={{ width: widthPercent }}>
      {children}
    </View>
  )
}

export function Input({ icon: Icon, className = '', ...props }: TextInputProps & { icon?: LucideIcon }) {
  const { colors } = useTheme()
  return (
    <View className={`min-h-11 min-w-0 flex-row items-center gap-2 rounded-xl border border-border bg-input px-3 focus-within:border-ring ${className}`}>
      {Icon && <Icon size={17} color={colors['muted-foreground']} aria-hidden />}
      <TextInput
        className="min-w-0 flex-1 py-2 text-base text-foreground web:outline-none"
        placeholderTextColor={colors['muted-foreground']}
        selectionColor={colors.ring}
        {...props}
      />
    </View>
  )
}

export function PageHeading({ title, badge, children }: {
  title: string
  badge?: ReactNode
  children?: ReactNode
}) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-3">
      <View className="shrink flex-row flex-wrap items-center gap-2.5">
        <AppText accessibilityRole="header" aria-level={1} className="text-3xl font-extrabold tracking-tight md:text-4xl">{title}</AppText>
        {badge}
      </View>
      {children}
    </View>
  )
}

export function PanelHeading({ title, badge, children }: {
  title: string
  badge?: ReactNode
  children?: ReactNode
}) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-3">
      <View className="shrink flex-row flex-wrap items-center gap-2.5">
        <AppText accessibilityRole="header" aria-level={2} className="text-lg font-bold">{title}</AppText>
        {badge}
      </View>
      {children}
    </View>
  )
}
