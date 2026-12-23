import { useState } from 'react'
import type { ValidationProblem } from '../api/generated'

export type FieldErrors<Fields> = Partial<Record<keyof Fields, string>>

/**
 * Values and errors of a form. Errors appear on submit; the error of a field disappears when the
 * field is edited. `check` repeats the simple checks of the server.
 */
export function useFields<Fields extends object>(
  initial: Fields,
  check: (fields: Fields) => FieldErrors<Fields>,
) {
  const [fields, setFields] = useState(initial)
  const [errors, setErrors] = useState<FieldErrors<Fields>>({})

  const isField = (name: PropertyKey): name is keyof Fields => name in initial

  return {
    fields,
    errors,
    setErrors,

    edit(change: Partial<Fields>) {
      setFields((current) => ({ ...current, ...change }))
      setErrors((current) => {
        const rest = { ...current }
        for (const field of Object.keys(change)) if (isField(field)) delete rest[field]
        return rest
      })
    },

    /** Shows the errors found and tells whether the form can be sent. */
    validate() {
      const found = check(fields)
      setErrors(found)
      return Object.keys(found).length === 0
    },

    /** Shows server errors at their fields. Returns the text that has no field to stand at. */
    showProblem({ errors: found, detail }: ValidationProblem): string | undefined {
      const atFields: FieldErrors<Fields> = {}
      const others: string[] = []
      for (const { field, message } of found) {
        if (isField(field)) atFields[field] = message
        else others.push(message)
      }
      setErrors(atFields)
      if (found.length === 0) return detail
      return others.length > 0 ? others.join('. ') : undefined
    },

    reset() {
      setFields(initial)
      setErrors({})
    },
  }
}
