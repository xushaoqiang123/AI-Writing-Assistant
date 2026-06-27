// ============================
// 写作模板类型
// ============================

/** 模板分类 */
export type TemplateCategory = 'office' | 'creative' | 'academic' | 'social' | 'marketing'

/** 模板字段类型 */
export type TemplateFieldType = 'text' | 'textarea' | 'select'

/** 模板字段定义 */
export interface TemplateField {
  key: string
  label: string
  labelEn?: string
  type: TemplateFieldType
  required: boolean
  placeholder?: string
  placeholderEn?: string
  options?: { value: string; label: string; labelEn?: string }[]
}

/** 模板完整数据 */
export interface TemplateData {
  id: string
  key: string
  category: TemplateCategory
  title: string
  titleEn?: string
  description: string
  descriptionEn?: string
  icon: string
  fields: TemplateField[]
  prompt: string
  sortOrder: number
  isActive: boolean
}

/** 模板列表项（精简） */
export interface TemplateListItem {
  id: string
  key: string
  category: TemplateCategory
  title: string
  titleEn?: string
  description: string
  descriptionEn?: string
  icon: string
  isFavorite: boolean
}

/** 模板生成请求 */
export interface TemplateGenerateRequest {
  templateId: string
  fieldValues: Record<string, string>
  locale: 'zh-CN' | 'en-US'
}
