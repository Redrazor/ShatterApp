import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import type { Character, Product } from '../../../src/types/index.ts'

const readJson = <T>(file: string): T[] =>
  JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', file), 'utf-8')) as T[]

const characters = readJson<Character>('characters.json')
const products = readJson<Product>('products.json')

describe('product data integrity', () => {
  it('every character belongs to a pack listed in products.json', () => {
    const packs = new Set(products.map((p) => p.swp))
    const orphans = characters
      .filter((c) => !packs.has(c.swpCode ?? ''))
      .map((c) => `${c.name} (${c.swpCode})`)
    expect(orphans).toEqual([])
  })

  it('product ids are unique', () => {
    const ids = products.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
