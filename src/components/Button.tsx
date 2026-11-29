import type { ButtonHTMLAttributes, Ref } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary'
  ref?: Ref<HTMLButtonElement>
}

// A disabled primary button drops its blue and looks like a disabled secondary one (the same muted, outlined
// look as Previous / Auto Play beside it), so a blue button always means "you can press this". The transparent
// border keeps both states the same size.
const variantClasses = {
  primary:
    'border border-transparent bg-accent text-white enabled:hover:bg-accentHover disabled:border-borderStrong disabled:bg-panel disabled:text-text',
  secondary: 'border border-borderStrong bg-panel text-text enabled:hover:bg-surface',
}

function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`h-9 rounded-control px-3.5 text-body-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40 ${variantClasses[variant]} ${className}`}
      {...props}
    />
  )
}

export default Button
