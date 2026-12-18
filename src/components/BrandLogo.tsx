interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-9 h-9 sm:w-10 sm:h-10 rounded-xl',
  lg: 'w-12 h-12 rounded-xl',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden shadow-sm ring-1 ring-[#D9B56D]/45 bg-[#0B1320] ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <img
        src="/pwa-192x192.png"
        alt=""
        width={40}
        height={40}
        className="w-full h-full object-cover"
      />
    </span>
  );
}
