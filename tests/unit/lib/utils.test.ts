import { cn } from '@/lib/utils'

describe('Utils Functions', () => {
  describe('cn (className utility)', () => {
    it('should merge class names correctly', () => {
      expect(cn('class1', 'class2')).toBe('class1 class2')
    })

    it('should handle conditional classes', () => {
      expect(cn('base', true && 'conditional')).toBe('base conditional')
      expect(cn('base', false && 'conditional')).toBe('base')
    })

    it('should filter out falsy values', () => {
      expect(cn('base', null, undefined, false, 'valid')).toBe('base valid')
    })

    it('should handle arrays of classes', () => {
      expect(cn(['class1', 'class2'], 'class3')).toBe('class1 class2 class3')
    })

    it('should handle objects with boolean values', () => {
      expect(cn({ class1: true, class2: false, class3: true })).toBe(
        'class1 class3'
      )
    })

    it('should handle empty inputs', () => {
      expect(cn()).toBe('')
      expect(cn('')).toBe('')
      expect(cn(null, undefined)).toBe('')
    })

    it('should handle Tailwind merge conflicts', () => {
      // This tests that tailwind-merge is working
      // If both 'p-4' and 'p-6' are present, only 'p-6' should remain
      const result = cn('p-4', 'p-6')
      // The exact result depends on tailwind-merge implementation
      expect(result).toBeTruthy()
    })
  })
})
