'use client'

import { cn } from '~/utils'
import { Input } from '@ui/input'
import { forwardRef } from 'react'

interface DateTimeInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  error?: boolean
  mode?: 'date' | 'time' | 'datetime'
}

export const DateTimeInput = forwardRef<HTMLInputElement, DateTimeInputProps>(
  ({ className, error, mode = 'date', ...props }, ref) => {
    // Determine the input type based on the mode
    const inputType = mode === 'time' ? 'time' : mode === 'datetime' ? 'datetime-local' : 'date'

    return (
      <div className="relative">
        <Input
          type={inputType}
          min={
            mode === 'date' ? '0001-01-01' : mode === 'datetime' ? '0001-01-01T00:00' : undefined
          }
          max={
            mode === 'date' ? '9999-12-31' : mode === 'datetime' ? '9999-12-31T23:59' : undefined
          }
          aria-invalid={error || undefined}
          ref={ref}
          className={cn(
            // Date and time field highlight styles
            '[&::-webkit-datetime-edit-year-field:focus]:bg-primary',
            '[&::-webkit-datetime-edit-year-field:focus]:text-primary-foreground',
            '[&::-webkit-datetime-edit-year-field:focus]:rounded-lg',

            '[&::-webkit-datetime-edit-month-field:focus]:bg-primary',
            '[&::-webkit-datetime-edit-month-field:focus]:text-primary-foreground',
            '[&::-webkit-datetime-edit-month-field:focus]:rounded-lg',

            '[&::-webkit-datetime-edit-day-field:focus]:bg-primary',
            '[&::-webkit-datetime-edit-day-field:focus]:text-primary-foreground',
            '[&::-webkit-datetime-edit-day-field:focus]:rounded-lg',

            '[&::-webkit-datetime-edit-hour-field:focus]:bg-primary',
            '[&::-webkit-datetime-edit-hour-field:focus]:text-primary-foreground',
            '[&::-webkit-datetime-edit-hour-field:focus]:rounded-lg',

            '[&::-webkit-datetime-edit-minute-field:focus]:bg-primary',
            '[&::-webkit-datetime-edit-minute-field:focus]:text-primary-foreground',
            '[&::-webkit-datetime-edit-minute-field:focus]:rounded-lg',

            '[&::-webkit-datetime-edit-second-field:focus]:bg-primary',
            '[&::-webkit-datetime-edit-second-field:focus]:text-primary-foreground',
            '[&::-webkit-datetime-edit-second-field:focus]:rounded-lg',

            // Error Status Style
            'invalid:border invalid:border-destructive invalid:focus-visible:ring-destructive',
            error && 'border-destructive focus-visible:ring-destructive',
            className
          )}
          {...props}
        />
      </div>
    )
  }
)

DateTimeInput.displayName = 'DateTimeInput'
