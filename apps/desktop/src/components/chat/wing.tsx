import { AsciiSphereLogo } from '@/components/ascii-sphere-logo'
import { cn } from '@/lib/utils'

/**
 * The mark the empty chat is titled with: the mkkl.dev morphing ASCII sphere
 * (white/gray glyphs on transparent), replacing the Hermes wing. Kept under
 * the Wing name so the intro's import and layout are unchanged.
 */
export function Wing({ className }: { className?: string }) {
  return (
    <div aria-label="Hermes Agent" className={cn('flex justify-center', className)} role="img">
      <AsciiSphereLogo size={72} />
    </div>
  )
}
