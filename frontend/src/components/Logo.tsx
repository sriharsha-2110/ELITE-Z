import { cn } from '@/utils/cn';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  compact?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
  xl: 'text-4xl',
};

export function Logo({ size = 'md', showTagline = false, compact = false, className }: LogoProps) {
  if (compact) {
    return (
      <div
        className={cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-surface border border-subtle font-extrabold tracking-tight shadow-glow-sm',
          className
        )}
        aria-label="eliteZ"
      >
        <span className="text-white text-sm">e</span>
        <span className="text-brand-primary text-base">Z</span>
      </div>
    );
  }

  return (
    <div className={cn('inline-flex flex-col select-none', className)}>
      <div
        className={cn(
          'inline-flex items-baseline font-extrabold tracking-[-0.04em] leading-none',
          SIZE_MAP[size]
        )}
      >
        <span className="text-zinc-900 dark:text-white">elite</span>
        <span className="bg-gradient-to-br from-brand-primary to-brand-secondary bg-clip-text text-transparent">
          Z
        </span>
        <span
          className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-brand-primary"
          aria-hidden="true"
        />
      </div>
      {showTagline && (
        <span className="mt-1.5 text-xs font-medium text-muted tracking-wide">
          Your Files. Your Devices. One Space.
        </span>
      )}
    </div>
  );
}
