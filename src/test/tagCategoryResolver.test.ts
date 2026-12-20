import { describe, expect, it } from 'vitest'
import {
  normalizeTagCategoryKey,
  resolveTagCategory,
  uniqueCategoryCatalog,
} from '../services/tagCategories/tagCategoryResolver.ts'
import type { TagCategoryCatalog } from '../services/tagCategories/tagCategoryTypes.ts'

describe('tagCategoryResolver', () => {
  it('groups duplicate category names and keeps references without changing stored IDs', () => {
    const catalog: TagCategoryCatalog = {
      categories: [
        { id: 'test', label: 'Test', iconId: 'tree', keywords: ['Wald'] },
        { id: 'test-2', label: ' test ', iconId: 'tags', keywords: ['Berg'] },
      ],
      assignments: [{
        tagKey: 'see', categoryId: 'test-2', source: 'manual', confirmed: true,
        confidence: 1, originalLabels: ['See'], updatedAt: '2026-06-06T12:00:00.000Z',
      }],
      lastUpdatedAt: null,
    }
    const result = uniqueCategoryCatalog(catalog)
    expect(result.categories).toEqual([{ ...catalog.categories[0], keywords: ['Wald', 'Berg'] }])
    expect(resolveTagCategory('See', result)).toMatchObject({ categoryId: 'test' })
    expect(catalog.assignments[0].categoryId).toBe('test-2')
    expect(catalog.categories).toHaveLength(2)
  })

  it('normalizes German spellings and resolves exact static concepts', () => {
    expect(normalizeTagCategoryKey('  Schwaene! ')).toBe('schwaene')
    expect(resolveTagCategory('Schwan')).toMatchObject({
      status: 'resolved',
      categoryId: 'animals',
      source: 'static',
    })
    expect(resolveTagCategory('Schwaene')).toMatchObject({
      status: 'resolved',
      categoryId: 'animals',
    })
  })

  it('does not classify arbitrary substring matches', () => {
    expect(resolveTagCategory('Autonomie')).toEqual({ status: 'unresolved' })
  })

  it('prefers persisted manual assignments over static taxonomy', () => {
    const catalog: TagCategoryCatalog = {
      categories: [],
      assignments: [{
        tagKey: 'schwan',
        categoryId: 'art',
        source: 'manual',
        confirmed: true,
        confidence: 1,
        originalLabels: ['Schwan'],
        updatedAt: '2026-06-06T12:00:00.000Z',
      }],
      lastUpdatedAt: '2026-06-06T12:00:00.000Z',
    }

    expect(resolveTagCategory('Schwan', catalog)).toMatchObject({
      status: 'resolved',
      categoryId: 'art',
      source: 'manual',
    })
  })

  it('resolves assignments into dynamic categories', () => {
    const catalog: TagCategoryCatalog = {
      categories: [{
        id: 'mythical-creatures',
        label: 'Fabelwesen',
        iconId: 'tags',
        keywords: [],
        source: 'manual',
      }],
      assignments: [{
        tagKey: 'drache',
        categoryId: 'mythical-creatures',
        source: 'ai',
        confirmed: false,
        confidence: 0.92,
        originalLabels: ['Drache'],
        updatedAt: '2026-06-06T12:00:00.000Z',
      }],
      lastUpdatedAt: '2026-06-06T12:00:00.000Z',
    }

    expect(resolveTagCategory('Drache', catalog)).toMatchObject({
      status: 'resolved',
      categoryId: 'mythical-creatures',
      source: 'ai',
    })
  })
})
