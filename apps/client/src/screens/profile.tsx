import {
  updateProfileRequestSchema,
  type IncomeMode,
  type UpdateProfileRequest,
} from '@so-tien/shared/profile'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import {
  CalendarDays,
  Coins,
  CreditCard,
  Landmark,
  LogOut,
  Mail,
  Pencil,
  Phone,
  UserRound,
} from 'lucide-react-native'
import { useAuth } from '@/hooks/use-auth'
import { usePersonalProfile } from '@/hooks/use-personal-profile'
import { useWindowLayout } from '@/hooks/use-window-layout'
import { describeAuthError } from '@/services/auth-messages'
import { AppText, Button, Card, IconTile, Input, MutedText, PageHeading, PanelHeading, StatusBadge } from '@/ui/primitives'
import { useToast } from '@/ui/toast'

type ProfileDraft = {
  displayName: string
  phone: string
  incomeMode: IncomeMode
  paydayOfMonth: string
  dailyNetTargetVnd: string
  bankBin: string
  bankAccountNo: string
  bankAccountName: string
}

type FieldErrors = Partial<Record<keyof ProfileDraft, string>>
type Feedback = { kind: 'error' | 'success'; message: string }

const incomeModeOptions: readonly { value: IncomeMode; label: string; testID: string }[] = [
  { value: 'MONTHLY', label: 'Lương tháng', testID: 'profile-income-mode-monthly' },
  { value: 'DAILY', label: 'Thu nhập theo ngày', testID: 'profile-income-mode-daily' },
]

function formatIncomeMode(mode: IncomeMode) {
  return mode === 'DAILY' ? 'Thu nhập theo ngày (DAILY)' : 'Lương tháng (MONTHLY)'
}

function formatDailyTarget(value: number | null) {
  if (value === null) return 'Chưa đặt'
  return `${new Intl.NumberFormat('vi-VN').format(value)} ₫`
}

