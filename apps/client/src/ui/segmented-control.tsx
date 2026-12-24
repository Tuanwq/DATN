import { Pressable, Text, View } from 'react-native'

export type SegmentedTone = 'default' | 'primary' | 'danger' | 'info'

export interface SegmentedOption<Value extends string> {
  value: Value
  label: string
  tone?: SegmentedTone
  testID?: string
}

const activeBgByTone: Record<SegmentedTone, string> = {
  default: 'bg-card',
  primary: 'bg-nav-selected',
  danger: 'bg-rose-tile',
  info: 'bg-blue-tile',
}

const activeTextByTone: Record<SegmentedTone, string> = {
  default: 'text-foreground',
  primary: 'text-nav-ink',
  danger: 'text-rose-ink',
  info: 'text-blue-ink',
}

export function SegmentedControl<Value extends string>({
  value,
  options,
  onChange,
  testID,
}: {
  value: Value
  options: readonly SegmentedOption<Value>[]
  onChange: (value: Value) => void
  testID?: string
}) {
  return (
    <View
      accessibilityRole="tablist"
      testID={testID}
      className="flex-row rounded-full border border-border bg-input p-1"
    >
      {options.map((option) => {
        const selected = option.value === value
        const tone: SegmentedTone = option.tone ?? 'default'
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            aria-selected={selected}
            accessibilityState={{ selected }}
            testID={option.testID}
            onPress={() => onChange(option.value)}
            className={`min-h-9 flex-1 items-center justify-center rounded-full px-3 active:opacity-80 ${
              selected ? activeBgByTone[tone] : ''
            }`}
          >
            <Text
              className={`text-xs ${
                selected ? `font-bold ${activeTextByTone[tone]}` : 'font-medium text-muted-foreground'
              }`}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
