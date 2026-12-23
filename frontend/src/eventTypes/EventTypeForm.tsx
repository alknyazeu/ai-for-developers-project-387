import { Alert, Button, NumberInput, Stack, Textarea, TextInput } from '@mantine/core'
import { type SubmitEvent, useState } from 'react'
import { eventTypesCreate } from '../api/generated'
import { useFields } from '../forms/useFields'
import { checkFields, DURATION_STEP, type EventTypeFields, initialFields } from './eventTypeFields'

type EventTypeFormProps = {
  /** The catalog on the server has changed, or it is unknown whether it has. */
  onCatalogOutdated: () => void
}

type Notice = { kind: 'created' | 'failed'; text: string }

const CREATED: Notice = { kind: 'created', text: 'Тип встречи создан' }
const LOST_ANSWER: Notice = {
  kind: 'failed',
  text: 'Не удалось получить ответ. Проверьте каталог: если типа там нет, нажмите „Создать“ ещё раз',
}

export default function EventTypeForm({ onCatalogOutdated }: EventTypeFormProps) {
  const form = useFields(initialFields, checkFields)
  const { fields, errors } = form
  const [notice, setNotice] = useState<Notice>()
  const [sending, setSending] = useState(false)

  function edit(change: Partial<EventTypeFields>) {
    form.edit(change)
    setNotice((current) => (current?.kind === 'created' ? undefined : current))
  }

  async function create() {
    const { data, error } = await eventTypesCreate({
      body: { ...fields, durationMinutes: Number(fields.durationMinutes) },
    })

    if (data) {
      form.reset()
      setNotice(CREATED)
      onCatalogOutdated()
      return
    }
    switch (error?.code) {
      case 'validation-failed': {
        const text = form.showProblem(error)
        if (text) setNotice({ kind: 'failed', text })
        return
      }
      case 'event-type-id-taken':
        form.setErrors({ id: error.detail })
        onCatalogOutdated()
        return
      default:
        // No answer or a server error: either way it is unknown whether the event type is saved.
        setNotice(LOST_ANSWER)
        onCatalogOutdated()
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    setNotice(undefined)
    if (!form.validate()) return

    setSending(true)
    await create()
    setSending(false)
  }

  return (
    <form noValidate onSubmit={submit}>
      <Stack maw={480}>
        <TextInput
          label="id"
          description="Например, doctor-visit: адрес для гостей будет /booking/doctor-visit"
          required
          autoCapitalize="none"
          spellCheck={false}
          value={fields.id}
          error={errors.id}
          onChange={(event) => edit({ id: event.currentTarget.value })}
        />
        <TextInput
          label="Название"
          required
          value={fields.name}
          error={errors.name}
          onChange={(event) => edit({ name: event.currentTarget.value })}
        />
        <Textarea
          label="Описание"
          autosize
          minRows={2}
          value={fields.description}
          error={errors.description}
          onChange={(event) => edit({ description: event.currentTarget.value })}
        />
        <NumberInput
          label="Длительность, минут"
          required
          step={DURATION_STEP}
          min={DURATION_STEP}
          // Never correct the typed value: the owner must see what is wrong with it.
          clampBehavior="none"
          allowDecimal={false}
          value={fields.durationMinutes}
          error={errors.durationMinutes}
          onChange={(durationMinutes) => edit({ durationMinutes })}
        />
        {notice && (
          <Alert
            role={notice.kind === 'created' ? 'status' : 'alert'}
            color={notice.kind === 'created' ? 'green' : 'red'}
          >
            {notice.text}
          </Alert>
        )}
        <Button type="submit" loading={sending} style={{ alignSelf: 'flex-start' }}>
          Создать
        </Button>
      </Stack>
    </form>
  )
}