export default function ProfilePage() {
  const { email, identity, profile, status, saving, save, retry } = usePersonalProfile()
  const { desktop, wide } = useWindowLayout()
  const { showToast } = useToast()
  const busy = useAuth((state) => state.busy)
  const logout = useAuth((state) => state.logout)
  const [draft, setDraft] = useState<ProfileDraft | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [feedback, setFeedback] = useState<Feedback>()
  const [logoutError, setLogoutError] = useState<string>()

  function handleEdit() {
    if (status !== 'ready') return
    setFeedback(undefined)
    setFieldErrors({})
    setDraft({
      displayName: profile.displayName,
      phone: profile.phone ?? '',
      incomeMode: profile.incomeMode,
      paydayOfMonth: String(profile.paydayOfMonth),
      dailyNetTargetVnd: profile.dailyNetTargetVnd === null ? '' : String(profile.dailyNetTargetVnd),
      bankBin: profile.bankBin ?? '',
      bankAccountNo: profile.bankAccountNo ?? '',
      bankAccountName: profile.bankAccountName ?? '',
    })
  }

  function handleFieldChange<K extends keyof ProfileDraft>(field: K, value: ProfileDraft[K]) {
    setDraft((previous) => previous && { ...previous, [field]: value })
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }))
    setFeedback(undefined)
  }

  async function handleSave() {
    if (!draft || saving) return
    setFeedback(undefined)

    const displayName = draft.displayName.trim()
    const phone = draft.phone.trim()
    const paydayRaw = draft.paydayOfMonth.trim()
    const dailyTargetRaw = draft.dailyNetTargetVnd.trim()
    const bankBin = draft.bankBin.trim()
    const bankAccountNo = draft.bankAccountNo.trim()
    const bankAccountName = draft.bankAccountName.trim()
    const errors: FieldErrors = {}

    if (displayName.length > 100) {
      errors.displayName = 'Tên hiển thị tối đa 100 ký tự.'
    }
    if (phone && (phone.length > 20 || !/^\+?\d{7,15}$/.test(phone.replace(/[\s().-]/g, '')))) {
      errors.phone = 'Nhập số điện thoại hợp lệ có từ 7 đến 15 chữ số (tối đa 20 ký tự).'
    }

    const paydayNumber = /^\d+$/.test(paydayRaw) ? Number(paydayRaw) : NaN
    if (!Number.isInteger(paydayNumber) || paydayNumber < 1 || paydayNumber > 31) {
      errors.paydayOfMonth = 'Nhập ngày nhận lương là số nguyên từ 1 đến 31.'
    }

    let dailyTargetNumber: number | null = null
    if (dailyTargetRaw.length > 0) {
      const parsedTarget = /^\d+$/.test(dailyTargetRaw) ? Number(dailyTargetRaw) : NaN
      if (!Number.isSafeInteger(parsedTarget) || parsedTarget < 0) {
        errors.dailyNetTargetVnd = 'Nhập mục tiêu thu nhập ngày là số nguyên lớn hơn hoặc bằng 0.'
      } else {
        dailyTargetNumber = parsedTarget
      }
    }

    if (bankBin.length > 16) errors.bankBin = 'Mã BIN ngân hàng tối đa 16 ký tự.'
    if (bankAccountNo.length > 32) errors.bankAccountNo = 'Số tài khoản tối đa 32 ký tự.'
    if (bankAccountName.length > 120) errors.bankAccountName = 'Tên chủ tài khoản tối đa 120 ký tự.'

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const payload: UpdateProfileRequest = {
      displayName,
      phone: phone.length === 0 ? null : phone,
      incomeMode: draft.incomeMode,
      paydayOfMonth: paydayNumber,
      dailyNetTargetVnd: dailyTargetNumber,
      bankBin: bankBin.length === 0 ? null : bankBin,
      bankAccountNo: bankAccountNo.length === 0 ? null : bankAccountNo,
      bankAccountName: bankAccountName.length === 0 ? null : bankAccountName,
    }

    const parsed = updateProfileRequestSchema.safeParse(payload)
    if (!parsed.success) {
      const message = 'Chưa lưu được hồ sơ. Vui lòng thử lại.'
      setFeedback({ kind: 'error', message })
      showToast({ tone: 'danger', title: 'Không thể lưu hồ sơ', message })
      return
    }

    try {
      await save(parsed.data)
      setDraft(null)
      setFeedback({ kind: 'success', message: 'Đã lưu hồ sơ tài chính.' })
      showToast({ tone: 'success', title: 'Đã lưu hồ sơ cá nhân' })
    } catch {
      const message = 'Chưa lưu được hồ sơ. Vui lòng thử lại.'
      setFeedback({ kind: 'error', message })
      showToast({ tone: 'danger', title: 'Không thể lưu hồ sơ', message })
    }
  }

  async function handleLogout() {
    setLogoutError(undefined)
    try {
      await logout()
    } catch (error) {
      setLogoutError(describeAuthError(error))
    }
  }

  return (
    <>
      <PageHeading
        title="Hồ sơ cá nhân"
        badge={
          profile?.incomeMode ? (
            <StatusBadge
              label={profile.incomeMode === 'MONTHLY' ? 'Lương tháng' : 'Theo ngày'}
              tone="green"
            />
          ) : undefined
        }
      />

      <View className={`gap-3.5 ${desktop ? 'flex-row items-start' : ''}`}>
        <Card className={`overflow-hidden rounded-2xl ${desktop ? 'w-1/3 max-w-[340px]' : 'w-full'}`}>
          <View className="flex-row items-center gap-3 bg-nav-selected p-4">
            <View className="h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green-tile" aria-hidden>
              <AppText tone="selected" className="text-xl font-extrabold">{identity.avatarInitial}</AppText>
            </View>
            <AppText tone="selected" className="min-w-0 flex-1 text-lg font-bold web:break-words">
              {profile?.displayName || 'Tài khoản Sổ Tiền'}
            </AppText>
          </View>
          <View className="gap-3.5 p-4">
            <View className="flex-row items-start gap-3">
              <IconTile icon={Mail} />
              <View className="min-w-0 flex-1 gap-0.5">
                <MutedText className="text-xs font-semibold">Email đăng nhập</MutedText>
                <AppText selectable className="font-semibold web:break-words">{email}</AppText>
              </View>
            </View>
            <View className="items-start gap-2 border-t border-border pt-3">
              {logoutError && <AppText accessibilityRole="alert" tone="warning">{logoutError}</AppText>}
              <Button
                label={busy === 'logout' ? 'Đang đăng xuất…' : 'Đăng xuất'}
                icon={LogOut}
                variant="danger"
                disabled={!!busy || saving}
                accessibilityState={{ busy: busy === 'logout' }}
                onPress={() => void handleLogout()}
              />
            </View>
          </View>
        </Card>

        <Card className={`min-w-0 gap-4 rounded-2xl p-4 ${desktop ? 'flex-1' : 'w-full'}`}>
          {status === 'loading' && (
            <MutedText accessibilityLiveRegion="polite">Đang tải hồ sơ tài chính…</MutedText>
          )}
          {status === 'error' && (
            <View className="items-start gap-2">
              <AppText accessibilityRole="alert" tone="warning">Chưa tải được hồ sơ từ máy chủ.</AppText>
              <Button label="Thử lại" onPress={retry} />
            </View>
          )}
          {status === 'ready' && (
            <>
              <View className="gap-3.5">
                <PanelHeading title="Thông tin cá nhân" />
                <View className={`gap-3.5 ${wide ? 'flex-row items-start' : ''}`}>
                  <View className={`gap-1.5 ${wide ? 'min-w-0 flex-1' : ''}`}>
                    <AppText className="text-sm font-semibold">Tên hiển thị</AppText>
                    {draft ? (
                      <Input
                        testID="profile-display-name-input"
                        accessibilityLabel="Tên hiển thị"
                        autoComplete="name"
                        autoCapitalize="words"
                        icon={UserRound}
                        maxLength={100}
                        editable={!saving}
                        value={draft.displayName}
                        onChangeText={(value) => handleFieldChange('displayName', value)}
                      />
                    ) : (
                      <AppText
                        testID="profile-value-display-name"
                        tone={profile.displayName ? 'default' : 'muted'}
                        className="text-base web:break-words"
                      >
                        {profile.displayName || 'Chưa thêm'}
                      </AppText>
                    )}
                    {fieldErrors.displayName && (
                      <AppText accessibilityRole="alert" tone="warning">{fieldErrors.displayName}</AppText>
                    )}
                  </View>

                  <View className={`gap-1.5 ${wide ? 'min-w-0 flex-1' : 'border-t border-border pt-3.5'}`}>
                    <AppText className="text-sm font-semibold">
                      {draft ? 'Số điện thoại (không bắt buộc)' : 'Số điện thoại'}
                    </AppText>
                    {draft ? (
                      <Input
                        testID="profile-phone-input"
                        accessibilityLabel="Số điện thoại (không bắt buộc)"
                        autoComplete="tel"
                        icon={Phone}
                        inputMode="tel"
                        maxLength={20}
                        editable={!saving}
                        value={draft.phone}
                        onChangeText={(value) => handleFieldChange('phone', value)}
                      />
                    ) : (
                      <AppText
                        testID="profile-value-phone"
                        tone={profile.phone ? 'default' : 'muted'}
                        className="text-base tabular-nums"
                      >
                        {profile.phone || 'Chưa thêm'}
                      </AppText>
                    )}
                    {fieldErrors.phone && (
                      <AppText accessibilityRole="alert" tone="warning">{fieldErrors.phone}</AppText>
                    )}
                  </View>
                </View>
              </View>

              <View className="gap-3.5 border-t border-border pt-4">
                <PanelHeading title="Chu kỳ thu nhập" />
                <View className="gap-1.5">
                  <AppText className="text-sm font-semibold">Chế độ thu nhập</AppText>
                  {draft ? (
                    <View
                      accessibilityRole="radiogroup"
                      accessibilityLabel="Chế độ thu nhập"
                      className="flex-row flex-wrap gap-2"
                    >
                      {incomeModeOptions.map(({ value, label, testID }) => {
                        const selected = draft.incomeMode === value
                        return (
                          <Pressable
                            key={value}
                            testID={testID}
                            accessibilityRole="radio"
                            accessibilityLabel={label}
                            aria-checked={selected}
                            disabled={saving}
                            onPress={() => handleFieldChange('incomeMode', value)}
                            className={`min-h-11 flex-1 flex-row items-center justify-center rounded-xl border px-3 py-2 active:opacity-75 ${selected ? 'border-ring bg-nav-selected' : 'border-border bg-background hover:bg-muted'}`}
                          >
                            <AppText tone={selected ? 'selected' : 'default'} className="text-sm font-semibold">
                              {label}
                            </AppText>
                          </Pressable>
                        )
                      })}
                    </View>
                  ) : (
                    <AppText testID="profile-value-income-mode" className="text-base">
                      {formatIncomeMode(profile.incomeMode)}
                    </AppText>
                  )}
                </View>

                <View className={`gap-3.5 border-t border-border pt-3.5 ${wide ? 'flex-row items-start' : ''}`}>
                  <View className={`gap-1.5 ${wide ? 'min-w-0 flex-1' : ''}`}>
                    <AppText className="text-sm font-semibold">Ngày nhận lương trong tháng</AppText>
                    {draft ? (
                      <>
                        <Input
                          testID="profile-payday-input"
                          accessibilityLabel="Ngày nhận lương trong tháng"
                          icon={CalendarDays}
                          keyboardType="number-pad"
                          inputMode="numeric"
                          maxLength={2}
                          editable={!saving}
                          value={draft.paydayOfMonth}
                          onChangeText={(value) => handleFieldChange('paydayOfMonth', value)}
                        />
                        <MutedText className="text-xs">
                          Từ ngày 1 đến 31 (tháng ít ngày hơn tự quy về ngày cuối tháng).
                        </MutedText>
                      </>
                    ) : (
                      <AppText testID="profile-value-payday" className="text-base tabular-nums">
                        {`Ngày ${profile.paydayOfMonth} hàng tháng`}
                      </AppText>
                    )}
                    {fieldErrors.paydayOfMonth && (
                      <AppText accessibilityRole="alert" tone="warning">{fieldErrors.paydayOfMonth}</AppText>
                    )}
                  </View>

                  <View className={`gap-1.5 ${wide ? 'min-w-0 flex-1' : 'border-t border-border pt-3.5'}`}>
                    <AppText className="text-sm font-semibold">
                      {draft ? 'Mục tiêu thu nhập ròng mỗi ngày (VND, không bắt buộc)' : 'Mục tiêu thu nhập ròng mỗi ngày'}
                    </AppText>
                    {draft ? (
                      <Input
                        testID="profile-daily-target-input"
                        accessibilityLabel="Mục tiêu thu nhập ròng mỗi ngày"
                        icon={Coins}
                        keyboardType="number-pad"
                        inputMode="numeric"
                        placeholder="Ví dụ: 350000"
                        editable={!saving}
                        value={draft.dailyNetTargetVnd}
                        onChangeText={(value) => handleFieldChange('dailyNetTargetVnd', value)}
                      />
                    ) : (
                      <AppText
                        testID="profile-value-daily-target"
                        tone={profile.dailyNetTargetVnd !== null ? 'default' : 'muted'}
                        className="text-base tabular-nums"
                      >
                        {formatDailyTarget(profile.dailyNetTargetVnd)}
                      </AppText>
                    )}
                    {fieldErrors.dailyNetTargetVnd && (
                      <AppText accessibilityRole="alert" tone="warning">{fieldErrors.dailyNetTargetVnd}</AppText>
                    )}
                  </View>
                </View>
              </View>

              <View className="gap-3.5 border-t border-border pt-4">
                <PanelHeading title="Tài khoản nhận VietQR" />
                <View className={`gap-3.5 ${wide ? 'flex-row items-start' : ''}`}>
                  <View className={`gap-1.5 ${wide ? 'min-w-0 flex-1' : ''}`}>
                    <AppText className="text-sm font-semibold">Mã BIN ngân hàng</AppText>
                    {draft ? (
                      <>
                        <Input
                          testID="profile-bank-bin-input"
                          accessibilityLabel="Mã BIN ngân hàng"
                          icon={Landmark}
                          maxLength={16}
                          editable={!saving}
                          value={draft.bankBin}
                          onChangeText={(value) => handleFieldChange('bankBin', value)}
                        />
                        <MutedText className="text-xs">
                          Ví dụ: 970436 (Vietcombank), 970422 (MB), 970415 (VietinBank), 970407 (Techcombank).
                        </MutedText>
                      </>
                    ) : (
                      <AppText
                        testID="profile-value-bank-bin"
                        tone={profile.bankBin ? 'default' : 'muted'}
                        className="text-base tabular-nums"
                      >
                        {profile.bankBin || 'Chưa thêm'}
                      </AppText>
                    )}
                    {fieldErrors.bankBin && (
                      <AppText accessibilityRole="alert" tone="warning">{fieldErrors.bankBin}</AppText>
                    )}
                  </View>

                  <View className={`gap-1.5 ${wide ? 'min-w-0 flex-1' : 'border-t border-border pt-3.5'}`}>
                    <AppText className="text-sm font-semibold">Số tài khoản nhận</AppText>
                    {draft ? (
                      <Input
                        testID="profile-bank-account-no-input"
                        accessibilityLabel="Số tài khoản nhận"
                        icon={CreditCard}
                        maxLength={32}
                        editable={!saving}
                        value={draft.bankAccountNo}
                        onChangeText={(value) => handleFieldChange('bankAccountNo', value)}
                      />
                    ) : (
                      <AppText
                        testID="profile-value-bank-account-no"
                        tone={profile.bankAccountNo ? 'default' : 'muted'}
                        className="text-base tabular-nums"
                      >
                        {profile.bankAccountNo || 'Chưa thêm'}
                      </AppText>
                    )}
                    {fieldErrors.bankAccountNo && (
                      <AppText accessibilityRole="alert" tone="warning">{fieldErrors.bankAccountNo}</AppText>
                    )}
                  </View>
                </View>

                <View className="gap-1.5 border-t border-border pt-3.5">
                  <AppText className="text-sm font-semibold">Tên chủ tài khoản</AppText>
                  {draft ? (
                    <Input
                      testID="profile-bank-account-name-input"
                      accessibilityLabel="Tên chủ tài khoản"
                      icon={UserRound}
                      maxLength={120}
                      autoCapitalize="characters"
                      editable={!saving}
                      value={draft.bankAccountName}
                      onChangeText={(value) => handleFieldChange('bankAccountName', value)}
                      onSubmitEditing={() => void handleSave()}
                    />
                  ) : (
                    <AppText
                      testID="profile-value-bank-account-name"
                      tone={profile.bankAccountName ? 'default' : 'muted'}
                      className="text-base web:break-words"
                    >
                      {profile.bankAccountName || 'Chưa thêm'}
                    </AppText>
                  )}
                  {fieldErrors.bankAccountName && (
                    <AppText accessibilityRole="alert" tone="warning">{fieldErrors.bankAccountName}</AppText>
                  )}
                </View>
              </View>

              {feedback && (
                <AppText
                  testID="profile-feedback"
                  role={feedback.kind === 'error' ? 'alert' : 'status'}
                  accessibilityLiveRegion="polite"
                  tone={feedback.kind === 'error' ? 'warning' : 'positive'}
                >
                  {feedback.message}
                </AppText>
              )}

              <View className="flex-row flex-wrap gap-2 border-t border-border pt-3.5">
                {draft ? (
                  <>
                    <Button
                      testID="profile-save-button"
                      label={saving ? 'Đang lưu…' : 'Lưu thông tin'}
                      variant="primary"
                      disabled={saving}
                      onPress={() => void handleSave()}
                    />
                    <Button
                      testID="profile-cancel-button"
                      label="Hủy"
                      disabled={saving}
                      onPress={() => {
                        setDraft(null)
                        setFieldErrors({})
                        setFeedback(undefined)
                      }}
                    />
                  </>
                ) : (
                  <Button
                    testID="profile-edit-button"
                    label="Chỉnh sửa"
                    icon={Pencil}
                    variant="edit"
                    disabled={saving}
                    onPress={handleEdit}
                  />
                )}
              </View>
            </>
          )}
        </Card>
      </View>
    </>
  )
}
