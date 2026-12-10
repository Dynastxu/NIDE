import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Button —— base 风格（源码复制进仓库，ADR 0023）。
 *
 * 外观来自 `styles/cn.css` 的 `cn-button*` 类；这些类 `@apply` 到 `--primary` 等变量，
 * 最终指向 `--nide-color-*` 语义 token。不是模板：要进插槽请用 `kit/Button`。
 */
const buttonVariants = cva(
  'cn-button group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'cn-button-variant-default',
        outline: 'cn-button-variant-outline',
        secondary: 'cn-button-variant-secondary',
        ghost: 'cn-button-variant-ghost',
        destructive: 'cn-button-variant-destructive',
        link: 'cn-button-variant-link'
      },
      size: {
        default: 'cn-button-size-default',
        xs: 'cn-button-size-xs',
        sm: 'cn-button-size-sm',
        lg: 'cn-button-size-lg',
        icon: 'cn-button-size-icon',
        'icon-xs': 'cn-button-size-icon-xs',
        'icon-sm': 'cn-button-size-icon-sm',
        'icon-lg': 'cn-button-size-icon-lg'
      }
    },
    defaultVariants: { variant: 'default', size: 'default' }
  }
)

/** Button 的属性。 */
export interface ButtonProps extends ButtonPrimitive.Props, VariantProps<typeof buttonVariants> {}

/**
 * 按钮。
 *
 * @param props - Base UI Button 属性 + `variant` / `size`
 * @returns 按钮元素
 */
function Button({ className, variant = 'default', size = 'default', ...props }: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
