import type { Category, CategoryColor, CategoryIcon, CategoryType } from '@so-tien/shared/categories'
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  Banknote,
  BriefcaseBusiness,
  CarFront,
  Check,
  Clapperboard,
  Coffee,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Lock,
  Pencil,
  PiggyBank,
  Plane,
  RotateCcw,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  TrendingUp,
  Utensils,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { useTheme } from '@/hooks/use-appearance'
import { useKeyboardHeight } from '@/hooks/use-keyboard-height'
import { useWindowLayout } from '@/hooks/use-window-layout'
import { computeCategoryReorderPatches, moveCustomCategoryInDraft } from '@/lib/accounts-view'
import { computeModalKeyboardLayout } from '@/lib/keyboard-avoidance'
import {
  CategoriesApiError,
  createCategory,
  deleteCategory,
  updateCategory,
} from '@/services/categories-api'
import { ConfirmDialog } from '@/ui/dialog'
import { AppScrollView, AppText, Button, Card, MutedText } from '@/ui/primitives'
import { SegmentedControl } from '@/ui/segmented-control'
import { useToast } from '@/ui/toast'

const CATEGORY_ICON_MAP: Record<CategoryIcon, LucideIcon> = {
  Banknote,
  BriefcaseBusiness,
  House,
  Utensils,
  ShoppingBag,
  CarFront,
  Zap,
  HeartPulse,
  Clapperboard,
  Tag,
  Gift,
  GraduationCap,
  Plane,
  Coffee,
  Smartphone,
  PiggyBank,
}

const CATEGORY_COLOR_OPTIONS: readonly { value: CategoryColor; label: string }[] = [
  { value: 'green', label: 'Xanh lá' },
  { value: 'blue', label: 'Xanh dương' },
  { value: 'amber', label: 'Vàng cam' },
  { value: 'rose', label: 'Hồng đỏ' },
]

const CATEGORY_ICON_OPTIONS: readonly { value: CategoryIcon; label: string }[] = [
  { value: 'Tag', label: 'Nhãn chung' },
  { value: 'Banknote', label: 'Tiền lương' },
  { value: 'BriefcaseBusiness', label: 'Công việc' },
  { value: 'House', label: 'Nhà ở' },
  { value: 'Utensils', label: 'Ăn uống' },
  { value: 'ShoppingBag', label: 'Mua sắm' },
  { value: 'CarFront', label: 'Di chuyển' },
  { value: 'Zap', label: 'Hóa đơn' },
  { value: 'HeartPulse', label: 'Sức khỏe' },
  { value: 'Clapperboard', label: 'Giải trí' },
  { value: 'Gift', label: 'Quà tặng' },
  { value: 'GraduationCap', label: 'Học tập' },
  { value: 'Plane', label: 'Du lịch' },
  { value: 'Coffee', label: 'Cà phê' },
  { value: 'Smartphone', label: 'Thiết bị' },
  { value: 'PiggyBank', label: 'Tiết kiệm' },
]

function resolveCategoryIcon(name: string): LucideIcon {
  if (name in CATEGORY_ICON_MAP) {
    return CATEGORY_ICON_MAP[name as CategoryIcon]
  }
  return Tag
}

function normalizeCategoryIcon(name: string): CategoryIcon {
  return name in CATEGORY_ICON_MAP ? (name as CategoryIcon) : 'Tag'
}

function getCategoryErrorMessage(error: unknown): string {
  if (error instanceof CategoriesApiError) {
    switch (error.code) {
      case 'INVALID_REQUEST':
        return 'Thông tin danh mục không hợp lệ. Vui lòng kiểm tra lại.'
      case 'UNAUTHENTICATED':
        return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
      case 'FORBIDDEN':
        return 'Không thể chỉnh sửa hoặc xóa danh mục mặc định của hệ thống.'
      case 'NOT_FOUND':
        return 'Không tìm thấy danh mục.'
      case 'CONFLICT':
        return 'Danh mục đang được dùng trong giao dịch hoặc đã tồn tại.'
      case 'NETWORK_ERROR':
        return 'Không thể kết nối đến máy chủ. Vui lòng thử lại.'
      default:
        return 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại.'
    }
  }
  return 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.'
}

