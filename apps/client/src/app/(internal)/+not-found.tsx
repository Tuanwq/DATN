import { Link } from 'expo-router'
import { Button, PageHeading } from '@/ui/primitives'

export default function NotFoundPage() {
  return (
    <PageHeading title="Không tìm thấy trang">
      <Link href="/" asChild><Button label="Về tổng quan" variant="primary" /></Link>
    </PageHeading>
  )
}
