import type { ComponentPropsWithRef } from 'react'
import { ScrollView } from 'react-native'

export function AppScrollView(props: ComponentPropsWithRef<typeof ScrollView>) {
  return (
    <ScrollView
      {...props}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
    />
  )
}
