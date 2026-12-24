import type { Category, CategoryColor, CategoryIcon, CategoryType } from '@so-tien/shared/categories'
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  BriefcaseBusiness,
  CarFront,
  ChevronRight,
  Clapperboard,
  Coffee,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  List,
  Lock,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  Utensils,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Modal, Platform, Pressable, View, useWindowDimensions } from 'react-native'
import { useTheme } from '@/hooks/use-appearance'
import { useWindowLayout } from '@/hooks/use-window-layout'
import { computeCategoryReorderPatches, moveCustomCategoryInDraft } from '@/lib/accounts-view'
import {
  CategoriesApiError,
  createCategory,
  deleteCategory,
  updateCategory,
} from '@/services/categories-api'
import { BottomSheet } from '@/ui/bottom-sheet'
import { ConfirmDialog, Dialog } from '@/ui/dialog'
import {
  AppScrollView,
  AppText,
  Button,
  IconTile,
  Input,
  MutedText,
  PanelHeading,
  StatusBadge,
} from '@/ui/primitives'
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
  { value: 'amber', label: 'Vàng cam' },
  { value: 'blue', label: 'Xanh dương' },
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
        return 'Danh mục đã tồn tại hoặc trùng mã danh mục.'
      case 'NETWORK_ERROR':
        return 'Không thể kết nối đến máy chủ. Vui lòng thử lại.'
      default:
        return 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại.'
    }
  }
  return 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.'
}

function parseSortOrder(raw: string): number | null | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (!/^\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  if (!Number.isInteger(value) || value < 0 || value > 10000) return null
  return value
}