function EmptyCategoriesIllustration() {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const stroke = isDark ? '#525866' : '#B8C0CC'
  const fill = isDark ? '#1D2026' : '#F6F8FA'
  const line = isDark ? '#383E4A' : '#DCE2EA'

  return (
    <Svg width={84} height={72} viewBox="0 0 84 72" aria-hidden>
      <Rect x="16" y="14" width="52" height="44" rx="12" fill={fill} stroke={stroke} strokeWidth="1.8" />
      <Circle cx="30" cy="30" r="5" fill="none" stroke={stroke} strokeWidth="1.8" />
      <Path d="M40 28 H58 M40 34 H52" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
      <Circle cx="30" cy="45" r="5" fill="none" stroke={stroke} strokeWidth="1.8" />
      <Path d="M40 43 H56 M40 49 H49" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  )
}

export function CategoriesPanel({
  categories,
  onChanged,
  createNonce = 0,
}: {
  categories: Category[]
  onChanged: () => Promise<void> | void
  createNonce?: number
}) {
  const { colors, themeStyle, resolvedTheme } = useTheme()
  const { wide } = useWindowLayout()
  const { height: winHeight } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { keyboardHeight } = useKeyboardHeight()
  const { showToast } = useToast()

  const prevCreateNonceRef = useRef(createNonce)
  const formScrollRef = useRef<ScrollView>(null)
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const nameFieldFocusedRef = useRef(false)
  const modalLayout = computeModalKeyboardLayout({
    windowHeight: winHeight,
    keyboardHeight,
    topInset: insets.top,
    bottomInset: insets.bottom,
    maxHeightRatio: 0.9,
    platform: Platform.OS,
  })
  const [draftCategories, setDraftCategories] = useState<Category[]>(categories)
  const [savingOrder, setSavingOrder] = useState(false)
  const [activeTab, setActiveTab] = useState<CategoryType>('EXPENSE')
  const [formOpen, setFormOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [type, setType] = useState<CategoryType>('EXPENSE')
  const [icon, setIcon] = useState<CategoryIcon>('Tag')
  const [color, setColor] = useState<CategoryColor>('green')
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setDraftCategories(categories)
    setActionError(null)
  }, [categories])

  useEffect(() => {
    if (createNonce > prevCreateNonceRef.current) {
      prevCreateNonceRef.current = createNonce
      setEditingCategory(null)
      setFormOpen(true)
    }
  }, [createNonce])

  useEffect(() => {
    if (!formOpen) return
    if (editingCategory) {
      setName(editingCategory.name)
      setType(editingCategory.type)
      setIcon(normalizeCategoryIcon(editingCategory.icon))
      setColor(editingCategory.color)
    } else {
      setName('')
      setType(activeTab)
      setIcon('Tag')
      setColor(activeTab === 'EXPENSE' ? 'rose' : 'green')
    }
    setFormError(null)
    setSubmitting(false)
    nameFieldFocusedRef.current = false
  }, [formOpen, editingCategory, activeTab])

  function scheduleScrollToName() {
    if (Platform.OS === 'web') return
    if (scrollTimerRef.current !== null) clearTimeout(scrollTimerRef.current)
    scrollTimerRef.current = setTimeout(() => {
      formScrollRef.current?.scrollTo({ y: 140, animated: true })
    }, 120)
  }

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) clearTimeout(scrollTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!formOpen || !modalLayout.isKeyboardVisible || !nameFieldFocusedRef.current) return
    scheduleScrollToName()
  }, [formOpen, modalLayout.isKeyboardVisible])

  useEffect(() => {
    if (!deletingCategory) return
    setDeleteError(null)
    setDeleting(false)
  }, [deletingCategory])

  function openEditDialog(category: Category) {
    if (category.isSystem) return
    setEditingCategory(category)
    setFormOpen(true)
  }

  function handleMoveDraft(categoryId: string, direction: -1 | 1) {
    setActionError(null)
    setDraftCategories((prev) => moveCustomCategoryInDraft(prev, activeTab, categoryId, direction))
  }

  function handleResetOrder() {
    if (savingOrder) return
    setDraftCategories(categories)
    setActionError(null)
  }

  async function handleSaveOrder() {
    if (!hasUnsavedOrder || savingOrder) return
    setActionError(null)
    setSavingOrder(true)
    try {
      for (const patch of pendingPatches) {
        await updateCategory(patch.id, { sortOrder: patch.sortOrder })
      }
      await onChanged()
      showToast({ tone: 'info', title: 'Đã lưu thứ tự danh mục' })
    } catch (err) {
      const message = getCategoryErrorMessage(err)
      setActionError(message)
      showToast({ tone: 'danger', title: 'Không thể lưu thứ tự danh mục', message })
    } finally {
      setSavingOrder(false)
    }
  }

  async function handleSubmitForm() {
    const trimmedName = name.trim()
    if (!trimmedName) {
      setFormError('Vui lòng nhập tên danh mục.')
      return
    }
    if (trimmedName.length > 80) {
      setFormError('Tên danh mục tối đa 80 ký tự.')
      return
    }

    setFormError(null)
    setSubmitting(true)
    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, {
          name: trimmedName,
          type,
          icon,
          color,
        })
      } else {
        await createCategory({
          name: trimmedName,
          type,
          icon,
          color,
        })
      }
      await onChanged()
      showToast({
        tone: editingCategory ? 'info' : 'success',
        title: editingCategory
          ? `Đã cập nhật danh mục ${trimmedName}`
          : `Đã thêm danh mục ${trimmedName}`,
      })
      setFormOpen(false)
    } catch (err) {
      setFormError(getCategoryErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCategory) return
    const targetName = deletingCategory.name
    setDeleteError(null)
    setDeleting(true)
    try {
      await deleteCategory(deletingCategory.id)
      await onChanged()
      showToast({ tone: 'danger', title: `Đã xóa danh mục ${targetName}` })
      setDeletingCategory(null)
    } catch (err) {
      setDeleteError(getCategoryErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const pendingPatches = computeCategoryReorderPatches(categories, draftCategories)
  const hasUnsavedOrder = pendingPatches.length > 0
  const incomeCategories = draftCategories.filter((category) => category.type === 'INCOME')
  const expenseCategories = draftCategories.filter((category) => category.type === 'EXPENSE')
  const activeCategories = activeTab === 'EXPENSE' ? expenseCategories : incomeCategories
  const customInTab = activeCategories.filter((category) => !category.isSystem)

  const formTitle = editingCategory ? 'Chỉnh sửa danh mục' : 'Thêm danh mục'
  const submitLabel = submitting
    ? 'Đang lưu...'
    : editingCategory
      ? 'Lưu thay đổi'
      : 'Tạo danh mục'
  const PreviewIcon = CATEGORY_ICON_MAP[icon]
  const swatchCheckColor = resolvedTheme === 'dark' ? '#000000' : '#ffffff'

  return (
    <View testID="categories-panel" className="gap-3.5">
      <Card className="min-w-0 overflow-hidden">
        <View className="flex-row flex-wrap items-center justify-between gap-2.5 p-3.5 md:p-4">
          <View className={wide ? 'w-[300px]' : 'w-full'}>
            <SegmentedControl
              testID="categories-type-tabs"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: 'EXPENSE', label: `Chi tiêu (${expenseCategories.length})`, tone: 'danger' },
                { value: 'INCOME', label: `Thu nhập (${incomeCategories.length})`, tone: 'primary' },
              ]}
            />
          </View>

          {hasUnsavedOrder ? (
            <View className="flex-row items-center gap-2">
              <Button
                label="Đặt lại"
                icon={RotateCcw}
                variant="ghost"
                size="sm"
                disabled={savingOrder}
                onPress={handleResetOrder}
              />
              <Button
                testID="btn-save-categories-order"
                label={savingOrder ? 'Đang lưu...' : 'Lưu thứ tự'}
                variant="primary"
                size="sm"
                disabled={savingOrder}
                onPress={() => void handleSaveOrder()}
              />
            </View>
          ) : null}
        </View>

        {actionError ? (
          <View className="border-t border-divider bg-rose-tile/60 px-4 py-2.5">
            <AppText tone="danger" className="text-xs font-medium">
              {actionError}
            </AppText>
          </View>
        ) : null}

        {activeCategories.length === 0 ? (
          <View className="items-center justify-center gap-2 border-t border-divider px-6 py-12">
            <EmptyCategoriesIllustration />
            <AppText className="mt-1 text-center text-sm font-bold">
              Chưa có danh mục nào trong nhóm này
            </AppText>
            <MutedText className="text-center text-xs">
              Bấm &ldquo;Thêm danh mục&rdquo; ở góc trên để tạo danh mục mới
            </MutedText>
          </View>
        ) : (
          <View testID="categories-list" className="border-t border-divider">
            {activeCategories.map((category, index) => {
              const IconComponent = resolveCategoryIcon(category.icon)
              const customIndex = category.isSystem
                ? -1
                : customInTab.findIndex((item) => item.id === category.id)
              const canMoveUp = customIndex > 0
              const canMoveDown = customIndex >= 0 && customIndex < customInTab.length - 1
              const tileBg = colors[`${category.color}-tile`]
              const tileInk = colors[`${category.color}-ink`]

              return (
                <View
                  key={category.id}
                  testID={`category-row-${category.id}`}
                  className={`min-h-[60px] flex-row items-center justify-between gap-2.5 px-4 py-3 ${
                    index > 0 ? 'border-t border-divider' : ''
                  }`}
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View
                      className="h-9 w-9 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: tileBg }}
                      aria-hidden
                    >
                      <IconComponent size={16} color={tileInk} strokeWidth={2} />
                    </View>
                    <View className="min-w-0 flex-1">
                      <AppText className="text-sm font-semibold" numberOfLines={1}>
                        {category.name}
                      </AppText>
                      {category.isSystem ? (
                        <MutedText testID={`category-system-badge-${category.id}`} className="text-xs">
                          Mặc định hệ thống
                        </MutedText>
                      ) : null}
                    </View>
                  </View>

                  {category.isSystem ? (
                    <View
                      accessibilityLabel="Danh mục mặc định hệ thống"
                      aria-label="Danh mục mặc định hệ thống"
                      className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-input/70"
                    >
                      <Lock size={14} color={colors['muted-foreground']} aria-hidden />
                    </View>
                  ) : (
                    <View className="shrink-0 flex-row items-center gap-1">
                      <Button
                        testID={`btn-move-up-category-${category.id}`}
                        label="Lên"
                        icon={ArrowUp}
                        iconOnly
                        size="sm"
                        variant="ghost"
                        className={savingOrder || !canMoveUp ? 'opacity-30' : ''}
                        disabled={savingOrder || !canMoveUp}
                        onPress={() => handleMoveDraft(category.id, -1)}
                      />
                      <Button
                        testID={`btn-move-down-category-${category.id}`}
                        label="Xuống"
                        icon={ArrowDown}
                        iconOnly
                        size="sm"
                        variant="ghost"
                        className={savingOrder || !canMoveDown ? 'opacity-30' : ''}
                        disabled={savingOrder || !canMoveDown}
                        onPress={() => handleMoveDraft(category.id, 1)}
                      />
                      <Button
                        testID={`btn-edit-category-${category.id}`}
                        label="Sửa"
                        icon={Pencil}
                        iconOnly
                        size="sm"
                        variant="ghost"
                        disabled={savingOrder}
                        onPress={() => openEditDialog(category)}
                      />
                      <Button
                        testID={`btn-delete-category-${category.id}`}
                        label="Xóa"
                        icon={Trash2}
                        iconOnly
                        size="sm"
                        variant="ghost"
                        disabled={savingOrder}
                        onPress={() => setDeletingCategory(category)}
                      />
                    </View>
                  )}
                </View>
              )
            })}
          </View>
        )}
      </Card>

      {formOpen ? (
        <Modal
          transparent
          visible
          aria-label={formTitle}
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setFormOpen(false)}
        >
          <View
            className="flex-1 items-center justify-center px-3.5"
            style={[
              themeStyle,
              {
                paddingTop: modalLayout.paddingTop,
                paddingBottom: modalLayout.paddingBottom,
              },
            ]}
          >
            <Pressable
              className="absolute inset-0 bg-black/50"
              onPress={() => setFormOpen(false)}
              accessible={false}
              focusable={false}
              aria-hidden
            />

            <View
              testID="category-form-popup"
              className="w-full max-w-[440px] rounded-[24px] border border-border bg-card"
              style={[
                categoryStyles.popupCard,
                { backgroundColor: colors.card, maxHeight: modalLayout.cardMaxHeight },
              ]}
            >
              <View className="flex-row items-center justify-between border-b border-divider px-5 py-3.5">
                <AppText
                  accessibilityRole="header"
                  aria-level={2}
                  className="text-base font-extrabold"
                >
                  {formTitle}
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng"
                  onPress={() => setFormOpen(false)}
                  className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-input hover:bg-muted active:opacity-75"
                >
                  <X size={17} color={colors.foreground} aria-hidden />
                </Pressable>
              </View>

              <AppScrollView ref={formScrollRef} keyboardShouldPersistTaps="handled">
                <View className="gap-4 p-5">
                  <View
                    className={`rounded-2xl bg-input/60 px-4 py-3.5 ${
                      wide ? 'flex-row items-center justify-between gap-3' : 'gap-3'
                    }`}
                  >
                    <View className="min-w-0 flex-1 flex-row items-center gap-3">
                      <View
                        className="h-11 w-11 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: colors[`${color}-tile`] }}
                        aria-hidden
                      >
                        <PreviewIcon size={20} color={colors[`${color}-ink`]} strokeWidth={2.1} />
                      </View>
                      <View className="min-w-0 flex-1 gap-0.5">
                        <AppText className="text-[15px] font-bold" numberOfLines={1}>
                          {name.trim() || 'Tên danh mục mới'}
                        </AppText>
                        <MutedText className="text-xs" numberOfLines={1}>
                          {type === 'EXPENSE' ? 'Danh mục chi tiêu' : 'Danh mục thu nhập'}
                        </MutedText>
                      </View>
                    </View>

                    <View
                      testID="select-category-color"
                      className={`shrink-0 flex-row items-center gap-2.5 ${
                        wide ? '' : 'border-t border-divider pt-3'
                      }`}
                    >
                      {!wide ? (
                        <MutedText className="mr-auto text-[11px] font-bold tracking-wide">
                          MÀU SẮC
                        </MutedText>
                      ) : null}
                      {CATEGORY_COLOR_OPTIONS.map((option) => {
                        const selected = color === option.value
                        const swatchColor = colors[`${option.value}-ink`]
                        return (
                          <Pressable
                            key={option.value}
                            accessibilityRole="radio"
                            accessibilityLabel={option.label}
                            aria-checked={selected}
                            accessibilityState={{ selected, disabled: submitting }}
                            disabled={submitting}
                            onPress={() => setColor(option.value)}
                            className="h-8 w-8 items-center justify-center rounded-full active:opacity-80"
                            style={{
                              borderWidth: selected ? 2 : 0,
                              borderColor: swatchColor,
                              padding: selected ? 2 : 0,
                            }}
                          >
                            <View
                              className="h-full w-full items-center justify-center rounded-full"
                              style={{ backgroundColor: swatchColor }}
                            >
                              {selected ? (
                                <Check
                                  size={13}
                                  color={swatchCheckColor}
                                  strokeWidth={3}
                                  aria-hidden
                                />
                              ) : null}
                            </View>
                          </Pressable>
                        )
                      })}
                    </View>
                  </View>

                  <View className="gap-2">
                    <MutedText className="text-[11px] font-bold tracking-wide">
                      LOẠI DANH MỤC
                    </MutedText>
                    <View
                      testID="select-category-type"
                      role="tablist"
                      className="flex-row items-center rounded-2xl bg-input p-1"
                    >
                      {(
                        [
                          {
                            value: 'EXPENSE',
                            label: 'Chi tiêu',
                            icon: ArrowDownRight,
                            accentColor: colors.danger,
                          },
                          {
                            value: 'INCOME',
                            label: 'Thu nhập',
                            icon: TrendingUp,
                            accentColor: colors.primary,
                          },
                        ] as const
                      ).map((tab) => {
                        const active = type === tab.value
                        const TabIcon = tab.icon
                        return (
                          <Pressable
                            key={tab.value}
                            accessibilityRole="tab"
                            aria-selected={active}
                            disabled={submitting}
                            onPress={() => setType(tab.value)}
                            className={`min-h-10 min-w-0 flex-1 flex-row items-center justify-center gap-1.5 rounded-xl px-3 active:opacity-80 ${
                              active ? 'bg-card' : ''
                            }`}
                            style={
                              active
                                ? {
                                    elevation: 1,
                                    shadowColor: '#000000',
                                    shadowOpacity: 0.06,
                                    shadowRadius: 4,
                                    shadowOffset: { width: 0, height: 1 },
                                  }
                                : undefined
                            }
                          >
                            <TabIcon
                              size={15}
                              color={active ? tab.accentColor : colors['muted-foreground']}
                              strokeWidth={2.2}
                              aria-hidden
                            />
                            <Text
                              className={`text-xs ${active ? 'font-bold' : 'font-medium'}`}
                              style={{
                                color: active ? colors.foreground : colors['muted-foreground'],
                              }}
                            >
                              {tab.label}
                            </Text>
                          </Pressable>
                        )
                      })}
                    </View>
                  </View>

                  <View className="rounded-2xl border border-border bg-card px-4 py-3 focus-within:border-ring">
                    <MutedText className="text-[11px] font-semibold">Tên danh mục</MutedText>
                    <TextInput
                      testID="input-category-name"
                      accessibilityLabel="Tên danh mục"
                      value={name}
                      onChangeText={(next) => {
                        setName(next)
                        if (formError) setFormError(null)
                      }}
                      placeholder="VD: Cà phê sáng, Thưởng dự án"
                      placeholderTextColor={colors['muted-foreground']}
                      selectionColor={colors.ring}
                      maxLength={80}
                      editable={!submitting}
                      autoFocus={Platform.OS === 'web'}
                      onFocus={() => {
                        nameFieldFocusedRef.current = true
                        scheduleScrollToName()
                      }}
                      onBlur={() => {
                        nameFieldFocusedRef.current = false
                      }}
                      className="py-1 text-[15px] font-semibold text-foreground web:outline-none"
                      style={{ color: colors.foreground }}
                    />
                  </View>

                  <View className="gap-2">
                    <MutedText className="text-[11px] font-bold tracking-wide">
                      BIỂU TƯỢNG
                    </MutedText>
                    <View
                      testID="select-category-icon"
                      className="rounded-2xl border border-border bg-card p-2"
                    >
                      <View className="-mx-1 flex-row flex-wrap">
                        {CATEGORY_ICON_OPTIONS.map((option) => {
                          const IconComp = CATEGORY_ICON_MAP[option.value]
                          const selected = icon === option.value
                          return (
                            <View
                              key={option.value}
                              className="px-1 py-1"
                              style={wide ? { width: '12.5%' } : { width: '25%' }}
                            >
                              <Pressable
                                accessibilityRole="radio"
                                accessibilityLabel={option.label}
                                aria-checked={selected}
                                accessibilityState={{ selected, disabled: submitting }}
                                disabled={submitting}
                                onPress={() => setIcon(option.value)}
                                className="h-11 items-center justify-center rounded-xl active:opacity-80"
                                style={
                                  selected
                                    ? {
                                        backgroundColor: colors[`${color}-tile`],
                                        borderWidth: 1.5,
                                        borderColor: colors[`${color}-ink`],
                                      }
                                    : undefined
                                }
                              >
                                <IconComp
                                  size={19}
                                  color={
                                    selected
                                      ? colors[`${color}-ink`]
                                      : colors['muted-foreground']
                                  }
                                  strokeWidth={selected ? 2.2 : 1.8}
                                  aria-hidden
                                />
                              </Pressable>
                            </View>
                          )
                        })}
                      </View>
                    </View>
                  </View>

                  {formError ? (
                    <AppText tone="danger" className="text-xs font-medium">
                      {formError}
                    </AppText>
                  ) : null}

                  <Pressable
                    testID="btn-submit-category"
                    accessibilityRole="button"
                    accessibilityLabel={submitLabel}
                    disabled={submitting}
                    onPress={() => void handleSubmitForm()}
                    className="min-h-[50px] w-full flex-row items-center justify-center rounded-2xl px-5 active:opacity-80"
                    style={{
                      backgroundColor: colors.primary,
                      opacity: submitting ? 0.55 : 1,
                    }}
                  >
                    <Text
                      className="text-[15px] font-bold"
                      style={{ color: colors['primary-foreground'] }}
                    >
                      {submitLabel}
                    </Text>
                  </Pressable>
                </View>
              </AppScrollView>
            </View>
          </View>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={deletingCategory !== null}
        title={deletingCategory ? `Xóa danh mục ${deletingCategory.name}?` : 'Xóa danh mục'}
        message={
          deletingCategory
            ? `Bạn có chắc muốn xóa danh mục tùy chỉnh "${deletingCategory.name}"? Thao tác này không thể hoàn tác.`
            : ''
        }
        confirmLabel={deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
        confirmTestID="btn-confirm-delete-category"
        loading={deleting}
        error={deleteError}
        onClose={() => setDeletingCategory(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </View>
  )
}

const categoryStyles = StyleSheet.create({
  popupCard: {
    overflow: 'hidden',
    elevation: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
})
