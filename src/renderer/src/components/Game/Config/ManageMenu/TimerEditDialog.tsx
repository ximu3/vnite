import type { Timer } from '@appTypes/models'
import { Button } from '@ui/button'
import { DateTimeInput } from '@ui/date-input'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@ui/dialog'
import { format } from 'date-fns'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface TimerEditDialogProps {
  isOpen: boolean
  onClose: () => void
  onSave: (timer: Timer) => void
  timer?: Timer
  isNew?: boolean
}

export function TimerEditDialog({
  isOpen,
  onClose,
  onSave,
  timer,
  isNew = false
}: TimerEditDialogProps): React.JSX.Element {
  const { t } = useTranslation('game')
  const [startDateTime, setStartDateTime] = useState('')
  const [endDateTime, setEndDateTime] = useState('')
  const [error, setError] = useState<string | null>(null)

  const formatForInput = (dateStr: string): string => {
    if (!dateStr) return ''
    try {
      const date = new Date(dateStr)
      return format(date, "yyyy-MM-dd'T'HH:mm")
    } catch (_e) {
      return ''
    }
  }

  useEffect(() => {
    if (timer && isOpen) {
      // Load existing timer data if editing
      setStartDateTime(formatForInput(timer.start))
      setEndDateTime(formatForInput(timer.end))
    } else if (isNew && isOpen) {
      // Initialize with current time if adding new timer
      const now = new Date()
      setStartDateTime(format(now, "yyyy-MM-dd'T'HH:mm"))
      setEndDateTime(format(now, "yyyy-MM-dd'T'HH:mm"))
    }
    setError(null)
  }, [timer, isOpen, isNew])

  const parseValidDateTime = (value: string): Date | null => {
    if (!value) return null
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return null
    const year = parsed.getFullYear()
    if (year < 1 || year > 9999) return null
    return parsed
  }

  const start = parseValidDateTime(startDateTime)
  const end = parseValidDateTime(endDateTime)
  const startAfterEnd = !!start && !!end && start > end

  const handleSave = (): void => {
    if (!start || !end) {
      setError(t('detail.timerEditor.startDateRequired'))
      return
    }

    // Validate that start time is not after end time
    if (startAfterEnd) {
      setError(t('detail.timerEditor.startAfterEnd'))
      return
    }

    onSave({
      start: start.toISOString(),
      end: end.toISOString()
    })
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {isNew ? t('detail.timerEditor.addTimer') : t('detail.timerEditor.editTimer')}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {error && <div className="text-sm font-medium text-destructive">{error}</div>}

          <div className="grid gap-2">
            <label htmlFor="start-datetime" className="text-sm font-medium">
              {t('detail.timerEditor.startDateTime')}
            </label>
            <DateTimeInput
              id="start-datetime"
              mode="datetime"
              value={startDateTime}
              onChange={(e) => setStartDateTime(e.target.value)}
              error={!!error && !start}
            />
          </div>

          <div className="grid gap-2">
            <label htmlFor="end-datetime" className="text-sm font-medium">
              {t('detail.timerEditor.endDateTime')}
            </label>
            <DateTimeInput
              id="end-datetime"
              mode="datetime"
              value={endDateTime}
              onChange={(e) => setEndDateTime(e.target.value)}
              error={!!error && (!end || startAfterEnd)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('utils:common.cancel')}
          </Button>
          <Button onClick={handleSave}>{t('utils:common.save')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
