import React from 'react'
import { cn } from '../../lib/utils'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger'
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', ...props }, ref) => {
    const baseStyles = "inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-[8px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    
    const variants = {
      primary: "bg-brand-navy text-white hover:bg-[#0c2049]",
      secondary: "bg-white text-brand-navy border border-brand-border hover:bg-gray-50",
      danger: "bg-status-danger-bg text-status-danger-text hover:bg-red-100"
    }

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], className)}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'