export function CategoriesPanel({
  categories,
  onChanged,
}: {
  categories: Category[]
  onChanged: () => Promise<void> | void
}) {
  const { colors, themeStyle } = useTheme()
  const { wide } = useWindowLayout()
  const { height } = useWindowDimensions()
  const { showToast } = useToast()

  const isWeb = Platform.OS === 'web'
  const [managerOpen, setManagerOpen] = useState(false)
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
  const [sortOrderText, setSortOrderText] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setDraftCategories(categories)
    if (managerOpen) {
      setActionError(null)
    }
  }, [categories, managerOpen])

  useEffect(() => {
    if (!formOpen) return
    if (editingCategory) {
      setName(editingCategory.name)
      setType(editingCategory.type)
      setIcon(normalizeCategoryIcon(editingCategory.icon))
      setColor(editingCategory.color)
      setSortOrderText(String(editingCategory.sortOrder))
    } else {
      setName('')
      setType(activeTab)
      setIcon('Tag')
      setColor('green')
      setSortOrderText('')
    }
    setFormError(null)
    setSubmitting(false)
  }, [formOpen, editingCategory, activeTab])

  useEffect(() => {
    if (!deletingCategory) return
    setDeleteError(null)
    setDeleting(false)
  }, [deletingCategory])

  function handleOpenManager() {
    setDraftCategories(categories)
    setActionError(null)
    setManagerOpen(true)
  }

  function handleCloseManager() {
    if (savingOrder) return
    setDraftCategories(categories)
    setActionError(null)
    setManagerOpen(false)
  }

  function openCreateDialog() {
    setEditingCategory(null)
    setFormOpen(true)
  }

  function openEditDialog(category: Category) {
    if (category.isSystem) return
    setEditingCategory(category)
    setFormOpen(true)
  }

  function handleMoveDraft(categoryId: string, direction: -1 | 1) {
    setActionError(null)
    setDraftCategories((prev) => moveCustomCategoryInDraft(prev, activeTab, categoryId, direction))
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
      setManagerOpen(false)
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
    const parsedSortOrder = parseSortOrder(sortOrderText)
    if (parsedSortOrder === null) {
      setFormError('Thứ tự hiển thị phải là số nguyên từ 0 đến 10000.')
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
          ...(parsedSortOrder !== undefined ? { sortOrder: parsedSortOrder } : {}),
        })
      } else {
        await createCategory({
          name: trimmedName,
          type,
          icon,
          color,
          ...(parsedSortOrder !== undefined ? { sortOrder: parsedSortOrder } : {}),
        })
      }
      await onChanged()
      showToast({
        tone: editingCategory ? 'info' : 'success',
        title: editingCategory ? `Đã cập nhật danh mục ${trimmedName}` : `Đã thêm danh mục ${trimmedName}`,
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

  const triggerRadius = Platform.OS === 'android' ? 'rounded-[20px]' : 'rounded-[18px]'
  const formTitle = editingCategory ? 'Chỉnh sửa danh mục' : 'Thêm danh mục'

  const categoryFormContent = (
    <View className="gap-4">
      <View className="gap-1.5">
        <AppText className="text-sm font-semibold">Tên danh mục</AppText>
        <Input
          testID="input-category-name"
          value={name}
          onChangeText={setName}
          placeholder="Ví dụ: Cà phê sáng, Thưởng dự án..."
          maxLength={80}
          editable={!submitting}
        />
      </View>

      <View className="gap-1.5">
        <AppText className="text-sm font-semibold">Loại danh mục</AppText>
        <SegmentedControl
          testID="select-category-type"
          value={type}
          onChange={(next) => {
            if (!submitting) setType(next)
          }}
          options={[
            { value: 'EXPENSE', label: 'Chi tiêu', tone: 'danger' },
            { value: 'INCOME', label: 'Thu nhập', tone: 'primary' },
          ]}
        />
      </View>

      <View className="gap-1.5">
        <AppText className="text-sm font-semibold">Màu sắc</AppText>
        <View testID="select-category-color" className="-mx-1 flex-row flex-wrap">
          {CATEGORY_COLOR_OPTIONS.map((option) => {
            const selected = color === option.value
            const tileBg = colors[`${option.value}-tile`]
            const tileInk = colors[`${option.value}-ink`]
            return (
              <View key={option.value} className={`${wide ? 'w-1/4' : 'w-1/2'} px-1 pb-2`}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  aria-checked={selected}
                  accessibilityState={{ selected, disabled: submitting }}
                  disabled={submitting}
                  onPress={() => setColor(option.value)}
                  className="min-h-11 items-center justify-center rounded-xl border-2 px-2 py-2 active:opacity-80"
                  style={{
                    backgroundColor: tileBg,
                    borderColor: selected ? tileInk : 'transparent',
                  }}
                >
                  <AppText className="text-xs font-bold" style={{ color: tileInk }} numberOfLines={1}>
                    {option.label}
                  </AppText>
                </Pressable>
              </View>
            )
          })}
        </View>
      </View>

      <View className="gap-1.5">
        <AppText className="text-sm font-semibold">Biểu tượng</AppText>
        <View testID="select-category-icon" className="-mx-1 flex-row flex-wrap">
          {CATEGORY_ICON_OPTIONS.map((option) => {
            const IconComp = CATEGORY_ICON_MAP[option.value]
            const selected = icon === option.value
            return (
              <View key={option.value} className="w-1/4 px-1 pb-2">
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  aria-checked={selected}
                  accessibilityState={{ selected, disabled: submitting }}
                  disabled={submitting}
                  onPress={() => setIcon(option.value)}
                  className={`min-h-11 items-center justify-center rounded-xl border active:opacity-80 ${
                    selected
                      ? 'border-primary bg-nav-selected'
                      : 'border-border bg-input hover:bg-muted'
                  }`}
                >
                  <IconComp
                    size={18}
                    color={selected ? colors['nav-ink'] : colors['muted-foreground']}
                    aria-hidden
                  />
                </Pressable>
              </View>
            )
          })}
        </View>
      </View>

      <View className="gap-1.5">
        <AppText className="text-sm font-semibold">Thứ tự hiển thị</AppText>
        <Input
          testID="input-category-sort-order"
          value={sortOrderText}
          onChangeText={setSortOrderText}
          placeholder="Để trống để tự động xếp cuối"
          keyboardType="numeric"
          editable={!submitting}
        />
      </View>

      {formError && (
        <View className="rounded-xl bg-rose-tile px-3 py-2.5">
          <AppText tone="danger" className="text-sm font-medium">{formError}</AppText>
        </View>
      )}

      <View className="flex-row justify-end gap-2 pt-1">
        <Button label="Hủy" variant="outline" onPress={() => setFormOpen(false)} disabled={submitting} />
        <Button
          testID="btn-submit-category"
          label={submitting ? 'Đang lưu...' : editingCategory ? 'Lưu danh mục' : 'Tạo danh mục'}
          variant={editingCategory ? 'edit' : 'primary'}
          onPress={() => void handleSubmitForm()}
          disabled={submitting}
        />
      </View>
    </View>
  )

  return (
    <View testID="categories-panel" className="gap-3.5">
      <PanelHeading
        title="Danh mục thu chi"
        badge={<StatusBadge label={`${categories.length} danh mục`} />}
      />

      <Pressable
        testID="btn-open-categories-modal"
        accessibilityRole="button"
        accessibilityLabel="Quản lý danh mục"
        onPress={handleOpenManager}
        className={`${wide ? 'w-full max-w-[300px]' : 'w-full'} ${triggerRadius} min-h-[68px] flex-row items-center justify-between gap-3 border border-border bg-card px-4 py-3.5 hover:border-primary/50 active:opacity-80`}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View
            className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary"
            aria-hidden
          >
            <List size={18} color={colors['primary-foreground']} />
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <AppText className="text-sm font-bold" numberOfLines={1}>
              Quản lý danh mục
            </AppText>
            <MutedText className="text-xs tabular-nums">
              ({categories.length} danh mục)
            </MutedText>
          </View>
        </View>
        <ChevronRight size={18} color={colors['muted-foreground']} aria-hidden />
      </Pressable>

      <Modal
        transparent
        visible={managerOpen}
        aria-label="Quản lý danh mục thu chi"
        onRequestClose={handleCloseManager}
        animationType={isWeb ? 'fade' : 'slide'}
      >
        <View
          className={isWeb ? 'flex-1 items-center justify-center px-3 sm:px-4' : 'flex-1 justify-end'}
          style={themeStyle}
        >
          <Pressable
            className="absolute inset-0 bg-black/45"
            onPress={handleCloseManager}
            accessible={false}
            focusable={false}
            aria-hidden
          />
          <View
            testID="categories-manager-modal"
            className={
              isWeb
                ? 'w-full max-w-[560px] rounded-[24px] border border-border bg-card p-4 sm:p-5'
                : 'w-full rounded-t-[28px] border-x border-t border-border bg-card px-4 pb-5 pt-3'
            }
            style={{ maxHeight: height * (isWeb ? 0.86 : 0.88) }}
          >
            {!isWeb ? (
              <View className="mb-2.5 items-center" aria-hidden>
                <View className="h-1 w-10 rounded-full bg-border" />
              </View>
            ) : null}

            <View className="mb-3 shrink-0 flex-row items-start justify-between gap-2 border-b border-divider pb-3">
              <View className="min-w-0 flex-1 gap-1.5">
                <AppText accessibilityRole="header" aria-level={2} className="text-lg font-extrabold">
                  Quản lý danh mục thu chi
                </AppText>
                <StatusBadge label={`${draftCategories.length} danh mục`} tone="neutral" />
              </View>
              <Pressable
                testID="btn-close-categories-modal-x"
                accessibilityRole="button"
                accessibilityLabel="Đóng"
                disabled={savingOrder}
                onPress={handleCloseManager}
                className={`${isWeb ? 'min-h-11 w-11' : 'min-h-12 w-12'} shrink-0 items-center justify-center rounded-full hover:bg-muted active:opacity-75`}
              >
                <X size={18} color={colors.foreground} aria-hidden />
              </Pressable>
            </View>

            <View className={`mb-3 shrink-0 ${wide ? 'flex-row items-center justify-between gap-3' : 'gap-2.5'}`}>
              <View className={wide ? 'min-w-0 flex-1' : 'w-full'}>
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
              <Button
                testID="btn-add-category"
                label="Thêm danh mục"
                icon={Plus}
                variant="primary"
                size={wide ? 'sm' : 'md'}
                className={wide ? 'shrink-0' : 'w-full'}
                onPress={openCreateDialog}
              />
            </View>

            {actionError ? (
              <View className="mb-3 shrink-0 rounded-xl bg-rose-tile px-3 py-2.5">
                <AppText tone="danger" className="text-sm font-medium">{actionError}</AppText>
              </View>
            ) : null}

            <AppScrollView
              testID="categories-modal-list"
              className="min-h-0 shrink"
              keyboardShouldPersistTaps="handled"
            >
              {activeCategories.length === 0 ? (
                <View className="rounded-2xl border border-border bg-card p-5">
                  <MutedText className="text-sm">Chưa có danh mục nào trong nhóm này.</MutedText>
                </View>
              ) : (
                <View className="overflow-hidden rounded-2xl border border-border bg-card">
                  {activeCategories.map((category, index) => {
                    const IconComponent = resolveCategoryIcon(category.icon)
                    const isLast = index === activeCategories.length - 1
                    const customIndex = category.isSystem
                      ? -1
                      : customInTab.findIndex((item) => item.id === category.id)
                    const canMoveUp = customIndex > 0
                    const canMoveDown = customIndex >= 0 && customIndex < customInTab.length - 1

                    const customActions = !category.isSystem ? (
                      <View
                        className={
                          wide
                            ? 'shrink-0 flex-row items-center gap-1.5'
                            : 'flex-row items-center justify-end gap-2 pt-2'
                        }
                      >
                        <Button
                          testID={`btn-move-up-category-${category.id}`}
                          label="Lên"
                          icon={ArrowUp}
                          iconOnly
                          size={wide ? 'sm' : 'md'}
                          variant="outline"
                          className={`${!wide ? 'min-h-11' : ''} ${savingOrder || !canMoveUp ? 'opacity-40' : ''}`}
                          disabled={savingOrder || !canMoveUp}
                          onPress={() => handleMoveDraft(category.id, -1)}
                        />
                        <Button
                          testID={`btn-move-down-category-${category.id}`}
                          label="Xuống"
                          icon={ArrowDown}
                          iconOnly
                          size={wide ? 'sm' : 'md'}
                          variant="outline"
                          className={`${!wide ? 'min-h-11' : ''} ${savingOrder || !canMoveDown ? 'opacity-40' : ''}`}
                          disabled={savingOrder || !canMoveDown}
                          onPress={() => handleMoveDraft(category.id, 1)}
                        />
                        <Button
                          testID={`btn-edit-category-${category.id}`}
                          label="Sửa"
                          icon={Pencil}
                          iconOnly
                          size={wide ? 'sm' : 'md'}
                          variant="edit"
                          className={!wide ? 'min-h-11' : ''}
                          disabled={savingOrder}
                          onPress={() => openEditDialog(category)}
                        />
                        <Button
                          testID={`btn-delete-category-${category.id}`}
                          label="Xóa"
                          icon={Trash2}
                          iconOnly
                          size={wide ? 'sm' : 'md'}
                          variant="danger"
                          className={!wide ? 'min-h-11' : ''}
                          disabled={savingOrder}
                          onPress={() => setDeletingCategory(category)}
                        />
                      </View>
                    ) : null

                    return (
                      <View
                        key={category.id}
                        testID={`category-row-${category.id}`}
                        className={`px-3.5 py-3 ${isLast ? '' : 'border-b border-divider'}`}
                      >
                        <View className="flex-row items-center justify-between gap-2.5">
                          <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
                            <IconTile icon={IconComponent} tone={category.color} />
                            <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
                              <AppText className="shrink text-sm font-bold" numberOfLines={1}>
                                {category.name}
                              </AppText>
                              {category.isSystem ? (
                                <View testID={`category-system-badge-${category.id}`}>
                                  <StatusBadge label="Mặc định" tone="green" />
                                </View>
                              ) : (
                                <View testID={`category-custom-badge-${category.id}`}>
                                  <StatusBadge label="Tự tạo" tone="neutral" />
                                </View>
                              )}
                            </View>
                          </View>

                          {category.isSystem ? (
                            <View
                              accessibilityLabel="Danh mục mặc định hệ thống"
                              aria-label="Danh mục mặc định hệ thống"
                              className="h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted"
                            >
                              <Lock size={15} color={colors['muted-foreground']} aria-hidden />
                            </View>
                          ) : wide ? (
                            customActions
                          ) : null}
                        </View>

                        {!category.isSystem && !wide ? customActions : null}
                      </View>
                    )
                  })}
                </View>
              )}
            </AppScrollView>

            <View className="mt-3 shrink-0 flex-row items-center justify-end gap-2 border-t border-divider pt-3">
              <Button
                testID="btn-close-categories-modal"
                label="Đóng"
                variant="outline"
                size={wide ? 'sm' : 'md'}
                disabled={savingOrder}
                onPress={handleCloseManager}
              />
              <Button
                testID="btn-save-categories-order"
                label={savingOrder ? 'Đang lưu...' : 'Lưu thay đổi'}
                variant="primary"
                size={wide ? 'sm' : 'md'}
                className={!hasUnsavedOrder || savingOrder ? 'opacity-50' : ''}
                disabled={!hasUnsavedOrder || savingOrder}
                onPress={() => void handleSaveOrder()}
              />
            </View>
          </View>
        </View>
      </Modal>

      {isWeb ? (
        <Dialog
          title={formTitle}
          open={formOpen}
          onClose={() => setFormOpen(false)}
        >
          {categoryFormContent}
        </Dialog>
      ) : (
        <BottomSheet
          title={formTitle}
          open={formOpen}
          onClose={() => setFormOpen(false)}
        >
          {categoryFormContent}
        </BottomSheet>
      )}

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
