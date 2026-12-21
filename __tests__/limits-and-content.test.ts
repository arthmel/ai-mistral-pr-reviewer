import {describe, expect, test} from '@jest/globals'
import {TokenLimits} from '../src/limits'
import {flattenContent} from '../src/content'
import {omitIncompatibleSamplingFields} from '../src/request'

describe('TokenLimits', () => {
  test('glm models get a large window and reasoning headroom', () => {
    const l = new TokenLimits('zai-glm-5-3')
    expect(l.maxTokens).toBe(200000)
    expect(l.responseTokens).toBe(48000)
  })
  test('direct Z.ai glm names get the same window', () => {
    for (const m of ['glm-5.3', 'glm-5.1', 'glm-4.7']) {
      const l = new TokenLimits(m)
      expect(l.maxTokens).toBe(200000)
      expect(l.responseTokens).toBe(48000)
    }
    expect(new TokenLimits('glmx').maxTokens).toBe(4000)
  })
  test('current mistral models and -latest aliases get a large window', () => {
    for (const m of [
      'mistral-small-latest',
      'mistral-medium-2604',
      'ministral-8b-latest'
    ]) {
      expect(new TokenLimits(m).maxTokens).toBe(100000)
    }
  })
  test('legacy names and unknown models are unchanged', () => {
    expect(new TokenLimits('mistral-small').maxTokens).toBe(32000)
    expect(new TokenLimits('gpt-4').maxTokens).toBe(8000)
    expect(new TokenLimits('something-else').maxTokens).toBe(4000)
  })
})

describe('flattenContent', () => {
  test('keeps strings', () => {
    expect(flattenContent('hi')).toBe('hi')
  })
  test('drops thinking chunks and joins text chunks', () => {
    expect(
      flattenContent([
        {type: 'thinking', thinking: [{type: 'text', text: 'secret'}]},
        {type: 'text', text: 'Hello '},
        {type: 'text', text: 'world'}
      ])
    ).toBe('Hello world')
  })
})

describe('omitIncompatibleSamplingFields (Mistral 5 Flash)', () => {
  const sampling = {
    temperature: 0.2,
    top_p: 0.9,
    presence_penalty: 0.1,
    frequency_penalty: 0.3
  }
  const bodyFor = (model: string, extra: object = {}) =>
    JSON.stringify({
      model,
      messages: [{role: 'user', content: 'review this'}],
      max_tokens: 1234,
      ...sampling,
      ...extra
    })

  test('strips all four sampling fields for mistral-5-flash', () => {
    const out = omitIncompatibleSamplingFields(bodyFor('mistral-5-flash'))
    const parsed = JSON.parse(out as string)
    for (const k of Object.keys(sampling)) {
      expect(parsed).not.toHaveProperty(k)
    }
  })

  test('strips all four sampling fields for mistral-5-0-flash', () => {
    const out = omitIncompatibleSamplingFields(bodyFor('mistral-5-0-flash'))
    const parsed = JSON.parse(out as string)
    for (const k of Object.keys(sampling)) {
      expect(parsed).not.toHaveProperty(k)
    }
  })

  test('preserves every other field of the payload', () => {
    const out = omitIncompatibleSamplingFields(
      bodyFor('mistral-5-flash', {
        reasoning_effort: 'high',
        stream: false,
        nested: {a: [1, 2, {b: null}]}
      })
    )
    expect(JSON.parse(out as string)).toEqual({
      model: 'mistral-5-flash',
      messages: [{role: 'user', content: 'review this'}],
      max_tokens: 1234,
      reasoning_effort: 'high',
      stream: false,
      nested: {a: [1, 2, {b: null}]}
    })
  })

  test('other models and near-miss names keep their sampling fields', () => {
    for (const m of [
      'mistral-5',
      'mistral-5-flash-latest',
      'mistral-5-flash-2',
      'Mistral-5-Flash',
      'zai-glm-5-3',
      'glm-5.3',
      'mistral-small-latest'
    ]) {
      const body = bodyFor(m)
      expect(omitIncompatibleSamplingFields(body)).toBe(body)
    }
  })

  test('non-JSON and missing bodies are returned untouched', () => {
    expect(omitIncompatibleSamplingFields('not json {')).toBe('not json {')
    expect(omitIncompatibleSamplingFields(undefined)).toBeUndefined()
  })
})
