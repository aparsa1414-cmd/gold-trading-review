'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Spinner } from '@/components/ui/spinner'
import { apiFetch, apiPostJson, apiPatchJson } from '@/lib/api'
import { formatDateJalali } from '@/lib/format'

interface ProductDescription {
  id: string
  title: string
  content: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export default function DescriptionsPage() {
  const [descriptions, setDescriptions] = React.useState<ProductDescription[]>(
    []
  )
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [formData, setFormData] = React.useState({
    title: '',
    content: '',
    isActive: true
  })

  // Load descriptions
  React.useEffect(() => {
    const loadDescriptions = async () => {
      try {
        setLoading(true)
        const descriptions = await apiFetch<ProductDescription[]>(
          '/api/admin/descriptions'
        )
        setDescriptions(descriptions)
      } catch (error) {
        console.error('Failed to load descriptions:', error)
      } finally {
        setLoading(false)
      }
    }

    loadDescriptions()
  }, [])

  const handleSave = async () => {
    try {
      setSaving(true)

      if (editingId) {
        // Update existing description
        const result = await apiPatchJson(
          `/api/admin/descriptions/${editingId}`,
          formData
        )
        if (!result?.ok) {
          console.error('Failed to update description', result)
        }
        setDescriptions((prev) =>
          prev.map((desc) =>
            desc.id === editingId
              ? { ...desc, ...formData, updatedAt: new Date().toISOString() }
              : desc
          )
        )
        setEditingId(null)
        setFormData({ title: '', content: '', isActive: true })
      } else {
        // Create new description
        const newDescription = await apiPostJson(
          '/api/admin/descriptions',
          formData
        )
        setDescriptions((prev) => [...prev, newDescription])
        setFormData({ title: '', content: '', isActive: true })
      }
    } catch (error) {
      console.error('Failed to save description:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (description: ProductDescription) => {
    setEditingId(description.id)
    setFormData({
      title: description.title,
      content: description.content,
      isActive: description.isActive
    })
  }

  const handleCancel = () => {
    setEditingId(null)
    setFormData({ title: '', content: '', isActive: true })
  }

  const handleToggleActive = async (id: string, isActive: boolean) => {
    try {
      const response = await apiPatchJson(`/api/admin/descriptions/${id}`, {
        isActive
      })
      if (response.ok) {
        setDescriptions((prev) =>
          prev.map((desc) =>
            desc.id === id
              ? { ...desc, isActive, updatedAt: new Date().toISOString() }
              : desc
          )
        )
      }
    } catch (error) {
      console.error('Failed to toggle description status:', error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="gradient-text heading-gold text-3xl font-bold">
          مدیریت توضیحات کالاها
        </h1>
      </div>

      {/* Form for creating/editing descriptions */}
      <Card className="p-6 dark:border-slate-700 dark:bg-[#0e203f]">
        <h2 className="mb-4 text-xl font-semibold">
          {editingId ? 'ویرایش توضیحات' : 'افزودن توضیحات جدید'}
        </h2>

        <div className="space-y-4">
          <div>
            <Label htmlFor="title">عنوان</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="عنوان توضیحات را وارد کنید"
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="content">متن توضیحات</Label>
            <Textarea
              id="content"
              value={formData.content}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, content: e.target.value }))
              }
              placeholder="توضیحات کالاها را وارد کنید"
              className="mt-1 min-h-[120px]"
            />
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              checked={formData.isActive}
              onCheckedChange={(checked) =>
                setFormData((prev) => ({ ...prev, isActive: checked }))
              }
            />
            <Label>فعال</Label>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleSave}
              disabled={
                saving || !formData.title.trim() || !formData.content.trim()
              }
              className="btn-golden-hover"
            >
              {saving ? (
                <Spinner className="h-4 w-4" />
              ) : editingId ? (
                'ذخیره تغییرات'
              ) : (
                'افزودن'
              )}
            </Button>

            {editingId && (
              <Button variant="outline" onClick={handleCancel}>
                انصراف
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* List of existing descriptions */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">توضیحات موجود</h2>

        {descriptions.length === 0 ? (
          <Card className="p-6 text-center text-muted-foreground">
            هیچ توضیحاتی یافت نشد
          </Card>
        ) : (
          descriptions.map((description) => (
            <Card
              key={description.id}
              className="p-6 dark:border-slate-700 dark:bg-[#0e203f]"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="mb-2 flex items-center gap-2">
                    <h3 className="text-lg font-semibold">
                      {description.title}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        description.isActive
                          ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400'
                          : 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400'
                      }`}
                    >
                      {description.isActive ? 'فعال' : 'غیرفعال'}
                    </span>
                  </div>

                  <p className="mb-3 whitespace-pre-wrap text-muted-foreground">
                    {description.content}
                  </p>

                  <div className="text-sm text-muted-foreground">
                    <div>
                      ایجاد شده: {formatDateJalali(description.createdAt)}
                    </div>
                    <div>
                      آخرین بروزرسانی: {formatDateJalali(description.updatedAt)}
                    </div>
                  </div>
                </div>

                <div className="ml-4 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(description)}
                  >
                    ویرایش
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleToggleActive(description.id, !description.isActive)
                    }
                  >
                    {description.isActive ? 'غیرفعال کردن' : 'فعال کردن'}
                  </Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
